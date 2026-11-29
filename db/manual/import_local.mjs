#!/usr/bin/env node
// Importa um JSON de aula/simulado direto no Neon, executando o MESMO handler de
// /api/app?action=import (api/app.js), sem passar pela borda da Vercel.
//
// Uso (de deploy-prumo):
//   node --env-file=.env.local db/manual/import_local.mjs ../conteudo/2026-12-01.json
//   cat doc.json | node --env-file=.env.local db/manual/import_local.mjs - caxias-procuradoria-2027
//
// Idempotente como o endpoint: mesma data/modulo/questao nao duplica.
// Exit 0 = import ok; 1 = handler recusou; 2 = uso/arquivo; 3 = sem token.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import handler from "../../api/app.js";

const file = process.argv[2];
const slugArg = process.argv[3];
if (!file) {
  console.error("uso: node --env-file=.env.local db/manual/import_local.mjs <arquivo.json|-> [slug]");
  process.exit(2);
}

let raw;
try {
  raw = file === "-" ? readFileSync(0, "utf8") : readFileSync(resolve(file), "utf8");
} catch (err) {
  console.error("nao li o JSON:", err.message);
  process.exit(2);
}

let doc;
try {
  doc = JSON.parse(raw);
} catch (err) {
  console.error("JSON invalido:", err.message);
  process.exit(2);
}
if (slugArg) doc = { ...doc, concurso: slugArg };

if (!process.env.IMPORT_TOKEN) {
  for (const p of [resolve(process.cwd(), "../import-token"), resolve(process.cwd(), "import-token")]) {
    try {
      process.env.IMPORT_TOKEN = readFileSync(p, "utf8").trim();
      break;
    } catch {}
  }
}
if (!process.env.IMPORT_TOKEN) {
  console.error("sem IMPORT_TOKEN (env ou import-token)");
  process.exit(3);
}

const res = {
  statusCode: 200,
  headers: {},
  setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
  end(text) { this.text = text; },
};

const req = {
  method: "POST",
  query: { action: "import" },
  headers: { "x-import-token": process.env.IMPORT_TOKEN, "content-type": "application/json" },
  body: doc,
};

await handler(req, res);
const text = String(res.text || "").trim();
console.log(`import local ${doc.date || "?"} ${doc.kind || "aula"} -> ${res.statusCode} ${text}`);
process.exit(res.statusCode >= 200 && res.statusCode < 300 ? 0 : 1);
