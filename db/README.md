# Dados, login e backup — Prumo

Produção: https://prumo-estudos.vercel.app
Banco: Neon (Marketplace da Vercel, plano Free), PostgreSQL 18.7.
Conexão só no servidor. `DATABASE_URL` e `DATABASE_URL_UNPOOLED` ficam nas variáveis da Vercel; nunca no repositório.

## O que está no ar

- **Login** por e-mail e senha. Hash bcrypt custo 12 (a especificação aceita Argon2id ou bcrypt ≥ 12).
- Sessão de 30 dias em cookie `httpOnly`, `Secure`, `SameSite=Lax`; token opaco de 32 bytes, guardado só como SHA-256 na tabela `sessions`.
- **Rate limit** de 5 tentativas por 15 minutos por e-mail e por IP (`login_attempts`).
- **Todas as rotas** passam pelo `middleware.js`: sem sessão, HTML redireciona para `/login` e arquivos/JSON/API respondem 401. `X-Robots-Tag: noindex, nofollow` em todas as respostas.
- **Setup fechado**: `/api/auth/setup` exige `SETUP_TOKEN`; sem essa variável responde 403. A conta única já foi criada.
- **Trocar senha** em `/senha.html` (só com sessão). **Apagar conta** em `DELETE /api/account` com `{"confirm":"APAGAR"}` (cascata).
- **Exportar** tudo em JSON em `GET /api/export`.

## Sincronização

O navegador é cache; o banco é a fonte.

- `day_progress`: blocos feitos por dia, minutos, anotações e check-in.
- `wrong_answers`: Caderno de Erros (idempotente por `client_id`).
- `study_sessions`: placar dos simulados (`kind = 'simulado'`).
- Toda alteração grava no `localStorage` e entra numa fila (`pp1108.v1.queue.v1`). A fila sobe em `POST /api/progress`, `/api/errors`, `/api/sims`; se a rede cair, fica e reenvia quando voltar.
- `updated_at` decide conflito (last-write-wins). O `client_id`/`date` impede duplicata.
- No primeiro login, o `localStorage` antigo é importado; só é marcado como importado depois que a fila esvazia. O `localStorage` não é apagado: continua como cache.
- Requisição sem sessão: 401 e volta para `/login`; a fila permanece.

## Esquema e migrações

`db/migrations/001_init.sql` cria `users`, `sessions`, `study_sessions`, `wrong_answers`, `day_progress`, `backups`, `login_attempts` e `schema_migrations`.

```
node --env-file=.env.local db/migrate.mjs
```

Cada arquivo novo em `db/migrations/` roda uma vez, em transação, na ordem do nome.

## Backup automático

- Vercel Cron: `0 6 * * *` UTC = **03:00 America/Sao_Paulo**, todos os dias. O plano Hobby permite um cron por dia.
- **Diário** todo dia, retenção **7 dias**; **semanal** aos domingos, retenção **28 dias**. O domingo gera os dois.
- Formato: JSON lógico (`users`, `sessions`, `study_sessions`, `wrong_answers`, `day_progress`), gzip, SHA-256 calculado na gravação.
- Destino: **Vercel Blob privado** (`BLOB_STORE_ID`, autenticação OIDC; sem token estático no projeto), caminho `backups/AAAA-MM-DD-<kind>.json.gz`.
- Cada arquivo tem uma linha em `backups` (`bytes`, `sha256`, `location`, `restored_at`). A retenção apaga o objeto e a linha.
- **Teste de restauração**: no primeiro domingo do mês (ou com `?restore=1`, protegido pelo `CRON_SECRET`), o job cria um schema descartável no Neon, recria as tabelas, insere o dump, compara as contagens, apaga o schema e grava `restored_at`.
- Teste de produção em 28/11/2026: 307 B, SHA-256 `7c73d83e…`, restauração `ok` no schema `restore_test_71aa64a07ad9`.
- Teste com `pg_dump` nativo: ver `db/manual/` (diário 3.229 B, semanal 3.435 B, retenção e restauração conferidas no PostgreSQL 16.2).

### Por que o backup automático não usa `pg_dump`

Funções da Vercel não têm o binário `pg_dump`. O job usa um dump lógico em Node, com o mesmo conteúdo das tabelas e hash. Os scripts nativos `db/manual/backup.sh` e `restore.sh` ficam para uma máquina com cliente PostgreSQL; foram testados e produzem o formato `pg_dump --format=custom`.

## Restaurar

1. Baixe o objeto em `backups/...json.gz` pelo painel do Vercel Blob (privado) ou use a URL registrada em `backups.location`.
2. Confira o SHA-256:
   ```
   shasum -a 256 2026-11-28-daily.json.gz
   ```
3. Restaure em um schema novo (seguro, não toca na produção):
   ```
   RESTORE_DATABASE_URL='postgres://...' \
     node db/restore.mjs 2026-11-28-daily.json.gz \
     --sha256=<hash> --schema=restore_20261128
   ```
4. Confira as contagens no schema e só então, se for o caso, substitua a produção:
   ```
   node db/restore.mjs 2026-11-28-daily.json.gz --replace --yes
   ```
   `--replace` trunca `public.users` em cascata e insere o dump. É irreversível; faça outro backup antes.

Backup nativo (com `pg_dump`):

```
DATABASE_URL='postgres://...' BACKUP_DIR=/var/backups/prumo ./db/manual/backup.sh daily
PGHOST=... PGUSER=... PGPASSWORD=... TARGET_DB=prumo_restore ./db/manual/restore.sh backups/AAAA-MM-DD-daily.dump.gz
```

## Limitações conhecidas

- Plano Hobby: um cron por dia e no máximo 12 funções (o middleware conta). O projeto está no limite; novas rotas exigem juntar funções.
- Sem point-in-time recovery próprio: a perda máxima é a janela desde o último backup (até 24 h).
- Sem “esqueci a senha” por e-mail. A troca exige sessão (`/senha.html`); sem sessão, só com acesso ao banco.
- IDs de disciplina do QConcursos conferidos só para Processual Civil (560 / 417), Constitucional (3 / 2.110) e Administrativo (2 / 2.593). Nas outras disciplinas o bloco cai no link da banca FUNDATEC (sem contagem) até o ID ser conferido.
- Jurisprudência conferida por tema: 5 teses em 14/12 (atos administrativos) e 28/12 (controle de constitucionalidade), 1 em 11/12 (coisa julgada) e 1 em 02/12 (amicus curiae). Nos demais blocos, o cartão mostra a busca no Buscador, sem número inventado.
- Sem PWA/offline; o app precisa de rede para o login e a sincronização. O `localStorage` cobre a leitura enquanto a aba estiver aberta.
- O backup contém e-mail, hash de senha e dados de estudo. O Blob é privado e o dump não é servido pelo site.

## Variáveis

| Nome | Uso |
| --- | --- |
| `DATABASE_URL` | conexão do app (pooler) |
| `DATABASE_URL_UNPOOLED` | migrações, backup e restauração |
| `CRON_SECRET` | autoriza `/api/cron/backup`; a Vercel manda no cron |
| `BLOB_STORE_ID` | store privado do backup (OIDC) |
| `SETUP_TOKEN` | **não definido**: setup público fechado |
