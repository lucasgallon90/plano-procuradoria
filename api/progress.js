import { sql } from "../lib/db.js";
import { requireUser } from "../lib/auth.js";
import { body, isDate, json, only, sameOrigin, timestamp } from "../lib/http.js";

function blocks(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (v === true && /^\d{4}-\d{2}-\d{2}#\d+$/.test(k) && k.length < 80) out[k] = true;
  }
  return out;
}

export default async function handler(req, res) {
  if (!only(req, res, ["POST"])) return;
  if (!sameOrigin(req)) return json(res, 403, { error: "origin" });
  const user = await requireUser(req, res);
  if (!user) return;

  const input = body(req);
  const done = blocks(input.blocks_done);
  if (!isDate(input.date) || !done) return json(res, 400, { error: "payload" });

  const minutes = Math.max(0, Math.min(10000, parseInt(input.minutes, 10) || 0));
  const notes = typeof input.notes === "string" ? input.notes.slice(0, 20000) : "";
  const checkin = input.checkin === true;
  const updated = timestamp(input.updated_at);
  const jsonBlocks = JSON.stringify(done);

  try {
    await sql`
      insert into public.day_progress (user_id, date, blocks_done, minutes, notes, checkin, updated_at)
      values (${user.user_id}, ${input.date}, ${jsonBlocks}::jsonb, ${minutes}, ${notes}, ${checkin}, ${updated})
      on conflict (user_id, date) do update
        set blocks_done = excluded.blocks_done, minutes = excluded.minutes, notes = excluded.notes,
            checkin = excluded.checkin, updated_at = excluded.updated_at
      where excluded.updated_at > public.day_progress.updated_at
    `;
    json(res, 200, { ok: true });
  } catch (err) {
    console.error("progress", err.message);
    json(res, 503, { error: "database_unavailable" });
  }
}
