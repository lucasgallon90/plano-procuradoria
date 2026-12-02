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
  const clean = cleanBody(input.body);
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
    // O aviso roda antes do 201: na Vercel o runtime pode congelar a instância
    // quando a resposta sai, e o fetch depois do res.end não é confiável.
    const occurredAt = new Date(row.created_at || Date.now()).toISOString();
    await notifyAgentMessage({ messageId: row.id, userId: user.user_id, occurredAt }).catch(() => {});
    json(res, 201, { ok: true, message: row });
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
