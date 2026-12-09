// POST /api/agent/upload — sobe um PDF (até 10 MB) para o Blob privado e extrai o texto.
import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { sql } from "../../lib/db.js";
import { requireAdmin } from "../../lib/agent.js";
import { json, only, sameOrigin } from "../../lib/http.js";
import {
  MAX_UPLOAD, UPLOAD_RATE_MAX, UPLOAD_RATE_MINUTES,
  extractPdfText, pruneOrphans, readRawBody, safeFilename,
} from "../../lib/agent-files.js";

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origem_invalida" });

  const user = await requireAdmin(req, res);
  if (!user) return;

  const declared = parseInt(req.headers["content-length"] || "", 10);
  if (Number.isFinite(declared) && declared > MAX_UPLOAD) {
    return json(res, 413, { error: "arquivo_grande", max: MAX_UPLOAD });
  }

  let raw;
  try {
    raw = await readRawBody(req, MAX_UPLOAD);
  } catch (err) {
    if (err && err.code === "grande") return json(res, 413, { error: "arquivo_grande", max: MAX_UPLOAD });
    return json(res, 400, { error: "leitura_falhou" });
  }
  if (!raw || raw.length === 0) return json(res, 400, { error: "arquivo_vazio" });
  if (raw.subarray(0, 5).toString("latin1") !== "%PDF-") return json(res, 400, { error: "tipo_invalido" });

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

  let headerName = "";
  try { headerName = decodeURIComponent(String(req.headers["x-filename"] || "")); } catch (e) { headerName = String(req.headers["x-filename"] || ""); }
  const filename = safeFilename(headerName);

  const extraction = await extractPdfText(raw);
  const blobPath = "agent-files/" + user.user_id + "/" + randomUUID() + ".pdf";
  let blob;
  try {
    blob = await put(blobPath, raw, { access: "private", contentType: "application/pdf", addRandomSuffix: false });
  } catch (err) {
    console.error("upload_blob_failed", err && err.message);
    return json(res, 500, { error: "upload_falhou" });
  }

  const rows = await sql`
    insert into public.agent_attachments
      (user_id, filename, bytes, mime, blob_path, extraction_status, extracted_text)
    values
      (${user.user_id}, ${filename}, ${raw.length}, 'application/pdf', ${blob.pathname},
       ${extraction.status}, ${extraction.text || null})
    returning id, filename, bytes, extraction_status
  `;
  const row = rows[0];
  await pruneOrphans(sql);
  console.log("upload_ok", row.id);
  json(res, 201, {
    id: row.id,
    name: row.filename,
    bytes: row.bytes,
    extraction: row.extraction_status,
    extraction_reason: extraction.reason || null,
  });
}
