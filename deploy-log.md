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
