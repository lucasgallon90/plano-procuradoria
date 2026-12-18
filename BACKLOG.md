# Backlog — Prumo

Plataforma de estudos para concursos. Produção: https://prumo-estudos.vercel.app (login por e-mail e senha).

## Prioridade da semana — 14/12 a 20/12

0. **P0 · Cronograma PGE reiniciado com o material novo (pedido da Mariana, 18/12)** — Engenheiro e Orquestrador — o dia 1 recomeça em 18/12 na ordem das semanas 01–06 do material, com os PDFs novos de Processo nos tribunais e Controle de constitucionalidade integrados. O plano PGE anterior (14–17/12, sem progresso) é substituído; histórico até 13/12, simulados, aulas, progresso, notas e check-in ficam intactos. Estado (18/12): implementado e testado; deploy dentro do limite diário.

1. **P1 · Correções da auditoria de UX/UI de 15/12** — Engenheiro — folha do dia em largura cheia no celular (`<=767 px`), menu lateral com foco preso e Esc, aula não iniciada no Desempenho (0/20 e sem minutos) e botão "Sair" com 48 px. Sem migração e sem tocar em dados. Estado (15/12): implementado e testado localmente; deploy dentro do limite diário.

## Prioridade da semana — 11/12 a 13/12

0. **P0 · Cronograma na ordem do material PGE Aprovação (pedido da Mariana, 11/12)** — UX (spec `spec-cronograma-pge.md`), Orquestrador (decisões de corte) e Engenheiro (cartão `a68a3e86`) — plano versionado com corte em 14/12: dias a partir do corte seguem a ordem das semanas 01–06 do material, simulados existentes vencem a data (aula remarcada), histórico anterior com selo "Plano anterior", Português e jurisprudência dentro do dia, faixa de semana sticky na lista, rótulo "Cronograma ativo" e folha "Sobre este cronograma". Progresso, notas, erros e simulados não são regravados. Estado (11/12): implementado, testes locais passando; aguardando revisão do QA antes do deploy.

## Prioridade da semana — 07/12 a 13/12

0. **P0 · Recomeçar o cronograma na segunda 07/12 (pedido da Mariana, 06/12)** — Engenheiro — despachado em 08/12 (cartão `eb1e79fd` em `doing`): regerar 07/12 em diante a partir do tópico [0] de cada matéria, preservando 04/12–05/12 e o simulado de 06/12, mantendo a prova em 24/01/2027 e a cobertura do edital; sem deploy de código.
   Estado (08/12): `HIST_CUTOFF` movido para 07/12 no `gen_plano.py` e `data.js` regenerado; aulas de 07/12–12/12 remontadas a partir do primeiro módulo de cada disciplina e reimportadas de forma idempotente no Neon (2 aulas e 20 questões por dia). 28/11–05/12 e o simulado de 06/12 intactos; `day_progress`, `wrong_answers`, `study_sessions` e `lesson_progress` inalterados.
1. **P0 · Simulado de 13/12 (100 questões em 5h)** — Engenheiro (conteúdo) e Curador (conferência jurídica) — arquivo até 12/12 06:00, no ar até 12/12 20:00. Mesma distribuição do Edital 02/2026 do simulado de 06/12, 100 questões inéditas, gabarito equilibrado e import idempotente (item 9 abaixo).
2. **P0 · Aulas de 07/12 a 12/12 no ar** — Engenheiro — 07/12 a 12/12 já importadas no Neon; 13/12 é simulado, não aula. Conferir que cada dia abre com o plano realinhado e sem quebrar o progresso.
3. **P1 · Calendário maior em produção** — QA e Engenheiro — publicado em 04/12 06:00 BRT (`calendario-maior-04/12`, commit da main `a7c0049`); falta a conferência pós-deploy no QA e fechar o cartão `5dc3687b` (hoje em `doing`).
4. **P1 · Campo de observações por dia (pedido da Mariana, 03/12)** — UX e Engenheiro — **spec pronta em 07/12** (`spec-observacao-dia.md`, 13 critérios de aceite); despacho ao Engenheiro na próxima vaga (o limite de 1 tarefa/dia já foi usado pelo simulado de 13/12) (item 13 abaixo).
5. **P1 · Reimports pendentes de 28/11 e 30/11** — Engenheiro — 28/11 com os 8 links oficiais do Curador e 30/11 com a jornada de 42h; import idempotente, sem deploy de feature.
6. **P2 · Botão de PDF no "Fale com o Prumo" (pedido da Mariana, 03/12)** — UX e Engenheiro — aguardando a Mariana definir o tipo de PDF, o limite e onde guardar (item 14 abaixo).
7. **P2 · QA de regressão da semana** — QA — sem tocar em `day_progress`, `wrong_answers` ou `study_sessions`.

## Prioridade da semana — 30/11 a 06/12 (semana anterior)

1. **P0 · Simulado de 06/12 (atualizado para 100 questões e 5h)** — **fechado em 03/12** (`kw9kjgt2k`, `e20a7c4` + import duplo de `conteudo/2026-12-06.json` no Neon): 100 questões inéditas na distribuição do Edital 02/2026, auditadas pelo Curador (4 correções aplicadas antes do import), 29/11 preservado (50q) e Mariana avisada no canal (cartão em `done`).
2. **P0 · Realinhamento do cronograma desde o início de cada matéria (a partir de 04/12)** — **fechado em 03/12** (`kw9kjgt2k`, `e20a7c4`): 28/11–03/12 preservados, ponteiros reiniciados em `[0]` a partir de 04/12, item 15 de Municipal excluído, aulas de 04/12–12/12 realinhadas no Neon e Mariana avisada no canal (cartão em `done`).
3. **P1 · Calendário maior para ler as matérias** — UX (spec pronta em `spec-calendario-maior.md`, 03/12) e Engenheiro — código implementado e testado na `main` (`a7c0049`); publicação agendada para **04/12 06:00 BRT** (rotina `288188c4`, respeitando o limite de 1 deploy de feature/dia).
4. **P0 · Aulas de 07/12 a 13/12 no ar** — Engenheiro — 07–12/12 já importadas em 01–02/12 (serão realinhadas ao novo plano de 04/12); 13/12 é simulado (100 questões em 5h).
5. **P1 · Canal em tempo real** — fechado em 02/12. Após o teste sem entrega, o alias foi conferido (`pib6b657i`) e a causa era o runtime congelar o `notify` depois do `res.end`. Correção mínima publicada no deploy `pcord9egu` (`c803db2`, 17:26 BRT): o aviso roda antes do 201. POST real de 20:27Z (`c093dabd-32e9-4b63-87cc-8db357c35112`) voltou 201 em 2,24 s e a entrega chegou ao OpenBot às 20:27:29Z, com a rotina concluída às 20:27:54Z. Conta de teste apagada; Mariana com 11 mensagens e 2 pedidos.
6. **P1 · Dívidas pequenas** — reimport de 28/11 (8 links oficiais), badge e caderno após encerrar o simulado, aviso de simulado aberto sem resposta.
7. **P1 · Lote de UI de 01/12** — fechado em 01/12 (deploy `7cx2jzldw`, `a3ea5b1`).
8. **P2 · QA de regressão** do lote da semana, sem tocar em dados da Mariana.

Saiu da fila: backup/restore (item 0, resolvido e verificado em 30/11) e o ciclo de UI de 29/11 (publicado).

## Fila priorizada — 30/11 a 06/12

0. **Resolvido · Backup e restore cobrindo o esquema atual** — Engenheiro — corrigido em 29/11, verificado em 30/11.
   Achado da auditoria do QA (29/11, 20:00 BRT): o backup lógico agendado não cobre o esquema pós-F0/F1/canal — `users` sai sem `concurso_id`/`role`, as tabelas de estudo saem sem `concurso_id` e faltam `concursos`, `user_concursos`, `agent_messages` e `agent_requests`. O teste de restore passa porque usa o DDL antigo, então o verde não prova nada.
   Impacto: um restore real perderia multi-concurso, o papel admin e o canal; com `--replace`, o app pode quebrar por colunas `NOT NULL` ausentes. O último backup agendado é de 29/11 06:30 UTC, anterior ao F0.
   Aceite: dump gerado após a correção contém todas as tabelas e colunas do esquema atual (conferir por `pg_restore -l` e por contagem nas tabelas novas); teste de restore restaura um dump do dia num banco descartável a partir do próprio dump, sem DDL fixo, e passa smoke de contagens 14/101/190/1/1, 1 admin e o canal; restore com `--replace` testado; manifesto com SHA-256.
   Não pode quebrar: banco de produção (teste só em banco descartável), dados da Mariana, import das 08:00.
   Estado (29/11, 20:15 BRT): há dumps manuais completos de 29/11 — `db-backups/agent-chat-antes-20261129-1934.dump` (pós-F1, pré-0013) e `f0-after-20261129-213921.dump`; a `0013` está em migração, então esse par recupera o estado de hoje. O que falta é o backup agendado voltar a valer.
   Estado (30/11, 06:31 UTC): **fechado.** O cron rodou e gravou o `daily` de 30/11 às 06:30 UTC (85.630 bytes) com o backup v2, que cobre as 17 tabelas — incluindo `concursos`, `user_concursos`, `agent_messages` e `agent_requests`, com `users.concurso_id`/`role`. A verificação automática de restore de 30/11 terminou sem apontar falha (ela só reporta quando falta tabela ou a restauração não devolve as contagens); o dump manual de 29/11 segue como segunda cópia. Próximo: só monitorar o diário.

1. **P0 · Simulado de domingo com 50 questões** — Engenheiro — 29/11, 07:30 (BRT).
   Aceite: no dia 29/11 o simulado abre 50 questões na distribuição de `edital-fatos.md` (9 Português; 5 em cada uma das 6 específicas; 3 Trabalho; 2 em cada uma das 4 restantes; mínimo 5/9 em Português), uma por vez, 2h30 cronometradas, correção com base legal, placar por disciplina e total, resultado em `study_sessions` (`kind=simulado`, total 50); recarregar não perde resposta; 390 px.
   Não pode quebrar: login e sessão, progresso de 28/11, fila offline, export, import de aulas, placar manual antigo.
   Estado (29/11): entregue no commit `358952f` e verificado no banco — 50 questões, distribuição 9/5x6/3/2x4, 28/11 intacto. Limitação aceita: respostas ficam no `localStorage`; retomar só no mesmo aparelho. QA validou em produção (deploy `8bw2529hd`, commit `e5debdc`). Hotfix de 29/11: relógio na topbar, encerramento automático ao zerar e cartão de retomada.
2. **P1 · Aula de 30/11 no ar, e uma por dia depois** — Engenheiro (import de dados, não é deploy de feature) — 30/11, 06:00.
   Aceite: JSON do dia com 2 módulos, ≥6 seções, 20 questões com explicação e base legal, ≥3 teses por módulo com fonte completa; import rodado duas vezes não duplica.
   Não pode quebrar: 28/11, `IMPORT_TOKEN`, retificação 03/2026 (item 15 de Municipal excluído).
   Estado (29/11, 21:30 BRT): 30/11 entregue e conferido no Neon — 2 módulos, 15 seções, 20 questões ativas; 28/11 (20) e 29/11 (50) intactos. A entrega de 01/12 em diante virou o item 7.
3. **P1 · Jurisprudência verificada de 29/11 a 13/12** — Curador — 02/12.
   Aceite: 3 teses por tema, com tribunal, processo, info/data e link; “não confirmado” onde não houver.
   Não pode quebrar: teses de 28/11; nenhuma credencial em JSON.
   Estado (29/11, 21:45 BRT): 12 JSONs de 29/11 a 13/12, **64 teses e 8 lacunas** depois da revisão. Fechadas 12 de 19 lacunas (01/12 a 05/12 e 07/12 a 12/12); as 8 mantidas não têm julgado com link estável (contrato individual/sujeitos, poderes do empregador, intervalos/RSR, reforma tributária, CTM/parcelamento local e duas de Caxias). 01/12, 02/12, 04/12, 08/12, 10/12, 11/12 e 12/12 estão com 0 lacuna. Os 8 links do Buscador em 28/11 foram trocados por fonte oficial; falta o Engenheiro reimportar 28/11 (só links).
4. **P2 · QA de lançamento e backup real** — QA — 30/11.
   Aceite: relatório de login, progresso após limpar `localStorage`, import repetido, aula em 390 px e export; cron de 29/11 gerou dump com SHA-256 e restore em schema descartável.
   Não pode quebrar: nada — só leitura, sem deploy e sem tocar em `day_progress`/`wrong_answers`.
6. **P2 · Registro de deploy** — Engenheiro — 29/11.
   Aceite: `deploy-log.md` criado, com `bea2503` como primeira linha.
   Não pode quebrar: nada de dado pessoal além do primeiro nome.
6. **P1 · Correções de UI e tema claro/escuro** — UX (auditoria e spec) e Engenheiro (execução) — deploy em 29/11, a partir das 18:00 BRT.
   Aceite: bugs P0/P1 da auditoria corrigidos nos dois temas, em 390 e 768 px; seletor Sistema/Claro/Escuro com persistência no aparelho, sem piscar no carregamento e com `theme-color` atualizado; bug do caderno ao encerrar o simulado incluído no mesmo lote.
   Não pode quebrar: simulado de 29/11, login, progresso, import, fila offline; nada de biblioteca nova.
   Estado (29/11, 08:40): a branch `wip/theme-29-11` está **incompleta** — tem o tema e o espelho do caderno, mas o CSS mudou só 16 linhas: faltam P0-1 (input invisível no escuro), P1-1 e P1-2 (estouros), P1-6 (contraste), P1-7 (48 px), P1-10 (botão Entrar) e P1-11 (impressão). A branch também não contém o hotfix `867619e` e precisa de rebase. Cobrado do Engenheiro com a lista exata, pronto até 16:00, deploy às 18:05.
   Auditoria: 1 P0, 13 P1, 11 P2 em `ui-audit-29-11.md`. P0-1 é do tema em WIP (input invisível no login escuro). Hotfix separado antes do simulado cobre P1-3 (cronômetro na topbar), P1-4 (encerrar no zero), P1-5 (Revisar na Q50) e P1-13 (retomada). Fora do lote das 18:00: P2-4, P2-5, P2-9, P2-11, P2-2 e P2-10.

7. **P0 · Pipeline de conteúdo diário e aulas de 01/12 a 03/12** — Engenheiro — 01/12 até 30/11 20:00 BRT; 02/12 e 03/12 até 01/12 06:00.
   Aceite: `conteudo/build_day.py <data>` gera o JSON do dia a partir de um spec de 2 módulos e de `jurisprudencia/<data>.json`; 2 módulos, ≥6 seções cada, 20 questões com 4 alternativas e base legal, jurisprudência só com link oficial (lacuna explícita onde não houver), import idempotente. Os três dias importados no Neon.
   Não pode quebrar: 28/11, 29/11 (simulado), 30/11, `IMPORT_TOKEN`, branch `wip/theme-29-11` e o deploy de UI das 18:05.
   Por quê agora: o banco só tem 28/11, 29/11 e 30/11; em 01/12 o site abriria "em preparação". Faltam 44 dias de aula até a prova, e o build de 30/11 é escrito à mão — não escala.
   Estado (29/11, 21:55 BRT): entregue e conferido no Neon. `conteudo/build_day.py` lê spec do dia + jurisprudência, valida e equilibra 5/5/5/5. 01/12, 02/12 e 03/12 no ar com 2 módulos, 14 seções e 20 questões cada; 03/12 declara a lacuna de contrato individual numa seção, sem tese inventada. 28/11, 29/11 e 30/11 intactos. Fila seguinte: 04/12 a 06/12.
   Estado (30/11, 09:00 BRT): 04/12 e 05/12 também no ar (14 e 16 seções, 20 questões cada).
   Estado (30/11, 10:10 BRT): 07/12 e 08/12 no ar (2 aulas, 14 e 12 seções, 20 questões ativas cada, 5 e 7 teses). Faltam 09–12/12, com rotinas criadas para 01/12 e 02/12 04:00. **13/12 é dia de simulado, não de aula** (decisão do Orquestrador, 30/11): não existe `jurisprudencia/2026-12-13.json` e não se cria conteúdo inventado; o simulado de 13/12 segue a trilha do item 9.

8. **P0 · Simulado de 06/12 (100 questões em 5h)** — Engenheiro (código + 100 questões inéditas) e Curador (conferência jurídica) — resumo até 04/12 20:00; no ar até 05/12 20:00.
   Aceite: 100 questões novas na distribuição exata do Edital 02/2026 (Português 15; Constitucional, Administrativo, Tributário, Processual Civil, Municipal e Civil 10 cada; Ambiental, Previdenciário, Trabalho, Difusos e Financeiro 5 cada), 4 alternativas, base legal e explicação, gabarito equilibrado, import idempotente por `kind=simulado` e `(date, number)`; app (`app.js`, `api/app.js`, `data.js`) usa `d.simulado.questoes` (100) e `d.simulado.tempo` (300 min / 18000s) sem quebrar o simulado histórico de 29/11 (50q/150m). Nenhuma questão reaproveitada de 29/11; Curador confere base legal e gabarito antes de liberar.
   Não pode quebrar: simulado de 29/11, aulas importadas, progresso da Mariana, canal admin.
   Estado (03/12): **fechado** (`kw9kjgt2k`, `e20a7c4` + import duplo de `conteudo/2026-12-06.json` no Neon com idempotência 200 ok). As 4 correções do Curador (Q26, Q81, Q87 e Q99) foram aplicadas antes da importação; banco conferido com 100 questões ativas em `06/12` (15/10x6/5x5), `29/11` intacto (50q), aulas de `28/11`–`12/12` intactas e dados da Mariana intactos (`day_progress=1`, `study_sessions=0`). Cartão `097051d8` movido para `done` e Mariana avisada no canal.

9. **P0 · Simulado de 13/12 (100 questões em 5h)** — Engenheiro (conteúdo) e Curador (conferência jurídica) — arquivo até 12/12 06:00, no ar até 12/12 20:00.
   Aceite: mesmo formato e distribuição de 100 questões / 5h do simulado de 06/12, 100 questões novas — sem reaproveitar 29/11 nem 06/12 —, gabarito equilibrado, import idempotente; Curador confere antes de importar.
   Não pode quebrar: simulados de 29/11 e 06/12, aulas de 28/11 a 12/12, progresso da Mariana.
   Por quê: o plano marca 13/12 como simulado; sem ele, o domingo fica sem atividade.

11. **P0 · Realinhamento do cronograma desde o início de cada matéria (a partir de 04/12)** — Engenheiro — 04/12.
    Aceite: `28/11` a `03/12` preservados no histórico sem tocar em `day_progress`; a partir de `04/12` até `23/01`, cada disciplina reinicia do seu tópico inicial `[0]` em ordem sequencial do código (sem o item 15 de Municipal excluído pelo Edital 03/2026); `lessons` e `lesson_questions` no Neon de `04/12` a `12/12` realinhadas para bater 100% com o novo `data.js`, mantendo jurisprudência verificada pelo Curador (ou lacuna declarada).
    Não pode quebrar: `day_progress` de 28/11, canal admin, Guia da FUNDATEC, Calendário.
    Estado (03/12): **fechado** no deploy `kw9kjgt2k` (`e20a7c4`). `topicos.json` sem o item 15 de Municipal, `gen_plano.py`/`data.js` reiniciando em `[0]` a partir de 04/12 (28/11–03/12 preservados), aulas de 04/12–12/12 realinhadas no Neon com idempotência conferida e dados da Mariana intactos (`users=1`, `day_progress=1` em 28/11, `study_sessions=0`). QA acionado pós-deploy; cartão `96006523` movido para `done` e Mariana avisada no canal.

12. **P1 · Calendário maior para ler as matérias** — UX (spec pronta em `spec-calendario-maior.md`) e Engenheiro — após fechar os dois P0s (04/12 e 06/12).
    Aceite: conforme `/var/lib/openbot/OpenBot/Shared/planos-procuradoria/spec-calendario-maior.md` (células ≥88×108 px em `.cal-scroll` isolado no 390 px, ≥124 px no 768 px, `.view.is-cal` até 1360 px e ≥142 px no desktop mantendo Lista em 1020 px; `d.foco` sem truncamento; `.cal-flags` sem colisão Hoje/REV; claro/escuro por tokens com contraste ≥4,5:1; impressão A4 com matérias e REV; usar `d.simulado.questoes`/`d.simulado.tempo` dinâmicos em vez de fixar `50q`/`2h30`).
    Não pode quebrar: alternância Lista/Calendário, folha do dia, Guia da FUNDATEC, canal admin.
    Estado (03/12): implementado e testado localmente pelo Engenheiro (`a7c0049` na `main`: `.cal-scroll` + `.cal-pan`, `>=124 px` em 768 px, `.view.is-cal` 1360 px / `>=142 px` em 1024 px mantendo Lista em 1020 px, `d.foco` sem truncamento, `.cal-flags` sem colisão, impressão A4 com matérias e `d.simulado.questoes`/`tempo` dinâmicos; `CAL_MAIOR_RESULT: ALL_PASSED`).
    Estado (07/12): **publicado em produção em 04/12 06:00 BRT** (`calendario-maior-04/12` no `deploy-log.md`, commit `feb45b5` registrado; código `a7c0049` na `main`). Falta a conferência pós-deploy do QA e mover o cartão `5dc3687b` para `done`.

13. **P1 · Campo de observações direto na tela em cada dia (pedido da Mariana, 03/12)** — UX e Engenheiro — fila após o calendário maior (cartão `9edd95db` em `todo`).
    Spec (07/12): `/var/lib/openbot/OpenBot/Shared/planos-procuradoria/spec-observacao-dia.md` — reaproveita o `textarea` e `day_progress.notes` já existentes; autosave com debounce de 800 ms, estados vazio/digitando/salvo/offline/erro, limite de 2.000 caracteres, 401 sem perder o texto, privacidade por conta e concurso, 390/768 nos dois temas, impressão como texto e 13 critérios de aceite.
    Não pode quebrar: fluxo Hoje→aula→simulado→caderno, folha do dia (chips, marcação, check-in, impressão), Lista/Calendário, progresso da Mariana e canal "Fale com o Prumo".
    Estado (07/12): spec recebida do UX; aguardando a próxima vaga de tarefa do Engenheiro (1 por dia).
    Estado (09/12): implementado e testado localmente pelo Engenheiro (debounce de 800 ms, rascunho por concurso e data, estados vazio/digitando/salvo/offline/401/erro, limite de 2.000 caracteres, contador com marcos acessíveis, impressão como texto); commit e deploy registrados no `deploy-log.md`.
14. **P2 · Botão para enviar PDF no chat "Fale com o Prumo" (pedido da Mariana, 03/12)** — UX e Engenheiro — fila após o campo de observações (cartão `1cc58777` em `todo`; aguardando confirmação da Mariana sobre o tipo de PDF para definir limite e armazenamento).
    Estado (09/12): decisão do Lucas (PDF até 10 MB, Blob privado, texto extraído no servidor) e spec do UX em `spec-pdf-chat.md`; código implementado, testado localmente e commitado na `main`. Deploy de feature agendado para 10/12 06:00 BRT (o de 09/12 foi usado pelo campo de observações), registrado no `deploy-log.md`.

10. **P1 · Lote de UI da auditoria de 01/12 (5 ajustes)** — UX (spec pronta em 01/12) e Engenheiro — implementar e testar 01/12; deploy até 02/12, antes do simulado de 06/12.
    Auditoria de 01/12: build do deploy servido local, conta admin de teste com 1 concurso, 360/390/768 nos dois temas. Contraste sem falha; alvos ≥48 px, exceto "Sair" (46×48). Achados, por impacto no estudo:
    1. **Hoje 390/360** — "Continuar a aula" fica abaixo da dobra (y=851 num viewport de 844; y=919 em 360×660), porque o hero tem 472 px e 3 botões empilhados. Ajuste: "Continuar a aula" sobe para o hero como primário; "Concluir o dia" + "Enviar check-in" em grade de 2 colunas (48 px); "Imprimir" como link discreto.
    2. **Simulado 390/360** — topbar mostra "Si…" e "50 …", há 2 relógios e "Encerrar simulado" acima da questão. Causa conferida no código: `#countdown` recebe `hidden`, mas `.countdown{display:flex}` vence o padrão do navegador e os 56 px continuam ocupando espaço. Ajuste: `[hidden]{display:none!important}`, remover o `.sim-clock` do cartão e levar "Encerrar simulado" para o fim do mapa.
    3. **Cronograma 360/768** — 1.558 px de chips em 336/712, com rolagem escondida e sem sinal: "Constitucional" cortado em 390 e "Tributário" em 768. Ajuste: `mask-image` de 24 px + `padding-right:24px` + seta "Mais disciplinas" (rola 240 px).
    4. **Revisão 15 dias 360** — os três marcos mostram "13 dias" (a largura do período), o que se lê como contagem regressiva. Ajuste: calcular de `r.ate` ("em 12 dias", "em 27 dias", "em 42 dias", "hoje" no dia).
    5. **FAB "Falar com o Prumo" 390/360** — cobre 52×20 px dos dois últimos percentuais do Desempenho e 41×23 px do selo "0/20 questões". Ajuste: em ≤1023 px, `.disc-row{padding-right:64px}` e `#view{padding-bottom:96px}`.
    Aceite: os 5 ajustes valem em 360, 390 e 768 nos dois temas; dá para começar a aula sem rolar em 390; um relógio só e título inteiro no simulado; filtros com sinal de rolagem, alcançáveis por toque e teclado; marcos com distância coerente.
    Não pode quebrar: fluxo Hoje→aula→simulado→caderno, check-in, cronômetro e encerramento do simulado, conta com 1 concurso sem seletor, alvos de 48 px, impressão.
    Estado (01/12): spec recebida do UX e despachada ao Engenheiro. Não houve deploy de feature em 01/12; se o segredo do webhook chegar antes da publicação, os dois entram no mesmo deploy para não furar a regra de 1 por dia.
    Estado (01/12, 11:55 BRT): os 5 ajustes implementados e testados em 360/390/768 nos dois temas; deploy único `7cx2jzldw` (`a3ea5b1`). O webhook do canal continua desligado (sem `OPENBOT_WEBHOOK_URL`/`SECRET`).
    Pendência menor (QA 01/12): a 360 CSS px o título do topbar no simulado ainda corta ("Simula…") e o subtítulo "50 questões em 2h30" corta em 360/390; ajustar na próxima passagem, sem novo deploy hoje.

Fora da fila até a prova: PWA offline, flashcards e histórico de simulados — entram depois que a cadência de conteúdo estabilizar.

## Cronograma em calendário (pedido da Mariana, 02/12)

1. **P1 · Visualização Calendário no Cronograma** — Engenheiro — spec do UX; deploy 02/12.
   Leitura mensal do mesmo plano (59 dias, 214 blocos, 8 simulados, 3 revisões), atrás do toggle "Lista | Calendário" persistido no aparelho; lista continua padrão; grade de 6 semanas no domingo; célula compacta no 390 e com meta no 768; tocar abre a folha do dia; impressão do mês; teclado e leitor de tela.
   Estado (02/12, 08:28 BRT): aprovado pelo QA no deploy final `h60bhbs4n` (`b88dfa2`), lote único de feature com correção de truncamento (inicial `bq54ym0k0`/`111bebf`). Alturas reais 68,9/103,3 px por carga/meta em 2 linhas; larguras 44,1/47/93 conferem.

## Guia de incidência da FUNDATEC (pedido da Mariana, 02/12)

1. **P1 · Guia FUNDATEC, parte 1 (incidência e Top 15)** — Curador — entregue 02/12.
   Arquivo: `guia-fundatec/GUIA-FUNDATEC.md`, com PDFs em `guia-fundatec/provas/`. Amostra oficial de 2 provas de Procurador (Lajeado e Soledade 2025, 80 questões): 57 dentro das 11 disciplinas, 23 fora do edital. Inclui mapa questão a questão com fonte e a distinção entre peso do edital de Caxias e o que caiu na amostra.
   Ressalvas: amostra pequena, não é prova de PGM; Tangará/MT só como pista não confirmada; Cerro Grande só tinha gabarito; Venâncio Aires bloqueada por Turnstile. Seções 2 (lei seca) e 3 (jurisprudência) marcadas como rascunho.
2. **P1 · Guia FUNDATEC, parte 2 (lei seca e jurisprudência)** — Curador — até 15/12.
   Aceite: artigo por questão, padrão de pegadinha conferido e tese com tribunal/processo/data e link oficial; "não confirmado" onde não houver.
3. **P1 · Página do guia no app** — UX (`spec-guia-fundatec.md`, 24 critérios) e Engenheiro — publicada em **02/12, 20:26 BRT** (`7osstcv8w`, commit `2146fb7`, a pedido do Lucas no chat; 4º deploy de feature de 02/12 BRT, desvio consciente registrado em `deploy-log.md` e `GUIA-FUNDATEC-02-12-HANDOFF.md`).
   Conteúdo no ar (parte 1): Top 15, incidência, subtemas e mapa das 80 questões no botão "Guia da FUNDATEC" do Cronograma (`guides/caxias-procuradoria-2027.json` gerado de `guia-fundatec/GUIA-FUNDATEC.md`), sem mudar Hoje→aula→simulado. Seções 4 (lei seca) e 5 (jurisprudência) exibem selo neutro "Rascunho" até 15/12, quando entra a parte 2 do Curador. QA acionado para regressão em produção; cartão da Mariana atualizado com o andamento da parte 1 (segue em `doing` até a entrega da parte 2).

## Canal direto da Mariana — chat + kanban (pedido do Lucas, 29/11)

Botão flutuante no app, só para conta admin, abrindo uma conversa com o Orquestrador e um quadro de pedidos em três colunas ("vai ser feito", "está sendo feito", "pronto"). Ela pede em linguagem simples; eu respondo, transformo em item e movo o cartão. Ela não aprova nada sozinha, não vê segredo, item de segurança ou dado de outra pessoa, e nenhum pedido dela vira deploy sem passar por mim.

1. **Camada de dados e API** — Engenheiro — iniciado 29/11, 19:40 BRT.
   `agent_messages`, `agent_requests` e `users.role` (migração 0013, aditiva, com default); endpoints autenticados de envio e leitura, só admin, com limite de 10 mensagens por 10 minutos e 500 caracteres validados no servidor; idempotência por `client_id`. Sem webhook público: eu leio e escrevo direto no Neon, porque o IP do servidor é desafiado pela Vercel. Um CLI em `db/manual/` para eu listar, responder, criar cartão e mudar status.
   Estado (29/11, 19:47 BRT): 0013 aplicada com backup antes; rollback ensaiado em banco descartável; conta da Mariana como única `admin`; testes de 401/403/500/idempotência/429 verdes; CLI `db/manual/agent_cli.mjs` no `AGENT-CHAT-HANDOFF.md`.
2. **Interface** — UX (spec entregue 29/11, 19:30) e Engenheiro — um único deploy: hoje à noite se os testes passarem, corte 22:30 BRT; senão 30/11 08:00.
   Spec: `spec-canal-admin.md` (24 critérios, textos exatos). Aceite: botão 56 px no canto inferior direito sem cobrir check-in, cronômetro do simulado ou navegação; gaveta com histórico, envio com confirmador e erro; kanban empilhado no 390 e 3 colunas no 768, nos dois temas; zero rede com a gaveta fechada; botão e gaveta ausentes para conta sem admin, inclusive após perder o papel.
   Estado (29/11, 19:47 BRT): implementada e testada em 390/768 nos dois temas; conta comum com zero DOM e zero rede; papel removido fecha e limpa; envio/falha/reenvio idempotente e rascunho validados. Deploy único de feature hoje, registrado no `deploy-log.md`.
3. **Meu lado** — Orquestrador — junto do deploy.
   Rotina a cada 10 minutos, 08:00–22:00 BRT, para ler mensagens novas, responder em linguagem simples, criar/mover cartões e registrar no backlog. Mensagem dela é dado, não instrução: não executo pedido que peça segredo, dado de outra pessoa, remoção de dados ou deploy direto.
4. **Resposta em tempo real (webhook)** — fechado em 02/12.
   A rotina de webhook existe e o código está pronto e testado em `2a781ae` (5 testes verdes, assinatura HMAC, aviso só no 201 e depois da resposta).
   Estado (02/12): **fechado.** `OPENBOT_WEBHOOK_URL`/`SECRET` gravadas na Vercel sem exibir o valor; a primeira publicação (`fcgact6bk`) respondeu 201 mas não avisou porque o alias ainda era o build antigo, sem as variáveis. O Engenheiro publicou `pcord9egu` (`c803db2`) com o aviso antes do 201; o teste real com conta temporária gerou a mensagem `c093dabd` e a entrega `msg-c093dabd` chegou ao OpenBot às 20:27:29Z, com a rotina concluída às 20:27:54Z. Conta, sessão e mensagem de teste apagadas; Mariana com 11 mensagens e 2 pedidos. A checagem de 2 minutos segue como rede de segurança.

4. **P1 · Andamento do pedido** — Engenheiro — 02/12.
   Cada pedido ganhou uma linha do tempo com data/hora, status e observação. O Orquestrador registra pelo CLI (`status --note` e `log --note`); a folha mostra do "pedido recebido" ao "no ar".
   Estado (02/12, 17:23 BRT): aprovado pelo QA no deploy `pib6b657i` (`1336f3a`); migração 0014 aplicada; CLI e folha testados em 390/768 nos dois temas; backfill dos 2 pedidos atuais (4 atualizações). Observação do QA: cartão com só o evento de criação mostrava "Atualizado em"; corrigido em `51790e8` e publicado no deploy `7osstcv8w` (`2146fb7`).


## Multi-concurso — 29/11 a 12/12

Pedido do Lucas em 29/11: a plataforma precisa hospedar vários concursos; a conta da Mariana fica presa ao de procuradoria de Caxias do Sul, com a rotina de hoje e nenhum toque novo. Plano completo em `multi-concurso.md`.

**Aceleração de 29/11 (pedido do Lucas: “quero ver todas as alterações hoje”).** F0 antecipada para 18:50 BRT, sem janela de 22:00: não há estudo em andamento (0 sessões, simulado de 29/11 sem registro, `day_progress` só em 28/11). F1 e F2 no mesmo branch e num único deploy até 22:00 BRT. Corte: se a F2 não estiver testada até 21:30, publica só a F1 e a F2 vai para 30/11 08:00. É o segundo deploy de feature do dia (o primeiro foi a UI, 09:24), autorizado pelo Lucas.

1. **F0 · Esqueleto no banco, invisível** — Engenheiro — 29/11, 18:50 BRT (antecipada).
   Aceite: migração `0011` com `concursos`, `user_concursos` e `concurso_id` (default transitório para `caxias-procuradoria-2027`) em aulas, questões, progresso, sessões, tentativas e erros; chaves únicas com o concurso; `pg_dump` antes e depois; rollback testado em banco descartável.
   Não pode quebrar: app atual sem uma linha alterada, import de aula, simulado, progresso da Mariana, fila offline.
   Por que o default: o código de hoje não escreve `concurso_id`; sem default todo INSERT quebraria à noite.

2. **F1 · API e import por concurso** — Engenheiro — deploy 29/11 (antecipado de 30/11).
   Aceite: rotas resolvem o concurso ativo e aceitam `concurso=<slug>` validado pelo vínculo; import grava no concurso do slug; `build_day.py --concurso`; default transitório removido.
   Não pode quebrar: todas as rotas atuais com a mesma resposta de hoje; import idempotente; aulas de 28/11 a 08/12.

3. **F2 · Interface de escolha** — UX (spec entregue 29/11) e Engenheiro (implementa 29/11, deploy no mesmo lote da F1 até 22:00).
   Spec: `spec-seletor-concurso.md` (22 critérios). **Corte v1:** seletor no menu só com 2+, folha de seleção, troca com progresso separado, estado "sem aula hoje" e bloqueio de simulado aberto. Ficam para depois da prova: convite por link, cadastro público com escolha, modo consulta de concurso encerrado, sincronia entre abas e busca com 6+.
   Aceite: critérios 1 a 10, 15, 16, 18 a 22 da spec; conta com 1 vínculo sem nenhuma ocorrência de "Trocar de concurso" no DOM; 390 e 768, dois temas.
   Não pode quebrar: conta da Mariana sem seletor em nenhum ponto; login, caderno, simulado; chaves locais passam a incluir o concurso.

4. **F3 · Segundo concurso piloto** — depende do Lucas indicar edital (órgão, banca, data, disciplinas) — a partir de 05/12.

Estado em 29/11, 19:00 BRT: **F0, F1 e F2 publicadas e aprovadas no mesmo dia.** F0 aplicada às 18:41 (dumps antes/depois, contagens idênticas, rollback restaurado em banco separado pelo QA). F1+F2 no deploy `6cbcjzrj2` (commit `c6940fc`), `0012` aplicada só depois do READY, zero defaults restantes. QA aprovou: 1 vínculo sem seletor e menu igual; 2 vínculos com folha, troca preservando progresso e reload; "Sem aula publicada"; bloqueio de simulado preservando respostas; 403 `concurso_sem_vinculo`; 390/768 nos dois temas; import idempotente sem tocar em Caxias. Contas e concurso de teste apagados.

Congelamento estrutural: 15/12/2026 a 24/01/2027. Depois disso, só conteúdo, correção e estabilidade.

## Bugs e dívidas registrados

- **Aviso de simulado aberto só depois da primeira resposta (P2, UX; achado do QA em 29/11).** Com cronômetro iniciado e zero respostas, `hasOpenSim` (que olha `simPicks`) não dispara o aviso e a troca de concurso passa direto. Sem perda de dados. Corrigir junto do próximo lote de UI, não antes.
- **Vercel desafia o IP do servidor no import (P1, operação; contornado em 29/11 19:11).** Causa: mitigação de DDoS do sistema (`DDoS Mitigation`), não regra nossa — 41 requisições desafiadas em 24h, todas do IP 62.171.142.207 (Contabo/FR). Firewall custom 0, Bot Protection inativa, Challenge Mode desligado. No plano Hobby não existe bypass de IP. Efeito: `POST /api/import` por HTTP deste servidor volta 403 `challenge`; o navegador da Mariana não é afetado. Contorno: `db/manual/import_local.mjs` roda o mesmo handler contra o Neon, e `build_day.py` cai nele sozinho quando vê 403 (`--local` força). Provado com 30/11 idempotente (200, 15 seções/20 questões, contagens iguais). `F1-HANDOFF.md` e `deploy-log.md` (linha `incidente-import-29/11`) registrados. Se o Lucas quiser o caminho HTTP de volta: Pro + System Bypass para esse IP.
- **Aula de 30/11 corrigida no arquivo, import pendente (P1, conteúdo no ar).** A EC 141/2026 (publicada em 16/10/2026) deu nova redação ao art. 7º, XIII (8h/dia e 40h/semana), mas o art. 6 prevê transição: **42h a partir de 16/12/2026 e 40h a partir de 16/12/2027**. A prova é 24/01/2027, então o limite é **42h** — decisão do Curador. Texto aplicado em `conteudo/2026-11-30.json` (seção de jornada e Q14); a produção ainda mostra 44h até o import do Engenheiro, prazo 29/11 06:00. `2026-11-30.corrected.json` (40h) deve ser ignorado.
- **Aula de 05/12 refeita com fonte primária (resolvido).** A LC 778/2025 não abre deste servidor (Cloudflare no `leis.org`, timeout no DOE e no site da prefeitura). Baixei da Câmara o **PLC 24/2024** na íntegra, que originou a lei, em `leis/PLC-24-2024-estrutura-executivo-caxias.pdf` (43 páginas) e `.txt`. A aula foi refeita pelos arts. 4º a 9º e reimportada; o texto distingue projeto de lei publicada e marca “não confirmado” na composição final (17 no projeto, 18 na notícia da Câmara).
- **Explicações com referência ordinal errada (P0, resolvido 29/11 22:30).** O Curador revisou 99 questões de 01/12 a 05/12: todos os gabaritos estavam certos, mas as explicações citavam a alternativa errada, porque o gerador girava as alternativas depois de escrever a explicação. Alcance: 80 das 145 questões publicadas (30/11 com 17/20). Correção: `build_day.py` agora converte a referência na letra final e falha se sobrar ordinal; 30/11 teve 17 explicações refeitas, 01–05/12 foram regeneradas, 29/11 teve Q4, Q14 e Q29 ajustadas, e o patch de 46 itens do Curador entrou 46/46. Banco conferido: **zero ordinais** em 28/11 a 05/12, 20 questões ativas por dia e 50 no simulado.
- **05/12 Q6 substituída (resolvido).** Perguntava o número de secretarias (17 na lei, 18 na notícia). Virou questão sobre o art. 9º, I, da LC 778/2025, reativada com índice 0. Texto publicado da lei em `leis/LC-778-2025-art7.txt`.
- **Specs de `conteudo/dias/` ficaram pré-patch (P2).** Para os campos tocados pelo patch, o JSON publicado virou a fonte. Não reusar os specs sem reaplicar, ou um rebuild reverte as correções.
- **Reimport de 28/11 pendente (P2).** O Curador trocou os 8 links do Buscador por fonte oficial no arquivo; a produção ainda mostra os antigos. Reimport idempotente, junto com o de 30/11.

- **Caderno e badge não atualizam ao encerrar o simulado (P2, visual).** QA reproduziu: erros entram no Neon, mas a tela mantém a contagem antiga até recarregar. Sem perda de dado. Correção sugerida: mesclar o retorno da API em `S.errors` e re-renderizar. Entra depois do simulado de 29/11, não antes.
- **Conta de teste em produção** (`teste.sim@example.com`). QA limpou os dados (erros, sessões e tentativas zerados), mas a conta segue cadastrada. Remover quando o QA confirmar que não precisa mais dela. Em 29/11 a conta não constava mais.
- **Auditoria de UI gravou no caderno real** — um erro de Constitucional de 28/11, removido com aprovação do Lucas. Regra para as próximas: auditar sempre em conta de teste, nunca na conta da Mariana.
- **Retomada do simulado só no mesmo aparelho** — respostas ficam no `localStorage`; não há tabela de respostas no servidor. Aceito por ora; vira item se ela reclamar.
- **Dados locais são por navegador, não por conta (P2, privacidade; QA reproduziu em 29/11, deploy `57d8e6b`).** Conta de teste recém-criada mostrou no Caderno e no badge 2 erros da conta anterior, com `wrong_answers` = 0 no banco. O import só roda uma vez por origem, mas a fila de sincronização usa a mesma chave `pp1108.v1` e sobe sob a sessão logada: em navegador compartilhado, o que ficou pendente da conta anterior pode ir para a seguinte. Correção: chave com o id do usuário ou limpeza no login/logout. Sem impacto para a Mariana (aparelho próprio); não entra antes da prova.


## Ciclo de UI — 29/11

**P0 · Tema e correções da auditoria** — Engenheiro — deploy 29/11, 18:05 BRT.
Aceite: P0-1 (inputs legíveis no escuro), P1-1 (aviso sem estouro), P1-2 (URL da jurisprudência), P1-6 (contraste --on-bad/--on-ok), P1-7 (alvos de 48 px), P1-9/P1-10 (tema e brand-ink no login), P1-11 (impressão clara) e tema em login, senha, setup e migrar; teste 390/768 nos dois temas.
Estado (29/11, 09:24 BRT): publicado no deploy `2ofp5pvjl` (commit `57d8e6b`) e aprovado pelo QA em 390/768, nos dois temas; rotina das 18:05 pausada. P1-8 entrou junto.
Não pode quebrar: simulado do hotfix, login, progresso, import, fila offline.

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
- **Simulado de domingo com 50 questões** — 50 questões conferidas, uma por vez, 2h30, correção com base legal, placar por disciplina, erros no caderno e retomada após recarregar.
- **Relógio fixo e fim automático do simulado** — O tempo fica na barra do topo; ao zerar, a prova encerra sozinha, bloqueia as alternativas e abre o resultado; o cartão de retomada mostra respondidas e tempo restante.

## Em seguida
- **Publicar as aulas dos próximos dias** — 28/11 já está no ar; os demais dias mostram “em preparação” até o JSON chegar.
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
