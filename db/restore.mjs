#!/usr/bin/env node
// Restaura um backup lógico do Prumo (backups/AAAA-MM-DD-<kind>.json.gz).
//
// Uso:
//   node --env-file=.env.production db/restore.mjs backups/2026-11-30-daily.json.gz \
//     [--schema=restore_20261130] [--sha256=<hash>] [--replace --yes]
//
// Sem --replace, cria um schema novo, restaura e compara colunas/contagens com o public.
// Com --replace --yes, substitui os dados do schema public (só backups v2).
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import pg from "pg";
import { BACKUP_DDL, BACKUP_FORMAT, BACKUP_TABLES, COLUMN_QUERY, SEQUENCE_FIX, columnSignature } from "../lib/backup-schema.js";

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
if (payload.format !== BACKUP_FORMAT) {
  console.error(`Backup ${payload.format || "sem formato"} é anterior ao esquema atual (${BACKUP_FORMAT}); ` +
    "não restaure no public. Use um backup gerado a partir de 30/11.");
  process.exit(1);
}

const url = process.env.RESTORE_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("Defina RESTORE_DATABASE_URL (ou DATABASE_URL_UNPOOLED).");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();

const schema = replace ? "public" : (schemaArg || "restore_" + new Date().toISOString().replace(/\D/g, "").slice(0, 14));
try {
  if (!replace) await client.query(`create schema if not exists ${schema}`);
  await client.query(`set search_path to ${schema}`);
  await client.query(BACKUP_DDL);

  if (replace) {
    await client.query(`truncate ${BACKUP_TABLES.map((t) => `public.${t}`).join(", ")} cascade`);
  }

  for (const table of BACKUP_TABLES) {
    const rows = payload.tables[table] || [];
    if (!rows.length) continue;
    await client.query(
      `insert into ${table} select * from json_populate_recordset(null::${schema}.${table}, $1::json)`,
      [JSON.stringify(rows)]
    );
  }
  await client.query(SEQUENCE_FIX);

  const counts = {};
  for (const table of BACKUP_TABLES) {
    counts[table] = (await client.query(`select count(*)::int as n from ${table}`)).rows[0].n;
    const expectedRows = (payload.tables[table] || []).length;
    if (counts[table] !== expectedRows) {
      throw new Error(`contagem divergente em ${table}: ${counts[table]} != ${expectedRows}`);
    }
  }

  let columns = null;
  if (!replace) {
    const publicCols = (await client.query(COLUMN_QUERY, ["public", BACKUP_TABLES])).rows;
    const testCols = (await client.query(COLUMN_QUERY, [schema, BACKUP_TABLES])).rows;
    if (columnSignature(publicCols, "public") !== columnSignature(testCols, schema)) {
      throw new Error("esquema divergente entre public e o schema restaurado");
    }
    columns = publicCols.length;
  }

  console.log(JSON.stringify({
    ok: true,
    schema,
    file,
    sha256: hash,
    created_at: payload.created_at,
    kind: payload.kind,
    tables: BACKUP_TABLES.length,
    columns,
    counts,
  }, null, 2));

  if (!replace) console.log(`\nConfira com: set search_path to ${schema}; select * from day_progress;`);
} catch (err) {
  console.error("Falha na restauração:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
