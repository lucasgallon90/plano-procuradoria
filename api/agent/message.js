// POST /api/agent/message — mensagem da conta admin para o canal.
// Valida 500 caracteres, aplica 10/10 min e é idempotente pelo client_id.
import { sql } from "../../lib/db.js";
import { cleanBody, messageRate, requireAdmin, validClientId, RATE_MAX } from "../../lib/agent.js";
import { body, json, only, sameOrigin } from "../../lib/http.js";
import { notifyAgentMessage } from "../../lib/agent-webhook.js";

export default async function handler(req, res) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origem_invalida" });

  const user = await requireAdmin(req, res);
  if (!user) return;

  const input = body(req);
  const attachmentId = typeof input.attachment_id === "string" ? input.attachment_id.trim() : "";
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let attachment = null;
  if (attachmentId) {
    if (!UUID.test(attachmentId)) return json(res, 400, { error: "attachment_id_invalido" });
    const rows = await sql`
      select id, filename, bytes, extraction_status, message_id
      from public.agent_attachments
      where id = ${attachmentId} and user_id = ${user.user_id}
      limit 1
    `;
    if (!rows.length || rows[0].message_id) return json(res, 404, { error: "anexo_nao_encontrado" });
    attachment = rows[0];
  }
  let clean = cleanBody(input.body);
  if (clean.error === "mensagem_vazia" && attachment) clean = { text: "Enviei um PDF: " + attachment.filename };
  if (clean.error) return json(res, 400, { error: clean.error, max: clean.max });

  const clientId = validClientId(input.client_id);
  if (!clientId) return json(res, 400, { error: "client_id_invalido" });

  const previous = await sql`
    select id, author, body, client_id, created_at
    from public.agent_messages
    where user_id = ${user.user_id} and client_id = ${clientId}
    limit 1
  `;
  if (previous.length) return json(res, 200, { ok: true, duplicate: true, message: previous[0] });

  const rate = await messageRate(user.user_id);
  if (rate.n >= RATE_MAX) {
    res.setHeader("Retry-After", String(rate.retryAfter));
    return json(res, 429, { error: "limite_mensagens", retry_after_seconds: rate.retryAfter });
  }

  const inserted = await sql`
    insert into public.agent_messages (user_id, author, body, client_id)
    values (${user.user_id}, 'user', ${clean.text}, ${clientId})
    on conflict (user_id, client_id) where client_id is not null do nothing
    returning id, author, body, client_id, created_at
  `;
  if (inserted.length) {
    const row = inserted[0];
    if (attachment) {
      await sql`
        update public.agent_attachments set message_id = ${row.id}
        where id = ${attachment.id} and user_id = ${user.user_id} and message_id is null
      `;
    }
    // O aviso roda antes do 201: na Vercel o runtime pode congelar a instância
    // quando a resposta sai, e o fetch depois do res.end não é confiável.
    const occurredAt = new Date(row.created_at || Date.now()).toISOString();
    await notifyAgentMessage({ messageId: row.id, userId: user.user_id, occurredAt }).catch(() => {});
    json(res, 201, {
      ok: true,
      message: Object.assign({}, row, {
        attachment: attachment ? { id: attachment.id, filename: attachment.filename, bytes: attachment.bytes, extraction_status: attachment.extraction_status } : null,
      }),
    });
    return;
  }

  const existing = await sql`
    select id, author, body, client_id, created_at
    from public.agent_messages
    where user_id = ${user.user_id} and client_id = ${clientId}
    limit 1
  `;
  if (existing.length) return json(res, 200, { ok: true, duplicate: true, message: existing[0] });
  return json(res, 409, { error: "conflito" });
}
