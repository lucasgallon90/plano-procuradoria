#!/usr/bin/env node
// Aplica as migrações versionadas em db/migrations, em ordem, uma transação por arquivo.
import { readdir, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, "migrations");
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL ausente");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: url,
  ssl: { rejectUnauthorized: false },
});
await client.connect();

await client.query(`create table if not exists schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
)`);

const applied = new Set(
  (await client.query("select version from schema_migrations")).rows.map((r) => r.version)
);

// Ordena pelo prefixo numérico: sem isso, "0011_..." viria antes de "001_init.sql"
// em um banco novo (ordem lexicográfica). Em banco já migrado nada muda.
const order = (name) => {
  const m = /^(\d+)/.exec(name);
  return [m ? Number(m[1]) : Number.MAX_SAFE_INTEGER, name];
};
const files = (await readdir(dir))
  .filter((f) => f.endsWith(".sql"))
  .sort((a, b) => {
    const [na, fa] = order(a);
    const [nb, fb] = order(b);
    return na - nb || fa.localeCompare(fb);
  });
let count = 0;
for (const file of files) {
  if (applied.has(file)) {
    console.log("já aplicada:", file);
    continue;
  }
  const sql = await readFile(join(dir, file), "utf8");
  try {
    await client.query("begin");
    await client.query(sql);
    await client.query("insert into schema_migrations (version) values ($1)", [file]);
    await client.query("commit");
    console.log("aplicada:", file);
    count++;
  } catch (err) {
    await client.query("rollback");
    console.error("falhou:", file, err.message);
    process.exitCode = 1;
    break;
  }
}
console.log(count ? `${count} migração(ões) aplicada(s)` : "banco já estava atualizado");
await client.end();
