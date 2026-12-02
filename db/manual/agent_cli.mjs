#!/usr/bin/env node
// CLI do canal "Fale com o Prumo" para o Orquestrador (fala direto no Neon, sem HTTP).
//
// Uso (de deploy-prumo, com .env.local):
//   node --env-file=.env.local db/manual/agent_cli.mjs list [--since 2026-11-29T20:00:00Z]
//   node --env-file=.env.local db/manual/agent_cli.mjs reply --body "texto"
//   node --env-file=.env.local db/manual/agent_cli.mjs request --title "..." --changes "..." [--status todo]
//   node --env-file=.env.local db/manual/agent_cli.mjs status --id <uuid> --status doing [--reason "..."]
//   node --env-file=.env.local db/manual/agent_cli.mjs show
//
// --user <uuid> escolhe a conversa; sem ele, usa a única conta admin.

import pg from "pg";

const STATUSES = ["todo", "doing", "done", "deferred", "rejected"];
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) { console.error("sem DATABASE_URL"); process.exit(1); }

const argv = process.argv.slice(2);
const cmd = argv[0];
const opts = {};
for (let i = 1; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) continue;
  const key = a.slice(2);
  const next = argv[i + 1];
  if (next === undefined || next.startsWith("--")) opts[key] = true;
  else { opts[key] = next; i++; }
}

const db = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await db.connect();

async function userId() {
  if (opts.user) return String(opts.user);
  const rows = await db.query("select id from public.users where role = 'admin'");
  if (rows.rowCount !== 1) {
    console.error(rows.rowCount ? "mais de uma conta admin; use --user <id>" : "nenhuma conta admin; use --user <id>");
    process.exit(1);
  }
  return rows.rows[0].id;
}

function fail(msg) { console.error(msg); process.exit(1); }

if (cmd === "list") {
  const uid = await userId();
  const since = opts.since ? new Date(String(opts.since)) : new Date(Date.now() - 864e5);
  if (Number.isNaN(since.getTime())) fail("--since invalido");
  const rows = await db.query(
    `select id, body, created_at from public.agent_messages
     where user_id = $1 and author = 'user' and created_at > $2
     order by created_at asc`,
    [uid, since.toISOString()]
  );
  if (!rows.rowCount) { console.log("nenhuma mensagem nova desde " + since.toISOString()); }
  rows.rows.forEach((r) => console.log(`[${r.created_at.toISOString()}] ${r.id}\n${r.body}\n`));
} else if (cmd === "thread") {
  const uid = await userId();
  const rows = await db.query(
    `select author, body, created_at from public.agent_messages
     where user_id = $1 order by created_at desc limit 50`,
    [uid]
  );
  rows.rows.reverse().forEach((r) => console.log(`[${r.created_at.toISOString()}] ${r.author}: ${r.body}`));
} else if (cmd === "reply") {
  if (!opts.body || opts.body === true) fail("faltou --body");
  const body = String(opts.body).trim();
  if (!body) fail("--body vazio");
  const uid = await userId();
  const r = await db.query(
    "insert into public.agent_messages (user_id, author, body) values ($1, 'agent', $2) returning id, created_at",
    [uid, body]
  );
  console.log(`respondido ${r.rows[0].id} em ${r.rows[0].created_at.toISOString()}`);
} else if (cmd === "request") {
  if (!opts.title || opts.title === true) fail("faltou --title");
  const status = String(opts.status || "todo");
  if (!STATUSES.includes(status)) fail("status invalido: " + status);
  const uid = await userId();
  const note = opts.note && opts.note !== true ? String(opts.note).trim() : "Pedido criado";
  if (note.length > 500) fail("--note acima de 500 caracteres");
  await db.query("begin");
  try {
    const r = await db.query(
      `insert into public.agent_requests (user_id, title, what_changes, status, reason, link_target, done_at)
       values ($1,$2,$3,$4,$5,$6, case when $4 = 'done' then now() else null end)
       returning id`,
      [uid, String(opts.title).trim(), String(opts.changes || "").trim(), status, String(opts.reason || "").trim(), opts.link ? String(opts.link).trim() : null]
    );
    await db.query(
      "insert into public.agent_request_updates (request_id, status, note) values ($1,$2,$3)",
      [r.rows[0].id, status, note]
    );
    await db.query("commit");
    console.log(`cartao ${r.rows[0].id} em ${status}`);
  } catch (err) { await db.query("rollback"); fail(err.message); }
} else if (cmd === "status") {
  if (!opts.id || opts.id === true) fail("faltou --id");
  const status = String(opts.status || "");
  if (!STATUSES.includes(status)) fail("status invalido: " + status);
  const note = opts.note && opts.note !== true ? String(opts.note).trim() : "";
  if (note.length > 500) fail("--note acima de 500 caracteres");
  await db.query("begin");
  try {
    const r = await db.query(
      `update public.agent_requests
       set status = $2,
           reason = coalesce($3, reason),
           done_at = case when $2 = 'done' then now() else null end,
           updated_at = now()
       where id = $1
       returning id, title, status, done_at`,
      [opts.id, status, opts.reason ? String(opts.reason).trim() : null]
    );
    if (!r.rowCount) { await db.query("rollback"); fail("cartao nao encontrado"); }
    await db.query(
      "insert into public.agent_request_updates (request_id, status, note) values ($1,$2,$3)",
      [r.rows[0].id, status, note]
    );
    await db.query("commit");
    console.log(`${r.rows[0].id} -> ${r.rows[0].status}${r.rows[0].done_at ? " (no ar desde " + r.rows[0].done_at.toISOString() + ")" : ""}${note ? " | " + note : ""}`);
  } catch (err) { await db.query("rollback"); fail(err.message); }
} else if (cmd === "log") {
  if (!opts.id || opts.id === true) fail("faltou --id");
  if (!opts.note || opts.note === true) fail("faltou --note");
  const note = String(opts.note).trim();
  if (!note) fail("--note vazio");
  if (note.length > 500) fail("--note acima de 500 caracteres");
  await db.query("begin");
  try {
    const cur = await db.query("select status from public.agent_requests where id = $1", [opts.id]);
    if (!cur.rowCount) { await db.query("rollback"); fail("cartao nao encontrado"); }
    await db.query(
      "insert into public.agent_request_updates (request_id, status, note) values ($1,$2,$3)",
      [opts.id, cur.rows[0].status, note]
    );
    await db.query("update public.agent_requests set updated_at = now() where id = $1", [opts.id]);
    await db.query("commit");
    console.log(`andamento ${opts.id} (${cur.rows[0].status}) | ${note}`);
  } catch (err) { await db.query("rollback"); fail(err.message); }
} else if (cmd === "show") {
  const uid = await userId();
  const rows = await db.query(
    `select id, title, status, reason, link_target, created_at, done_at
     from public.agent_requests where user_id = $1
     order by case status when 'doing' then 0 when 'todo' then 1 when 'done' then 2 else 3 end, updated_at desc`,
    [uid]
  );
  if (!rows.rowCount) console.log("quadro vazio");
  rows.rows.forEach((r) => console.log(`${r.status.padEnd(8)} ${r.id} ${r.title}${r.reason ? " | " + r.reason : ""}${r.link_target ? " | ver: " + r.link_target : ""}`));
} else {
  console.log("comandos: list | thread | reply | request | status | log | show");
  process.exitCode = 2;
}

await db.end();
