import { sql } from "../lib/db.js";
import { requireUser } from "../lib/auth.js";
import { body, isDate, json, only, sameOrigin, timestamp } from "../lib/http.js";

export default async function handler(req, res) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const user = await requireUser(req, res);
  if (!user) return;

  const input = body(req);
  if (!isDate(input.date)) return json(res, 400, { error: "date" });

  const total = Math.max(1, Math.min(100, parseInt(input.total, 10) || 50));
  const hits = Math.max(0, Math.min(total, parseInt(input.hits, 10) || 0));
  const seconds = Math.max(0, Math.min(86400, parseInt(input.seconds, 10) || 0));
  const updated = timestamp(input.updated_at);
  const clientId = `sim-${input.date}`;

  try {
    await sql`
      insert into public.study_sessions (user_id, client_id, date, kind, title, total, hits, seconds, updated_at)
      values (${user.user_id}, ${clientId}, ${input.date}, 'simulado', 'Simulado', ${total}, ${hits}, ${seconds}, ${updated})
      on conflict (user_id, client_id) do update
        set total = excluded.total, hits = excluded.hits, seconds = excluded.seconds, updated_at = excluded.updated_at
      where excluded.updated_at > public.study_sessions.updated_at
    `;
    json(res, 200, { ok: true });
  } catch (err) {
    console.error("sims", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}
