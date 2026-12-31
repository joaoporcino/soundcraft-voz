---
nome: "Executor de operações autorizadas"
resumo: "Contrato proposto para aplicar autorização e coordenar operações expostas em qualquer interface."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../dominio/acesso/gestao-acesso.md", "../dominio/acesso/permissao.md", "../dominio/acesso/regra-acesso.md", "../../arquitetura.md"]
---
## Situação atual

- Entregas: EXECUTOR-MUTE-ENVIO, HARNESS-FILA, MESA-MUTE-CONTRIBUICOES, SOUNDCRAFT-PROCESSAMENTOS, SOUNDCRAFT-CONTROLES, SOUNDCRAFT-PORTA-OPERACOES, SOUNDCRAFT-CONTROLES-MESA

# Executor de operações autorizadas

## Experimento isolado: mute de um envio

Para testar a composição, `executarMuteEnvio` recebe um contexto de ator fornecido pelo chamador confiável, um alvo com mesa, canal e saída, booleano de mute, sinal de cancelamento opcional e duas dependências injetadas: avaliador e mesa de teste. O avaliador é chamado com ator, operação fixa `mute_envio` e alvo, e somente `true` concede acesso. Ele é consultado antes de ler a mesa e novamente antes da tentativa de alteração; erro, ausência ou outra resposta recusam a operação. Este experimento não autentica o ator, não implementa perfis ou ACL persistente e não deve ser exposto por nenhuma interface.

A mesa simulada recebe um alvo explícito e fornece um retrato com capacidade booleana e revisão opaca não vazia; falta de alvo, capacidade diferente de `true` ou revisão ausente impedem escrita. Após criar intenção local, a escrita simulada compara a revisão do retrato com a revisão corrente de maneira atômica no simulador; alteração concorrente gera conflito. Cancelamento é observado antes de leitura e antes de escrita. Resultados distinguem `aplicado_simulado`, `negado`, `invalido`, `indisponivel`, `conflito`, `cancelado` e `resultado_desconhecido`; erro ocorrido ao invocar a escrita é desconhecido, pois pode ter ocorrido efeito. Não usar esse último resultado como prova de aplicação ou falha. Nenhuma confirmação de usuário adicional é requerida.

Os duplos de teste não comprovam capacidade, estado ou efeito físico, nem o contrato final da porta. Comparação e escrita atômicas existem apenas no simulador; não se presume essa propriedade para a mesa física. Uma revogação após a última avaliação pode ocorrer antes da escrita, e cancelamento após envio não garante interrupção. Identidade confiável, associação dos alvos, capacidades, revisions, tempos e proteção de corridas reais continuam pendentes. Esta implementação não é o executor geral nem uma API autorizada.

O experimento está em [executar-mute-envio.js](../../../src/aplicacao/operacoes/executar-mute-envio.js), com [testes](../../../test/aplicacao/executar-mute-envio.test.js). São necessárias revisão de segurança e especificação adicional antes de uso em interface ou integração real.

### Teste incremental de resposta até mesa simulada

Removido em 2026-12-23 por decisão do usuário (protótipo usado só por testes). O experimento que levava uma proposta de `mute_envio` até a mesa simulada não tem mais código nem teste; o caminho comum é o [preflight e a fila do harness](../harness-interpretacao.md).

### Operações de mesa de M2 pela CLI (simulado)

`executarOperacaoMesa` recebe os [pedidos de mute por contribuição](mesa/mute-contribuicoes.md) e os ajustes de nível publicados na CLI. No mute, a permissão é escolhida pelo destino. No ajuste de nível, o canal ainda usa a saída fixa `principal` no modelo de envio como decisão provisória, com permissão `nivel_canal_mesa` e alvo `{mesa, canal}`. Nível de envio consulta `nivel_envio_mesa` com a saída explícita.

O ator vem do contexto confiável da composição, nunca dos argumentos. O [terminal local](../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador) não passa pela ACL de perfis; o que segue vale para a pessoa que fala. A composição resolve o contexto da ACL como o último evento registrado e os papéis do operador como os papéis dele nesse evento. Cada invocação cria um acesso próprio: a primeira consulta fixa a revisão da ACL persistida e as seguintes só valem se ela não mudou; mudança no meio da operação nega o efeito. Sem operador, mesa ou ACL compostos, a operação é recusada sem efeito. A [fila do harness](../harness-interpretacao.md#fila-com-o-executor-de-operações) despacha os mesmos registros, com a mesma composição. Resultados e códigos de saída seguem a [especificação da CLI](../interfaces/cli/especificacao.md): `aplicado_simulado` conclui com 0; qualquer outro resultado conclui com 1.

No evento padrão, a composição confiável também pode entregar um ator tipado de entrada de áudio. Sua presença não concede acesso: a fábrica da ACL precisa validar a via e a política configurada e revalidar o retrato para cada efeito. A origem não vem dos argumentos da operação nem do modelo; sem essas portas, o efeito é recusado.

A CLI e o terminal compõem a [porta de nível e mute](../integracoes/adapters/soundcraft-ui.md#porta-das-operações-de-nível-e-mute) sobre a mesa simulada em loopback; a voz e o harness recebem a porta pela própria composição. O mute e o nível reais dependem de capacidade e escala da Ui24R (PU-01, PU-12). A corrida entre a última verificação de revisão e o efeito na mesa continua aberta. Código: [catálogo](../../../src/aplicacao/operacoes/catalogo-operacoes-mesa.js), [executor](../../../src/aplicacao/operacoes/executor-operacoes-mesa.js), [composição](../../../src/aplicacao/operacoes/acesso-operacoes-mesa.js) e [fábrica de acesso](../../../src/aplicacao/operacoes/acesso-local-persistido.js).

Componente de aplicação que envolve operações expostas por CMD, API, MCP, interface gráfica, voz ou ferramentas de LLM. Ele coordena autorização e despacho; entidades e casos de uso preservam suas regras próprias. Os campos abaixo representam **dependências conceituais do componente**, não dados de uma entidade ou tabela SQLite.

**Decisão atual:** não solicitar confirmação adicional para executar comandos. Solicitações completas e entendidas seguem diretamente para validação, autorização e despacho; dúvidas ou parâmetros ausentes não produzem efeito e a interação de esclarecimento fica para evolução futura. As estruturas de confirmação abaixo são preservadas como histórico documental e não integram o fluxo futuro. O serviço atualmente implementado tem proteções próprias, que não foram alteradas por esta decisão.

**Escopo por topologia observada.** Além da ACL, o alvo só é aceito quando a observação da mesa traz `topologia.estado = resolvida`. Sem topologia resolvida (`topologia_indisponivel`, ou o motivo que a porta informar, como `mesa_fora_da_simulacao` e `conexao_mesa_indisponivel`), com vínculo estéreo (`vinculo_estereo`) ou, em envio, com o AUX em modo matriz (`aux_em_modo_matriz`), a operação conclui com `escopo_negado` e código 1, sem aplicar. Na mesa simulada a topologia é injetada; a CLI e o terminal observam a mesa simulada pela [porta de nível e mute](../integracoes/adapters/soundcraft-ui.md#porta-das-operações-de-nível-e-mute), e a observação da mesa real depende de PU-10.

Na escuta da mesa cadastrada, a observação com `escrita: "capacidade_nao_confirmada"` informa o estado do alvo, mas impede executar o ajuste. Depois de validar a topologia, o executor devolve `escopo_negado` com esse motivo sem chamar a aplicação de nível ou mute. A ausência do campo mantém o contrato das portas simuladas.

### Master fora das operações de envio

Só a concessão de canal alcança a principal (master). `mute_envio_mesa` e `nivel_envio_mesa` com `saida: principal` retornam `{ estado: "negado", motivo: "master_fora_do_envio" }` antes de consultar a ACL ou a mesa, mesmo que exista concessão de envio sobre essa saída. A principal é operada por `mute_canal_mesa`, `nivel_canal_mesa` e `mute_contribuicoes_mesa`, que avaliam a permissão de canal por destino.

### Operações genéricas por destino

`ajustar_nivel`, `definir_mute` e `desfazer_ajuste` seguem o [contrato de execução do harness](../harness-interpretacao.md#execução-das-operações-genéricas). O executor escolhe a permissão de envio para AUX e a de canal para `principal`.

A consulta `consultar_nivel`, com permissões próprias e o mesmo alvo, está em [leitura da mesa por voz](leitura-mesa-voz.md#consulta-de-nível-e-mute).

### O que encerra o desfazer

A regra vale igual para nível, mute, processamentos e controles, por qualquer operação do catálogo. Cada operador tem um só ajuste a desfazer.

- **Um pedido que não emitiu nada não muda o que `desfazer_ajuste` desfaz.** É o caso do valor igual ao atual, inclusive quando o nível ou o mute respondem `aplicado_simulado` sem escrever, e de toda recusa anterior à emissão: `invalido`, `negado`, `escopo_negado`, `indisponivel`, `cancelado` e `conflito`.
- Um ajuste emitido e confirmado substitui o desfazer anterior. Quando não admite volta (snapshot, cue, soundcheck, modo matriz, transporte, ou anterior que não pode ser pedido de volta), ele o encerra. O phantom ligado ou desligado por voz também o encerra.
- `resultado_desconhecido` encerra o desfazer anterior e não oferece outro.

### Autorização do mute por destino

O executor normaliza o pedido, autoriza a leitura e solicita ao caso a preparação da intenção com a revisão observada. Uma nova consulta de acesso antecede a aplicação. Recusa ou cancelamento nessa etapa devolve o resultado do executor e preserva o estado da mesa. O caso seleciona o efeito técnico a partir do [contrato da porta de mute](mesa/mute-contribuicoes.md#fronteira-da-porta-de-mute).

### Processamentos de canal

Gate, compressor, de-esser e equalizador, com passa-altas (corte de graves) e passa-baixas (corte de agudos), de um **canal de entrada** são operações do catálogo comum, expostas na CLI, na [tela Mesa do terminal](../interfaces/tui/especificacao.md#tui-06-mesa) e, os quatro ajustes, no harness para a [voz](../harness-interpretacao.md#processamentos-de-canal-por-voz). A consulta não é exposta ao harness. Barramentos, master e os demais canais ficam fora deste recorte.

| Operação e permissão | Campos do pedido |
| --- | --- |
| `processamentos_canal_mesa` | nenhum: consulta os quatro processamentos |
| `gate_canal_mesa` | `bypass`, `limiar-db`, `ataque-ms`, `retencao-ms`, `liberacao-ms`, `atenuacao-db` |
| `compressor_canal_mesa` | `bypass`, `joelho-suave`, `limiar-db`, `razao`, `ataque-ms`, `liberacao-ms`, `ganho-db` |
| `deesser_canal_mesa` | `ativo`, `frequencia-hz`, `limiar-db`, `razao` |
| `eq_canal_mesa` | `bypass`, `hpf-frequencia-hz`, `hpf-inclinacao-db`, `lpf-frequencia-hz`, `lpf-inclinacao-db` e, nas bandas 1 a 4, `bandaN-frequencia-hz`, `bandaN-q`, `bandaN-ganho-db` |

Todo pedido leva `mesa` e `canal` (`canal-1` a `canal-24`). O ajuste exige ao menos um campo de um único processamento, com valor absoluto na unidade do nome. Unidade, faixa e passo vêm do [adapter](../integracoes/adapters/soundcraft-ui.md#porta-de-processamento-do-canal), junto com a leitura. O passo é a resolução aceita pelo sistema, e não uma quantização medida na mesa.

**Autorização.** Cada operação tem permissão própria, com alvo `{mesa, canal}`. Nos [perfis iniciais](../dominio/acesso/gestao-acesso.md#perfis-iniciais-pu-05), só o operador de mesa as recebe. O executor consulta a ACL antes da leitura e de novo imediatamente antes da escrita.

**Vínculo estéreo.** Vínculo desconhecido (índice ausente ou inválido, ou par sem reciprocidade) recusa com `escopo_negado` e `vinculo_desconhecido`, sem escrever. Com vínculo conhecido, o pedido vale para os dois canais: a permissão é exigida em ambos, a leitura, a comparação de revisão e a confirmação abrangem os dois, e o resultado lista `canais`. Diferente do nível e do mute, o par vinculado não é recusado, porque o fork escreve nos dois lados.

**Efeito.** Todos os campos são conferidos antes da primeira escrita. Mudança do processamento ou do vínculo entre a leitura e o efeito é `conflito`. Se todos os lados já têm os valores pedidos, o resultado é `sem_alteracao`, sem escrita. `aplicado_simulado` exige que a mesa repasse cada valor emitido a uma conexão que só lê. Sem esse repasse no prazo, o resultado é `resultado_desconhecido`, sem reenvio. Vários campos são emitidos em sequência, sem transação: em resultado desconhecido, parte deles pode ter sido aplicada.

**Resultados.** `consultado`, `aplicado_simulado` e `sem_alteracao` concluem com 0. `invalido` (`sem_campos`, `campo_sem_mapeamento`, `valor_invalido`, `fora_da_faixa`, `fora_do_passo`), `negado`, `escopo_negado`, `indisponivel`, `conflito`, `cancelado` e `resultado_desconhecido` concluem com 1.

**Desfazer.** `desfazer_ajuste` alcança o último ajuste de processamento do operador na mesma sessão do processo, com a mesma permissão, revisão e confirmação. Só há desfazer quando cada campo alterado tinha o mesmo valor nos lados afetados e esse valor pode ser pedido de volta; razão infinita não pode. `-infinito` volta como o mínimo da faixa. O valor volta com o passo da leitura. Sem a porta de processamentos composta, o resultado é `mesa_indisponivel` e nada é escrito; a fila do harness só a tem quando a composição a entrega, e só então registra os ajustes.

**Composição.** A [montagem](../../../src/composicao/processamentos.js) só abre mesa cadastrada em loopback (`127.0.0.1:porta`), ou seja, a simulada. Outro endereço resulta em `indisponivel` com `mesa_fora_da_simulacao`. Casos de uso: [consultar](casos/mesa/consultar-processamentos.md) e [ajustar](casos/mesa/ajustar-processamento.md).

### Controles de canal, envio, efeito e grupo de mute

Operações do catálogo comum sobre métodos do fork, expostas na CLI e na [tela Mesa](../interfaces/tui/especificacao.md#tui-06-mesa). Os ajustes vão também ao harness e à [voz pelo laço](../harness-interpretacao.md#controles-por-voz); as consultas não. Cada operação é uma permissão própria, e cada tipo de alvo tem uma consulta. Canal é `canal-1` a `canal-24`, saída é `aux-1` a `aux-10` e efeito é `fx-1` a `fx-4`.

| Operação e permissão | Comando | Alvo | Campos do pedido |
| --- | --- | --- | --- |
| `controles_canal_mesa` | `mesa canal controles` | mesa, canal | nenhum: consulta |
| `pan_canal_mesa` | `mesa canal pan` | mesa, canal | `posicao` |
| `ganho_canal_mesa` | `mesa canal ganho` | mesa, canal | `ganho-db` |
| `phantom_canal_mesa` | `mesa canal phantom` | mesa, canal | `ligado` |
| `solo_canal_mesa` | `mesa canal solo` | mesa, canal | `solo` |
| `delay_canal_mesa` | `mesa canal delay` | mesa, canal | `atraso-ms` |
| `inversao_canal_mesa` | `mesa canal inversao` | mesa, canal | `invertido` |
| `controles_envio_mesa` | `mesa envio controles` | mesa, canal, saida | nenhum: consulta |
| `pan_envio_mesa` | `mesa envio pan` | mesa, canal, saida | `posicao` |
| `prepos_envio_mesa` | `mesa envio pre-pos` | mesa, canal, saida | `pos`: `true` é pós-fader, `false` é pré-fader |
| `controles_envio_fx_mesa` | `mesa envio-fx controles` | mesa, canal, efeito | nenhum: consulta |
| `nivel_envio_fx_mesa` | `mesa envio-fx nivel` | mesa, canal, efeito | `nivel-db` |
| `mute_envio_fx_mesa` | `mesa envio-fx mute` | mesa, canal, efeito | `mute` |
| `prepos_envio_fx_mesa` | `mesa envio-fx pre-pos` | mesa, canal, efeito | `pos` |
| `controles_fx_mesa` | `mesa efeito controles` | mesa, efeito | nenhum: consulta; devolve `algoritmo` |
| `nivel_retorno_fx_mesa` | `mesa efeito nivel` | mesa, efeito | `nivel-db` |
| `mute_retorno_fx_mesa` | `mesa efeito mute` | mesa, efeito | `mute` |
| `parametros_fx_mesa` | `mesa efeito parametro` | mesa, efeito | `algoritmo` (`reverb`, `delay`, `chorus` ou `room`) e `parametro1` a `parametro6` |
| `bpm_fx_mesa` | `mesa efeito bpm` | mesa, efeito | `bpm` |
| `controles_grupo_mute_mesa` | `mesa grupo-mute controles` | mesa | nenhum: consulta os oito agrupamentos |
| `grupo_mute_mesa` | `mesa grupo-mute definir` | mesa, grupo | `mute` |

| Campo | Faixa | Passo |
| --- | --- | --- |
| `posicao` | -100 (esquerda) a 100 (direita) | 0,2: o fork envia o pan com três casas |
| `nivel-db` | -90 a 10 dB; o silêncio é lido como `-infinito` e não pode ser pedido | 0,1 |
| `parametro1` a `parametro6` | 0 a 1, linear | 0,001 |
| `bpm` | 20 a 400 | 1 |
| `ganho-db` | -6 a 57 dB | 0,1 |
| `atraso-ms` | 0 a 250 ms | 0,1 |

**Entrada física e phantom.** Ganho e phantom são do pré-amplificador, e não do canal digital. A entrada é a que o patch da mesa liga ao canal (`hw.0` a `hw.19`); outra origem recusa com `sem_entrada_fisica`, e patch incompleto, com `roteamento_desconhecido`. A escrita alcança **todo canal ligado à mesma entrada**: a ACL é exigida em cada um e o resultado os lista em `afetados`. `phantom` liga ou desliga os 48 V com valor explícito, sem alternância: pode produzir estalo nas saídas e danificar equipamento não preparado. O desfazer de um phantom volta a aplicá-lo ou retirá-lo, pelo mesmo caminho e com a mesma permissão.

**Processador de efeito.** O retorno, os parâmetros e o BPM valem para todos os canais que usam o efeito. O pedido de parâmetro leva o `algoritmo` esperado e é recusado com `algoritmo_divergente` quando a mesa mostra outro, ou `algoritmo_desconhecido` quando não mostra nenhum dos quatro. O fork não diz o que cada parâmetro significa em cada algoritmo, e por isso o valor é o número linear, sem unidade. O BPM só é aceito com `delay` observado; nos demais, `algoritmo_sem_bpm`. O algoritmo não é trocado por nenhuma operação.

**Grupos de mute.** `grupo` é `1` a `6`, `todos` (MUTE ALL) ou `efeitos` (MUTE FX). `todos` com `mute` verdadeiro silencia a mesa inteira, e `efeitos`, todos os efeitos: o valor é sempre explícito, sem alternância. A operação só aciona; os membros de cada grupo são os configurados na mesa e não são lidos nem alterados, e por isso a ACL não se desdobra por membro. Só o bit do grupo pedido muda. Mudança em qualquer grupo entre a leitura e o efeito é `conflito`.

**Fluxo.** Como nos [processamentos](#processamentos-de-canal): ler, conferir faixa e passo sem arredondar o pedido, autorizar tudo o que a escrita alcança, escrever uma vez e confirmar pela conexão que só lê. Mudança no que a leitura usou é `conflito`. Todos os locais já no valor pedido dão `sem_alteracao`. Sem confirmação o resultado é `resultado_desconhecido`, sem reenvio. A consulta devolve `consultado` com `controles`, `limites` e `indisponiveis` (controle e motivo), do alvo pedido.

**Autorização e alcance.** A ACL é consultada no alvo pedido antes da leitura e em cada alvo alcançado antes da escrita. Quando a escrita alcança mais de um alvo, o resultado lista `afetados`. O alcance segue o que o fork escreve:

| Controle | Par estéreo de canal | AUX |
| --- | --- | --- |
| Pan principal, atraso e polaridade | só o canal pedido | — |
| Solo | os dois canais | — |
| Ganho e phantom | os canais ligados à mesma entrada física; o par só quando usa a mesma | — |
| Pan do envio | só o canal pedido | exige AUX em par; escreve nos dois lados do par |
| Pré/pós do envio | os dois canais | AUX em par: os dois lados |
| Nível, mute e pré/pós para efeito | os dois canais | — |
| Retorno, parâmetros e BPM | não se aplica: o efeito inteiro | — |
| Grupo de mute | os membros configurados na mesa | idem |

Vínculo desconhecido recusa com `escopo_negado` e `vinculo_desconhecido`. Pan de envio em AUX mono recusa com `aux_sem_par_estereo`, porque o fork escreveria um valor sem efeito. AUX em modo matriz recusa o envio com `aux_em_modo_matriz`.

**Desfazer.** `desfazer_ajuste` alcança o último controle alterado pelo operador na mesma sessão do processo, com a mesma permissão, revisão e confirmação. Só há desfazer quando todos os locais alcançados tinham o mesmo valor. O valor volta com o passo da leitura.

**Perfis e concessão.** Só o perfil inicial do operador de mesa recebe estas permissões. A administração manual de concessões ainda não as oferece. Instalações já semeadas precisam ser semeadas de novo.

**Composição.** A porta e a [montagem](../../../src/composicao/processamentos.js) são as dos processamentos: só abrem a mesa em loopback. Casos de uso: [consultar](casos/mesa/consultar-controles.md) e [ajustar](casos/mesa/ajustar-controle.md).

#### Segunda leva: saídas, mesa inteira e transporte

Entrega SOUNDCRAFT-CONTROLES-MESA, para CLI e tela Mesa. Os ajustes vão também ao harness e à voz, pelas [formas de fala](../harness-interpretacao.md#saídas-matriz-nome-e-opções); alguns, [só com evento definido](../harness-interpretacao.md#operações-que-exigem-evento-definido). Segue o mesmo fluxo, a mesma autorização por operação e alvo e a mesma confirmação dos controles acima. Os alvos novos são a mixagem (`destino`: `principal` ou `aux-1` a `aux-10`) e a mesa inteira (`mesa`). Só o perfil inicial do operador de mesa recebe as permissões.

| Operação e permissão | Comando | Alvo | Campos do pedido |
| --- | --- | --- | --- |
| `automix_canal_mesa` | `mesa canal automix` | mesa, canal | `grupo-automix` (`a`, `b` ou `nenhum`), `peso-db` de -12 a 12 |
| `controles_gerais_mesa` | `mesa geral controles` | mesa | nenhum: consulta |
| `automix_mesa` | `mesa automix definir` | mesa | `grupo-a-ligado`, `grupo-b-ligado`, `tempo-resposta-ms` de 20 a 4000 |
| `controles_saida_mesa` | `mesa saida controles` | mesa, destino | nenhum: consulta |
| `eq_grafico_mesa` | `mesa saida eq-grafico` | mesa, destino | `bypass`, `banda1-ganho-db` a `banda31-ganho-db` de -15 a 15, passo 0,1 |
| `nome_canal_mesa` | `mesa canal nome` | mesa, canal | `nome` |
| `dim_mesa` | `mesa dim definir` | mesa | `ligado` |
| `controles_matriz_mesa` | `mesa matriz controles` | mesa, saida | nenhum: consulta |
| `modo_matriz_mesa` | `mesa matriz modo` | mesa, saida | `matriz` |
| `controles_envio_matriz_mesa` | `mesa matriz-envio controles` | mesa, saida, fonte | nenhum: consulta |
| `envio_matriz_mesa` | `mesa matriz-envio definir` | mesa, saida, fonte | `nivel-db` de -90 a 10, `mute`, `pos-processamento` |
| `pan_matriz_mesa` | `mesa matriz-envio pan` | mesa, saida, fonte | `posicao` |
| `controles_shows_mesa` | `mesa shows controles` | mesa | nenhum: consulta as listas e o atual |
| `carregar_snapshot_mesa` | `mesa shows snapshot` | mesa | `show`, `snapshot` |
| `carregar_cue_mesa` | `mesa shows cue` | mesa | `show`, `cue` |
| `controles_player_mesa`, `controles_gravacao_mesa` | `mesa player controles`, `mesa gravacao controles` | mesa | nenhum |
| `player_mesa` | `mesa player estado` | mesa | `estado` (`tocando`, `pausado`, `parado`) |
| `playlist_player_mesa`, `faixa_player_mesa` | `mesa player playlist`, `mesa player faixa` | mesa | `playlist`; `playlist` e `faixa` |
| `aleatorio_player_mesa`, `modo_player_mesa` | `mesa player aleatorio`, `mesa player modo` | mesa | `ligado`; `modo` (`manual`, `automatico`) |
| `gravacao_estereo_mesa`, `gravacao_multipista_mesa` | `mesa gravacao estereo`, `mesa gravacao multipista-gravar` | mesa | `gravando` |
| `multipista_mesa` | `mesa gravacao multipista` | mesa | `estado` |
| `soundcheck_mesa` | `mesa gravacao soundcheck` | mesa | `ligado` |
| `selecao_multipista_mesa` | `mesa canal multipista` | mesa, canal | `selecionado` |
| `digitech_canal_mesa` | `mesa canal digitech` | mesa, canal | `ligado`, `ganho`, `nivel`, `graves`, `medios`, `agudos` (opcionais) |

O automix do canal alcança o par estéreo. O EQ gráfico de um AUX alcança o par do AUX; o da principal escreve os lados esquerdo e direito. A consulta do canal passa a devolver também o automix e o nome.

**Nome.** Até 20 caracteres, sem `^`, quebra de linha ou outro caractere de controle, porque o nome viaja entre delimitadores; o pedido fora disso é `nome_invalido`. A mesa grava em maiúsculas, e o adapter envia assim. Só o canal pedido muda, mesmo em par. O desfazer só existe quando o nome anterior pode ser regravado igual.

**Matriz.** `saida` é o AUX que vira bus de matriz e `fonte` é `principal`, `aux-1` a `aux-10` ou `sub-1` a `sub-6`. Os envios exigem a saída em modo matriz (`aux_fora_do_modo_matriz`), a fonte AUX fora dele (`fonte_em_modo_matriz`) e diferente do próprio bus (`fonte_invalida`). Nível, mute e pós-processamento alcançam o par da fonte e o par do bus; o pan, só o par do bus, e exige bus em par. A troca de modo alcança o par, muda o que sai na saída e não tem desfazer: o resultado traz `sem_desfazer`.

**Shows, snapshots e cues.** Carregar troca o estado da mesa inteira: o aviso está na descrição do comando e na tela antes do envio, não há desfazer, a resposta traz `sem_desfazer` e o desfazer anterior da sessão é encerrado. `show`, `snapshot` e `cue` são escolhidos na lista que a mesa informa na própria leitura; fora dela o pedido é `nome_fora_da_lista`, e nome com `^`, quebra de linha ou caractere de controle é `nome_invalido`, porque a mensagem usa `^` como delimitador. Na tela não há texto livre nesses campos. Carregar o que já é o atual envia de novo, porque repõe o que mudou depois. Salvar, sobrescrever e carregar show ficam fora.

**Player e gravação.** Cada pedido envia no máximo uma mensagem, pedir o estado que já vale é `sem_alteracao`, e a confirmação é o estado repassado pela mesa. Iniciar, parar, carregar playlist ou faixa e o soundcheck não têm desfazer e respondem `sem_desfazer`; ordem aleatória, modo do player e a seleção do canal no multipista são desfeitos como os demais controles. A mensagem de gravação é uma alternância: só sai quando o estado lido difere do pedido, e gravador ocupado é `gravador_ocupado`. O soundcheck troca a fonte dos canais, com aviso na descrição e na tela. Playlist e faixa vêm da lista da mesa, como os nomes de show. A seleção do multipista escreve só no canal pedido, mesmo em par estéreo. Próxima e anterior ficam fora, porque não há valor esperado para confirmar.

**DigiTech.** Só as entradas 1 e 2 têm; nas demais a consulta o lista em `indisponiveis` e o ajuste responde `canal_sem_digitech`. Com as duas em par estéreo, o pedido alcança os dois lados e exige permissão nos dois. Os modelos de amplificador e de caixa ficam fora, porque a mesa não informa a lista deles.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.executor_operacoes_autorizadas",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/executor-operacoes.md",
  "campos": [
    {
      "nome": "catalogo",
      "tipo": "dependencia de catalogo de operacoes tipadas",
      "restricoes": "operacoes e campos explicitamente cadastrados; contrato e versao pendentes"
    },
    {
      "nome": "avaliadorAcesso",
      "tipo": "dependencia de avaliacao de acesso",
      "restricoes": "avalia identidade, papeis, contexto, campos, alvo e regras aplicaveis; contrato pendente"
    },
    {
      "nome": "despachante",
      "tipo": "dependencia de despacho explicito",
      "restricoes": "mapeia identificador de operacao conhecida para caso de uso; nao executa shell ou callback arbitrario"
    },
    {
      "nome": "confirmacao",
      "tipo": "dependencia de verificacao de confirmacao",
      "restricoes": "historico: dependencia proposta anteriormente; nao usar no fluxo futuro sem confirmacao adicional"
    }
  ],
  "referencias_entidades": [
    "modelo.permissao",
    "modelo.regra_acesso"
  ],
  "operacoes": [
    {
      "nome": "executarOperacaoAutorizada",
      "entrada": "solicitacao tipada: ator atribuido ou identidade conforme interface, operacao, alvo, parametros, campos e contexto confiavel",
      "saida": "resultado tipado, negacao, invalidez, ambiguidade ou falha; detalhes e representacao pendentes",
      "regras": "resolver operacao no catalogo; validar ator, autorizacao, alvos e parametros; revalidar antes do efeito e despachar sem confirmacao adicional; pedido incompleto nao produz efeito"
    }
  ],
  "limitacoes": "Contrato proposto; nao implementado. Ator, catalogo, escopo, composicao de permissoes, resultado, revisoes e transacoes exigem definicao e testes; nao solicitar confirmacao adicional."
}
```

## Contratos de fronteira — proposta documental `operacao.v1`

Os blocos seguem `soundcraft.entidade.v1`; `operacao.v1` é versão conceitual da mensagem, não schema executável ou API pronta. Ator, papéis e permissões vêm do contexto do executor, não de `parametros`, texto da LLM ou identificador de correlação. Na voz, o ator é o participante atribuído à origem persistida, sem autenticar quem fala; outras interfaces permanecem a definir. Os contratos de cada variante especificam alvo, parâmetros, capacidades, revisões e resultados aplicáveis. Valores ausentes não concedem acesso.

### Solicitação

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.solicitacao_operacao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/executor-operacoes.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; valor operacao.v1 proposto"
    },
    {
      "nome": "solicitacaoId",
      "tipo": "texto",
      "restricoes": "obrigatorio; identificador opaco para correlacao, nao autorizacao"
    },
    {
      "nome": "operacao",
      "tipo": "texto",
      "restricoes": "obrigatorio; ID de variante explicitamente registrada no catalogo"
    },
    {
      "nome": "alvo",
      "tipo": "referencia tipada ou nulo",
      "restricoes": "obrigatorio; referencia local inequivoca conforme variante; null apenas quando operacao nao possui alvo"
    },
    {
      "nome": "parametros",
      "tipo": "objeto",
      "restricoes": "obrigatorio; chaves, tipos, obrigatoriedade, unidades e limites conforme contrato da variante; nao aceitar campo arbitrario"
    },
    {
      "nome": "revisoes",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; vazia somente se a variante nao exigir revisao; cada entrada vincula fonte e token a recurso verificavel",
      "campos": [
        {
          "nome": "recurso",
          "tipo": "referencia tipada",
          "restricoes": "obrigatorio; recurso ao qual o token pertence"
        },
        {
          "nome": "origem",
          "tipo": "enum",
          "restricoes": "obrigatorio; cadastro ou observacao_mesa"
        },
        {
          "nome": "token",
          "tipo": "texto",
          "restricoes": "obrigatorio; token local opaco fornecido pela fonte, nao inventar quando ausente"
        }
      ]
    },
    {
      "nome": "confirmacaoId",
      "tipo": "texto ou nulo",
      "restricoes": "historico da proposta anterior; no fluxo futuro sem confirmacao adicional deve ser null; formato do contrato final sera revisado"
    }
  ],
  "referencias_entidades": [],
  "limitacoes": "Proposta documental nao implementada; ator, ACL, contratos executaveis e revisoes exigem definicao e testes; nao se exige confirmacao adicional."
}
```

### Confirmação

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.confirmacao_operacao",
  "estado": "substituido",
  "fonte": "docs/especificacoes/aplicacao/executor-operacoes.md",
  "campos": [
    {
      "nome": "confirmacaoId",
      "tipo": "texto",
      "restricoes": "obrigatorio; referencia opaca local, uso unico"
    },
    {
      "nome": "solicitacaoId",
      "tipo": "texto",
      "restricoes": "obrigatorio; correlaciona solicitacao"
    },
    {
      "nome": "ator",
      "tipo": "referencia confiavel",
      "restricoes": "obrigatorio; vinculo obtido fora da entrada nao confiavel"
    },
    {
      "nome": "operacao",
      "tipo": "texto",
      "restricoes": "obrigatorio; igual a variante apresentada"
    },
    {
      "nome": "alvo",
      "tipo": "referencia tipada ou nulo",
      "restricoes": "obrigatorio; igual ao apresentado"
    },
    {
      "nome": "parametros",
      "tipo": "objeto",
      "restricoes": "obrigatorio; corresponde exatamente aos efeitos apresentados"
    },
    {
      "nome": "revisoes",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; revisoes que fundamentaram apresentacao; mesma semantica da solicitacao"
    },
    {
      "nome": "estado",
      "tipo": "enum",
      "restricoes": "obrigatorio; pendente, confirmada, recusada, cancelada, expirada ou consumida"
    },
    {
      "nome": "expiraEm",
      "tipo": "data-hora ou nulo",
      "restricoes": "obrigatorio; instante decidido pela politica ou null se ainda nao definida; antes de liberar operacao que exige confirmacao, validade verificavel obrigatoria"
    }
  ],
  "referencias_entidades": [],
  "limitacoes": "Proposta documental nao implementada; identidade, ACL, contratos executaveis e politicas de revisao e confirmacao exigem definicao e testes."
}
```

### Resultado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.resultado_operacao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/executor-operacoes.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; operacao.v1"
    },
    {
      "nome": "solicitacaoId",
      "tipo": "texto",
      "restricoes": "obrigatorio; corresponde a solicitacao"
    },
    {
      "nome": "estado",
      "tipo": "enum",
      "restricoes": "obrigatorio; consultado, persistido, enviado_nao_confirmado, observado, ambiguo, incompleto, negado, invalido, conflito, indisponivel, cancelado, falha ou entrega_desconhecida; esquema final pendente"
    },
    {
      "nome": "dados",
      "tipo": "objeto ou lista ou nulo",
      "restricoes": "obrigatorio; apenas campos autorizados e pertinentes; null para ausencia de dados"
    },
    {
      "nome": "motivo",
      "tipo": "texto ou nulo",
      "restricoes": "obrigatorio; codigo sanitizado por variante quando aplicavel; null se nao aplicavel; catalogo de codigos especificos pendente"
    },
    {
      "nome": "confirmacaoId",
      "tipo": "texto ou nulo",
      "restricoes": "historico da proposta anterior; no fluxo futuro sem confirmacao adicional deve ser null; contrato final sera revisado"
    },
    {
      "nome": "itens",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; vazia para alvo unico; para varios alvos informa recurso, estado e motivo sanitizado sem inferir rollback",
      "campos": [
        {
          "nome": "alvo",
          "tipo": "referencia tipada",
          "restricoes": "obrigatorio"
        },
        {
          "nome": "estado",
          "tipo": "enum",
          "restricoes": "obrigatorio; estados deste contrato ou nao_tentado"
        },
        {
          "nome": "motivo",
          "tipo": "texto ou nulo",
          "restricoes": "obrigatorio; codigo sanitizado ou null"
        }
      ]
    }
  ],
  "referencias_entidades": [],
  "limitacoes": "Proposta documental nao implementada; ator, ACL, contratos executaveis e revisoes exigem definicao e testes; nao se exige confirmacao adicional."
}
```

O contrato de confirmação acima é histórico e foi substituído pela decisão de execução sem aprovação adicional; não gera espera ou bloqueio no modelo futuro. Para efeitos locais, comparar revisão e gravar atomicamente quando a operação exigir. Na mesa, revalidar observação e capacidade, distinguir envio de efeito observado e não repetir entrega desconhecida. O token de revisão é associado à fonte e ao recurso; revisão do banco não comprova estado da mesa e não há transação distribuída.

### Exemplos de fluxo — proposta, sem efeito

**Consulta:** `EQ-02` recebe referência de equipamento e campos pretendidos. O executor verifica ator e leitura de instância/campos; o caso de uso retorna apenas os campos autorizados, omitindo os demais. Referência ambígua, autorização desconhecida ou leitura indisponível não vira cadastro vazio nem comprova ausência física. Indicação de omissões e tratamento de filtros e ordenação ainda exigem definição.

**Ajuste relativo:** `MESA-03` recebe canal, saída, variação e unidade explícita. Consulta observação atual e capacidade da mesa e adapter; não pede confirmação. Antes do envio, revalida ACL, alvo, observação/revisão e capacidade. Mudança concorrente gera `conflito`; sem leitura confiável, não calcula variação. Após o envio retorna `enviado_nao_confirmado`, `observado` somente com evidência aplicável, ou `entrega_desconhecida`; não presume rollback, nem que pontos correspondam a dB. Aqui `enviado_nao_confirmado` descreve efeito físico ainda não observado, não aprovação do usuário.

### Exemplos de mensagens propostas

IDs, valores e revisão abaixo são fictícios e não registram operações disponíveis. O ator é fornecido ao executor por contexto separado; para voz é atribuído pelo vínculo persistido sem autenticação do falante. As referências ilustram `{tipo,id,escopo}` conforme o harness, cuja adaptação ao catálogo ainda precisa de contrato. Os exemplos não definem todas as propriedades do domínio.

#### Consulta de equipamento

```json
{
  "solicitacao": {
    "versao": "operacao.v1",
    "solicitacaoId": "consulta-exemplo",
    "operacao": "exemplo.consultar_equipamento",
    "alvo": {
      "tipo": "modelo.equipamento",
      "id": "equip-exemplo",
      "escopo": null
    },
    "parametros": {
      "campos": [
        "nome"
      ]
    },
    "revisoes": [],
    "confirmacaoId": null
  },
  "resultado": {
    "versao": "operacao.v1",
    "solicitacaoId": "consulta-exemplo",
    "estado": "consultado",
    "dados": {
      "nome": "Microfone exemplo"
    },
    "motivo": null,
    "confirmacaoId": null,
    "itens": []
  }
}
```

Consulta realizada apenas após autorização de leitura de instância e campo; `revisoes: []` ilustra variante que não exige revisão para leitura.

#### Ajuste relativo

```json
{
  "solicitacao": {
    "versao": "operacao.v1",
    "solicitacaoId": "ajuste-exemplo",
    "operacao": "exemplo.ajustar_envio_relativo",
    "alvo": {
      "tipo": "modelo.envio",
      "id": "envio-exemplo",
      "escopo": "mesa-exemplo"
    },
    "parametros": {
      "canal": {
        "tipo": "modelo.canal",
        "id": "canal-exemplo",
        "escopo": "mesa-exemplo"
      },
      "saida": {
        "tipo": "modelo.saida_digital",
        "id": "aux-exemplo",
        "escopo": "mesa-exemplo"
      },
      "variacao": -5,
      "unidade": "pontos"
    },
    "revisoes": [
      {
        "recurso": {
          "tipo": "modelo.envio",
          "id": "envio-exemplo",
          "escopo": "mesa-exemplo"
        },
        "origem": "observacao_mesa",
        "token": "rev-ficticia"
      }
    ],
    "confirmacaoId": null
  },
  "resultado": {
    "versao": "operacao.v1",
    "solicitacaoId": "ajuste-exemplo",
    "estado": "enviado_nao_confirmado",
    "dados": null,
    "motivo": null,
    "confirmacaoId": null,
    "itens": []
  }
}
```

O exemplo não requer confirmação do usuário. Envio ainda não observado não comprova aplicação na mesa; ausência ou alteração da observação impede o ajuste.

## Método proposto: `executarOperacaoAutorizada`

Recebe solicitação por operação tipada, ator atribuído ou autenticado conforme interface, alvo, parâmetros, campos e contexto confiável. A forma exata dos tipos será definida antes da implementação. Ator, papéis, contexto e escopo vêm de fontes verificáveis; valores fornecidos pelo cliente ou LLM não se tornam confiáveis por estarem na solicitação.

1. Resolver a operação no catálogo explícito. Operação desconhecida é recusada; texto do modelo não é executado como shell nem como callback arbitrário.
2. Verificar identidade, papéis, regras aplicáveis e escopo de instância, campo, comando e parâmetros. A ausência de informação ou permissão não concede acesso. Uma LLM não concede autorização.
3. Aplicar as permissões de leitura e alteração a campos e resultados, inclusive listas, busca, exportação e efeitos indiretos. Consultas retornam somente os campos permitidos, omitindo os demais; negar a operação inteira continua possível quando não houver concessão para a própria consulta ou alvo. Revalidar ou interromper assinaturas diante de revogação; filtros sobre campos restritos e composição de permissões por comando ainda precisam de contrato que evite vazamentos. Não transferir a decisão de acesso ao adapter.
4. Sem solicitar confirmação adicional, revalidar ator, autorização, contexto e alvo, além da revisão quando aplicável; cancelamento anterior ao efeito impede a execução e dados insuficientes não são inventados.
5. Despachar somente a operação tipada para o caso de uso. Para alterações locais, verificações de revisão e gravação precisam ser atômicas quando exigidas pela operação. A mesa e o banco não formam uma transação comum; falhas e resultados parciais devem ser relatados sem presumir rollback.
6. Retornar resultado autorizado: distinguir negação, pedido incompleto ou ambíguo, falha e sucesso; para mesa, diferenciar comando enviado de efeito observado. Mensagem de esclarecimento é evolução futura. Os formatos e códigos ainda serão especificados.

## Limites da proteção

Interfaces, ferramentas e pontos de entrada expostos devem encaminhar operações protegidas pelo executor ou por uma fronteira equivalente comprovadamente protegida; o código não deve poder contornar a autorização ao chamar serviços diretamente. Não é necessário envolver toda chamada interna entre métodos, mas os caminhos de execução precisam ser delimitados e testados. Operações públicas, execução interna confiável e acesso administrativo ainda exigem definição explícita e não são exceções automáticas.

Verificar autorização não substitui invariantes das entidades, validação, permissões de campos ou regras transacionais. A ACL combina concessões aplicáveis e não usa negações explícitas. O token local existente não comprova identidade individual; a voz usa a atribuição operacional sem autenticar o falante.

## Validação necessária antes de liberar

Testar ausência de atribuição, ACL negada, união de papéis, acesso indevido, operação desconhecida, respostas e exportações indiretas, pedido ambíguo que não executa, cancelamento, mudança de permissão ou contexto, concorrência, falha de adapter e execução por interface sem confirmação adicional. Verificar que nenhum caminho público contorna a proteção. Usar serviços e mesa simulados; envio não comprova aplicação física. Esses testes não foram executados nesta revisão documental.
