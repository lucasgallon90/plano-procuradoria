# Prumo

Plataforma de estudos para concursos, feita para uma usuária no celular e no tablet.
Produção: **https://prumo-estudos.vercel.app**

Concurso atual: FUNDATEC 1108 — Procurador de Caxias do Sul/RS. A estrutura aceita outros certames em `data.js`.

## Stack

HTML, CSS e JavaScript puros no cliente. Funções Node na Vercel, Postgres (Neon) para login e progresso, Vercel Blob para backup. Sem framework, sem build e sem CDN.

## Estrutura

- `index.html`, `styles.css`, `app.js`: o app.
- `data.js`: cronograma gerado por `gen_plano.py` (não editar à mão).
- `api/app.js`: estado, aulas, questões, importação, exportação e conta; `api/auth/` e `api/cron/`.
- `lib/`: banco, autenticação e HTTP das funções.
- `middleware.js`: exige sessão em todas as rotas; 401/redirect sem login.
- `login.html`, `setup.html`, `senha.html`: acesso.
- `conteudo/`: JSONs de aula (um por dia) para importar; o conteúdo vive no banco, não no bundle.
- `db/`: migrações, restauração e documentação de dados/backup.

## Publicar uma aula

`POST https://prumo-estudos.vercel.app/api/app?action=import`
Cabeçalho `x-import-token: <IMPORT_TOKEN>` e `Content-Type: application/json`.

```json
{
  "date": "2026-11-28",
  "modules": [{
    "slug": "controle-constitucionalidade",
    "discipline": "Direito Constitucional",
    "title": "Controle de constitucionalidade",
    "sections": [{"heading": "...", "body": "...", "example": "..."}],
    "jurisprudence": [{"source": "STF · ...", "thesis": "...", "why": "..."}]
  }],
  "questions": [{
    "number": 1, "discipline": "...", "stem": "...",
    "alternatives": ["...", "...", "...", "..."],
    "answer_index": 2, "explanation": "..."
  }]
}
```

- `slug` é opcional (deriva do título, sem acento); `law` e `trap` são opcionais em seção.
- Idempotente por `(date, slug)` e `(date, number)`: reimportar o mesmo arquivo não duplica; tentativas antigas são preservadas.
- O endpoint limpa restos de `data-*` que vierem colados na explicação.
- O token fica só na variável `IMPORT_TOKEN` da Vercel e em `Shared/planos-procuradoria/import-token` (600), nunca no repositório.
- O arquivo do dia é `conteudo/AAAA-MM-DD.json`; um dia sem conteúdo mostra “em preparação”.
- Simulado: `{"date":"AAAA-MM-DD","kind":"simulado","questions":[...]}` no mesmo endpoint; idempotente por `(date, number)`. O placar vai para `study_sessions` (`kind='simulado'`, `total`, `hits`, `breakdown`, `finished_at`).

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

No navegador, a 390 px e no desktop: entrar, abrir a aula, marcar seção, responder questões, recarregar, voltar ao painel e sair.

## Segurança

- Nenhuma credencial no repositório ou no bundle.
- `DATABASE_URL`, `CRON_SECRET` e o store do Blob ficam nas variáveis da Vercel.
- Login com bcrypt custo 12, sessão opaca de 30 dias, rate limit, cookie `HttpOnly`/`Secure`/`SameSite=Lax`.
- Setup público desligado; a conta única é criada no primeiro acesso assistido.
- `X-Robots-Tag: noindex, nofollow` e `robots.txt` fechado.

## Dados, aulas e backup

Ver `db/README.md`. Resumo: progresso, aulas e tentativas no Postgres; `localStorage` como cache e fila offline; importação de aula por JSON autenticada; backup diário/semanal com hash no Blob privado e teste de restauração mensal.
