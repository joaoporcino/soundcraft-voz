---
nome: "Pedido de voz pelo laço do harness"
resumo: "Interpretação da transcrição pelo laço, com contexto pela ACL, e execução do plano pelo executor, somente em simulação."
status: "em_construcao"
ultima_alteracao: "2027-01-01"
links_referencia: ["../../../harness-interpretacao.md", "../../piloto-voz-retorno.md", "../../executor-operacoes.md", "../../formato-caso-uso.md"]
---

## Situação atual

- Entregas: VOZ-LOOP-HARNESS, VOZ-EVENTO-PADRAO
- Estado: código com mesa e transporte Jev simulados. Na CLI, com `retorno testar-voz --laco true` ou `voz residente simular`, sobre mesa em loopback; o padrão do comando não mudou.

# Pedido de voz pelo laço do harness

Código: [executar-pedido-pelo-laco.js](../../../../../src/aplicacao/casos-de-uso/voz/executar-pedido-pelo-laco.js).

## Objetivo

A pessoa vinculada à via pede ajustes por voz e o [mesmo laço do texto](../../../harness-interpretacao.md#voz-e-texto-no-mesmo-loop) escolhe operações genéricas dentro do que a ACL persistida lhe concede. É o segundo caminho do teste de voz, ao lado do [catálogo da pessoa](../../piloto-voz-retorno.md#catálogo-da-pessoa-e-escolha-pelo-jev), que continua o padrão.

## Entrada

- Seleção explícita: a composição do teste de voz recebe o laço criado por `criarLacoVozPiloto`; na CLI, a [montagem do laço](../../../../../src/composicao/voz-mesa.js) da opção [`--laco`](../../../interfaces/cli/especificacao.md). Sem ele, vale o catálogo da pessoa. `comissionar-voz` o ignora.
- Do pedido: pessoa e via do piloto ou do vínculo de entrada do computador, transcrição, autorizações local e do Jev, prazo por rodada e sinal.
- Da composição: banco com ACL e evento, porta de mesa em pontos, opcionalmente a porta de processamentos, registro de uso, limite de bytes por chamada e, opcionalmente, passo sem quantidade e confiança mínima. Nenhum tem valor padrão (PU-28 e PU-30).

## Fluxo

1. O [teste de voz](../../piloto-voz-retorno.md#teste-supervisionado-do-microfone-na-cli) recusa a via sem vínculo antes de capturar. O ator é a pessoa vinculada; o texto e o provedor não o informam.
2. A aplicação analisa os controles e os processamentos no restante da frase. A ACL projeta o [contexto](../../../harness-interpretacao.md#contexto-projetado-pela-acl). Com arquivo, os canais são as `fontes` da configuração e os destinos são os AUX das pessoas e a principal. Sem arquivo, os candidatos vêm dos vínculos da mesa cadastrada. Os IDs locais são o ID da mesa (ou o endereço no piloto), `canal-N`, `aux-N` e `principal`.
3. Para resolver nomes de listas, o caso consulta a mesa somente com a operação no catálogo autorizado. Sem coincidência única, devolve `duvida` antes do provedor. O laço chama a [porta pela ACL](../../../harness-interpretacao.md#porta-de-interpretação-pela-acl) com o adapter Jev até `fim`.
4. Com a porta de processamentos, a projeção e a fila incluem os [processamentos de canal](../../../harness-interpretacao.md#processamentos-de-canal-por-voz), e o plano passa antes pela conferência local. Quando essa porta também lê os controles, entram os [controles por voz](../../../harness-interpretacao.md#controles-por-voz), com conferência própria. O [nível e o mute](../../../harness-interpretacao.md#nível-e-mute-por-voz) são sempre conferidos com a frase, com ou sem essas portas. O caso confere primeiro os controles, depois o nível e o mute e por fim os processamentos. Qualquer divergência resulta em `duvida`. O plano em IDs opacos vira referências locais, passa pelo preflight e pela semântica e segue para a [fila com o executor](../../../harness-interpretacao.md#fila-com-o-executor-de-operações).
5. Antes de cada ação, o evento atual é resolvido de novo e, no mesmo evento, as revisões do evento e da ACL são conferidas. Se o evento mudou, o executor avalia a ação somente no contexto novo. Ele autoriza o destino antes de ler e antes de escrever.

Sem evento definido, os passos 2 e 5 usam o [evento padrão](../../../dominio/acesso/gestao-acesso.md#evento-padrão-sem-evento-definido). Uma decisão usa um único retrato do cadastro; antes de cada efeito o executor lê outro e compara as revisões.

### Canal escolhido pela pessoa

Com `perguntarAlvo`, a dúvida em que só falta o canal traz também `alvos` (`trecho`, `dito` e `opcoes` com ID local e rótulo), pela [pergunta do canal](../../../harness-interpretacao.md#pergunta-do-canal). O chamador apresenta as opções e não as grava.

A resposta volta como `alvoEscolhido` (`id` e `trecho`) num pedido completo, com a mesma frase. O laço refaz todos os passos, com duas diferenças: só o canal escolhido é candidato na projeção da ACL, e na conferência do nível o trecho dito vale como nome dele. O canal que não está mais entre os concedidos recusa com `nada_concedido` antes do provedor. Esse segundo pedido não traz `alvos`.

### Candidatos do cadastro

Na mesma leitura da ACL de cada pedido, o laço resolve os canais dos vínculos de entrada pelo patch confirmado ou pelos canais informados, como em [alvos da pessoa](../acesso/alvos-da-pessoa.md). Divergência e equipamento inativo excluem o canal. O rótulo reúne o nome do equipamento e o de quem o usa no evento atual. Os vínculos de retorno fornecem os AUX, com o nome de quem usa o equipamento e o nome dele. Para quem fala, o rótulo do próprio AUX é “meu retorno”. A principal também é candidata.

Quando dois canais têm o mesmo rótulo, comparado sem acento, caixa e espaços extras, só os repetidos ganham o número, como “Computador (canal 21)” e “Computador (canal 22)”. Os AUX repetidos ganham o número do auxiliar, como “Fone azul (auxiliar 8)”. Cada nome do rótulo leva o número. O número distingue os alvos e não escolhe nenhum: um pedido que diz só o nome repetido segue para a dúvida do intérprete e a conferência local. “meu retorno” não é numerado.

Só os alvos concedidos chegam ao intérprete, com IDs opacos. Rótulo ainda repetido entre os visíveis, como dois “meu retorno”, dá `duvida` com `rotulo_ambiguo`. Sem retorno próprio, pedir “meu retorno” dá dúvida ou recusa com explicação, sem escolher outro AUX.

## Autorização

O envio exige `autorizar-jev` para o pedido. Cada efeito exige uma [regra da ACL](../../../dominio/acesso/gestao-acesso.md#acl-única) que alcance o destino pelos perfis da pessoa: canal para a principal e envio para os AUX. Não há confirmação adicional.

## Resultado e falhas

Toda `duvida` traz o [motivo](../../../harness-interpretacao.md#motivo-da-dúvida).

- `sem_alteracao` quando todas as ações já tinham os valores pedidos.
- `aplicado_simulado` com `acoes` (`posicao`, `operacao_id`, `estado`).
- Sem chamada ao Jev: via sem vínculo, falta de autorização, `recusado` com `nada_concedido` (inclui pessoa fora do evento), `conflito` ou `indisponivel`, e `duvida` com `rotulo_ambiguo`.
- Também sem chamada ao Jev: `duvida` quando o nome dito de playlist, faixa, snapshot ou cue não tem coincidência única.
- Sem escrita: `sem_comando`, `duvida`, falha ou recusa da porta, `contexto_obsoleto` e lote inválido.
- A fila de voz pode continuar após `negado` comprovadamente anterior a qualquer efeito, tentando as ações sem dependência técnica não concluída e revalidando cada uma. A primeira recusa permanece no resultado geral; as tentativas e pendências mantêm suas posições. Cancelamento, contexto obsoleto, falha ou resultado desconhecido interrompem a fila. Nada é reenviado, as ações anteriores permanecem e não há rollback.
- O desfazer vale por pessoa enquanto o mesmo laço existir.
- O histórico registra estado e motivo do pedido. O resultado da execução informa os desfechos das ações tentadas; o plano e o resultado por ação ainda não são gravados no histórico de som.

### Limites de nível

`ajustar_nivel` respeita os [limites da instalação](../../../dominio/voz/configuracao-servico-voz.md#limites-dos-pedidos). O destino “principal” usa os da master: é o nível do canal na mixagem principal, não o fader geral. O executor confere depois de ler o nível atual da mesa:

- Nível acima do máximo recusa com `nivel_acima_do_maximo` e o valor em `maximo`, sem reduzir o pedido ao limite. Abaixar um canal que já está acima do máximo é aceito.
- Mudança maior que o passo pede confirmação na via, com canal, destino, `de` e `para`, pelo mesmo [desafio do cadastro](escutar-palavra-de-aviso.md#fluxo). Sem confirmação, inclusive com o painel fechado, o motivo é `passo_nao_confirmado`. O `testar-voz --laco`, que não tem como perguntar, recusa com `passo_acima_do_limite`. Nível anterior desconhecido também pede confirmação.
- Depois da confirmação, a concessão é relida, e a mesa que mudou no intervalo dá `conflito` sem escrita.
- `desfazer_ajuste` não pede confirmação, mas não volta acima do máximo.
- Na mesa real, saída sem nível ou passo definido recusa com `limites_de_nivel_ausentes`. No ensaio e na simulação, o limite ausente não restringe.
- A recusa conta como `negado`: as outras ações independentes do pedido seguem.

Os limites valem só para o nível do canal numa saída. Ficam de fora o mute, o ganho do canal, os processamentos, os níveis de efeitos e de matriz e a carga de snapshot ou cue, que também mudam o som final e dependem só da permissão própria de cada um. Os ajustes digitados na CLI ou na TUI também não. A cota de comandos por minuto e o fader geral das saídas e uma trava para ganho, matriz e snapshot continuam sem decisão (PU-29). A escuta da mesa real segue somente leitura.

## Casos de uso usados

É acionado pelo teste de voz (`testar-voz-piloto`) por porta injetada. O efeito passa pelo executor de operações, também por porta; não há import entre casos de uso.

## Critérios de aceite

- `VOZ-RESPONDE-DUVIDA`: o canal escolhido chega à mesa simulada com destino e valor ditos; o provedor recebe a mesma frase e só esse canal; concessão revogada ou plano diferente do dito não escrevem.
- Ajuste, mute e desfazer chegam à mesa simulada com destino, canal e valor conferidos.
- `NIVEL-MUTE-CONFERIDO`: plano de nível, mute ou desfazer diferente do dito não lê nem escreve.
- Via sem vínculo, pessoa sem concessão e falta de autorização não geram chamada ao Jev.
- Dúvida na segunda ação, resposta inválida e concessão revogada durante a interpretação não escrevem.
- Perda de confirmação para o plano com uma única emissão.
- Cada processamento chega à mesa simulada com canal, campo e valor conferidos; perfil sem permissão, pedido vago ou fora da faixa não escrevem.
- `LACO-CONTROLES`: cada ajuste de canal, envio, efeito e grupo de mute exposto chega à mesa simulada com alvo e valor ditos; frase de sentido duvidoso, plano diferente do dito, pessoa sem concessão e concessão retirada antes do efeito não escrevem; perda de confirmação não reenvia.
- `LIMITE-DE-NIVEL`: cada saída recusa acima do próprio máximo sem escrever; a mudança grande só chega à mesa confirmada; concessão retirada, mesa alterada e limite ausente na mesa real não escrevem.
- Sem o laço, o teste de voz e o `comissionar-voz` mantêm o catálogo da pessoa.
- `VOZ-CANDIDATOS-DO-CADASTRO` para a simulação sem arquivo. Cada via ajusta o próprio retorno, a troca do fone vale no pedido seguinte e a falta de vínculo ou dois retornos próprios impedem a escrita. Uma fonte em dois canais não impede pedidos sobre outro canal, e o pedido sobre um deles chega ao destino e ao canal ditos. A mesa é selecionada antes da captura e o cadastro por voz usa a mesma identidade.
- `LACO-OPCAO-CLI`: com `--laco`, o pedido chega à mesa simulada pelo catálogo comum; fora do loopback, sem limites ou junto de `--cadastro`, a recusa vem antes da captura e do provedor.
