#!/usr/bin/env node
// Ensaio da 0013 e do rollback em banco descartável.
// Uso (de deploy-prumo): node --env-file=.env.local db/manual/agent_rb_test.mjs
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import pg from "pg";

const base = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!base) { console.error("sem DATABASE_URL"); process.exit(1); }
const dbname = "prumo_agent_rb_" + Date.now();
const withDb = (name) => {
  const u = new URL(base);
  u.pathname = "/" + name;
  return u.toString();
};
const ssl = { rejectUnauthorized: false };
const log = (ok, msg) => console.log(`${ok ? "ok" : "FALHOU"} · ${msg}`);
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; log(cond, msg); };

const admin = new pg.Client({ connectionString: base, ssl });
await admin.connect();
await admin.query(`create database ${dbname}`);
await admin.end();
log(true, `banco descartável ${dbname} criado`);

const migrate = () => spawnSync(process.execPath, ["db/migrate.mjs"], {
  cwd: process.cwd(),
  env: { ...process.env, DATABASE_URL_UNPOOLED: withDb(dbname), DATABASE_URL: withDb(dbname) },
  encoding: "utf8",
});

let c;
try {
  const run = migrate();
  check(run.status === 0, `migrações aplicadas no descartável${run.status ? ": " + (run.stderr || run.stdout).slice(-500) : ""}`);
  if (run.status !== 0) throw new Error("migração falhou");

  c = new pg.Client({ connectionString: withDb(dbname), ssl });
  await c.connect();
  const has = async (rel) => (await c.query("select to_regclass($1) is not null as ok", [rel])).rows[0].ok;
  const col = async (t, col) => (await c.query(
    "select count(*)::int n from information_schema.columns where table_schema='public' and table_name=$1 and column_name=$2", [t, col]
  )).rows[0].n === 1;
  check(await has("public.agent_messages"), "agent_messages existe");
  check(await has("public.agent_requests"), "agent_requests existe");
  check(await col("users", "role"), "users.role existe");
  const def = await c.query("select column_default from information_schema.columns where table_schema='public' and table_name='users' and column_name='role'");
  check(String(def.rows[0]?.column_default || "").includes("'user'"), "users.role tem default 'user'");

  const conc = await c.query("select id from public.concursos where slug = 'caxias-procuradoria-2027' limit 1");
  if (!conc.rowCount) throw new Error("concurso de Caxias ausente no descartável");
  const u = await c.query(
    "insert into public.users (email, password_hash, concurso_id) values ('rb-teste@example.invalid','x',$1) returning id",
    [conc.rows[0].id]
  );
  const uid = u.rows[0].id;
  await c.query("insert into public.agent_messages (user_id, author, body) values ($1,'user','teste')", [uid]);

  const rollbackSql = readFileSync(resolve("db/manual/rollback_0013_agent_chat.sql"), "utf8");
  let guarded = false;
  try { await c.query(rollbackSql); } catch (err) { guarded = /rollback bloqueado/.test(err.message); }
  check(guarded, "rollback bloqueado enquanto há mensagens");

  await c.query("delete from public.agent_messages where user_id = $1", [uid]);
  try {
    await c.query(rollbackSql);
    check(true, "rollback aplicado após limpar as mensagens");
  } catch (err) {
    check(false, "rollback: " + err.message);
  }
  check(!(await has("public.agent_messages")), "agent_messages removida");
  check(!(await has("public.agent_requests")), "agent_requests removida");
  check(!(await col("users", "role")), "users.role removida");
  const reg = await c.query("select 1 from public.schema_migrations where version='0013_agent_chat.sql'");
  check(reg.rowCount === 0, "registro da 0013 removido de schema_migrations");

  const again = migrate();
  check(again.status === 0, "0013 reaplicada depois do rollback (histórico limpo)");
} catch (err) {
  check(false, err.message);
} finally {
  if (c) await c.end().catch(() => {});
  const admin2 = new pg.Client({ connectionString: base, ssl });
  await admin2.connect();
  await admin2.query(`drop database if exists ${dbname}`);
  await admin2.end();
  log(true, "banco descartável apagado");
}

console.log(failures ? `${failures} falha(s)` : "tudo ok");
process.exit(failures ? 1 : 0);
