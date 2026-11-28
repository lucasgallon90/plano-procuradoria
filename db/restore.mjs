#!/usr/bin/env node
// Restaura um backup lógico do Prumo (backups/AAAA-MM-DD-<kind>.json.gz).
//
// Uso:
//   node --env-file=.env.production db/restore.mjs backups/2026-11-28-daily.json.gz \
//     [--schema=restore_20261128] [--sha256=<hash>] [--replace --yes]
//
// Sem --replace, cria um schema novo e restaura ali (seguro para conferir).
// Com --replace --yes, substitui os dados do schema public.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import pg from "pg";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const replace = args.includes("--replace");
const yes = args.includes("--yes");
const schemaArg = (args.find((a) => a.startsWith("--schema=")) || "").split("=")[1];
const expected = (args.find((a) => a.startsWith("--sha256=")) || "").split("=")[1];

if (!file) {
  console.error("Informe o arquivo .json.gz do backup.");
  process.exit(1);
}
if (replace && !yes) {
  console.error("Para substituir os dados de public, repita com --replace --yes.");
  process.exit(1);
}

const gz = readFileSync(file);
const hash = createHash("sha256").update(gz).digest("hex");
if (expected && expected !== hash) {
  console.error("SHA-256 não confere. Backup não restaurado.");
  process.exit(1);
}

let payload;
try {
  payload = JSON.parse(gunzipSync(gz).toString("utf8"));
} catch (err) {
  console.error("Arquivo inválido:", err.message);
  process.exit(1);
}
if (!payload.tables) {
  console.error("Formato desconhecido: falta tables.");
  process.exit(1);
}

const url = process.env.RESTORE_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("Defina RESTORE_DATABASE_URL (ou DATABASE_URL_UNPOOLED).");
  process.exit(1);
}

const DDL = `
create table if not exists users (
  id uuid primary key, email text not null, password_hash text not null,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table if not exists lessons (
  id uuid primary key, date date not null, module_slug text not null, title text not null,
  discipline text not null, jurisprudence jsonb not null, position int not null,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table if not exists lesson_sections (
  id uuid primary key, lesson_id uuid not null references lessons(id), position int not null,
  heading text not null, body text not null, example text, law text, trap text, active boolean not null,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table if not exists lesson_questions (
  id uuid primary key, date date not null, number int not null, discipline text not null,
  stem text not null, alternatives jsonb not null, answer_index int not null, explanation text not null,
  law text, active boolean not null, created_at timestamptz not null, updated_at timestamptz not null
);
create table if not exists question_attempts (
  id uuid primary key, user_id uuid not null references users(id), question_id uuid not null references lesson_questions(id),
  attempts int not null, last_choice int not null, last_correct boolean not null, history jsonb not null,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table if not exists lesson_progress (
  user_id uuid not null references users(id), date date not null, sections_read jsonb not null,
  completed_at timestamptz, updated_at timestamptz not null, primary key (user_id, date)
);
create table if not exists sessions (
  id uuid primary key, user_id uuid not null references users(id), token_hash text not null,
  expires_at timestamptz not null, created_at timestamptz not null
);
create table if not exists study_sessions (
  id uuid primary key, user_id uuid not null references users(id), client_id text not null,
  date date not null, kind text not null, title text not null, total int not null, hits int not null,
  seconds int not null, breakdown jsonb, finished_at timestamptz,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table if not exists wrong_answers (
  id uuid primary key, user_id uuid not null references users(id), client_id text not null,
  session_id uuid references study_sessions(id), date date not null, discipline text not null,
  question text not null, chosen int, answer int, explanation text, reason text, note text,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table if not exists day_progress (
  user_id uuid not null references users(id), date date not null, blocks_done jsonb not null,
  minutes int not null, notes text not null, checkin boolean not null, updated_at timestamptz not null,
  primary key (user_id, date)
);
`;

const TABLES = [
  "users", "lessons", "lesson_sections", "lesson_questions", "question_attempts",
  "lesson_progress", "sessions", "study_sessions", "wrong_answers", "day_progress",
];

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();

const schema = replace ? "public" : (schemaArg || "restore_" + new Date().toISOString().replace(/\D/g, "").slice(0, 14));
try {
  if (!replace) {
    await client.query(`create schema if not exists ${schema}`);
  }
  await client.query(`set search_path to ${schema}`);
  await client.query(DDL);

  if (replace) {
    await client.query(`truncate public.users, public.lessons, public.lesson_sections, public.lesson_questions,
      public.question_attempts, public.lesson_progress, public.sessions, public.study_sessions,
      public.wrong_answers, public.day_progress cascade`);
  }

  for (const table of TABLES) {
    const rows = payload.tables[table] || [];
    if (!rows.length) continue;
    await client.query(
      `insert into ${table} select * from json_populate_recordset(null::${schema}.${table}, $1::json) on conflict do nothing`,
      [JSON.stringify(rows)]
    );
  }

  const counts = {};
  for (const table of TABLES) {
    counts[table] = (await client.query(`select count(*)::int as n from ${table}`)).rows[0].n;
  }

  console.log(JSON.stringify({
    ok: true,
    schema,
    file,
    sha256: hash,
    created_at: payload.created_at,
    kind: payload.kind,
    counts,
  }, null, 2));

  if (!replace) console.log(`\nConfira com: set search_path to ${schema}; select * from day_progress;`);
} catch (err) {
  console.error("Falha na restauração:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
