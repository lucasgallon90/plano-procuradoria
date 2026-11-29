import { sql } from "./db.js";
import { requireUser } from "./auth.js";
import { json } from "./http.js";

export const MAX_BODY = 500;
export const RATE_MAX = 10;
export const RATE_WINDOW_MINUTES = 10;
const CLIENT_ID = /^[A-Za-z0-9_-]{8,100}$/;

// Só admin usa o canal. A checagem é no banco, a cada requisição.
export async function requireAdmin(req, res) {
  const user = await requireUser(req, res);
  if (!user) return null;
  const rows = await sql`select role from public.users where id = ${user.user_id} limit 1`;
  if (!rows.length || rows[0].role !== "admin") {
    json(res, 403, { error: "somente_admin" });
    return null;
  }
  return user;
}

export function cleanBody(value) {
  const text = String(value ?? "").replace(/\r\n/g, "\n").trim();
  if (!text) return { error: "mensagem_vazia" };
  if (text.length > MAX_BODY) return { error: "mensagem_longa", max: MAX_BODY };
  return { text };
}

export function validClientId(value) {
  const id = String(value ?? "").trim();
  return CLIENT_ID.test(id) ? id : null;
}

// Janela deslizante por pessoa: só as mensagens dela (author user) contam.
export async function messageRate(userId) {
  const rows = await sql`
    select count(*)::int as n,
           ceil(extract(epoch from (
             (${RATE_WINDOW_MINUTES} * interval '1 minute') - (now() - min(created_at))
           )))::int as retry_after
    from public.agent_messages
    where user_id = ${userId}
      and author = 'user'
      and created_at > now() - (${RATE_WINDOW_MINUTES} * interval '1 minute')
  `;
  return { n: rows[0]?.n || 0, retryAfter: Math.max(1, rows[0]?.retry_after || 1) };
}
