// GET /api/agent/thread — conversa (50 últimas) + pedidos da própria admin.
// ?before=<iso> carrega mensagens anteriores; o app só chama com a gaveta aberta.
import { sql } from "../../lib/db.js";
import { requireAdmin } from "../../lib/agent.js";
import { json, only } from "../../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["GET"])) return;

  const user = await requireAdmin(req, res);
  if (!user) return;

  const raw = req.query?.before;
  const before = String(Array.isArray(raw) ? raw[0] : raw || "").trim();
  const older = before && !Number.isNaN(Date.parse(before));

  const rows = older
    ? await sql`
        select id, author, body, client_id, created_at
        from public.agent_messages
        where user_id = ${user.user_id} and created_at < ${before}
        order by created_at desc
        limit 51
      `
    : await sql`
        select id, author, body, client_id, created_at
        from public.agent_messages
        where user_id = ${user.user_id}
        order by created_at desc
        limit 51
      `;

  const hasMore = rows.length > 50;
  const messages = rows.slice(0, 50).reverse();

  if (older) return json(res, 200, { messages, has_more: hasMore });

  const requests = await sql`
    select id, title, what_changes, status, reason, link_target,
           created_at, updated_at, done_at
    from public.agent_requests
    where user_id = ${user.user_id}
    order by updated_at desc
    limit 100
  `;

  json(res, 200, {
    messages,
    requests,
    has_more: hasMore,
    server_time: new Date().toISOString(),
  });
}
