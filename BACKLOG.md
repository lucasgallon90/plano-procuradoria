# Backlog — Plano Procuradoria

Plataforma de estudos para o concurso de Procurador de Caxias do Sul/RS (FUNDATEC 1108).
Público: uma usuária, no celular e no tablet. Meta: ficar no nível das melhores plataformas de concurso do Brasil, sem virar um produto genérico.

## Princípios
- Mobile-first de verdade: alvo de toque ≥ 48 px, nada de scroll horizontal, uma mão só.
- Uma decisão por tela: o que estudar agora, e o que fazer em seguida.
- Nada de dado inventado: datas e critérios vêm do edital (ver `edital-fatos.md` na pasta de trabalho).
- Progresso local e privado. Sincronizar só se a usuária pedir.
- Sem framework, sem build: HTML, CSS e JS puros. Um arquivo de dados (`data.js`).

## Estado atual (v0.9)
- Cronograma de 28/11/2026 a 25/01/2027: 59 dias, 214 blocos, 8 simulados de domingo, 3 marcos de revisão de 15 dias.
- Menu lateral recolhível; no celular vira gaveta.
- Hoje, Cronograma com busca e filtro por disciplina, Revisão 15 dias, Caderno de erros, Desempenho, Novidades.
- Conclusão de blocos e dias, anotações, cronômetro por bloco, cronômetro de 2h30 no simulado, placar do simulado.
- Check-in por e-mail (assunto `CHECKIN AAAA-MM-DD`); sem check-in, o agente manda um lembrete no dia seguinte.
- Tudo salvo em `localStorage` (chave `pp1108.v1`).

## Como mexer
- Código do site: `index.html`, `styles.css`, `app.js`, `data.js` (este é gerado).
- Gerador do cronograma: `/var/lib/openbot/OpenBot/Shared/planos-procuradoria/gen_plano.py` (tópicos do edital em `topicos.json`).
- Testar: `python3 -m http.server 8765` na pasta do site; abrir no navegador e clicar em todas as abas, no celular e no desktop.
- Publicar (produção): `npx vercel deploy --prod --yes --token "$(cat <caminho do VERCEL_TOKEN>)"` numa pasta com `.vercel/project.json` do projeto `revisao-fundatec-1108`. Link público: https://revisao-fundatec-1108.vercel.app. O `vercel.json` reescreve qualquer caminho para `index.html`.
- O repositório no GitHub é a fonte; a Vercel recebe o conteúdo de `site/` (index.html, styles.css, app.js, data.js).
- Antes de qualquer push: `node --check app.js`, testar as 6 abas, testar em largura de 360 px.

## Fila
### P0 — agora
- [ ] Instalar como app na tela inicial (PWA: manifest + service worker, funciona offline).
- [ ] Corrigir o que a usuária apontar no primeiro uso real (celular dela, não o do desktop).
- [ ] Revisão de 15 dias: gerar a bateria a partir dos erros com link de busca do QConcursos por assunto.

### P1 — próximo
- [ ] Banco de questões próprio no estilo FUNDATEC, com correção e comentário, sem sair do app.
- [ ] Flashcards com repetição espaçada (1, 3, 7, 15, 30 dias) gerados do caderno de erros.
- [ ] Placar por tópico: acerto por assunto, para achar o buraco antes da prova.
- [ ] Histórico de simulados com evolução por disciplina e gráfico simples em SVG.

### P2 — depois
- [ ] Sincronização entre aparelhos (exige conta; só com pedido da usuária).
- [ ] Treino de peça processual e discursivas com estrutura e critérios.
- [ ] Metas semanais, sequência (streak) com regras claras e notificações no horário dela.
- [ ] Modo escuro manual e ajuste de fonte.
- [ ] Exportar o dia ou a semana em PDF.

### Ideias em avaliação
- Plano B se atrasar: redistribuir automaticamente os blocos perdidos.
- Comparador de desempenho com a nota de corte estimada.
- Resumos de 1 página por disciplina, gerados dos erros mais frequentes.

## Limites
- Não publicar dado pessoal além do primeiro nome.
- Não enviar e-mail diário; só o lembrete de dia não estudado.
- Não apagar histórico de progresso da usuária.
- Não trocar a stack sem pedido explícito.
