// Prumo · anexos de PDF do canal: validação de nome, extração de texto e poda de órfãos.
import { del } from "@vercel/blob";

export const MAX_UPLOAD = 10 * 1024 * 1024;
export const MAX_TEXT = 40000;
export const UPLOAD_RATE_MAX = 10;
export const UPLOAD_RATE_MINUTES = 10;

// Nome sem caminho, sem "..", sem controle, no máximo 120 caracteres.
export function safeFilename(raw) {
  let name = String(raw || "")
    .split(/[\\/]/)
    .pop()
    .replace(/\.\./g, "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();
  if (!name) name = "documento.pdf";
  return Array.from(name).slice(0, 120).join("");
}

// Lê o binário cru do request com teto de tamanho. Lança { code: "grande" }.
export async function readRawBody(req, max) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) {
      const err = new Error("arquivo_grande");
      err.code = "grande";
      throw err;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Extrai texto do PDF. Nunca lança: devolve status ok/empty/failed.
export async function extractPdfText(buffer) {
  let doc = null;
  try {
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = getDocument({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    });
    doc = await task.promise;
    let out = "";
    const pages = Math.min(doc.numPages, 300);
    for (let i = 1; i <= pages && out.length < MAX_TEXT; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const line = content.items.map((it) => it.str || "").join(" ").replace(/\s+/g, " ").trim();
      if (line) out += (out ? "\n\n" : "") + "[página " + i + "]\n" + line;
      page.cleanup();
    }
    const text = out.trim().slice(0, MAX_TEXT);
    return text ? { status: "ok", text } : { status: "empty", text: "" };
  } catch (err) {
    const name = (err && err.name) || "";
    return { status: "failed", text: "", reason: name === "PasswordException" ? "senha" : "outro" };
  } finally {
    if (doc) { try { await doc.destroy(); } catch (e) {} }
  }
}

// Apaga do Blob e do banco anexos sem mensagem com mais de 24 h (lote pequeno).
export async function pruneOrphans(sql) {
  const rows = await sql`
    select id, blob_path from public.agent_attachments
    where message_id is null and created_at < now() - interval '24 hours'
    order by created_at asc limit 20
  `;
  for (const row of rows) {
    try { await del(row.blob_path); } catch (e) {}
    await sql`delete from public.agent_attachments where id = ${row.id} and message_id is null`;
  }
  return rows.length;
}
