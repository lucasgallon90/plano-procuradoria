import { gzipSync } from "node:zlib";
import { createHash, randomUUID } from "node:crypto";
import { put, del } from "@vercel/blob";
import pg from "pg";
import { sql } from "../../lib/db.js";
import { only } from "../../lib/http.js";

export const config = { maxDuration: 60 };

const TABLES = [
  "users", "lessons", "lesson_sections", "lesson_questions", "question_attempts",
  "lesson_progress", "sessions", "study_sessions", "wrong_answers", "day_progress",
];

const DDL = `
create table users (
  id uuid primary key, email text not null, password_hash text not null,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table lessons (
  id uuid primary key, date date not null, module_slug text not null, title text not null,
  discipline text not null, jurisprudence jsonb not null, position int not null,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table lesson_sections (
  id uuid primary key, lesson_id uuid not null references lessons(id), position int not null,
  heading text not null, body text not null, example text, law text, trap text, active boolean not null,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table lesson_questions (
  id uuid primary key, date date not null, number int not null, discipline text not null,
  stem text not null, alternatives jsonb not null, answer_index int not null, explanation text not null,
  law text, active boolean not null, created_at timestamptz not null, updated_at timestamptz not null
);
create table question_attempts (
  id uuid primary key, user_id uuid not null references users(id), question_id uuid not null references lesson_questions(id),
  attempts int not null, last_choice int not null, last_correct boolean not null, history jsonb not null,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table lesson_progress (
  user_id uuid not null references users(id), date date not null, sections_read jsonb not null,
  completed_at timestamptz, updated_at timestamptz not null, primary key (user_id, date)
);
create table sessions (
  id uuid primary key, user_id uuid not null references users(id), token_hash text not null,
  expires_at timestamptz not null, created_at timestamptz not null
);
create table study_sessions (
  id uuid primary key, user_id uuid not null references users(id), client_id text not null,
  date date not null, kind text not null, title text not null, total int not null, hits int not null,
  seconds int not null, breakdown jsonb, finished_at timestamptz,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table wrong_answers (
  id uuid primary key, user_id uuid not null references users(id), client_id text not null,
  session_id uuid references study_sessions(id), date date not null, discipline text not null,
  question text not null, chosen int, answer int, explanation text, reason text, note text,
  created_at timestamptz not null, updated_at timestamptz not null
);
create table day_progress (
  user_id uuid not null references users(id), date date not null, blocks_done jsonb not null,
  minutes int not null, notes text not null, checkin boolean not null, updated_at timestamptz not null,
  primary key (user_id, date)
);
`;

function brDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(date);
}

function brWeekday(date = new Date()) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Sao_Paulo" }).format(date);
}

function brDay(date = new Date()) {
  return Number(new Intl.DateTimeFormat("en-CA", { day: "2-digit", timeZone: "America/Sao_Paulo" }).format(date));
}

function authorized(req) {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && req.headers.authorization === `Bearer ${secret}`;
}

async function readTables() {
  const [users, sessions, study_sessions, wrong_answers, day_progress, lessons, lessonSections, lessonQuestions, questionAttempts, lessonProgress] = await Promise.all([
    sql`select id, email, password_hash, created_at, updated_at from public.users order by id`,
    sql`select id, user_id, token_hash, expires_at, created_at from public.sessions order by id`,
    sql`select id, user_id, client_id, to_char(date, 'YYYY-MM-DD') as date, kind, title, total, hits, seconds, breakdown, finished_at, created_at, updated_at from public.study_sessions order by id`,
    sql`select id, user_id, client_id, session_id, to_char(date, 'YYYY-MM-DD') as date, discipline, question, chosen, answer, explanation, reason, note, created_at, updated_at from public.wrong_answers order by id`,
    sql`select user_id, to_char(date, 'YYYY-MM-DD') as date, blocks_done, minutes, notes, checkin, updated_at from public.day_progress order by date`,
    sql`select id, to_char(date, 'YYYY-MM-DD') as date, module_slug, title, discipline, jurisprudence, position, created_at, updated_at from public.lessons order by date, module_slug`,
    sql`select id, lesson_id, position, heading, body, example, law, trap, active, created_at, updated_at from public.lesson_sections order by lesson_id, position`,
    sql`select id, to_char(date, 'YYYY-MM-DD') as date, number, discipline, stem, alternatives, answer_index, explanation, law, active, created_at, updated_at from public.lesson_questions order by date, number`,
    sql`select id, user_id, question_id, attempts, last_choice, last_correct, history, created_at, updated_at from public.question_attempts order by id`,
    sql`select user_id, to_char(date, 'YYYY-MM-DD') as date, sections_read, completed_at, updated_at from public.lesson_progress order by date`,
  ]);
  return {
    users, lessons, lesson_sections: lessonSections, lesson_questions: lessonQuestions,
    question_attempts: questionAttempts, lesson_progress: lessonProgress,
    sessions, study_sessions, wrong_answers, day_progress,
  };
}

async function backup(kind, tables) {
  const payload = {
    format: "prumo-backup-v1",
    created_at: new Date().toISOString(),
    kind,
    tables,
  };
  const raw = Buffer.from(JSON.stringify(payload));
  const gz = gzipSync(raw, { level: 9 });
  const sha256 = createHash("sha256").update(gz).digest("hex");
  const path = `backups/${brDate()}-${kind}.json.gz`;

  const blob = await put(path, gz, {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/gzip",
    cacheControlMaxAge: 60,
  });

  const rows = await sql`
    insert into public.backups (kind, bytes, sha256, location)
    values (${kind}, ${gz.length}, ${sha256}, ${blob.url})
    returning id
  `;
  return { id: rows[0].id, path, bytes: gz.length, sha256 };
}

async function prune(kind, days) {
  const old = await sql`
    select id, location from public.backups
    where kind = ${kind} and created_at < now() - make_interval(days => ${days})
  `;
  for (const row of old) {
    try { await del(row.location); } catch (err) { console.error("blob_delete", row.id, err.message); }
    await sql`delete from public.backups where id = ${row.id}`;
  }
  return old.length;
}

async function restoreTest(tables, backupId) {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  const schema = "restore_test_" + randomUUID().replace(/-/g, "").slice(0, 12);
  try {
    await client.query(`create schema ${schema}`);
    await client.query(`set search_path to ${schema}`);
    await client.query(DDL);

    for (const table of TABLES) {
      const rows = tables[table] || [];
      if (!rows.length) continue;
      await client.query(
        `insert into ${table} select * from json_populate_recordset(null::${schema}.${table}, $1::json)`,
        [JSON.stringify(rows)]
      );
    }

    for (const table of TABLES) {
      const expected = (tables[table] || []).length;
      const got = (await client.query(`select count(*)::int as n from ${table}`)).rows[0].n;
      if (got !== expected) throw new Error(`contagem divergente em ${table}: ${got} != ${expected}`);
    }

    await sql`update public.backups set restored_at = now() where id = ${backupId}`;
    return { ok: true, schema };
  } finally {
    try { await client.query(`drop schema if exists ${schema} cascade`); } catch (err) { console.error("drop_schema", err.message); }
    await client.end();
  }
}

export default async function handler(req, res) {
  if (!only(req, res, ["GET"])) return;
  if (!authorized(req)) {
    res.statusCode = process.env.CRON_SECRET ? 401 : 503;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: process.env.CRON_SECRET ? "unauthorized" : "cron_secret_ausente" }));
    return;
  }

  const started = Date.now();
  const result = { ok: true, backups: [], pruned: 0, restore: null };
  const forceRestore = new URL(req.url, "http://localhost").searchParams.get("restore") === "1";

  try {
    const tables = await readTables();
    const kinds = ["daily"].concat(brWeekday() === "Sun" ? ["weekly"] : []);

    for (const kind of kinds) {
      const info = await backup(kind, tables);
      result.backups.push(info);
      result.pruned += await prune(kind, kind === "weekly" ? 28 : 7);
    }

    if (forceRestore || (brWeekday() === "Sun" && brDay() <= 7)) {
      const target = result.backups.find((b) => b.path.endsWith("-weekly.json.gz")) || result.backups[0];
      if (target) result.restore = await restoreTest(tables, target.id);
    }

    result.ms = Date.now() - started;
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(result));
  } catch (err) {
    console.error("backup", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: false, error: "backup_failed", message: err.message }));
  }
}
