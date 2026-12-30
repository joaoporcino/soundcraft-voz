---
nome: "Calendário de eventos"
resumo: "Contrato de ocorrências com início e fim, origem do evento atual e regras de transição entre ocorrência, pedido explícito e evento padrão."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["evento.md", "../acesso/gestao-acesso.md", "../../aplicacao/cadastro-instalacao.md", "../../aplicacao/executor-operacoes.md"]
---
## Situação atual

- Entregas: DOMINIO-CALENDARIO, INTERFACE-TUI
- Implementados o domínio, o adapter JSON, a CLI e a [TUI](../../interfaces/tui/especificacao.md#tui-04-equipes-e-eventos). A troca de evento entra no registro operacional. O pedido de voz pelo laço já usa a resolução única. O comando `voz escutar` inicia e encerra a sessão do serviço.

# Calendário de eventos

O calendário diz quando cada [evento](evento.md) vale. O evento é o modelo: nome, participantes, usos de equipamento, etapas e ACL. A ocorrência é uma data em que esse modelo vale. O mesmo evento tem várias ocorrências, e também pode ser usado sem ocorrência, por pedido explícito. Criar um evento não o torna atual.

Decisões do usuário de 23/12/2026 (PU-32, PU-40, PU-41, PU-43, PU-44 e PU-45, resolvidas; confirmado pelo usuário):

- no início da ocorrência o evento vira o atual sozinho, e no fim volta o evento padrão; a ocorrência também pode ser encerrada antes, por pedido;
- um evento sem data vira o atual só por pedido explícito (voz, CLI ou TUI) e termina no que vier primeiro: pedido de encerrar, encerramento do serviço (residente de voz, PU-44) ou limite automático por horas sem nenhum pedido, configurável em cada instalação, com padrão de 3 horas (PU-40);
- o pedido explícito (voz, CLI ou TUI) troca o evento atual durante a ocorrência, com origem `manual`. A seleção vale até o fim da ocorrência em curso ou até um pedido de encerrar, o que vier primeiro. No fim da ocorrência, volta o evento padrão, ou a próxima ocorrência se houver. O registro mostra a troca (PU-45);
- sem evento definido vale o [evento padrão](../acesso/gestao-acesso.md#evento-padrão-sem-evento-definido).

Os trechos marcados com uma PU aberta (PU-35, PU-37 e PU-42) dependem de decisão do usuário. A parte marcada é proposta, com as opções indicadas, e não está liberada para implementação. Os trechos marcados com uma PU resolvida trazem a regra decidida.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.ocorrencia_evento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/eventos/calendario.md",
  "campos": [
    {"nome": "id", "tipo": "texto", "restricoes": "obrigatorio; unico entre todas as ocorrencias da instalacao; estavel; Classificação: persistido; origem: informado na criacao."},
    {"nome": "evento", "tipo": "referencia a modelo.evento", "restricoes": "obrigatoria; evento existente; nao muda depois da criacao; Classificação: persistido, associação."},
    {"nome": "inicio", "tipo": "data e hora local", "restricoes": "obrigatorio; AAAA-MM-DDTHH:MM no fuso da instalacao; anterior a fim; Classificação: persistido; origem: informado por pessoa."},
    {"nome": "fim", "tipo": "data e hora local", "restricoes": "obrigatorio; mesmo formato; posterior a inicio; pode cair em outro dia; Classificação: persistido; origem: informado por pessoa."},
    {"nome": "vigenteDesde", "tipo": "instante UTC", "restricoes": "maior valor entre o instante de inicio e o da ultima gravacao de inicio; Classificação: persistido; origem: relogio."},
    {"nome": "encerradaEm", "tipo": "instante UTC ou ausente", "restricoes": "preenchido quando a ocorrencia em andamento e encerrada por pedido; ausente nos demais casos; Classificação: persistido; origem: relogio."},
    {"nome": "revisao", "tipo": "inteiro", "restricoes": "comeca em 1 e avanca em cada gravacao da ocorrencia; Classificação: persistido."}
  ],
  "referencias_entidades": ["modelo.evento"]
}
```

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.selecao_manual_evento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/eventos/calendario.md",
  "campos": [
    {"nome": "evento", "tipo": "referencia a modelo.evento", "restricoes": "obrigatoria; no maximo uma selecao manual por instalacao; Classificação: persistido."},
    {"nome": "selecionadoEm", "tipo": "instante UTC", "restricoes": "obrigatorio; instante do pedido de selecao; Classificação: persistido; origem: relogio."},
    {"nome": "ultimoPedidoEm", "tipo": "instante UTC", "restricoes": "obrigatorio; instante do ultimo pedido aceito durante a selecao; base do limite de inatividade; Classificação: persistido; origem: relogio."},
    {"nome": "ocorrencia", "tipo": "referencia a modelo.ocorrencia_evento ou ausente", "restricoes": "preenchido quando a selecao e feita durante uma ocorrencia de outro evento; a selecao termina com ela (PU-45); Classificação: persistido; origem: resolucao no pedido."}
  ],
  "referencias_entidades": ["modelo.evento"]
}
```

O evento atual não é gravado. Ele é calculado a partir da seleção manual, das ocorrências, do limite e do relógio, conforme [Resolução do evento atual](#resolução-do-evento-atual). A origem é `padrao`, `ocorrencia` ou `manual`.

## Invariantes

- `inicio` é anterior a `fim`. Iguais ou invertidos são recusados com `periodo_invalido`.
- A ocorrência vale no intervalo que inclui o início e exclui o fim. Uma pode começar no minuto em que outra termina.
- **Sobreposição (PU-43, resolvida):** a ocorrência cujo intervalo cruze o de outra não encerrada, do mesmo evento ou de outro, é recusada com `ocorrencia_sobreposta`, porque só há um evento atual.
- Há no máximo um evento atual e no máximo uma ocorrência em andamento.
- Uma ocorrência encerrada por pedido não volta a valer. Uma seleção manual descartada também não.
- Toda ocorrência e a seleção manual apontam para evento existente. Excluir o evento remove, na mesma escrita, as ocorrências dele e a seleção manual que o cite. A exclusão continua recusada quando há etapas.
- Criar, alterar ou remover ocorrência não muda o contador nem a encarnação da [revisão do evento](evento.md#token-de-revisão-durável).

## Revisão da origem do evento

O calendário JSON mantém uma revisão própria, independente da revisão do evento, para detectar alterações da seleção e das ocorrências. O token local da origem combina essa revisão com o último marco temporal de ocorrência ou expiração já atravessado. Assim, mesmo que uma ocorrência comece e termine entre duas verificações e o evento volte ao padrão, um retrato de entrada anterior não permanece válido. Marcos que não alteram a origem podem invalidar conservadoramente. Falha de leitura, horário inválido ou ausência de token válido recusam a autorização. Alterações da ACL, da origem de áudio e do cadastro têm revisões próprias e também precisam ser revalidadas.

A renovação de `ultimoPedidoEm` de uma seleção ainda vigente não altera por si só a origem nem incrementa essa revisão; a expiração efetiva é coberta pelos marcos temporais. Seleção, encerramento e mudanças de ocorrência continuam incrementando a revisão quando alteram o contexto.

O token é local e não substitui a resolução do evento: somente `origem: padrao` recuperada com sucesso permite usar a política de entrada do evento padrão. O residente usa essa revisão para invalidar o pedido quando a origem muda.

## Fuso horário e relógio

`inicio` e `fim` são o horário local da instalação, sem deslocamento no valor gravado. Os instantes do sistema (`vigenteDesde`, `encerradaEm`, `selecionadoEm`, `ultimoPedidoEm`) são UTC em ISO 8601 com `Z`. Um horário local inexistente por mudança de horário de verão é recusado com `horario_inexistente`. Um horário repetido vale na primeira vez.

O relógio entra por uma porta injetada na composição:

| Método | Contrato |
| --- | --- |
| `agora()` | instante atual em milissegundos desde a época |
| `fuso()` | identificador IANA do fuso da instalação |

Na produção, o adapter usa o relógio e o fuso do computador da instalação. Um fuso configurável no domínio de instalação fica fora deste recorte. Domínio e casos de uso não chamam `Date.now()` nem leem o fuso por conta própria. A resolução é uma função pura de dados lidos, instante e fuso: os testes fixam o relógio e avançam o valor, sem esperar o horário real. A correção das transições não depende de temporizador, porque cada uso calcula o evento atual no momento.

Se o relógio recuar, a resolução usa o horário informado. Uma ocorrência ainda não encerrada pode voltar a valer, e a inatividade não vence enquanto `agora` for anterior a `ultimoPedidoEm`. Ocorrência encerrada e seleção descartada continuam fora.

## Resolução do evento atual

1. `O` é a ocorrência sem `encerradaEm` com `inicio` menor ou igual a agora e `fim` posterior a agora.
2. `M` é a seleção manual gravada, se o limite de inatividade não venceu e, se foi feita durante uma ocorrência, ela ainda não terminou (PU-45).
3. Se alguma ocorrência passou a valer depois da seleção (`selecionadoEm` anterior a `vigenteDesde`, e `vigenteDesde` menor ou igual a agora), `M` é descartada e o registro mostra a troca (PU-41, resolvida).
4. Se resta `M`, a origem é `manual`. Senão, se há `O`, a origem é `ocorrencia`. Senão, `padrao`.

| Acontecimento | Efeito |
| --- | --- |
| Chega o início de uma ocorrência, sem seleção manual | Origem `ocorrencia`, sem pedido de ninguém. |
| Chega o fim da ocorrência | Origem `padrao`, salvo se outra ocorrência já estiver em curso. Uma seleção manual feita durante ela é descartada, mesmo antes do limite de inatividade (PU-45). |
| Pedido explícito de seleção (`evento_selecionar`) fora de ocorrência | Grava a seleção manual; origem `manual`. Repetir o mesmo evento renova `ultimoPedidoEm`. |
| Seleção do próprio evento da ocorrência em andamento | Responde `inalterado`; a origem segue `ocorrencia`, sem seleção manual. |
| Pedido explícito de seleção (`evento_selecionar`) durante uma ocorrência de outro evento | Grava a seleção manual; origem `manual`. Vale até o fim da ocorrência em curso ou até `evento_encerrar`, o que vier primeiro. O registro mostra a troca (PU-45, resolvida). |
| Começa uma ocorrência de outro evento com seleção manual ativa | A ocorrência assume; o registro mostra a troca (PU-41, resolvida). |
| Começa uma ocorrência do mesmo evento da seleção manual | Origem `ocorrencia`, com término no `fim` (PU-41, resolvida). |
| `evento_encerrar` | Descarta a seleção manual e encerra a ocorrência em andamento; origem `padrao`. |
| Encerramento do serviço | Descarta a seleção manual. A ocorrência segue pelo horário. |
| Limite de inatividade vencido | Descarta a seleção manual. Não afeta ocorrências. |
| Reinício no meio de uma ocorrência | A ocorrência volta a valer pelo horário, salvo se foi encerrada por pedido. |

A transição não altera a mesa, não aplica configurações nem confirma etapa (PU-13). Ela muda o contexto da ACL. Um pedido em andamento é reavaliado antes de cada efeito e pode passar a ser negado. A composição registra no [registro operacional](../analise/registro-operacional.md#troca-do-evento-atual) a troca percebida desde o último pedido, com evento e origem anteriores e novos. A presença do contexto `padrao` no histórico depende da PU-33.

### Precedência entre seleção manual e ocorrência (PU-41 e PU-45)

- **Ocorrência que começa com seleção manual ativa (resolvida).** Confirmado pelo usuário em 23/12/2026: a ocorrência marcada assume, o registro mostra a troca e a seleção não volta depois do fim.
- **Seleção de outro evento durante uma ocorrência (resolvida, PU-45).** Confirmado pelo usuário em 23/12/2026 ("Pode, o pedido vale"): o pedido explícito troca o evento atual, com origem `manual`, e a seleção vale até o fim da ocorrência em curso ou até um pedido de encerrar, o que vier primeiro. No fim, volta o evento padrão, ou a próxima ocorrência se houver. O registro mostra a troca. O fim da ocorrência encerra a seleção mesmo antes do limite de inatividade.

A resolução acima vale para os dois casos, com as decisões da PU-41 e da PU-45.

### Encerramento do serviço (PU-44)

"Serviço" é o residente de voz (PU-44, resolvida em 23/12/2026, confirmado pelo usuário). Fechar a CLI ou a TUI não encerra o evento: comandos avulsos da CLI e o terminal administrativo não encerram evento ao sair.

Ao iniciar, o serviço grava um marcador de sessão. Ao terminar normalmente, descarta a seleção manual e remove o marcador na mesma escrita. Se, ao iniciar, houver marcador da sessão anterior (queda ou desligamento), descarta a seleção manual antes de aceitar pedidos. O serviço que não chegou a escutar nenhuma entrada retira o marcador e conserva a seleção. A simulação por WAV é comando avulso e não abre sessão. Uma seleção feita pela CLI antes da primeira sessão do serviço permanece. Enquanto não houver serviço composto, a seleção manual termina só por pedido ou por inatividade.

## Limite de inatividade (PU-40)

A seleção manual vence quando `agora - ultimoPedidoEm` alcança N horas. A ocorrência não vence por inatividade. Uma seleção manual feita durante uma ocorrência também termina no fim dela, mesmo antes do limite (PU-45).

Conta como pedido uma solicitação de uma pessoa, por voz, CLI ou TUI, que a identidade e a ACL aceitaram. Fala não endereçada, transcrição descartada, recusa de acesso e atualização automática de tela não contam. A marca é gravada pelo despacho do pedido, depois de resolver o evento atual: um pedido que chega depois do prazo é avaliado no evento padrão e não revive a seleção. Falha ao gravar a marca é registrada, sem negar o pedido.

Confirmado pelo usuário em 23/12/2026 ("Não renovar"): a consulta que a TUI dispara ao abrir uma tela ou voltar a ela é só leitura e não grava a marca. Proposta de interpretação, ainda sem confirmação: recarregar a tela segue a mesma regra. Contam as ações que o operador dispara de propósito, como criar, alterar, remover, selecionar, encerrar e definir. A TUI declara o carregamento à porta, fora dos parâmetros; a declaração apenas dispensa a marca, sem mudar identidade, ACL ou execução. Sem renovação, `expiraEm` reflete a marca já gravada. A CLI e a voz não usam essa declaração. As consultas estão na [especificação da TUI](../../interfaces/tui/especificacao.md#carregamento-de-tela).

Resolvida em 23/12/2026, confirmado pelo usuário (PU-40):

- o valor é o parâmetro `limiteInatividadeEventoSemData` do domínio de instalação, inteiro em horas, a partir de 1, configurável em cada instalação;
- o valor padrão, para quem não configurar, é de 3 horas;
- a sobrescrita do valor por um modelo de evento não foi decidida; fica fora do escopo inicial;
- a edição usa `instalacao_limite_evento_consultar` e `instalacao_limite_evento_definir` (`horas`, `revisao`), pelo operador na CLI, na TUI e na voz.

A implementação recebe o limite resolvido por uma porta e não fixa número no código; sem parâmetro gravado, vale o padrão de 3 horas.

## Operações de catálogo

As operações entram no catálogo comum, com o mesmo ID e contrato na CLI, na TUI e na voz, pelo [executor de operações autorizadas](../../aplicacao/executor-operacoes.md). `evento_selecionar` e `evento_atual` já existem e mudam de comportamento.

| ID | CLI | Parâmetros | Sucesso | Recusas |
| --- | --- | --- | --- | --- |
| `evento_ocorrencia_criar` | `evento ocorrencia criar` | `evento`, `id`, `inicio`, `fim` | `ocorrencia_criada`, com a ocorrência | `evento_nao_encontrado`, `ocorrencia_ja_existe`, `data_invalida`, `horario_inexistente`, `periodo_invalido`, `ocorrencia_no_passado`, `ocorrencia_sobreposta` (PU-43) |
| `evento_ocorrencia_alterar` | `evento ocorrencia alterar` | `id`, `revisao`; `inicio` e `fim`, ao menos um | `ocorrencia_alterada` ou `inalterada` | `ocorrencia_nao_encontrada`, `conflito_revisao`, `ocorrencia_encerrada`, `ocorrencia_em_andamento`, `data_invalida`, `horario_inexistente`, `periodo_invalido`, `ocorrencia_no_passado`, `ocorrencia_sobreposta` (PU-43) |
| `evento_ocorrencia_remover` | `evento ocorrencia remover` | `id`, `revisao` | `ocorrencia_removida` | `ocorrencia_nao_encontrada`, `conflito_revisao`, `ocorrencia_em_andamento` |
| `evento_ocorrencia_listar` | `evento ocorrencia listar` | `de`, `ate` (datas `AAAA-MM-DD`); `evento` opcional | `lido`, com `ocorrencias` | `data_invalida`, `periodo_invalido`, `evento_nao_encontrado` |
| `evento_encerrar` | `evento encerrar` | `evento` opcional, o que se espera encerrar | `evento_encerrado`, com o evento e a origem anteriores; `inalterado` se já é `padrao` | `evento_divergente` |
| `evento_atual` | `evento atual` | nenhum | `recuperado`, conforme abaixo | `referencia_invalida`, `falha_leitura` |
| `evento_selecionar` | `evento selecionar` | `id` | `evento_selecionado` ou `inalterado` | `evento_nao_encontrado` |

Regras de escrita:

- Criar aceita início no passado se o fim é futuro, e a ocorrência passa a valer na hora. Fim no passado é recusado.
- Numa ocorrência em andamento só `fim` muda, para um horário posterior a agora. Para terminar na hora, usar `evento_encerrar`. Mudar `inicio` é recusado com `ocorrencia_em_andamento`, assim como remover.
- Uma ocorrência que já terminou ou foi encerrada não é alterada (`ocorrencia_encerrada`), mas pode ser removida.
- Toda escrita do calendário ou da seleção resolve antes o estado vigente e, na mesma gravação, apaga a seleção manual vencida ou substituída. Assim, remover uma ocorrência ou aumentar o limite não a traz de volta.
- A lista traz as ocorrências que cruzam o período, com os dois dias inteiros, ordenadas por `inicio` e `id`, cada uma com a situação `futura`, `em_andamento` ou `encerrada`.
- Recusa ou falha de gravação não altera o documento.

`evento_atual` devolve `origem` e, fora do padrão, `evento` (`id`, `nome`, `participantes`, `usosEquipamento`):

| `origem` | Campos adicionais |
| --- | --- |
| `padrao` | nenhum |
| `ocorrencia` | `ocorrencia` (`id`, `inicio`, `fim`) |
| `manual` | `selecionadoEm` e, com limite definido, `expiraEm` |

A consulta não grava evento, ocorrência nem seleção. A marca do pedido, quando houver seleção manual, é do despacho.

### Autorização

| Interface | Regra |
| --- | --- |
| CLI e TUI | Terminal local, como nas demais operações de gestão. |
| Voz | ACL: permissão `gestao_<id>` no escopo `{cadastro: evento}`, no contexto do evento atual ou do padrão. |

Pelos [perfis iniciais](../acesso/gestao-acesso.md#perfis-iniciais-pu-05), o grupo `evento` cabe ao dirigente e ao administrador. Eventos cuja ACL foi semeada antes destas operações não recebem as permissões sozinhos: a implementação precisa de um passo explícito de atualização das concessões. Sem resposta audível, as consultas não são expostas à voz.

- **Encerrar (PU-37):** proposta: `evento_encerrar` é sempre exposta à voz, à CLI e à TUI, a quem tem o perfil de operador no evento. Se um evento entra pelo calendário sem operador de mesa, ninguém o encerra por voz; restam o fim da ocorrência e a CLI ou TUI. As opções de proteção seguem na PU-37.
- **Agendar muda acessos (PU-35):** criar ou alterar ocorrência troca, no horário, o contexto da ACL de todas as entradas. A trava `escalada_recusada`, se confirmada, precisa cobrir essas operações.

## Persistência

O [adapter JSON](../../aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json) guarda, na extensão de cadastros locais, `ocorrencias` (lista), `selecaoEvento` (objeto ou nulo) o marcador da sessão do serviço e `trocasEvento` (estado observado e [trocas pendentes de registro](../analise/registro-operacional.md#entrega-sem-duplicata)). Os campos são opcionais na leitura: ausência equivale a vazio. As escritas usam a mesma trava e a substituição atômica do documento, e a primeira escrita não cria dados além dos pedidos.

O campo `ultimoEvento` de um documento anterior não é convertido em seleção manual, porque não há instante de seleção nem de último pedido. Depois da implementação, esse documento resolve como `padrao` até um novo pedido de seleção, e a primeira escrita do calendário grava `ultimoEvento` como nulo.

A migração para SQLite só acontece com todos os domínios implementados (decisão do usuário de 23/12/2026). O calendário é implementado primeiro sobre o JSON e entra no inventário da migração: ocorrências, seleção manual, marcador de sessão e, se confirmado, o limite. O adapter SQLite experimental, que a aplicação não compõe, não muda nesta entrega.

## Impacto no que existe

- **PERSIST-EVENTOS:** a [recuperação do último evento selecionado](evento.md#recuperação-do-último-evento-selecionado) deixa de ser a fonte do evento atual. A seleção manual sobrevive ao reinício de um comando avulso, mas não ao encerramento do serviço, à inatividade, a uma ocorrência que assume (PU-41) ou a `evento_encerrar`.
- **`evento atual`:** sem evento definido passa de `selecao_necessaria` com código 1 para `recuperado`, `origem: padrao`, com código 0. O motivo `sem_selecao` deixa de existir. É mudança incompatível para quem lê a saída. `falha_leitura` e `referencia_invalida` continuam com código 1 e não caem no padrão.
- **Consumidores da seleção:** ACL, voz, registro, CLI e TUI usam a mesma resolução. Nenhum lê `ultimoEvento` diretamente. A administração da ACL em `padrao` continua recusada, como hoje sem seleção.
- **Evento padrão:** o gatilho passa a ser a origem `padrao`, obtida de uma leitura bem-sucedida.

## Fora de escopo e limitações

- Recorrência ("todo domingo às 18h"): cada ocorrência é cadastrada.
- Participantes, equipamentos, etapas e ACL pertencem ao evento e valem para todas as ocorrências. Uma equipe por data depende da PU-42: (A) uma equipe opcional no evento, recomendação registrada; (B) equipe na ocorrência.
- Sincronização com calendários externos, avisos antes do fim e aplicação de configurações na mesa na troca de evento.
- Dois processos resolvem o mesmo estado com o mesmo relógio, mas um pedido pode cruzar uma transição; a reavaliação antes do efeito trata o caso, sem atomicidade com a mesa.

## Exemplos

Instalação em `America/Sao_Paulo`, evento `culto-domingo`, ocorrência de `2026-12-27T18:00` a `2026-12-27T20:00`.

| Situação | Resultado |
| --- | --- |
| Consulta às 17:59 | `padrao` |
| Consulta às 18:00, sem pedido de seleção | `ocorrencia`, `culto-domingo` |
| Encerrar às 19:30 e consultar às 19:31, mesmo após reiniciar | `padrao` |
| Consulta às 20:00, sem encerramento | `padrao` |
| Criar `ensaio` de 19:00 a 21:00 no mesmo dia | `ocorrencia_sobreposta` (PU-43, resolvida) |
| Criar ocorrência com início 20:00 e fim 20:00 | `periodo_invalido` |
| Selecionar `ensaio` numa terça e ficar 3 horas sem pedido | `padrao` (padrão da PU-40, configurável) |

## Critérios de aceite

Cada critério é comprovado por teste com relógio injetado, sem espera real.

| ID | Critério |
| --- | --- |
| CAL-01 | Criar, listar, alterar e remover ocorrência pelo executável sobre o JSON e reler em novo processo. |
| CAL-02 | Período inválido, evento ausente, ID repetido, data ou horário inexistente, fim no passado e revisão vencida são recusados sem alterar o arquivo. |
| CAL-03 | Duas ocorrências adjacentes são aceitas; a sobreposição é recusada (PU-43, resolvida). |
| CAL-04 | Um minuto antes do início a origem é `padrao`, no início é `ocorrencia` e no fim é `padrao`, inclusive atravessando a meia-noite e com fuso diferente do da máquina de teste. |
| CAL-05 | Reiniciar no meio da ocorrência recupera o mesmo evento; reiniciar depois de encerrá-la mantém `padrao`. |
| CAL-06 | Criar evento não muda o evento atual; `evento_selecionar` muda para `manual`. |
| CAL-07 | `evento_encerrar` leva a `padrao` a partir de `manual` e de `ocorrencia`, e a ocorrência não volta. |
| CAL-08 | A seleção manual vence no limite, um pedido aceito a renova, uma recusa não a renova e um pedido atrasado não a revive. |
| CAL-09 | O serviço (residente de voz) encerrado ou interrompido descarta a seleção manual; um comando avulso ou a CLI e a TUI não descartam (PU-44, resolvida). |
| CAL-10 | Ocorrência que começa com seleção manual ativa assume e registra a troca (PU-41, resolvida). Seleção manual durante uma ocorrência troca o evento, vale até o fim dela, registra a troca e termina no fim mesmo antes do limite (PU-45, resolvida). |
| CAL-11 | Na troca de origem, a ACL usada é a do novo contexto; um pedido pendente é reavaliado e negado sem chamada à mesa. |
| CAL-12 | Falha de leitura e referência inválida negam o pedido e não aplicam o evento padrão. |
| CAL-13 | Voz sem a permissão é recusada sem escrita; CLI e TUI agem como terminal local; as três usam o mesmo registro de operação. |
| CAL-14 | Documento anterior, com `ultimoEvento` e sem os campos novos, é lido sem erro, resolve como `padrao` e não é alterado pela consulta. |
| CAL-15 | Nenhuma transição envia comando à mesa. |
| CAL-16 | Abrir, voltar ou recarregar telas da TUI não grava a marca nem impede o vencimento; uma ação do operador a grava; a declaração de carregamento não muda o resultado nem a ACL. |
