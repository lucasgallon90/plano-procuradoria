bea2503 | 2026-11-28 19:43 BRT | Aula completa por dia, importação por JSON, QConcursos removido | bea2503
simulado-29/11 | 2026-11-28 20:10 BRT | Simulado de domingo com 50 questões, cronômetro 2h30, correção com base legal, placar por disciplina, retomada após reload e import idempotente | este commit
local-29/11 | 2026-11-28 20:35 BRT | Simulado: retomada no mesmo aparelho via localStorage, respostas enviadas no encerramento; tese de 28/11 corrigida | este commit
hotfix-simulado-29/11 | 2026-11-28 21:00 BRT | Simulado: relógio fixo na topbar, encerramento automático ao zerar com alternativas bloqueadas, "Encerrar" na questão 50 com brancos na confirmação, cartão de retomada com respondidas/tempo e alternativa com aria-pressed | este commit
ui-29/11 | 2026-11-29 09:24 BRT | feature: tema Sistema/Claro/Escuro, P0-1 + 13 P1 + P1-8 (auditoria UI) | 57d8e6b
f1f2-multiconcurso | 2026-11-29 18:51 BRT | feature F1+F2 multi-concurso (segundo deploy de feature do dia, por pedido do Lucas) | este commit
incidente-import-29/11 | 2026-11-29 19:11 BRT | Vercel DDoS Mitigation desafia o IP do servidor (403 challenge); import diario passa a cair no handler local/Neon (mesmo codigo), provado com 30/11 idempotente | sem deploy
canal-admin-29/11 | 2026-11-29 19:48 BRT | feature: canal "Fale com o Prumo" (0013, /api/agent, FAB, gaveta, quadro; terceiro deploy de feature do dia, autorizado) | 615bac4
backup-v2-29/11 | 2026-11-29 20:18 BRT | fix: backup lógico v2 (17 tabelas, F0/F1/0013) e restore comparando colunas; cron testado em produção com restore | f4ddaba
webhook-canal-29/11 | 2026-11-29 21:45 BRT | feature: aviso assinado no 201 para o Orquestrador (OPENBOT_WEBHOOK_URL/SECRET); código pronto, deploy previsto 30/11 08:00 | pendente

> **Desvio de 29/11 (registrado em 30/11 pelo Orquestrador).** Três deploys de feature no mesmo dia: `ui-29/11` 09:24 (`57d8e6b`), `f1f2-multiconcurso` 18:51 (`c6940fc`) e `canal-admin-29/11` 19:48 (`615bac4`). Os três foram autorizados por escrito pelo Lucas no mesmo dia, como aceleração pedida; nenhum foi hotfix disfarçado. Desvio consciente, não vira prática.
>
> **30/11.** Nenhum deploy até 09:00. O `webhook-canal-29/11`, previsto para 08:00, não saiu: faltam `OPENBOT_WEBHOOK_URL` e `OPENBOT_WEBHOOK_SECRET` na Vercel porque o segredo do webhook ainda não foi criado pelo Lucas. Bloqueio é do segredo, não do código (`2a781ae`, 5 testes verdes). Reagendar para o primeiro horário livre depois do segredo; hoje o canal segue respondendo pela checagem de 3 minutos.
ui-01/12 | 2026-12-01 11:47 BRT | feature: lote de UI da auditoria (Hoje, simulado, filtros, revisão, FAB); webhook do canal segue desligado sem as variáveis | a3ea5b1
calendario-02/12 | 2026-12-02 08:23–08:28 BRT (12:23–12:28 CET) | feature: cronograma em calendário (toggle, grade mensal, folha do dia, impressão do mês); correção de truncamento no mesmo lote (bq54ym0k0/111bebf -> h60bhbs4n/b88dfa2) | b88dfa2
webhook-canal-02/12 | 2026-12-02 16:57 BRT | feature: aviso imediato do canal publicado (OPENBOT_WEBHOOK_URL/SECRET na Vercel); segundo deploy de feature do dia, autorizado pelo Lucas (desvio consciente) | b88dfa2
andamento-pedidos-02/12 | 2026-12-02 17:23 BRT | feature: andamento dos pedidos do canal com data/hora (0014, CLI status/log, linha do tempo); terceiro deploy de feature do dia, a pedido do Lucas no chat | 1336f3a
webhook-canal-02/12-fix | 2026-12-02 17:26 BRT | correção: aviso do canal antes do 201 (runtime da Vercel); alias pib6b657i confirmado | c803db2
guia-fundatec-02/12 | 2026-12-02 20:26 BRT (03/12 00:26 CET) | feature: página Guia da FUNDATEC no Cronograma (spec-guia-fundatec.md, JSON gerado de GUIA-FUNDATEC.md, filtros, 320/360/390/768, impressão completa); inclui fix do cartão sem andamento (51790e8); quarto deploy de feature de 02/12 BRT, a pedido do Lucas no chat (desvio consciente) | este commit
