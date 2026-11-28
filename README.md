# Prumo

Plataforma de estudos para concursos, feita para uma usuária no celular e no tablet.
Produção: **https://prumo-estudos.vercel.app**

Concurso atual: FUNDATEC 1108 — Procurador de Caxias do Sul/RS. A estrutura aceita outros certames em `data.js`.

## Stack

HTML, CSS e JavaScript puros no cliente. Funções Node na Vercel, Postgres (Neon) para login e progresso, Vercel Blob para backup. Sem framework, sem build e sem CDN.

## Estrutura

- `index.html`, `styles.css`, `app.js`: o app.
- `data.js`: cronograma gerado por `gen_plano.py` (não editar à mão).
- `api/`: login, estado, progresso, erros, simulados, exportação, conta e cron.
- `lib/`: banco, autenticação e HTTP das funções.
- `middleware.js`: exige sessão em todas as rotas; 401/redirect sem login.
- `login.html`, `setup.html`, `senha.html`: acesso.
- `jurisprudencia/AAAA-MM-DD.json`: teses conferidas e links do QConcursos por bloco.
- `db/`: migrações, restauração e documentação de dados/backup.

## Rodar local

```
npm install
node --env-file=.env.local db/migrate.mjs
npx vercel dev
```

O `vercel dev` usa as variáveis do projeto. Não coloque segredo em arquivo versionado.

## Testes mínimos antes de publicar

```
node --check app.js
node --check middleware.js
node --check api/*.js
```

No navegador, a 360 px e no desktop: entrar, marcar bloco, recarregar, salvar erro, abrir simulado, abrir um dia com jurisprudência, sair.

## Segurança

- Nenhuma credencial no repositório ou no bundle.
- `DATABASE_URL`, `CRON_SECRET` e o store do Blob ficam nas variáveis da Vercel.
- Login com bcrypt custo 12, sessão opaca de 30 dias, rate limit, cookie `HttpOnly`/`Secure`/`SameSite=Lax`.
- Setup público desligado; a conta única é criada no primeiro acesso assistido.
- `X-Robots-Tag: noindex, nofollow` e `robots.txt` fechado.

## Dados e backup

Ver `db/README.md`. Resumo: progresso no Postgres, `localStorage` como cache e fila offline, backup diário/semanal com hash no Blob privado e teste de restauração mensal.
