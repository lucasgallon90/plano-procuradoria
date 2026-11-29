#!/usr/bin/env node
// Ensaio do backup v2: lê o public, monta o .json.gz e restaura em schema descartável,
// comparando colunas e contagens com o public. Não grava no Blob nem altera dados.
// Uso (de deploy-prumo): node --env-file=.env.local db/manual/backup_test.mjs
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import pg from "pg";
import { readTables, restoreTest } from "../../api/cron/backup.js";
import { BACKUP_FORMAT } from "../../lib/backup-schema.js";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const db = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await db.connect();
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? "ok" : "FALHOU"} · ${msg}`); };

const snapshot = async () => {
  const counts = (await db.query(`select
    (select count(*)::int from lessons) lessons,
    (select count(*)::int from lesson_sections) sections,
    (select count(*)::int from lesson_questions) questions,
    (select count(*)::int from day_progress) dayp,
    (select count(*)::int from lesson_progress) lessp,
    (select count(*)::int from agent_messages) msgs,
    (select count(*)::int from agent_requests) reqs`)).rows[0];
  const day = (await db.query("select user_id, date, blocks_done, minutes, notes, checkin, updated_at from day_progress order by user_id, concurso_id, date")).rows;
  return { counts, day };
};

const before = await snapshot();
const tables = await readTables();
const payload = { format: BACKUP_FORMAT, created_at: new Date().toISOString(), kind: "daily", tables };
const serialized = JSON.parse(JSON.stringify(payload));
const gz = gzipSync(Buffer.from(JSON.stringify(payload)));
const dir = mkdtempSync(join(tmpdir(), "prumo-backup-"));
const file = join(dir, "backup-teste.json.gz");
writeFileSync(file, gz);
const sha = createHash("sha256").update(gz).digest("hex");
console.log(`payload ${Math.round(gz.length / 1024)} KB · sha ${sha.slice(0, 12)}…`);

const restored = await restoreTest(serialized.tables, "00000000-0000-0000-0000-000000000000");
check(restored.ok === true, `restoreTest no cron: ${restored.tables} tabelas, ${restored.columns} colunas`);

const schema = "restore_manual_" + Date.now();
const run = spawnSync(process.execPath, ["--env-file=.env.local", "db/restore.mjs", file, `--schema=${schema}`, `--sha256=${sha}`], {
  cwd: process.cwd(), encoding: "utf8",
});
check(run.status === 0, `restore.mjs do arquivo (schema ${schema})${run.status ? ": " + (run.stderr || run.stdout).slice(-400) : ""}`);

const checkSchema = await db.query("select to_regclass($1) is not null as ok", [`${schema}.users`]);
check(checkSchema.rows[0].ok, "schema restaurado existe antes da limpeza");
await db.query(`drop schema if exists ${schema} cascade`);

const badFile = join(dir, "backup-v1.json.gz");
writeFileSync(badFile, gzipSync(Buffer.from(JSON.stringify({ format: "prumo-backup-v1", tables: {} }))));
const bad = spawnSync(process.execPath, ["--env-file=.env.local", "db/restore.mjs", badFile, "--schema=restore_v1_nao_deve"], { cwd: process.cwd(), encoding: "utf8" });
check(bad.status !== 0 && /anterior ao esquema atual/.test(bad.stderr || ""), "backup v1 é recusado com mensagem clara");

const after = await snapshot();
check(JSON.stringify(before.counts) === JSON.stringify(after.counts), `contagens do public intactas (${JSON.stringify(after.counts)})`);
check(JSON.stringify(before.day) === JSON.stringify(after.day), "day_progress da Mariana intacto (linhas e updated_at)");

console.log(failures ? `${failures} falha(s)` : "tudo ok");
await db.end();
process.exit(failures ? 1 : 0);
