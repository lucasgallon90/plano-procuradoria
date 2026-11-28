# Backlog — Prumo

Plataforma de estudos para concursos. Público: uma usuária, no celular e no tablet.
Produção: https://prumo-estudos.vercel.app (login por e-mail e senha).

## Princípios
- Mobile-first: alvo de toque ≥ 48 px, sem scroll horizontal, uma mão só.
- Uma decisão por tela: o que estudar agora e o que vem depois.
- Nada de dado inventado: datas e critérios do edital; tese só com número e link conferidos.
- O banco é a fonte; o `localStorage` é cache e fila offline. Progresso privado.
- Sem framework, sem build, sem CDN. HTML, CSS e JS puros no cliente.

## No ar
- **Login e progresso no banco** — e-mail e senha, sessão de 30 dias. Progresso, erros e simulados no Postgres e de volta em qualquer aparelho.
- **Jurisprudência e QConcursos no bloco** — teses conferidas do Buscador e link filtrado da banca no cartão. Sem dado conferido, só busca, sem número.
- **Backup diário e semanal** — dump com SHA-256 no Blob privado, retenção de 7 e 28 dias e teste de restauração mensal.
- **Cronograma completo até 25/01** — 59 dias, 214 blocos, 8 simulados de domingo e 3 marcos de revisão de 15 dias.
- **Menu lateral recolhível** — no desktop vira ícones; no celular, gaveta.
- **Progresso, caderno de erros e exportação** — blocos, anotações, erros por disciplina e motivo; JSON completo.
- **Check-in e lembrete** — botão envia por e-mail; sem check-in, o agente lembra no dia seguinte.
- **Revisão de 15 dias** — três datas e a bateria com as disciplinas do período e os erros.

## Em seguida
- **Completar a jurisprudência dos dias** — hoje Processual Civil tem o link, mas não teses conferidas para o tema; os próximos dias entram no mesmo JSON.
- **Banco de questões próprio** — estilo FUNDATEC, correção e comentário, sem sair do app.
- **Flashcards com repetição espaçada** — 1, 3, 7, 15 e 30 dias, gerados dos erros.
- **Placar por tópico** — acerto por assunto para achar o buraco antes da prova.

## Depois
- **Histórico de simulados** — evolução por disciplina e gráfico em SVG.
- **Modo offline (PWA) com login** — abrir sem rede; login e fila precisam funcionar offline.
- **Metas semanais e notificações** — no horário dela, sem e-mail.
- **Modo escuro e exportar PDF** — tema manual, ajuste de fonte e dia/semana em PDF.
- **Redação e peça processual** — treino da Prova Prática com estrutura e critérios.
- **Plano B e comparador de nota de corte** — redistribuir blocos perdidos e comparar desempenho.

## Como mexer
- App: `index.html`, `styles.css`, `app.js`, `data.js` (gerado).
- Funções: `api/`; banco e autenticação em `lib/`; gate em `middleware.js`.
- Dados/backup: `db/README.md`; migrações em `db/migrations/`.
- Testar: `npx vercel dev` com `.env.local`; `node --check app.js`; 360 px e desktop; marcar bloco, salvar erro, simulado, dia com jurisprudência.
- Publicar: `npx vercel deploy --prod --yes --token "$(cat <caminho do VERCEL_TOKEN>)"` em `deploy-prumo/`. A Vercel instala as dependências e publica.

## Limites
- Não publicar dado pessoal além do primeiro nome; e-mail só para login.
- Não enviar e-mail diário; só o lembrete de dia não estudado.
- Não apagar histórico de progresso da usuária sem pedido; exclusão só com confirmação.
- Não trocar a stack sem pedido.
- Nada de senha do QConcursos ou do Buscador no banco.
