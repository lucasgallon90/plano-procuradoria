// GET /api/agent/file?id=<uuid> — abre/baixa um PDF do próprio dono, pelo Blob privado.
import { Readable } from "node:stream";
import { get } from "@vercel/blob";
import { sql } from "../../lib/db.js";
import { requireUser } from "../../lib/auth.js";
import { json, only } from "../../lib/http.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function disposition(filename, download) {
  const kind = download ? "attachment" : "inline";
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return kind + '; filename="' + ascii + '"; filename*=UTF-8\'\'' + encodeURIComponent(filename);
}

export default async function handler(req, res) {
  if (!only(req, res, ["GET"])) return;

  const user = await requireUser(req, res);
  if (!user) return;

  const raw = req.query?.id;
  const id = String(Array.isArray(raw) ? raw[0] : raw || "").trim();
  if (!UUID.test(id)) return json(res, 404, { error: "nao_encontrado" });

  const rows = await sql`
    select id, filename, bytes, blob_path
    from public.agent_attachments
    where id = ${id} and user_id = ${user.user_id}
    limit 1
  `;
  if (!rows.length) return json(res, 404, { error: "nao_encontrado" });
  const att = rows[0];

  let blob;
  try {
    blob = await get(att.blob_path, { access: "private" });
  } catch (err) {
    console.error("file_get_failed", att.id);
    return json(res, 500, { error: "leitura_falhou" });
  }
  if (!blob || !blob.stream) return json(res, 404, { error: "nao_encontrado" });

  const download = String(req.query?.download || "") === "1";
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", disposition(att.filename, download));
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  Readable.fromWeb(blob.stream).pipe(res);
}
