# Backlog — Prumo

Plataforma de estudos para concursos. Produção: https://prumo-estudos.vercel.app (login por e-mail e senha).

## No ar
- **Login e progresso no banco** — E-mail e senha, sessão de 30 dias. Progresso, erros, aulas e simulados no Postgres e de volta em qualquer aparelho.
- **Aula completa por dia** — Leitor com módulos, seções recolhíveis, exemplos, jurisprudência conferida e progresso por seção.
- **20 questões com correção imediata** — Uma por vez, alternativas destacadas, explicação, base legal, placar e refazer só os erros.
- **Importação de aula por JSON** — Endpoint autenticado por IMPORT_TOKEN, idempotente por data e módulo, sem editar o site.
- **Painel de aulas** — Acertos, erros e tempo da aula no painel, no histórico e no Caderno de Erros.
- **Backup diário e semanal** — Dump com SHA-256 no Blob privado, retenção de 7 e 28 dias e teste de restauração mensal.
- **Cronograma completo até 25/01** — 59 dias, 214 blocos, 8 simulados de domingo e 3 marcos de revisão de 15 dias.
- **Menu lateral recolhível** — No desktop recolhe para ícones; no celular abre como gaveta.
- **Progresso, caderno de erros e exportação** — Blocos, anotações, erros por disciplina e motivo; exportação completa em JSON.
- **Check-in e lembrete** — Botão envia o check-in do dia por e-mail. Sem check-in, o agente lembra no dia seguinte.
- **Revisão de 15 dias** — Três datas no calendário e a bateria com as disciplinas do período e os erros.

## Em seguida
- **Publicar as aulas dos próximos dias** — 28/11 já está no ar; os demais dias mostram “em preparação” até o JSON chegar.
- **Simulado de domingo com 50 questões no app** — O domingo tem cronômetro e placar, mas ainda não tem as 50 questões dentro da plataforma.
- **Flashcards com repetição espaçada** — Cartões gerados dos erros, voltando em 1, 3, 7, 15 e 30 dias.
- **Placar por tópico** — Acerto por assunto, para achar o buraco antes da prova.

## Depois
- **Histórico de simulados** — Evolução por disciplina e gráfico simples em SVG.
- **Modo offline (PWA) com login** — Abrir sem rede; login e fila precisam funcionar offline.
- **Metas semanais e notificações** — Lembrete no horário que ela escolher, sem e-mail.
- **Modo escuro e exportar PDF** — Tema manual, ajuste de fonte e o dia ou a semana em PDF.
- **Redação e peça processual** — Treino corrigido da Prova Prática, com estrutura e critérios.
- **Plano B e comparador de nota de corte** — Redistribuir blocos perdidos e comparar o desempenho com a nota de corte estimada.

## Como mexer
- App: `index.html`, `styles.css`, `app.js`, `data.js` (gerado).
- Funções: `api/app.js` (estado, aulas, importação), `api/auth/` e `api/cron/backup.js`; banco e autenticação em `lib/`; gate em `middleware.js`.
- Conteúdo: `conteudo/AAAA-MM-DD.json` no diretório de trabalho; importar em `POST /api/app?action=import` com `x-import-token`.
- Testar: `npx vercel dev` com `.env.local`; `node --check app.js`; 390 px e desktop; aula, questões, importação repetida, recarregar sem `localStorage`.
- Publicar: `npx vercel deploy --prod --yes --token "$(cat <caminho do VERCEL_TOKEN>)"` em `deploy-prumo/`.

## Limites
- Não publicar dado pessoal além do primeiro nome; e-mail só para login.
- Não enviar e-mail diário; só o lembrete de dia não estudado.
- Não apagar histórico de progresso da usuária sem pedido.
- Não trocar a stack sem pedido.
- Nada de credencial de serviço externo no banco.
