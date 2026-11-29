# Multi-concurso — plano de execução

Decisão de 29/11/2026, por pedido do Lucas. Plataforma deixa de ser de um concurso e passa a hospedar vários.
Regra que não se negocia: **a conta da Mariana continua no concurso de procuradoria de Caxias do Sul, com a mesma rotina de hoje e nenhum toque novo.**

## 1. Princípios

1. **Aditivo, nunca big bang.** Nada de reescrever o app; o que existe continua funcionando por padrão.
2. **Invisível para quem tem um concurso só.** O seletor de concurso só aparece com 2 ou mais vínculos.
3. **Conteúdo é do concurso; progresso é da pessoa dentro do concurso.** A mesma aula nunca vaza para outro concurso.
4. **Nada estrutural depois de 15/12.** De 15/12 a 24/01/2027 (prova), só conteúdo, correção e estabilidade.
5. **Um deploy de feature por dia**, como já é regra.

## 2. Modelo de dados

```
concursos(id, slug unique, name, orgao, banca, exam_date, edital_url, status)
user_concursos(user_id, concurso_id, role, created_at)   -- vínculo; pk (user_id, concurso_id)
users.concurso_id                                        -- concurso ativo da pessoa
lessons.concurso_id / lesson_questions.concurso_id        -- conteúdo escopado
day_progress / lesson_progress: pk (user_id, concurso_id, date)
study_sessions / question_attempts / wrong_answers.concurso_id  -- estatística escopada
```

Chaves únicas passam a incluir o concurso: `(concurso_id, date, module_slug)` e `(concurso_id, date, number)`.
`lesson_sections`, `sessions` e `backups` não mudam.

Concurso inicial, fixo na migração: `caxias-procuradoria-2027` — Procurador Municipal, Prefeitura de Caxias do Sul, prova 24/01/2027.

## 3. Fases

### F0 — Esqueleto no banco, invisível (29/11, 22:00 BRT)
- Migração `db/migrations/0011_concursos.sql`: cria as tabelas, insere o concurso de Caxias com UUID fixo, vincula todos os usuários existentes, adiciona `concurso_id` com **default transitório** para esse UUID e troca as chaves únicas.
- Por que o default: o código de hoje não conhece `concurso_id`; sem default, todo INSERT (import de aula, progresso, simulado) quebraria na madrugada.
- Nenhum deploy de app. Nenhuma tela muda.
- Aceite: app e import idênticos antes e depois; contagens de aulas, questões e progresso iguais; `pg_dump` antes e depois; script de rollback escrito e testado em banco descartável.

### F1 — API e import por concurso (30/11)
- Toda rota resolve o concurso ativo da pessoa; parâmetro `concurso=<slug>` explícito, validado contra o vínculo (403 se não for dela).
- `POST /api/import` grava no concurso do slug; `build_day.py --concurso <slug>`.
- Default transitório continua valendo; o app antigo segue sem mudar de comportamento.
- Aceite: importar um dia de um concurso de teste não altera nenhuma contagem de Caxias; todas as rotas atuais devolvem o mesmo conteúdo de hoje.

### F2 — Interface de escolha (02/12)
- Spec do UX até 01/12 12:00 (deploy 02/12).
- Seletor de concurso no menu **apenas** para quem tem 2 ou mais; troca preserva o progresso de cada um.
- Cadastro novo escolhe o concurso; a Mariana não vê a tela.
- Aceite: conta com 1 concurso não exibe seletor em nenhum ponto; 390 e 768 px, dois temas; trocar de concurso não perde progresso.

### F3 — Segundo concurso piloto (a partir de 05/12)
- Depende de um edital real escolhido pelo Lucas: órgão, banca, data e disciplinas.
- Reaproveita `build_day.py` e o pipeline do Curador; conteúdo novo, nunca reciclado de Caxias.

## 4. Riscos e mitigação

| Risco | Mitigação |
|---|---|
| Migração travar tabela em horário de estudo | janela 22:00 BRT, transação curta, backup antes, rollback testado |
| Código antigo gravar no concurso errado | default transitório só para Caxias; removido na F1, quando o código passa a escrever explícito |
| Conteúdo de um concurso aparecer em outro | chave única com `concurso_id` e filtro obrigatório na API |
| Mariana perder o fluxo perto da prova | congelamento em 15/12; ela fica com 1 vínculo e nenhuma tela nova |
| Mudança grande demais | fases pequenas, cada uma entregável e reversível sozinha |

## 5. Pronto quando

1. Existe um concurso novo criado só por dados, sem código.
2. Um dia de aula desse concurso é importado e aparece só para quem tem o vínculo.
3. Uma pessoa com dois concursos troca entre eles e cada um guarda seu progresso.
4. A conta da Mariana continua exatamente como em 29/11 — mesmo menu, mesma aula do dia, mesmo simulado.
5. QA confirma que nenhum dado dela mudou de contagem ou de conteúdo.
