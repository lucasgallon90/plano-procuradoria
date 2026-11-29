# Spec — seletor de concurso (F2 multi-concurso)

**Para:** Prumo · Engenheiro, via Prumo · Orquestrador
**Base:** `multi-concurso.md` (29/11), app HTML/CSS/JS puro, 390 px e 768 px, temas claro/escuro.
**Regra dura:** conta com **um** vínculo não vê seletor, não vê nova etapa e não tem nenhum espaçamento, texto ou botão novo. O menu, Hoje, aula, simulado e caderno dela ficam iguais aos de hoje.

## 1. Onde fica a troca

### 1.1 Com 1 concurso

Nada é renderizado. Não usar um bloco vazio, um placeholder, um rótulo “Concurso” ou um item desabilitado. A palavra “Trocar de concurso” não aparece em nenhum ponto do app, inclusive nos estados vazios. A única diferença perceptível é zero.

### 1.2 Com 2 ou mais

No menu lateral, **abaixo do brand e acima dos itens Hoje/Cronograma**. É contexto, não configuração: fica no topo, não no rodapé. O bloco só existe quando a lista de vínculos termina de carregar e tem 2+.

Estrutura do bloco, de cima para baixo:

1. Rótulo pequeno “CONCURSO” em 11 px, caixa alta, `--ink-2`.
2. Botão de largura total, 64 px de altura mínima, fundo `--surface-2`, borda `--line`, raio 12:
   - à esquerda, nome do concurso ativo em 15 px/1,25, negrito, no máximo 2 linhas;
   - abaixo, “Prova 24/01/2027” em 11,5 px, `--ink-2`; se encerrado, “Encerrado” no lugar da data;
   - à direita, “Trocar” em 11,5 px, `--brand`, e chevron de 16 px.
3. `aria-label` do botão: “Concurso ativo: [nome]. Trocar de concurso.”
4. O botão abre a folha da seção 2; não troca sozinho e não navega.

O bloco não empurra o rodapé para fora em 390×667. A marca e o bloco de concurso ficam fixos no topo; o `nav` é a única parte que rola quando falta altura; o rodapé (conta, sincronização, progresso, tema, recolher) fica fixo. Com 1 concurso, nada muda porque o bloco não existe e o nav não precisa rolar.

No 768, o menu continua sendo gaveta; o bloco tem a mesma posição e largura de 239 px internos. Não colocar um segundo seletor na topbar: ela já tem menu + contador e o título truncaria; a troca é uma ação de contexto, não de tela.

## 2. Folha de seleção

Abre como `dialog` do app: bottom sheet em 390, modal central de 560 px em 768. Altura máxima 88dvh; lista rola; topo e rodapé fixos.

### 2.1 Hierarquia

1. Cabeçalho: “Trocar de concurso” (20 px), subtítulo “Seu progresso fica salvo em cada concurso.” (13,5 px, `--ink-2`) e contagem “2 concursos” (12 px, `--ink-2`).
2. Lista de vínculos, em ordem: ativo primeiro; abertos por data da prova; encerrados por último.
3. Rodapé: “Fechar” como botão-texto de 48 px, alinhado à direita.

### 2.2 Linha de concurso

Cada linha é um botão de largura total, mínimo 88 px, padding 14–16 px, raio 14, fundo `--surface`, borda `--line`; a atual tem borda `--brand` de 2 px e check.

- Nome: 15,5 px, peso 700, até 2 linhas.
- Órgão: 13 px, `--ink-2`, uma linha; “Prefeitura de Caxias do Sul”.
- Meta: 12,5 px, `--ink-2`: “FUNDATEC · Prova 24/01/2027 · em 56 dias”. Se a data passou: “Prova realizada em 24/01/2027”. Se banca ou data não existirem, omitir o trecho; nunca mostrar “undefined”, “null” ou um separador solto.
- À direita: check de 20 px na linha atual; `aria-current="true"`. Nas outras, chevron de 16 px.
- Selo de estado, 11,5 px:
  - “Atual” (marca suave, não verde de “concluído”) na linha ativa;
  - “Sem aula hoje” (neutro) quando não há aula publicada para hoje;
  - “Em preparação” (neutro) quando o concurso não tem nenhuma aula;
  - “Encerrado” (aviso suave) quando o `status` do concurso for `encerrado`; a data sozinha não fecha o concurso. Se a data passou e o status continua ativo, mostrar “Prova realizada em [data]” e manter o concurso ativo; sinalizar a inconsistência para o suporte, sem inventar bloqueio.
- Nunca usar vermelho para “Encerrado”; é histórico, não erro.
- Linha encerrada continua clicável: o destino é modo consulta (seção 4.4), não bloqueio.
- Linha “Sem aula hoje” continua clicável: o destino é o estado vazio da seção 3.

### 2.3 Estados

- **Carregando:** duas linhas esqueleto de 88 px, sem spinner de tela inteira.
- **Erro:** “Não foi possível carregar seus concursos.” + “Tentar de novo” (48 px) + “Fechar”. Manter o concurso atual; não trocar por engano.
- **Nenhum vínculo:** “Nenhum concurso vinculado. Peça um convite a quem te indicou.” Sem CTA de cadastro.
- **2+ vínculos:** lista; sem campo de busca na primeira versão. Com 6+ concursos, adicionar “Buscar concurso” no topo, 48 px, sem mudar o resto.
- **Toque na linha atual:** fecha a folha, sem chamada de troca.
- **Toque em outra:** linha entra em “Abrindo…” e as demais ficam desabilitadas; ao concluir, fecha, vai para Hoje do destino e mostra toast “Agora em [nome]”. Se falhar, a folha continua aberta, a linha volta ao normal e aparece “Não foi possível trocar agora. Tente de novo.” Nada é alterado.

## 3. Concurso sem aula do dia

### 3.1 Na folha

A linha mostra o selo “Sem aula hoje” e a data da prova. Não esconder o concurso: a pessoa precisa saber que ele existe e que o silêncio é de conteúdo, não de vínculo.

### 3.2 Depois de trocar

Hoje do concurso destino, sem nenhum bloco ou aula do concurso anterior:

- Kicker “HOJE · [data]”.
- Título “Sem aula publicada para este concurso”.
- Texto “A próxima aula deste concurso ainda não foi publicada. Seu progresso e seus erros continuam salvos.”
- Se houver próxima data no cronograma: “Próxima aula: 02/12/2026”.
- Se não houver nenhuma: “Nenhuma aula publicada ainda.”
- Primário “Ver cronograma” (48 px).
- Secundário “Trocar de concurso” **somente com 2+ vínculos**; com 1, não existe.
- Nada de “Concluir o dia”, “Enviar check-in” ou “Iniciar simulado” quando não há conteúdo do dia.

### 3.3 Concurso em preparação

Se o concurso tem vínculo mas nenhuma aula publicada, o mesmo estado, com “Conteúdo em preparação” no lugar de “Sem aula publicada”. O seletor mostra “Em preparação”.

## 4. Regra de troca

### 4.1 Invariantes

1. Progresso, erros, simulados, aulas lidas e check-in são **da pessoa dentro do concurso**; nunca somar entre concursos.
2. Nenhuma leitura ou escrita sem `concurso` explícito. A API valida o vínculo; um cache ou uma aba antiga não pode gravar no concurso errado.
3. Toda chave local inclui o concurso antes da data e do bloco; o timer e as escolhas do simulado também são por concurso. Sem isso, a mesma data em dois concursos mistura progresso.
4. Trocar não apaga, não copia e não move dados. O concurso de origem fica exatamente como estava.
5. A troca é atômica do ponto de vista da tela: ou entra no destino com estado carregado, ou permanece na origem com erro. Nunca metade de cada.

### 4.2 Ao trocar

- Salvar/fechar a fila pendente do concurso atual antes de chamar a troca; se houver escrita pendente e a rede falhar, bloquear a troca com “Sem conexão. Suas respostas estão salvas; troque quando a conexão voltar.”
- Fechar aula, questão, simulado ou folha abertos; limpar a view e os caches de tela do concurso anterior.
- Carregar Hoje do destino com esqueleto; só então revelar. Não mostrar por um frame o conteúdo do concurso anterior.
- Atualizar o concurso ativo da pessoa e a preferência local; recarregar progresso, erros, simulados e aulas do destino.
- O mini-progresso do menu passa a mostrar o percentual do destino. O rótulo “Progresso” vira “Progresso do concurso” apenas com 2+; com 1, continua “Progresso”.
- Tema é do aparelho, não do concurso: não muda na troca.
- Voltar para o concurso anterior sempre cai em Hoje, não na tela que estava aberta; o progresso da aula e do simulado continua salvo.

### 4.3 Simulado aberto

Se houver simulado não encerrado no concurso atual:

- Não trocar direto. Abrir sheet de bloqueio: título “Simulado em andamento em [concurso]”; texto “O tempo continua correndo. Se você trocar, o simulado fica salvo e pode ser retomado depois.”; botões **Continuar o simulado** (primário, foco inicial) e **Sair e trocar** (secundário danger).
- “Sair e trocar” preserva respostas, marcações, questão atual e `ends_at` do simulado; a troca acontece; o simulado não é encerrado nem corrigido.
- Se o tempo vencer enquanto a pessoa estiver no outro concurso, ao voltar o simulado abre como “Tempo encerrado” e vai para o resultado; não aceita nova resposta.
- Com simulado já encerrado, não há bloqueio: resultado e correção ficam no histórico daquele concurso.

### 4.4 Concurso encerrado

- Linha com “Encerrado” e destino em modo consulta.
- Banner no topo de Hoje: “Concurso encerrado” + “Você pode consultar aulas, erros e resultados. Check-in e novos simulados estão desativados.”
- Manter leitura de aulas, caderno, desempenho e correções; esconder/desabilitar “Enviar check-in”, “Concluir o dia” e “Iniciar simulado”.
- Não apagar nem arquivar o progresso; o histórico continua acessível.

### 4.5 Vínculo removido ou sessão antiga

- Se o concurso ativo deixar de estar na lista, cair no primeiro vínculo restante e avisar “Este concurso não está mais vinculado à sua conta.”
- Se não restar nenhum, tela “Nenhum concurso vinculado” com instrução de convite; não criar vínculo automático.
- Outra aba: ao trocar, gravar a preferência e avisar as abas; a aba antiga deve recarregar o estado ou mostrar “O concurso mudou em outra aba. Recarregar.” Nunca continuar escrevendo no concurso antigo sem aviso.

## 5. Cadastro e convite

### 5.1 Quem entra por convite de um concurso

O convite já define o vínculo. A pessoa não escolhe concurso.

- Topo: “Convite para [nome do concurso]”.
- Cartão somente leitura: órgão, banca, “Prova 24/01/2027”, status. Sem select, sem lista, sem “Escolher outro”.
- Campos: e-mail, senha, repetir senha (os mesmos de hoje).
- Primário: **Criar conta e entrar**.
- Depois de criar: entra direto em Hoje daquele concurso, com 1 vínculo; nenhum seletor aparece.
- Se o e-mail já tem conta: “Você já tem conta. Entre para adicionar este concurso.” Botão **Entrar e adicionar concurso**; após o login, adiciona o vínculo, entra no concurso e o seletor passa a existir (2+).
- Se o e-mail já tem este concurso vinculado: “Você já estuda para este concurso.” Botão **Entrar**; não cria vínculo duplicado nem abre o seletor para uma lista de um item.
- Convite inválido/expirado: “Este convite não está mais disponível. Peça um novo link a quem te convidou.” Sem cadastro e sem escolha aleatória de concurso.
- Convite para concurso encerrado: permitir criar/entrar em modo consulta, com o mesmo aviso da seção 4.4.

### 5.2 Cadastro novo sem convite

Se o cadastro público existir, a escolha é **uma etapa de um toque**, depois das credenciais:

- Título “Escolha seu concurso”; subtítulo “Você pode mudar depois.”
- Cartões de 88 px, um por concurso aberto: nome, órgão, banca, data; rádio visual; seleção com borda `--brand` + check.
- Primário **Continuar**; sem nome completo, CPF, telefone ou formulário longo.
- Se houver um único concurso público, pular a etapa e vincular direto; a pessoa cai com 1 vínculo e não vê seletor.
- Se não houver concurso aberto: “Nenhum concurso aberto para cadastro agora.” + “Já tem um convite? Abra o link que você recebeu.”
- Depois de criar, se o convite/etapa resultou em 1 vínculo, não existe seletor em nenhum ponto; se resultou em 2+, ele aparece no menu.

## 6. Especificação visual

### 6.1 Medidas

- 390 px: menu de 264 px; bloco de concurso com 239 px internos; nome em até 2 linhas; folha ocupa 100% da largura e sobe do rodapé; raio 20 no topo; 88dvh máximo.
- 768 px: mesmo menu em gaveta; folha central de 560 px, raio 20, 88dvh máximo.
- Alvos: bloco do menu 64 px; linha da folha 88 px; “Fechar” 48; “Tentar de novo” 48; “Continuar” 48; check/chevron não são alvos separados.
- Sem scroll horizontal em nenhum dos dois. Nome, órgão e data quebram linha; não usar `nowrap` em nome nem em órgão.

### 6.2 Cores

Usar os tokens do tema (claro/escuro) já definidos no app; nenhuma cor fixa.

- Fundo do bloco/linha: `--surface-2` no menu, `--surface` na folha.
- Borda: `--line`; atual: `--brand` 2 px.
- Texto: `--ink` no nome; `--ink-2` em órgão, data, contagem.
- Ação “Trocar”: `--brand`.
- Selo “Atual”: texto na cor da marca sobre um fundo da marca a 12%; não usar verde, que significa “concluído”, nem o texto claro de botão sobre esse fundo.
- “Sem aula hoje”/“Em preparação”: `--surface-2` + `--ink-2`.
- “Encerrado”: `--warn` suave + `--warn-ink`.
- Foco: 3 px `--brand`, offset 2; visível nos dois temas.
- Estado atual não é só cor: check + `aria-current` + borda.

### 6.3 Textos exatos

| Onde | Texto |
|---|---|
| Menu | “CONCURSO” |
| Menu | “Trocar” |
| Folha | “Trocar de concurso” |
| Folha | “Seu progresso fica salvo em cada concurso.” |
| Folha | “Atual” |
| Folha | “Sem aula hoje” |
| Folha | “Em preparação” |
| Folha | “Encerrado” |
| Folha | “Fechar” |
| Vazio Hoje | “Sem aula publicada para este concurso” |
| Vazio Hoje | “A próxima aula deste concurso ainda não foi publicada. Seu progresso e seus erros continuam salvos.” |
| Vazio Hoje | “Ver cronograma” |
| Vazio Hoje | “Trocar de concurso” (só 2+) |
| Encerrado | “Concurso encerrado” |
| Encerrado | “Você pode consultar aulas, erros e resultados. Check-in e novos simulados estão desativados.” |
| Convite | “Convite para [nome]” |
| Convite | “Criar conta e entrar” |
| Convite existente | “Entrar e adicionar concurso” |
| Convite inválido | “Este convite não está mais disponível. Peça um novo link a quem te convidou.” |
| Cadastro | “Escolha seu concurso” |
| Cadastro | “Você pode mudar depois.” |
| Cadastro | “Continuar” |
| Bloqueio simulado | “Simulado em andamento em [nome]” |
| Bloqueio simulado | “O tempo continua correndo. Se você trocar, o simulado fica salvo e pode ser retomado depois.” |
| Bloqueio simulado | “Continuar o simulado” |
| Bloqueio simulado | “Sair e trocar” |
| Erro de troca | “Não foi possível trocar agora. Tente de novo.” |
| Offline | “Sem conexão. Suas respostas estão salvas; troque quando a conexão voltar.” |
| Toast | “Agora em [nome]” |
| Aba antiga | “O concurso mudou em outra aba. Recarregar.” |

### 6.4 Acessibilidade

- Folha com `role="dialog"`, `aria-labelledby` no título, foco preso, Esc fecha e devolve o foco ao bloco do menu.
- Linhas são botões; a atual tem `aria-current="true"`; o grupo tem “Concursos vinculados”.
- Estado “Atual” e “Encerrado” é texto, não só cor.
- O toast é `role="status"` e não rouba foco.
- Com teclado: Tab entra no bloco, Enter/Espaço abre, setas percorrem as linhas, Enter troca.
- Com leitor de tela: “Concurso ativo: [nome]. Trocar de concurso.”; na folha, “[nome], [órgão], prova em [data], atual”.

## 7. Critérios de aceite

1. **1 vínculo:** o menu não contém o bloco “CONCURSO” nem “Trocar”; não há espaço extra; Hoje, aula, simulado e caderno são idênticos aos de hoje. Testar também a busca por texto “Trocar de concurso” no DOM: zero ocorrências.
2. **1 vínculo após remoção:** ao remover o segundo vínculo, o seletor desaparece na mesma sessão, sem recarregar; o app fica no vínculo restante.
3. **2 vínculos:** o bloco aparece abaixo do brand, com nome, data e “Trocar”; alvo ≥48; em 390×667 o bloco e o rodapé cabem, e o nav rola se precisar.
4. **Folha:** lista com nome, órgão, banca, data, estado; atual com check; encerrado e sem aula com selos; “Fechar” 48.
5. **Troca A→B:** Hoje de B; percentual, erros, simulados e aulas são de B; recarregar mantém B; A permanece intacto.
6. **Mesma data nos dois:** bloco concluído em A não aparece concluído em B; chaves locais incluem o concurso; contagens separadas.
7. **Simulado aberto em A:** tentar trocar mostra o bloqueio; “Continuar” volta ao simulado; “Sair e trocar” preserva respostas, marcações e tempo; retomar A continua de onde parou.
8. **Tempo vencido:** se o prazo passar enquanto estiver em B, voltar a A mostra “Tempo encerrado” e o resultado, sem aceitar resposta.
9. **Concurso sem aula hoje:** linha com “Sem aula hoje”; Hoje mostra o estado vazio, sem bloco/aula de A; “Ver cronograma” funciona; “Trocar de concurso” só com 2+.
10. **Concurso encerrado:** linha com “Encerrado”; Hoje em modo consulta; check-in e novo simulado desabilitados; histórico acessível.
11. **Convite:** o concurso já vem escolhido, sem lista; após criar, entra direto nele e, com 1 vínculo, não vê seletor.
12. **Convite para quem já tem conta:** adiciona o vínculo, entra no concurso e o seletor passa a aparecer; não duplica vínculo.
13. **Convite inválido:** mensagem clara; não cria conta nem vincula a outro concurso.
14. **Cadastro sem convite:** uma única etapa de escolha, sem formulário longo; com um concurso público, a etapa é pulada; com um vínculo, nenhum seletor.
15. **Offline:** troca bloqueada com a mensagem; nenhuma escrita perdida; ao voltar a rede, a fila do concurso correto sobe.
16. **Falha de troca:** permanece no concurso atual, com erro; nenhum dado do destino aparece pela metade.
17. **Duas abas:** trocar em uma avisa a outra; a aba antiga não grava no concurso errado.
18. **390 e 768, claro e escuro:** sem scroll horizontal; nomes longos quebram; alvos 48; contraste AA; foco visível.
19. **Leitor de tela/teclado:** bloco, folha, atual, encerrado e retorno de foco funcionam; Esc fecha.
20. **QA da Mariana:** contagens de aulas, progresso, erros, simulados e check-in idênticas antes/depois; nenhum passo novo; nenhum texto de seletor.
21. **Escopo de API:** toda leitura/escrita leva o concurso; um slug sem vínculo retorna 403; nenhum total mistura concursos.
22. **Tema:** a troca de concurso não muda o tema; o seletor respeita claro/escuro e não usa cor fixa.

## 8. Fora de escopo desta fase

- Criar concurso pelo app.
- Editar ou remover vínculo pelo app (só suporte/convite).
- Busca de concursos públicos, ranking ou comparação entre concursos.
- Sincronizar tema por conta; tema continua por aparelho.
