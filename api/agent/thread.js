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
        select m.id, m.author, m.body, m.client_id, m.created_at,
               a.id as att_id, a.filename as att_filename, a.bytes as att_bytes, a.extraction_status as att_status
        from public.agent_messages m
        left join public.agent_attachments a on a.message_id = m.id
        where m.user_id = ${user.user_id} and m.created_at < ${before}
        order by m.created_at desc
        limit 51
      `
    : await sql`
        select m.id, m.author, m.body, m.client_id, m.created_at,
               a.id as att_id, a.filename as att_filename, a.bytes as att_bytes, a.extraction_status as att_status
        from public.agent_messages m
        left join public.agent_attachments a on a.message_id = m.id
        where m.user_id = ${user.user_id}
        order by m.created_at desc
        limit 51
      `;

  const hasMore = rows.length > 50;
  const shape = (r) => ({
    id: r.id, author: r.author, body: r.body, client_id: r.client_id, created_at: r.created_at,
    attachment: r.att_id ? { id: r.att_id, filename: r.att_filename, bytes: r.att_bytes, extraction_status: r.att_status } : null,
  });
  const messages = rows.slice(0, 50).reverse().map(shape);

  if (older) return json(res, 200, { messages, has_more: hasMore });

  const requests = await sql`
    select id, title, what_changes, status, reason, link_target,
           created_at, updated_at, done_at
    from public.agent_requests
    where user_id = ${user.user_id}
    order by updated_at desc
    limit 100
  `;

  const updates = await sql`
    select request_id, status, note, created_at
    from public.agent_request_updates
    where request_id in (
      select id from public.agent_requests where user_id = ${user.user_id}
    )
    order by created_at asc
  `;
  const byRequest = new Map();
  for (const u of updates) {
    if (!byRequest.has(u.request_id)) byRequest.set(u.request_id, []);
    byRequest.get(u.request_id).push(u);
  }
  const requestsWithUpdates = requests.map((r) => ({ ...r, updates: byRequest.get(r.id) || [] }));

  json(res, 200, {
    messages,
    requests: requestsWithUpdates,
    has_more: hasMore,
    server_time: new Date().toISOString(),
  });
}
