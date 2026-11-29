#!/usr/bin/env node
// F0 multi-concurso: backup, migração 0011, contagens e dump depois.
// Rodar de deploy-prumo: node --env-file=.env.local db/manual/f0_apply.mjs
import pg from "pg";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, statSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) { console.error("sem DATABASE_URL"); process.exit(1); }
const cwd = process.cwd();
const dir = resolve(cwd, "../db-backups");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*/, "").replace("T", "-");
const beforeDump = resolve(dir, `f0-before-${stamp}.dump`);
const afterDump = resolve(dir, `f0-after-${stamp}.dump`);
const reportPath = resolve(dir, `f0-report-${stamp}.json`);
const TABLES = ["lessons", "lesson_sections", "lesson_questions", "day_progress", "lesson_progress", "study_sessions", "question_attempts", "wrong_answers"];

const PG18 = "/var/lib/openbot/OpenBot/Agents/agent-8658b0e2-8c6b-48ec-8435-e289b09cf17e/tools/pg18/usr/lib/postgresql/18/bin/pg_dump";
const DUMP_BIN = process.env.PG_DUMP_BIN || (existsSync(PG18) ? PG18 : "pg_dump");
const DUMP_ENV = { ...process.env };
if (DUMP_BIN.includes("/pg18/")) DUMP_ENV.LD_LIBRARY_PATH = join(resolve(dirname(DUMP_BIN), "../../../.."), "lib/x86_64-linux-gnu");

function dump(path) {
  const r = spawnSync(DUMP_BIN, ["-Fc", "--no-owner", "--no-acl", "-f", path, url], { encoding: "utf8", env: DUMP_ENV });
  if (r.status !== 0) return { ok: false, err: (r.stderr || "").slice(0, 500) };
  const size = statSync(path).size;
  return { ok: size > 1000, path, size };
}

const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await c.connect();
const counts = async () => {
  const o = {};
  for (const t of TABLES) o[t] = (await c.query(`select count(*)::int n from public.${t}`)).rows[0].n;
  return o;
};

const migDir = resolve(cwd, "db/migrations");
const pending = (await import("node:fs")).readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();
const forbidden = pending.filter((f) => { const m = f.match(/^(\d+)_/); return m && parseInt(m[1], 10) > 11; });
if (forbidden.length) {
  console.error("ABORTADO: migracoes posteriores a 0011 presentes (aplicariam antes do deploy da F1):", forbidden.join(", "));
  process.exit(6);
}
const report = { started_at: new Date().toISOString(), before_dump: null, after_dump: null, before: null, after: null, migration: null, schema: null, result: "unknown" };
report.before_dump = dump(beforeDump);
if (!report.before_dump.ok) {
  report.result = "backup_falhou";
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log("BACKUP FALHOU:", JSON.stringify(report.before_dump));
  await c.end();
  process.exit(2);
}
report.before = await counts();

const mig = spawnSync("node", ["--env-file=.env.local", "db/migrate.mjs"], { cwd, encoding: "utf8" });
report.migration = { status: mig.status, out: (mig.stdout || "").trim(), err: (mig.stderr || "").slice(0, 1000) };
if (mig.status !== 0) {
  report.result = "migracao_falhou";
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log("MIGRACAO FALHOU:", report.migration);
  await c.end();
  process.exit(4);
}

report.after = await counts();
report.schema = {
  concurso: (await c.query("select id, slug, name, exam_date, status from public.concursos")).rows,
  vinculos: (await c.query("select count(*)::int n from public.user_concursos")).rows[0].n,
  colunas: (await c.query("select table_name, is_nullable, column_default is not null tem_default from information_schema.columns where table_schema='public' and column_name='concurso_id' order by table_name")).rows,
  chaves: (await c.query("select conname from pg_constraint where conname like '%concurso%' and conname not like '%not_null%' order by conname")).rows.map((x) => x.conname),
};
report.after_dump = dump(afterDump);

const same = JSON.stringify(report.before) === JSON.stringify(report.after);
report.result = same ? "ok" : "contagens_divergiram";
writeFileSync(reportPath, JSON.stringify(report, null, 2));
await c.end();
console.log(JSON.stringify({ result: report.result, before: report.before, after: report.after, before_dump: report.before_dump.size, after_dump: report.after_dump.size, report: reportPath }, null, 1));
process.exit(same ? 0 : 3);
