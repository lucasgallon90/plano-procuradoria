// POST /api/agent/upload — PDF em duas fases para não passar do limite de corpo da Vercel.
// prepare: valida e devolve uma URL assinada para o navegador subir direto ao Blob privado.
// complete: confere o objeto no Blob, extrai o texto no servidor e registra o anexo.
import { randomUUID } from "node:crypto";
import { head, get, issueSignedToken, presignUrl, del } from "@vercel/blob";
import { sql } from "../../lib/db.js";
import { requireAdmin } from "../../lib/agent.js";
import { body, json, only, sameOrigin } from "../../lib/http.js";
import {
  MAX_UPLOAD, UPLOAD_RATE_MAX, UPLOAD_RATE_MINUTES,
  extractPdfText, pruneOrphans, safeFilename, streamToBuffer,
} from "../../lib/agent-files.js";

const TTL_MS = 10 * 60 * 1000;

export default async function handler(req, res) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origem_invalida" });

  const user = await requireAdmin(req, res);
  if (!user) return;

  const input = body(req);
  const action = String(input.action || "");
  if (action === "prepare") return prepare(req, res, user, input);
  if (action === "complete") return complete(res, user, input);
  return json(res, 400, { error: "acao_invalida" });
}

async function prepare(req, res, user, input) {
  const name = safeFilename(input.name);
  const bytes = parseInt(input.bytes, 10);
  if (!Number.isFinite(bytes) || bytes <= 0) return json(res, 400, { error: "arquivo_vazio" });
  if (bytes > MAX_UPLOAD) return json(res, 413, { error: "arquivo_grande", max: MAX_UPLOAD });

  const rate = await sql`
    select count(*)::int as n,
           ceil(extract(epoch from (
             (${UPLOAD_RATE_MINUTES} * interval '1 minute') - (now() - min(created_at))
           )))::int as retry_after
    from public.agent_attachments
    where user_id = ${user.user_id}
      and created_at > now() - (${UPLOAD_RATE_MINUTES} * interval '1 minute')
  `;
  if ((rate[0]?.n || 0) >= UPLOAD_RATE_MAX) {
    const retry = Math.max(1, rate[0]?.retry_after || 1);
    res.setHeader("Retry-After", String(retry));
    return json(res, 429, { error: "limite_uploads", retry_after_seconds: retry });
  }

  const pathname = "agent-files/" + user.user_id + "/" + randomUUID() + ".pdf";
  const signed = await issueSignedToken({
    pathname,
    operations: ["put"],
    allowedContentTypes: ["application/pdf"],
    maximumSizeInBytes: bytes,
    validUntil: Date.now() + TTL_MS,
  });
  const { presignedUrl } = await presignUrl(signed, {
    access: "private",
    operation: "put",
    pathname,
    allowedContentTypes: ["application/pdf"],
    maximumSizeInBytes: bytes,
    validUntil: Date.now() + TTL_MS,
    addRandomSuffix: false,
  });
  return json(res, 200, { uploadUrl: presignedUrl, pathname, name });
}

async function complete(res, user, input) {
  const pathname = String(input.pathname || "");
  const prefix = "agent-files/" + user.user_id + "/";
  if (!pathname.startsWith(prefix) || !/\.pdf$/i.test(pathname) || pathname.indexOf("..") >= 0) {
    return json(res, 400, { error: "caminho_invalido" });
  }
  const name = safeFilename(input.name);

  const info = await head(pathname).catch(() => null);
  if (!info) return json(res, 404, { error: "arquivo_nao_encontrado" });
  if (info.size > MAX_UPLOAD) return json(res, 413, { error: "arquivo_grande", max: MAX_UPLOAD });

  let raw;
  try {
    const blob = await get(pathname, { access: "private" });
    if (!blob || !blob.stream) return json(res, 404, { error: "arquivo_nao_encontrado" });
    raw = await streamToBuffer(blob.stream, MAX_UPLOAD);
  } catch (err) {
    console.error("upload_read_failed", pathname);
    return json(res, 500, { error: "leitura_falhou" });
  }
  if (!raw || raw.length < 5 || raw.subarray(0, 5).toString("latin1") !== "%PDF-") {
    try { await del(pathname); } catch (e) {}
    return json(res, 400, { error: "tipo_invalido" });
  }

  const existing = await sql`select id, filename, bytes, extraction_status from public.agent_attachments where blob_path = ${pathname} limit 1`;
  if (existing.length) {
    const row = existing[0];
    return json(res, 200, { id: row.id, name: row.filename, bytes: row.bytes, extraction: row.extraction_status });
  }

  const extraction = await extractPdfText(raw);
  const rows = await sql`
    insert into public.agent_attachments
      (user_id, filename, bytes, mime, blob_path, extraction_status, extracted_text)
    values
      (${user.user_id}, ${name}, ${raw.length}, 'application/pdf', ${pathname},
       ${extraction.status}, ${extraction.text || null})
    on conflict (blob_path) do nothing
    returning id, filename, bytes, extraction_status
  `;
  let row = rows[0];
  if (!row) {
    const again = await sql`select id, filename, bytes, extraction_status from public.agent_attachments where blob_path = ${pathname} limit 1`;
    row = again[0];
  }
  await pruneOrphans(sql);
  console.log("upload_ok", row.id);
  return json(res, 201, {
    id: row.id,
    name: row.filename,
    bytes: row.bytes,
    extraction: row.extraction_status,
    extraction_reason: extraction.reason || null,
  });
}
