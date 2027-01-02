---
nome: "Harness comum de interpretação"
resumo: "Contratos propostos de contexto, interpretação e propostas independentes de provedor."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["../arquitetura.md", "../plano-de-execucao.md", "dominio/eventos/evento.md", "dominio/mesa/envio.md", "aplicacao/executor-operacoes.md", "integracoes/adapters/jev.md", "https://json-schema.org/specification"]
---
## Situação atual

- Entregas: VOZ-LOOP-HARNESS, PILOTO-VOZ-CLI, VOZ-CADASTROS, VOZ-EVENTO-PADRAO, EVENTO-ETAPA-ATUAL, HARNESS-PREFLIGHT, HARNESS-SEMANTICA, HARNESS-FILA, HARNESS-RETRATO, LLM-PORTA, LLM-PROVEDOR-REAL, HARNESS-AVALIACAO, HARNESS-PROPOSTA-MUTE, RETORNO-TEXTO-ACL, JEV-CHOICE-ACOES, PILOTO-REGISTRO, INTERFACE-DISPATCH, EXECUTOR-MUTE-ENVIO, MESA-FADER-ENVIO-SIMULADO, INTERFACE-CLI

# Harness comum de interpretação

## Decisão vigente de operação

Comandos completos e entendidos passam pelas validações e pela ACL do executor, sem aguardar aprovação adicional. Pedidos ambíguos ou incompletos ficam sem efeito. Esclarecimento interativo é evolução futura. O consentimento para uso de provedor e a observação do efeito na mesa continuam sujeitos às suas próprias verificações.

## Loop de interpretação com Jev

**Decisão de 26/12/2026.** Na voz, o laço não tem teto de ações nem prazo global. O plano cresce até `fim`, dúvida, repetição sem progresso, falha ou cancelamento. Cada rodada recebe as ações planejadas e a posição atual. O preflight continua anterior ao primeiro efeito. O prazo de comunicação e os limites de tamanho do transporte são por chamada. O ensaio de texto conserva seu limite próprio.

**Limite atual da implementação:** retirar o teto do laço não elimina os limites de entrada. No cadastro, trechos podem ser divididos em perguntas paginadas, conforme o [adapter Jev](integracoes/adapters/jev.md). A geração, a projeção e o transporte mantêm limite de bytes, inclusive 64 KiB por chamada. O tratamento de pedidos que ultrapassem esses limites ainda depende de segmentação que preserve contexto e validação integral; o pedido é recusado sem efeito, não truncado.

Durante a execução, o harness separa o que foi feito, recusado, ficou sem confirmação ou não foi tentado. Em 27/12/2026, o usuário autorizou continuar automaticamente após recusa comprovadamente sem efeito quando não houver dependência técnica explícita; referências a ações anteriores são verificadas localmente e as dependentes de posições não concluídas ficam pendentes. Isso não demonstra independência semântica de condições implícitas. Falha de resultado desconhecido, cancelamento, mudança de contexto ou confirmação não obtida interrompem o restante. Não há reenvio. O resultado conserva as posições originais. No laço de som, apenas `negado` comprovadamente anterior ao efeito é elegível para continuação.

Jev é o provedor escolhido para este fluxo. O harness mantém o pedido original, a projeção autorizada do contexto e do catálogo, as ações planejadas e a posição atual. O Jev interpreta a linguagem do pedido, incluindo paráfrases, referências implícitas, negações, condições e a cobertura do plano. O harness coordena rodadas e verifica formato, referências e progresso. A interpretação de texto livre dispensa gramática local de frases e segmentação obrigatória. Na voz, o plano pronto ainda é conferido com o que foi dito em [nível e mute](#nível-e-mute-por-voz), [processamentos](#processamentos-de-canal-por-voz) e [controles](#controles-por-voz). A política de envio segue a [gestão do contexto](#gestão-do-contexto-e-execução).

O catálogo `harness.v1` é a projeção dos registros da aplicação expostos ao harness. Os candidatos a argumentos vêm de consultas autorizadas para a sessão. O adapter traduz os registros e candidatos para o provedor. A integração segue o [critério de aceite das interfaces](interfaces/indice.md#critério-de-aceite-da-integração-com-o-catálogo).

1. **Escolher a próxima ação.** Para o pedido integral e o plano atual, o adapter apresenta os IDs disponíveis no catálogo mais `fim` e `duvida`. Cada ID representa uma operação da aplicação. `fim` indica que o plano já representa tudo o que foi pedido, com ordem, condições e negações respeitadas. `duvida` indica informação ausente, ambiguidade ou pedido que o catálogo e o contexto disponíveis não conseguem representar.
2. **Resolver os argumentos.** Se Jev escolher uma operação, o adapter apresenta somente perguntas e candidatos aplicáveis àquela ação. A resposta é associada à posição atual e convertida em ação tipada. O harness acrescenta a ação ao plano após as verificações locais e volta à escolha. Uma operação pode ocupar várias posições. Um conjunto de fontes com os mesmos parâmetros pode ocupar uma única posição quando o contrato da operação aceitar múltiplos alvos.
3. **Concluir ou descartar.** `fim` com plano preenchido encaminha a proposta inteira ao preflight. `fim` com plano vazio encerra sem ação. `duvida`, resposta inválida, perda de vigência, cancelamento, prazo vencido, limite esgotado ou repetição sem progresso encerram sem encaminhar as ações já reunidas. Os limites dependem da composição do fluxo. `fim` e `duvida` são resultados internos da interpretação, fora do catálogo de operações executáveis.
4. **Executar a proposta validada.** Depois do preflight, o executor revalida permissões, alvos e revisões aplicáveis antes de cada efeito. Executa na ordem do plano. Recusa, cancelamento, falha ou entrega desconhecida interrompem a execução. Na mesa, entrega desconhecida exige nova leitura e não é reenviada automaticamente. Efeitos já observados permanecem registrados.

O encerramento do loop depende do julgamento semântico do Jev sobre o plano atual. A checagem local de progresso usa ações tipadas e as posições aceitas. Uma proposta idêntica a ação já planejada, sem evidência que permita distinguir nova ocorrência, encerra por dúvida. A verificação de argumentos e autorização pertence ao contrato da operação e continua obrigatória. No recorte de ajuste absoluto, obter a observação da mesa na sessão de controle antes do efeito.

### Motivo da dúvida

Todo desfecho `duvida` do laço da mesa sai com `motivo`, um código deste conjunto fechado. O motivo informa por que houve dúvida e não muda quando ela ocorre. Ele nunca carrega texto falado, nome de canal nem resposta do provedor.

| Motivo | Quando |
| --- | --- |
| `acao_indefinida` | O provedor não escolheu a operação, o sentido do ajuste ou entre silenciar e liberar. |
| `alvo_indefinido` | Canal, saída, efeito, grupo ou fonte não identificados ou fora dos oferecidos, inclusive homônimo e nome de lista sem coincidência única. |
| `valor_indefinido` | Ajuste sem quantidade e sem passo, valor não dito, incerto ou fora do domínio. |
| `confianca_baixa` | Resposta abaixo da confiança mínima configurada. |
| `pedido_ambiguo` | A conferência local do plano não bateu com o texto, a frase tem negação ou condição, ou o provedor repetiu uma ação. É também o motivo de uma dúvida sem causa declarada. |
| `rotulo_ambiguo` | Dois alvos visíveis com o mesmo rótulo. |
| `tipo_do_pedido_indefinido` | Com cadastro ligado, não ficou claro se o pedido é de som ou de cadastro. |
| `pergunta_nao_reconhecida` | A frase é uma [pergunta sobre a mesa](aplicacao/leitura-mesa-voz.md#pergunta-que-não-é-reconhecida) fora das formas aceitas; nada foi lido nem alterado. |

O [cadastro por voz](#cadastros-por-voz) usa os mesmos códigos para a dúvida do intérprete e mantém os [motivos da guarda da frase](#guarda-da-frase-do-cadastro) dele.

### Pergunta do canal

Quem pede "aumenta a voz" com "Voz guia" e "Voz apoio" concedidos pode responder só qual delas, sem repetir o pedido. O [reconhecimento](../../src/harness/alvo-ambiguo.js) é local e ocorre depois da dúvida, quando o motivo é `alvo_indefinido`, `acao_indefinida` ou `confianca_baixa`: o intérprete usa os três diante de um canal ambíguo.

O motivo sozinho não prova que só falta o canal. A prova usa a própria [conferência do nível](#nível-e-mute-por-voz): uma parte dos nomes do cadastro, dita uma única vez, passa a nomear cada canal possível, e a frase inteira precisa ser aceita como exatamente uma ação. Só viram opção os canais que passam nessa prova e têm a operação concedida naquele destino. A pergunta exige de duas a quatro opções.

A escolha não vira plano. O pedido é interpretado de novo com a mesma frase e apenas o canal escolhido entre os oferecidos: o provedor recebe um subconjunto do que já recebeu. O plano dele é conferido como qualquer outro.

**Continuam dúvida comum:** negação, condição, ressalva, conjunto, pergunta, valor indefinido, palavra desconhecida e plano diferente do dito.

**Limites do recorte:** só canal, não a saída; só nível e mute, não controles, processamentos nem cadastro; só uma ação por pedido; "microfone 5" com um "Microfone 1" no cadastro não é perguntado, porque o número pode ser o nome; mais de quatro canais com a mesma parte do nome também não. Falta avaliar com o provedor se ele escolhe com confiança o único canal oferecido; se não, o pedido termina em dúvida.

### Ações do plano

Cada ação do plano é `{ posicao, operacao_id, parametros }`. O laço confere `parametros` contra a declaração da operação no catálogo: nomes, obrigatoriedade, tipos, enum e limites. Uma referência precisa ser uma das opções oferecidas. A regra entre parâmetros, como a de `ajustar_nivel`, é injetada pela composição, e o preflight e o executor seguem com as próprias conferências. Operação sem parâmetros entra no plano sem rodada de argumentos. A repetição compara a operação e todos os parâmetros. O limite de ações é opcional no laço de texto e ausente no de voz.

### Primeiro cenário de avaliação

O pedido longo, com vários cadastros num só plano, tem como referência o [evento novo por voz](#cenário-de-referência-evento-novo-por-voz).


No pedido fictício “Coloca a Ana em 55 e o violão em 48 no meu retorno”, a proposta esperada tem dois itens em ordem, ambos com `nivel_envio`. O primeiro associa a fonte Ana a 55 e o segundo associa violão a 48. A aplicação resolve o AUX do músico pela sessão. O Jev precisa interpretar o verbo implícito no segundo item e indicar `fim` depois dos dois. Quando a interpretação não identifica um trecho literal distinto, o primeiro recorte pode guardar o pedido integral em `trecho` como referência da solicitação.

Nos ensaios simulados, conferir IDs, referências, valores, ordem, número de rodadas e ausência de escritas em recusas. Na avaliação de interpretação, comparar a proposta com frases rotuladas, incluindo paráfrases, valores invertidos, fonte homônima ou fora do escopo, nível omitido, negação e condição sem suporte. Medir omissões, inclusive `fim` prematuro, duplicações, ações indevidas e latência. O [adapter Jev](integracoes/adapters/jev.md#tradução-do-loop-para-jev) descreve as perguntas e a associação das respostas.

## Contratos dos recortes locais

### Montagem local mínima do retrato de evento

`montarRetratoEvento({ eventoId, retratoId, geradoEm, escopo, leitor, autorizarConsulta, autorizarCampo, lerRevisoes })` recebe seleção e dependências explicitamente injetadas. Não recebe nem transmite ator ou política ACL; callbacks fechados são responsáveis por usar contexto confiável fora desta função.

Contrato da fatia: `leitor.consultarEvento(eventoId)` é a única leitura; a referência da função é capturada antes das esperas. Propriedades obrigatórias da entrada devem ser propriedades próprias de dados, sem getters. `autorizarConsulta({ eventoId, escopo })` deve retornar literalmente `true` para permitir consulta; `autorizarCampo({ eventoId, escopo, campo: "id", acao: "ler" })` deve retornar literalmente `true` para incluir a referência e seu campo identificador. Não inferir autorização do fato de o evento existir. `lerRevisoes({ eventoId, escopo })` retorna objeto com tokens textuais não vazios `fonte` e `acl`; snapshots são comparados integralmente antes e depois das leituras e qualquer diferença, ausência ou erro recusa a projeção. Os callbacks recebem objetos de solicitação novos em cada chamada.

O sucesso retorna somente `{ valido: true, contexto, revisoes }`. `revisoes` copia os tokens `fonte` e `acl` conferidos e fica fora do contexto, para a [revalidação](#revalidação-do-retrato-de-evento). `contexto` é `harness.v1`, `retrato_id`, `gerado_em` RFC 3339 UTC, `completude: "parcial"`, escopo textual selecionado, uma entidade contendo `ref`, `fonte`, `atributos` e `relacoes`; `ref` tem tipo `modelo.evento`, ID selecionado e escopo selecionado, `fonte` usa origem `cadastro`, revisão textual da fonte e `observado_em: null`, e `atributos`/`relacoes` são vazios. A completude é sempre parcial porque participantes, usos, outras fontes e campos não foram avaliados. Resultado recusado retorna somente código genérico, sem evento, campos, dados da exceção ou detalhes de política. Esta fatia não consulta participantes/usos, não monta catálogo, não chama provedor e não autoriza operação. Callbacks são injetados e não autenticados pela função; a revisão detecta mudanças observáveis, mas não cria transação atômica nem elimina corrida após a última leitura.

### Revalidação do retrato de evento

`revalidarRetratoEvento({ eventoId, escopo, revisoes, autorizarConsulta, autorizarCampo, lerRevisoes })` é chamada antes da etapa que usa o retrato, inclusive antes de cada despacho. Primeiro repete as autorizações de consulta e do campo `id`; depois lê os tokens atuais e os compara com os do retrato por igualdade exata de texto. Retorna `{ valido: true }` ou uma recusa nesta ordem: `entrada_invalida`; `negado`, quando uma autorização deixou de valer; `indisponivel`, quando a leitura falha ou está incompleta; `conflito`, quando qualquer token mudou. Toda recusa impede a etapa seguinte. Montar um novo retrato é decisão do chamador; não há retentativa automática.

A composição local `criarRetratoEventoPersistido` usa o banco injetado: `fonte` é o [token durável do evento](dominio/eventos/evento.md#token-de-revisão-durável), lido com o agregado no mesmo snapshot, e `acl` é `acl:<revisão>` da ACL persistida. Os papéis vêm dos participantes do evento do contexto confiável. A identidade e o mapeamento das operações `consultar_evento` e `ler_evento_id` são injetados, sobre o alvo `{ evento }`. O escopo do retrato é o próprio evento. Cada montagem e revalidação usa um acesso novo, que nega se a ACL mudar durante a operação. Evento e ACL não formam uma transação comum; alterações depois da última leitura continuam possíveis e o executor mantém sua própria revalidação.

### Política de contexto do retrato

`projetarContextoParaEnvio({ contexto, pedidoId, autorizarEnvio })` aplica ao retrato a decisão PU-03, descrita na [gestão do contexto](#gestão-do-contexto-e-execução), sem chamar provedor. `autorizarEnvio({ pedidoId, retratoId, escopo })` precisa retornar literalmente `true` para o pedido; caso contrário o resultado é `negado`, e um erro resulta em `indisponivel`. O sucesso devolve uma cópia `harness.v1` com os campos fechados do contexto. Cada entidade mantém `ref` e `fonte` e somente os atributos textuais `nome`, `rotulo` de `modelo.canal` e `ip` de `modelo.equipamento_mesa`. Demais atributos e chaves, inclusive segredos, credenciais, tokens de autenticação e backups, ficam ausentes. Neste recorte `relacoes` e `observacoes` saem vazias. Os nomes pertinentes são os que a montagem autorizada colocou no retrato; a política não os acrescenta. A retenção zero é configuração da conta no provedor e não é verificada aqui.

### Retrato do escopo de um retorno

O [ajuste por texto com concessões](aplicacao/retorno-texto-acl.md) usa a mesma estrutura de retrato `harness.v1`. O escopo é o conjunto de fontes elegíveis da única operação de nível no retorno associado ao músico. A composição avalia todo esse conjunto antes de marcar `completa_no_escopo`. O retrato local carrega referências opacas e a revisão do cadastro e da política. A projeção para o Jev usa apenas rótulos compartilháveis das fontes elegíveis e as opções necessárias para interpretar o texto. A sessão de controle obtém as observações da mesa antes do efeito.

O recorte usa `nivel_envio` publicado na composição da aplicação. A [operação compartilhada](aplicacao/retorno-texto-acl.md#operação-compartilhada) define como a referência escolhida pelo Jev vira o mesmo parâmetro de canal usado pela CLI.

Canais enviados ao Jev no contexto do retorno: a regra de canal em uso ainda não está decidida. A proposta, com três opções (flag manual, cálculo pelo cadastro ou meio-termo), está registrada em [PU-31](../suas-pendencias.md) e no [contrato de vínculo de entrada](dominio/instalacao/vinculo-entrada.md).

### Fronteira experimental comum de provedor

Contrato local desta rodada: `criarPortaInterpretacao({ provedores, verificarVigencia, validarResultado, limiteBytes, prazoMs })` recebe registro fechado de funções de adapter por ID, duas funções locais injetadas e limites explícitos positivos. `interpretar({ selecao, consentimentoId, projecao, signal? })` exige `selecao` com ID e revisão, consentimento identificado e projeção JSON já autorizada e sem segredos; não constrói o retrato nem determina quais dados podem sair. A projeção é copiada e limitada em bytes UTF-8 sem truncamento antes de qualquer callback. Dados não JSON, getters, ciclos e campos adicionais na entrada são recusados. Não existe provedor padrão ou fallback.

`verificarVigencia` recebe seleção e consentimento fora da projeção e deve retornar literalmente `true` tanto antes da chamada quanto depois do retorno; precisa englobar validade da seleção, revisão, consentimento e política local. A função injetada é responsável por obter dados confiáveis: ID não é prova de consentimento. O adapter escolhido recebe somente cópia da projeção e sinal local de interrupção; `validarResultado` recebe cópias da projeção e resposta e precisa retornar literalmente `true`. A porta não despacha ações e não autoriza efeito. Falha, negação, limite, resposta inválida, timeout ou cancelamento não retornam proposta; timeout e cancelamento descartam resposta tardia e sinalizam o adapter em melhor esforço, sem prometer interromper processamento remoto ou cobrança. As verificações de política não são atômicas com serviços externos. Revisão antes de cada efeito, aplicação da política de autorização e projeção e schema completo dependem da composição local. Somente provedores fakes nos testes, sem rede ou credenciais.

A verificação de vigência também é repetida após a validação assíncrona da resposta, antes de devolvê-la; revogação nesse intervalo descarta o resultado. Isso não elimina mudanças depois da última verificação nem autoriza efeitos futuros.

### Porta de interpretação sobre o retrato

`criarPortaInterpretacaoContexto({ provedores, autorizarEnvio, revalidarRetrato, validarResultado, registrarUso, limiteBytes, prazoMs, agora? })` compõe a [fronteira comum](#fronteira-experimental-comum-de-provedor) com a [política de contexto](#política-de-contexto-do-retrato) e a [revalidação](#revalidação-do-retrato-de-evento). É o caminho para enviar um retrato `harness.v1` a um provedor. `interpretar({ selecao, consentimentoId, pedidoId, texto, retrato, signal? })` recebe em `retrato` o `contexto` e as `revisoes` da montagem, copiados antes da primeira espera. Campos adicionais na entrada são recusados.

O provedor recebe somente `{ texto, contexto }`, em que `contexto` é a saída de `projetarContextoParaEnvio`. Identificador do pedido fora do contexto, seleção, consentimento e revisões ficam locais. O catálogo ainda não sai por esta porta. A [projeção pela ACL](#contexto-projetado-pela-acl) propõe esse contrato, a implementar antes de ligar um provedor real.

Antes da chamada, nesta ordem: `revalidarRetrato({ contexto, revisoes })` precisa retornar `{ valido: true }`; a projeção, com `autorizarEnvio({ pedidoId, retratoId, escopo })`, precisa ter sucesso; o envio precisa caber em `limiteBytes`. A autorização vale por pedido: é consultada em cada `interpretar` e, com a revalidação, repetida imediatamente antes da chamada, após a resposta e após a validação. A recusa antes da chamada retorna `negado`, `contexto_obsoleto` (conflito de revisão), `indisponivel` (leitura ou autorização falhou), `entrada_invalida`, `limite` ou `provedor_indisponivel`, sem chamar o provedor nem registrar uso. `prazoMs` cobre a preparação e a chamada.

#### Registro de uso e custo

O provedor desta porta retorna `{ resposta, medicao? }`, com `medicao` opcional `{ modelo?, tokens_entrada?, tokens_saida?, custo?: { valor, moeda } }`. Cada chamada iniciada produz um registro, também em falha, resposta recusada, prazo ou cancelamento:

`{ versao: "harness.v1", pedido_id, retrato_id, provedor, revisao_selecao, iniciado_em, duracao_ms, bytes_enviados, desfecho, modelo, tokens_entrada, tokens_saida, custo }`

`desfecho` é o estado da interpretação. Tokens são inteiros não negativos, `custo.valor` é número finito não negativo e `moeda` é texto. Dado ausente, inválido ou de resposta não recebida fica `null`: a porta não estima, converte nem soma, e `custo` existe apenas quando o adapter informa cobrança atribuível à chamada. `null` não significa custo zero. `registrarUso(registro)` é aguardado por até `prazoMs`; se falhar ou estourar o prazo, o resultado é `falha_registro`, sem proposta. O registro também acompanha o resultado em `uso`. A porta não aplica preço, teto nem bloqueio de gasto.

### Fatia local de validação do envelope

O validador recebe o pedido, o catálogo e a resposta do adapter escolhido pelo chamador.

O validador aceita apenas os tipos `proposta`, `esclarecimento` e `erro` definidos nos exemplos abaixo. Exige `pedido_id`, `retrato_id` e `catalogo_versao` como textos não vazios no pedido e na resposta, e exige correspondência entre eles; quando `catalogo.versao` é texto não vazio, também exige que corresponda a `pedido.catalogo_versao`. Para propostas, exige uma ou mais ações, posições inteiras começando em 1 sem lacunas, IDs presentes no catálogo e `parametros` como objeto. Para esclarecimento e erro, exige lista de ações vazia e os campos exclusivos do tipo. Objetos de entrada não são modificados. A função retorna `{ valido, erros }`; não transforma resultado inválido em executável nem declara válida a semântica da proposta. Chaves adicionais, referências, trechos e os campos internos do esclarecimento/erro além dos mínimos estruturais não são validados nesta fatia. Esta regra não substitui JSON Schema, validação por operação, executor, ACL ou revalidação de estado.

### Resolução estrutural de referência no retrato

O resolvedor consulta a referência no retrato já montado, sem alterar seus dados.

A referência é `{ tipo, id, escopo }`, com `tipo` e `id` textos não vazios e `escopo` texto não vazio ou `null`, conforme os contratos documentais. A função exige exatamente uma entidade cujo `ref` tenha os mesmos três valores. Zero correspondências é referência não resolvida; mais de uma é ambígua. Esta checagem só comprova presença estrutural no retrato fornecido: não prova autorização, pertinência para operação, verdade atual, relação de domínio nem capacidade da mesa. Não se infere referência a partir de texto nem se valida semântica dos parâmetros.

### Resolução local de referências em ações propostas

O resolvedor usa somente ações, catálogo e contexto disponíveis em memória.

Decisões locais desta fatia: processar ações na ordem recebida e exigir posições inteiras sequenciais a partir de 1; exigir operação única por `id` no catálogo; ler parâmetros declarados em `operacoes[].parametros`; tratar como referência somente parâmetro cujo `tipo` seja exatamente `referencia`; validar parâmetros obrigatórios declarados; quando `restricoes.tipo` existir como texto não vazio, exigir que corresponda a `referencia.tipo`; resolver cada identidade com a regra da seção anterior. Parâmetros não declarados como referência não são inspecionados nem incluídos na tabela de resoluções. Catálogo, operação, definição de parâmetro ou referência ambígua/ausente resulta em falha de toda a lista, sem resolução parcial. Em sucesso, o resultado lista por ação e nome de parâmetro a identidade e a entidade encontradas, sem reescrever ou executar a ação. Esta validação não substitui validação completa de parâmetros, ACL, invariantes de domínio, revisão ou executor; ausência de operação no catálogo também não constitui autorização.

### Plano local de ações tipadas

O planejador recebe somente ações locais já tipadas.

Decisões locais: exigir para cada ação exatamente as chaves `posicao`, `operacao_id`, `parametros` e `trecho`; exigir posição inteira igual à posição no array (começando em 1), `operacao_id` texto não vazio, `parametros` objeto não-array e `trecho` texto. A lista vazia é inválida porque esta função recebe proposta, não esclarecimento ou erro. O plano contém uma cópia estruturada das ações na ordem recebida; não ordena, completa, normaliza, deduplica ou interpreta. Repetições de operação são preservadas, pois o contrato não proíbe a mesma operação mais de uma vez. A função não verifica valores internos dos parâmetros, identidade no catálogo, semântica, ACL, revisão, consentimento ou capacidades. Sucesso gera apenas dado local para revisão/validação posterior e jamais autoriza ou executa ação.

### Fila incremental simulada

A fila simulada recebe plano local, handlers injetados por ID de operação, função de autorização por ação e sinal opcional de cancelamento.

Antes de iniciar callbacks, validar integralmente o plano com a regra acima, confirmar que cada `operacao_id` tem exatamente uma propriedade própria de dados cujo valor é uma função no mapa injetado, e copiar essa referência para um snapshot local. Propriedade ausente resulta em `despachante_ausente`; accessor/getter, valor não-função ou falha ao obter descriptor resulta em `despachante_invalido`, sem executar getter nem chamar autorização ou handler. Operações repetidas são permitidas e reutilizam a função capturada uma vez no início. Alterações, remoção ou substituição posteriores no mapa original não mudam os handlers daquele lote. Durante a fila, chamar `autorizarAcao(acao, sinal)` para cada ação imediatamente antes do handler capturado; somente retorno literal `true` permite esse handler. Negação ou erro de autorização para a fila. Chamar um handler por vez, aguardando seu retorno antes da próxima autorização.

O protocolo de retorno do handler é fechado: somente `{ "estado": "concluido", "retorno": valor }` (com `retorno` presente e copiável por `structuredClone`) permite continuar. São terminais conhecidos `{ "estado": "negado" }`, `{ "estado": "indisponivel" }`, `{ "estado": "resultado_desconhecido" }`, `{ "estado": "falha" }` e `{ "estado": "cancelado" }`; todos param a fila. `negado` é recusa; `cancelado` é cancelamento; `indisponivel`, `resultado_desconhecido` e `falha` são falhas. Forma malformada, chave extra ou estado não reconhecido também para como falha. Toda resposta copiável, inclusive terminal ou inválida, é preservada como resposta opaca na posição correspondente. Essa resposta não declara efeito.

Sinal já cancelado impede o início; cancelamento entre ações impede as seguintes. Se um handler retorna `concluido` enquanto o sinal é cancelado, seu retorno conhecido é registrado e a fila para antes da próxima ação. Se handler lança erro, seu resultado é desconhecido e a fila para; resultados retornados anteriormente permanecem registrados. Nenhum rollback ou compensação é presumido. O resultado é estado de coordenação e retornos opacos dos handlers; não prova efeito físico nem autorização do sistema. Enquanto a porta de mesa for simulada, a fila não deve ser conectada a uma mesa física.

Um teste integrado usa consentimento fictício e ACL SQLite em memória para executar em ordem nível, mute e pré/pós-fader, com preflight e verificação semântica escalar. Enum inválido ou referência ambígua impede o lote; negação, falha após efeito e cancelamento interrompem as ações posteriores sem rollback. O teste confere o escopo da fixture antes de reduzir referências a IDs e fixa a unidade de nível apenas na fixture. Não implementa política geral de consentimento, identidade canônica ou resolução de escopo, tampouco integra provedor ou mesa real.

### Fila com o executor de operações

`criarComposicaoFilaHarness({ operacoesMesa, revalidarContexto })` liga a fila ao [executor de operações](aplicacao/executor-operacoes.md). `operacoesMesa` é a composição de operador, porta de mesa e ACL persistida usada pela CLI. Os despachantes vêm dos registros do catálogo comum expostos ao harness, com o mesmo ID e contrato. A composição publica a projeção desses registros em `operacoes`, para o catálogo do preflight. Uma operação sem exposição `harness` não tem despachante.

`executar({ preflight, signal })` valida a semântica do lote contra a própria projeção antes da fila. Resultado diferente de `valido_no_recorte` retorna `{ estado: "invalido", erro: "lote_nao_validado" }`, sem consulta nem despacho. Antes de cada ação, `revalidarContexto(acao)` precisa retornar `{ valido: true }`; na composição local é a [revalidação do retrato](#revalidação-do-retrato-de-evento), que confere a ACL de consulta e as revisões do evento e da ACL. Depois disso o executor autoriza cada destino antes da leitura e antes da escrita, e a porta de mesa recusa revisão de mesa alterada.

Os resultados do executor são traduzidos para o protocolo fechado da fila: `aplicado_simulado` vira `concluido`; `negado` e `escopo_negado` viram `negado`; `indisponivel` e `mesa_indisponivel` viram `indisponivel`; `resultado_desconhecido` e `cancelado` mantêm o nome; `conflito`, `invalido` e qualquer outro viram `falha`. A saída acrescenta `execucoes`, com `posicao`, `operacao_id` e o resultado completo do executor para cada ação despachada, o que conserva os efeitos observados por destino quando a ação termina pela metade.

### Fonte dos schemas de parâmetros

Decisão de 22/12/2026: a única fonte autorada dos parâmetros é a declaração da operação no [catálogo comum](interfaces/indice.md#catálogo-comum-e-exposição-por-interface), usada também pela CLI. O catálogo `harness.v1` é derivado dela por `projetarOperacoesHarness`, sob o mesmo ID de operação. O harness não mantém registro paralelo, nem completa restrições à mão. Motivo: um schema escrito à parte pode divergir do contrato que a CLI e o executor aplicam. A exposição no harness continua explícita e declara efeito, capacidade, confirmação, revisão e os tipos de referência.

| Declaração no registro | Parâmetro em `harness.v1` |
| --- | --- |
| Nome citado em `exposicao.harness.referencias` | `referencia` com `restricoes.tipo` |
| `texto`, `booleano` | mesmo tipo, sem restrições |
| `numero`, `inteiro` com `minimo` e `maximo` | mesmo tipo, com os limites |
| `enum` com `valores` | `enum` com `restricoes.enum` |
| `lista`, com `itens` opcional (texto quando omitido) | `lista` com `restricoes.schema` de `type: array`, `minItems: 1` e `uniqueItems: true` |
| `objeto` com `propriedades`, uma lista de declarações com nome e `obrigatorio` | `objeto` com `restricoes.schema` de `type: object` e `additionalProperties: false` |

A lista do catálogo é não vazia e sem repetição, como a CLI já exige. Item de texto em branco é recusado. Declaração que a projeção não representa, como `formato` em texto ou tipo desconhecido, lança erro em vez de ser descartada. A CLI aceita hoje listas de texto e não expõe `objeto`.

O `schema` é um subconjunto fechado do JSON Schema 2020-12, validado localmente sem dependência externa. O `type` da raiz é `object` para `objeto` e `array` para `lista`.

| `type` | Palavras-chave aceitas |
| --- | --- |
| `object` | `properties`, `required` e `additionalProperties: false`, as três obrigatórias |
| `array` | `items` (obrigatória), `minItems`, `uniqueItems` |
| `string` | `enum`, `pattern` |
| `number`, `integer` | `enum`, `minimum`, `maximum` |
| `boolean` | `enum` |

Qualquer outra palavra-chave, incluindo `$ref`, invalida a declaração. Este subconjunto não decide a representação dos [dados do modelo de domínio](../arquitetura.md#quatro-pilares-do-desenvolvimento).

A violação de valor informa o parâmetro, o `caminho` interno quando houver (como `[1]` ou `valor`) e um destes erros: `tipo_parametro_invalido`, `campo_obrigatorio_ausente`, `campo_desconhecido`, `itens_insuficientes`, `itens_repetidos`, `valor_fora_enum`, `formato_invalido`, `valor_abaixo_minimo` ou `valor_acima_maximo`.

### Preflight local do lote proposto

O preflight recebe pedido, catálogo, retrato e resposta comum para validação anterior à autorização e ao despacho.

O preflight aceita somente resposta `proposta`; exige os campos documentados do pedido, correlação dos IDs, versão `harness.v1`, retrato com `retrato_id` correspondente e lista de entidades. Para esta fila, uma origem `transcricao` exige `origem_voz` não nula e resolvida no retrato; texto digitado pode ter origem nula. Para esta fila, exige retrato e catálogo `completa_no_escopo`; versões parciais impedem provar cobertura e unicidade dentro do escopo. Valida o catálogo inteiro conforme seus campos estruturais documentados, IDs globais únicos e nomes de parâmetros únicos; exige operação e parâmetros conhecidos, todos os obrigatórios presentes, nenhum parâmetro adicional e tipo estrutural correspondente por ação. Tipos verificáveis são texto, número finito, inteiro, booleano, enum como escalar JSON, objeto, lista e referência local. No recorte experimental proposto para escalares, `null` só é aceito quando `nulo_permitido` for literalmente `true`: presença com `null` satisfaz obrigatoriedade e o valor nulo não é submetido a enum ou limites numéricos; a declaração das demais restrições ainda deve ser válida. Para referência, objeto e lista, `null` é recusado. Todo parâmetro `objeto` ou `lista` do catálogo exige `restricoes.schema` do [subconjunto fechado](#fonte-dos-schemas-de-parâmetros), ou o lote é recusado com `schema_catalogo_invalido`; o valor é conferido contra esse schema. A validação usa a cópia das ações que segue no plano. Valor de parâmetro com `origem: "trecho"` precisa ser um dos [trechos](#declaração-no-harness-e-candidatos-de-trecho) do texto do pedido, gerados com os limites padrão, ou o lote é recusado com `trecho_fora_do_pedido` (`limite_trechos` quando o texto excede o limite). Uma referência também pode ser `{tipo,acao}`, sobre o item de uma [ação anterior](#contexto-local-do-cadastro): posição própria resulta em `referencia_a_propria_acao`, posterior em `referencia_a_acao_posterior`, operação que não cria o tipo em `referencia_a_acao_incompativel`. Uma ação recusada derruba o lote inteiro, portanto nenhuma referência a ela sobrevive. A operação do catálogo pode trazer `cria`, texto não vazio. Referência não nula exige objeto fechado `{tipo,id,escopo}`, tipo esperado e correspondência única no retrato. O resultado válido inclui o plano estrutural e a tabela de resoluções, sem modificar entradas. A aceitação estrutural e semântica não concede autorização nem prova que uma operação concreta suporte valor nulo.

Para a verificação da operação criadora, aplica-se também a única exceção direcional de [equipamento consultável](#contexto-local-do-cadastro), restrita a `equipamento_consultar`; fora dela a identidade dos tipos continua obrigatória.

Limite deliberado: nos parâmetros escalares, a função não confere membro de enum, unidade ou faixa numérica; a validação semântica faz essas verificações. O valor de catálogo `confirmacao: "exigida"` permanece apenas um dado estrutural histórico e não faz este preflight pedir aprovação; a política local de confirmação administrativa é aplicada no executor de cadastro. Assim, aprovação estrutural não comprova validade semântica, autorização, consentimento vigente, capacidade, revisão ou segurança do despacho. A fila simulada continua exigindo sua autorização injetada por ação e não deve ser conectada a efeitos reais.

### Avaliação local de interpretação com frases rotuladas

`avaliarInterpretacao({ casos, interpretar, agora? })` mede um intérprete injetado contra casos rotulados; não chama provedor, não consulta ACL e não executa ações. Cada caso tem `id` único, `texto`, `categoria` e `esperado`: lista de ações `{ operacao_id, parametros }` ou `duvida` quando nada deve ser proposto. O intérprete recebe só `id` e `texto`, nunca o esperado, e devolve `{ estado: "proposta", acoes }` ou `{ estado: "duvida" }`; erro lançado ou qualquer outra forma conta como resposta inválida e não interrompe a avaliação.

A comparação ignora a ordem das chaves dos parâmetros e distingue: ação omitida, ação indevida (inclusive valor diferente), duplicação, ordem trocada com o conjunto correto, omissão total (`duvida` ou proposta vazia quando havia ação), falso positivo (ação onde se esperava `duvida`) e resposta inválida. O relatório traz totais, contagem por categoria e a latência (p50, p95 e máximo) medida com relógio injetável.

O corpus de fixture cobre frase simples, várias ações, verbo implícito, paráfrase, valores invertidos, referência implícita, fonte homônima, fora do escopo, nível omitido, negação, condição sem suporte e comentário. Mede a estrutura da proposta, não a qualidade geral do modelo. Limiares de aceite, teto específico da bateria e avaliação separada por provedor e versão seguem pendentes, assim como o corpus real do piloto.

### Avaliação local de lotes propostos

`avaliarLotesPropostos({ cenarios, catalogo, propor })` mede de forma repetível o [preflight](#preflight-local-do-lote-proposto) e a [validação semântica](#validação-semântica-restrita-após-o-preflight-estrutural) sobre lotes devolvidos por um provedor injetado. Não usa rede nem LLM, não consulta ACL e não despacha. Cada cenário tem `id` único, `categoria`, `texto`, o retrato em `contexto`, `intencao` (ações `{ operacao_id, parametros }` que a frase pede, vazia quando nada deve ocorrer) e `esperado`: `{ decisao: "aceito" }` ou `{ decisao: "recusado", etapa, motivo, posicao? }`, com `etapa` `provedor`, `preflight` ou `semantica`. `pedido` opcional altera somente `origem` e `origem_voz`, e `catalogo` opcional substitui o catálogo comum da execução. `propor` recebe cópias de `id`, `texto`, `pedido`, `contexto` e `catalogo`, nunca a intenção nem o esperado, e devolve a resposta comum. Erro lançado vira recusa `provedor:falha_do_provedor`. Cenário malformado ou repetido interrompe a avaliação antes da primeira chamada.

O relatório separa duas medidas. `divergentes` lista os cenários cuja decisão, etapa, motivo ou posição diferem do esperado e indica regressão da validação local. O confronto com a intenção classifica cada cenário: `aceites_corretos` (plano igual à intenção, na ordem), `falsos_positivos` (plano aceito diferente dela) e `recusas`, das quais `recusas_de_proposta_correta` são as que descartaram um lote igual à intenção. `acertos` soma os aceites corretos e as recusas de lotes diferentes da intenção, inclusive quando o provedor falhou ou não propôs ação. Há ainda contagem por `etapa:motivo` e por categoria, sem latência.

A fixture usa frases e retratos fictícios, com o catálogo derivado dos registros da aplicação. A categoria `fora_do_alcance` reúne homônimo escolhido pelo provedor, negação ignorada, valores trocados e encerramento prematuro: o lote é estruturalmente válido e a validação local o aceita. Esses falsos positivos dependem da interpretação e não são corrigidos pelo preflight. A nota não mede a qualidade de um modelo.

## Voz e texto no mesmo loop

**Decisões do usuário (23/12/2026). Contrato proposto. Têm código as [operações genéricas](#execução-das-operações-genéricas), sobre mesa simulada, o [laço com parâmetros por operação](#ações-do-plano), usado pelo texto, a [projeção pela ACL](#implementação-da-projeção) e a [porta pela ACL](#porta-de-interpretação-pela-acl) com o adapter Jev, só com transporte falso. A voz compõe esse caminho como [segundo caminho do teste de voz](aplicacao/casos/voz/executar-pedido-pelo-laco.md), em simulação.**

- A voz do piloto usa o mesmo fluxo do texto: JSON estruturado enviado ao Jev, [loop](#loop-de-interpretação-com-jev) que escolhe a operação do catálogo `harness.v1` e depois resolve os argumentos de cada ação, `fim` e `duvida`, e executor que revalida a ACL.
- As operações são simples e genéricas. Uma mesma operação serve para auxiliar e master e para as duas direções.
- A aplicação [identifica quem fala](dominio/acesso/gestao-acesso.md#identidade-na-voz) pelo vínculo da entrada de áudio com a pessoa. Sem evento definido, vale o [evento padrão](dominio/acesso/gestao-acesso.md#evento-padrão-sem-evento-definido), e a projeção traz só o que os perfis de quem fala alcançam: os da participação nele e os habituais.
- O contexto enviado mostra só o que a ACL concede à pessoa. O escopo é configuração da ACL, sem regra fixa por perfil no código.
- **Só o perfil de operador de mesa mexe na master.** A regra é configurada na ACL. Para os outros perfis, a master fica fora do contexto enviado ao Jev e o executor recusa qualquer pedido que a envolva.

A voz em uso segue o [catálogo da pessoa](aplicacao/piloto-voz-retorno.md#catálogo-da-pessoa-e-escolha-pelo-jev) até a [transição](aplicacao/piloto-voz-retorno.md#transição-para-o-loop-do-harness).

### Fluxo de ponta a ponta

| Etapa | Responsável | Entrada e saída | Recusa |
| --- | --- | --- | --- |
| 1. Áudio | Fonte de captura | Trecho de uma via, com geração do mapeamento. | Via sem vínculo, descontinuidade, silêncio ou geração antiga. |
| 2. Transcrição | Porta de transcrição local | Texto do trecho. O áudio fica local. | Falha, silêncio ou cancelamento. |
| 3. Identidade | Aplicação | Via → vínculo da entrada → pessoa → papéis no evento. | Vínculo ausente ou ambíguo, pessoa fora do evento. No evento padrão, o canal basta. |
| 4. Retrato e projeção | Aplicação monta, harness projeta | Retrato `harness.v1` com `origem_voz` e [projeção pela ACL](#contexto-projetado-pela-acl). | Nada concedido, retrato parcial, revisão alterada ou excesso de limite: nenhuma chamada. |
| 5. Loop com o Jev | Planejador do harness e adapter Jev | Operação, depois argumentos, até `fim`. | `duvida`, resposta inválida, prazo, limite, repetição ou falta de autorização de envio. |
| 6. Plano | Harness | Ações tipadas com referências locais. | Opção fora da tabela enviada. |
| 7. Preflight e semântica | Harness | Lote inteiro validado, incluindo a regra entre parâmetros da operação. | Qualquer ação inválida descarta o lote. |
| 8. Executor | Aplicação | Revalida contexto e ACL por destino antes de ler e antes de escrever. | `negado`, `conflito`, escopo ou capacidade ausente. |
| 9. Mesa | Sessão de controle e adapter | Travas, uma emissão por ação e efeito observado. | Entrega incerta para a fila, sem reenvio. |

### Reaproveitamento do caminho de texto

| Peça existente | Uso na voz | Mudança necessária |
| --- | --- | --- |
| Laço de [planejar-retorno-texto.js](../../src/harness/planejar-retorno-texto.js) | Mesmo laço de escolha e argumentos. | Já trata [`parametros` por operação](#ações-do-plano). Falta a composição da voz. |
| [Adapter Jev de retorno](../../src/integracoes/adapters/jev-retorno-texto.js) | Mesma divisão em escolha e argumentos. | Perguntas derivadas dos parâmetros das [operações genéricas](integracoes/adapters/jev.md#perguntas-das-operações-genéricas). |
| [Porta sobre o retrato](#porta-de-interpretação-sobre-o-retrato), política, revalidação e [registro de uso](#registro-de-uso-e-custo) | Caminho de envio ao provedor. | A porta passa a levar a projeção do catálogo e das concessões. Os caminhos atuais de texto e voz ainda não passam por ela. |
| [Preflight](#preflight-local-do-lote-proposto), semântica e [fila com o executor](#fila-com-o-executor-de-operações) | Iguais. | Verificar a regra entre parâmetros antes do primeiro despacho e despachar o envio pela sessão de controle. |
| Sessão de controle do retorno | Travas, desfazer e observação. | Aceitar variação relativa fora da simulação. Hoje só a voz simulada aceita. |
| Enquadramento local de frases do texto | Não usado na voz. | A voz envia a transcrição, como decidido em 09/12/2026. Guardas locais de entrada da voz continuam antes da chamada. |

Divergências observadas no código em 23/12/2026, antes das operações genéricas: o harness expunha `nivel_envio` (nível absoluto no próprio retorno) e `mute_contribuicoes_mesa` (parâmetros de texto, sem candidatos), e as demais operações de mesa só na CLI. `mute_envio_mesa` e `nivel_envio_mesa` recusam `saida: principal`. A voz avalia a ACL por uma configuração local, sem a ACL persistida.

### Operações genéricas do catálogo harness.v1

As operações entram no [catálogo comum](#fonte-dos-schemas-de-parâmetros), com o mesmo ID na CLI. `destino` é uma referência `modelo.saida_digital`: um AUX ou a principal (master). `canal` é uma referência `modelo.canal`.

| Operação | Parâmetros | Permissão avaliada por destino |
| --- | --- | --- |
| `ajustar_nivel` | `destino` e `canal` obrigatórios. Exatamente um entre `variacao` (inteiro de -100 a 100, diferente de zero) e `valor` (inteiro de 0 a 100), em pontos. | AUX: `nivel_envio_mesa` em `{mesa, canal, saida}`. Master: `nivel_canal_mesa` em `{mesa, canal}`. |
| `definir_mute` | `destino`, `canal` e `mute` (booleano: `true` silencia, `false` libera), obrigatórios. | AUX: `mute_envio_mesa`. Master: `mute_canal_mesa`. |
| `desfazer_ajuste` | Nenhum. Restaura o último ajuste observado da mesma pessoa na sessão. | A permissão da ação desfeita, reavaliada. |
| `ajustar_equalizacao` (futura) | `canal`, banda, propriedade (frequência, Q ou ganho) e variação ou valor, com unidade. | A definir com o contrato da escrita. Na master, só o operador de mesa. |

- O subconjunto de JSON Schema não expressa "exatamente um entre `variacao` e `valor`". A declaração da operação leva essa regra, verificada antes do primeiro despacho do lote e de novo pelo executor.
- A escala de 0 a 100 é provisória (PU-12). Passo máximo, teto e cota pertencem ao caso de uso. Valor fora do limite é recusado, sem arredondar ou cortar.
- A variação é aplicada dentro da fila sobre o nível observado.
- O catálogo projetado contém a operação somente com implementação, capacidade e concessão para ao menos um par. No M1, `ajustar_nivel` e `desfazer_ajuste` valem para AUX. `definir_mute` entra quando a sessão de controle executar o mute de envio. Master e equalização entram com capacidade de escrita comprovada. A biblioteca da mesa hoje oferece a equalização só por mensagem de baixo nível, e a equalização depende da capacidade no fork.
- `nivel_envio` e `mute_contribuicoes_mesa` saem da exposição `harness` quando as genéricas os cobrirem, para não haver duas operações com a mesma intenção. Os comandos da CLI permanecem.
- A permissão é escolhida pelo destino. A principal usa sempre a permissão de canal. As [operações de envio a recusam](aplicacao/executor-operacoes.md#master-fora-das-operações-de-envio).

### Execução das operações genéricas

`ajustar_nivel`, `definir_mute` e `desfazer_ajuste` estão no catálogo comum, expostas ao harness e à CLI (`mesa ajustar-nivel`, `mesa definir-mute` e `mesa desfazer`), e executam pelo [executor de operações](aplicacao/executor-operacoes.md).

- Além de `destino` e `canal`, as duas primeiras recebem `mesa`, como as demais operações de mesa. Ela é preenchida localmente e não é escolha do modelo. Na fila, o `escopo` das referências precisa ser a mesma `mesa`, e o executor recebe os IDs.
- A master é o destino `principal`. A permissão é a de canal, e a recusa acontece antes de ler a mesa.
- A regra entre `variacao` e `valor` e o escopo das referências são conferidos em todas as ações do lote antes do primeiro despacho. O executor repete a regra.
- A porta de mesa declara capacidade na unidade `pontos` e informa `nivel` e `mute` observados. A conversão para a escala do equipamento é do adapter da porta. A variação soma ao nível observado e a escrita usa a revisão dessa observação. Resultado fora da capacidade retorna `invalido`, sem cortar.
- O desfazer vale por operador, na memória do processo, com um nível. Só é guardado quando o nível ou mute anterior foi observado e uma nova leitura confirma o efeito. O que o encerra está no [contrato do executor](aplicacao/executor-operacoes.md#o-que-encerra-o-desfazer): um pedido que não emitiu nada o mantém. Revisão alterada retorna `conflito`, e sem ajuste guardado retorna `sem_ajuste_para_desfazer`. Cada invocação da CLI é um processo, portanto ela não desfaz ajustes de invocações anteriores.
- O nível máximo e o passo sem confirmação vêm dos [limites da instalação](dominio/voz/configuracao-servico-voz.md#limites-dos-pedidos). A cota (PU-29) e o passo dos pedidos sem quantidade (PU-28) não têm valor definido. Sem `variacao` nem `valor` o pedido é recusado. A escala e a capacidade informada pela porta também limitam.
- A CLI e o terminal compõem a [porta de nível e mute](integracoes/adapters/soundcraft-ui.md#porta-das-operações-de-nível-e-mute) só sobre a mesa simulada em loopback. Não há porta composta para a mesa física.

### Bateria da conferência local

A [bateria](../../src/harness/avaliar-conferencia.js) passa frases fictícias pelas conferências de nível, mute e processamento, com o plano certo e com cada erro possível dele, um por vez: ação a menos, canal trocado, a mais ou cruzado, retorno trocado, valor, sinal e chave. Frase que deve virar dúvida leva o plano tentador. O resultado lista os planos errados aceitos, que precisam ser zero, e as frases válidas recusadas, que precisam ser só as conhecidas.

Toda frase em que se achar um erro entra nas [frases](../../test/fixtures/frases-conferencia.js) antes da correção. A bateria não mede o Jev, a transcrição, os cadastros nem os demais controles da mesa.

### Nível e mute por voz

Decisão do usuário em 30/12/2026: o plano de `ajustar_nivel`, `definir_mute` e `desfazer_ajuste` só segue quando é igual ao que foi dito. Aceita-se recusar algumas paráfrases para não aplicar um ajuste errado. O Jev continua montando o plano; a [análise local](../../src/harness/valores-nivel.js) apenas confere, antes de qualquer leitura ou escrita.

**O que é conferido.** Todos os efeitos ditos precisam estar no plano, e nenhum outro. A ordem é conferida entre ações do mesmo canal e destino.

| Campo | Regra |
| --- | --- |
| Canal | Dito por número ou nome. Nome que serve a dois canais é dúvida, salvo com o número junto ("computador canal 22"). Sem canal na oração, vale o da oração anterior ("o violão está alto, abaixa 5"); sem nenhum, só o único canal oferecido. |
| Destino | O dito na oração; senão, o dito logo antes ("no retorno da Ana, aumenta 5 no violão") ou o único dito nas orações seguintes ("aumenta o violão e abaixa a voz no meu retorno"); senão, o próprio retorno. Depois de uma oração com outro destino, precisa ser dito de novo. Nome que é canal e destino vale como destino em "retorno da Ana", "para a Ana" e "no da Ana". Quem não tem retorno próprio precisa dizer o destino, salvo quando só há um oferecido. |
| Sentido | Verbo conhecido, ou "mais" e "menos". "Tira 5" e "tira um pouco" diminuem, "tira o violão" e "deixa o violão sem som" silenciam; "tira o mute" e "deixa a voz com som" liberam. "Coloca a voz que está sem som" é queixa, e fica em dúvida. Sem verbo, "mais violão e menos voz" são dois ajustes. |
| Quantidade | Exatamente o número dito. "Para 40" é valor final; "em 40" é valor final com "coloca" e variação com "aumenta". Sem número, só o passo configurado (PU-28). Em decibéis é dúvida: o nível é em pontos. |

"Coloca a Ana em 55 e o violão em 48" tem duas orações com o mesmo verbo. "Aumenta o violão e a voz em 5" aplica 5 aos dois.

**Vocabulário fechado.** Toda palavra das orações de nível e mute precisa ser conhecida: verbo, alvo cadastrado, quantidade ou ligação. A que sobra é dúvida, porque pode ser um canal, um destino, uma correção ou uma desistência ("no retorno da Maria", "quer dizer", "esquece"). A descrição do estado e o que vem depois de "porque" e "que" não pedem nada, mas a dúvida também vale quando citam alvo não reconhecido ou juntam outra oração. Num pedido misto, a ação de nível ou mute dita e ausente do plano também é dúvida.

**Recusa por dúvida, sem efeito:**

- nome solto que pode ser o chamamento de alguém ("Lucas, aumenta 5 no violão");
- negação ("não aumenta o violão"), condição ("se a voz estiver baixa, aumenta") e ressalva ("menos no meu retorno", "aumenta o violão menos a voz");
- conjunto ("silencia tudo", "todos menos a voz");
- sujeito antes do verbo em mais de uma oração ("o violão abaixa 5 e a voz aumenta 3");
- sentido sem verbo conhecido, canal não reconhecido ou dois números para o mesmo alvo;
- `desfazer_ajuste` sem um pedido de desfazer na frase, ou desfazer dito e ausente do plano.

Orações de processamento e de controle ficam com as conferências delas. **Limite:** as formas não foram avaliadas com fala real, e a frase transcrita errado para outro nome cadastrado continua passando.

- `NIVEL-MUTE-CONFERIDO`: plano com canal, destino, sentido ou quantidade diferente do dito, ação a mais ou a menos, frase negada, condicional ou com ressalva resultam em `duvida`, sem leitura nem escrita na mesa simulada; o plano igual ao dito chega à mesa.

### Processamentos de canal por voz

Pedido do usuário em 23/12/2026: a voz segue a CLI e o terminal. Os [processamentos de canal](aplicacao/executor-operacoes.md#processamentos-de-canal) `gate_canal_mesa`, `compressor_canal_mesa`, `deesser_canal_mesa` e `eq_canal_mesa` são os mesmos registros do catálogo comum, com a exposição `harness` declarada: mesmo ID, parâmetros, executor, permissão e regras de unidade, faixa e passo. `canal` é uma referência `modelo.canal`, `mesa` é preenchida localmente e não há `destino`. `processamentos_canal_mesa` é consulta e fica fora do intérprete: a pergunta segue a [leitura da mesa por voz](aplicacao/leitura-mesa-voz.md). Master e barramentos ficam fora.

**Ativação.** As operações só existem onde a composição recebe a porta de processamentos: sem ela, a projeção e a fila não mudam, assim como o retorno por texto. Hoje só o [pedido de voz pelo laço](aplicacao/casos/voz/executar-pedido-pelo-laco.md) a recebe, com a [montagem](../../src/composicao/processamentos.js) que só abre mesa em loopback.

**Autorização.** A projeção oferece a operação somente no canal em que a ACL concede a permissão dela, em `permitidosNoCanal` (`canais` e `operacoes`), separado dos pares (destino, canal). Esses canais levam também `numero`, o número do canal na mesa, para a pessoa poder dizer "canal 3". `desfazer_ajuste` acompanha o canal com processamento concedido. O executor confere a ACL de novo antes da leitura e da escrita, e exige os dois lados de um par vinculado. Os perfis não são testados por nome. No evento padrão valem as mesmas regras, sobre os perfis da participação e os habituais.

**Valores.** Saem somente da transcrição, por [análise local](../../src/harness/valores-processamento.js): cada valor dito vira um candidato com campo, valor e os processamentos possíveis. O Jev escolhe o canal e, para cada campo com candidato, um deles ou `nao_informado`; nunca escreve número.

| Fala | Campo e valor |
| --- | --- |
| "limiar de menos 40 dB" | `limiar-db` = -40 |
| "atenuação", "ganho" e "inclinação" com dB, ou "dB por oitava" | `atenuacao-db`, ganho e a inclinação do filtro citado; sem filtro citado, incerto |
| "ataque", "retenção" ou "liberação" com ms ou segundos | `ataque-ms`, `retencao-ms`, `liberacao-ms` |
| "razão 4 para 1" | `razao` = 4 |
| "passa-altas em 100 hertz", "low cut em 100 hertz", "corta os graves em (ou abaixo de) 100 hertz" | `hpf-frequencia-hz` = 100 |
| "passa-baixas em 8 quilohertz", "high cut em 8 quilohertz", "corta os agudos em (ou acima de) 8 quilohertz" | `lpf-frequencia-hz` = 8000 |
| "400 hertz na banda 2", "Q 2 na banda 2" | `banda2-frequencia-hz`, `banda2-q` |
| "corta 3 dB na banda 2", "reforça 3 dB na banda 2" | `banda2-ganho-db` = -3 ou 3, valor absoluto do ganho da banda |
| "liga", "ativa" ou "deixa ... ligado"; "desliga", "desativa" ou "... desligado" | `bypass` falso; verdadeiro (no de-esser, `ativo` verdadeiro; falso) |
| "coloca ... em bypass", "bypass no ...", "liga o bypass" | `bypass` verdadeiro (no de-esser, `ativo` falso) |
| "tira", "desliga", "desativa" ou "remove o bypass", "sai do bypass", "sem bypass" | `bypass` falso (no de-esser, `ativo` verdadeiro) |
| "joelho suave" ou "joelho duro"; "desliga", "tira" ou "sem joelho suave" | `joelho-suave` verdadeiro ou falso; falso |

A polaridade de uma chave só vem de uma forma reconhecida. Fala com bypass, joelho ou estado ("desligado") fora dessas formas é incerta, assim como desligar um filtro ou uma banda, que não têm chave própria. O filtro se desliga pelo extremo: passa-altas em 20 Hz e passa-baixas em 22050 Hz.

#### Canal de cada processamento

Com mais de um canal na fala, cada valor e cada chave do plano precisa estar no [canal do trecho que o pediu](../../src/harness/canais-por-trecho.js), e todo canal pedido precisa estar no plano. O canal é o dito no trecho; sem ele, o anterior; sem anterior, o seguinte.

- "Desliga o compressor do violão e corta os graves da voz em 100 hertz" só aceita o compressor no violão e o corte na voz.
- "Desliga o compressor do violão e da voz" exige os dois.
- "O violão está alto, desliga o compressor" é do violão quando a fala não cita outro canal nem outro nome.
- Dois canais com valores diferentes no mesmo trecho, como "limiar do gate do violão em menos 40 e do bumbo em menos 30", e "...do violão e na voz, desliga o compressor" são dúvida.
- O trecho do ajuste só pode ter palavras conhecidas, também com um canal só. "Desliga o compressor menos no violão", "se o violão estiver alto" e "da entrada", sem dizer de qual canal, são dúvida. "Desliga o compressor da voz, o violão está bom" é dúvida; numa frase à parte, o comentário não soma o canal dele.
- Canal dito e não concedido, ou nome que não está no cadastro ("o compressor da guitarra", "na guitarra, desliga...", "do violão e guitarra"), recusa o plano: o ajuste dele não passa para o outro canal.
- Fora dos pedidos, só passam o canal sozinho, a descrição ("o violão está bom"), o agradecimento e o chamado antes de um pedido que diz o próprio canal ("Bia, desliga o compressor do violão"). "A voz também" soma a voz ao último pedido. "Faz o mesmo na voz" e "errei, voz" são dúvida.
- O mesmo campo duas vezes no mesmo canal recusa o plano.

#### Cortes de graves e de agudos

A [leitura](../../src/harness/valores-corte.js) é fechada, como a de nível: cada filtro fica com o próprio canal e os próprios valores, e o plano precisa ser igual a isso. Toda palavra ao lado do filtro precisa ser conhecida.

- O canal é o dito junto do filtro; sem ele, o dito antes ou, se não houver, o dito depois. "Corta os graves do violão e da voz" exige os dois canais, e "...do violão em 100 hertz e da voz em 200 hertz" dá a cada um o seu valor. "...em 100 hertz e na voz, desliga o compressor" não diz se a voz entra no corte, e é dúvida.
- Pedido ao lado do corte sem ação correspondente no plano, como "...e silencia", recusa o plano inteiro.
- "Liga o corte de graves em 100 hertz" vale, porque diz o valor. "Desliga", "remove", "cancela", "desfaz" ou "para o corte" é dúvida.
- Também são dúvida: corte sem frequência nem inclinação, com decibéis ou com banda; sentido trocado ("graves acima de 100 hertz", "agudos até 8 quilohertz"); uma só frequência para os dois filtros; negação, condição, ressalva ("menos no violão"), conjunto, descrição ("está em 100 hertz") e pergunta que não comece como pedido ("pode cortar...?").

O número precisa da unidade (dB, Hz ou kHz, ms ou segundos), salvo razão e Q. Sem palavra que indique o campo, só vale quando a unidade serve a um único campo dos processamentos citados.

**Conferência local do plano**, antes de qualquer leitura ou escrita. Ela vale quando o plano tem um processamento ou a fala cita um processamento, um de seus valores ou o timbre (grave, médio ou agudo), mesmo para quem não tem a permissão. Resulta em `duvida`, sem escrita, se:

- o timbre foi citado e nenhuma ação é um processamento, ou sobra timbre além do corte pedido;
- o processamento de uma ação não foi citado, ou um processamento citado ficou sem ação (assim "desliga o compressor" não vira mute);
- o canal de uma ação não foi dito por número ou nome, ou um "canal N" dito ficou sem ação;
- um valor dito ficou sem uso, sobrou número que não é a quantidade de um ajuste de nível do plano, ou um campo não veio de um valor dito;
- o pedido é vago ("um pouco", "bastante"), tem negação, pede variação ("aumenta em 3 dB", sem "para") ou o campo não é único.

**Efeito.** Cada ação passa por preflight, semântica e fila, com a porta de processamentos. Faixa, passo e revisão são conferidos pelo caso de uso na vez de cada ação: a recusa de uma ação posterior conserva as anteriores. Perda de confirmação é `resultado_desconhecido`, sem reenvio. Ação com os valores já na mesa retorna `sem_alteracao` e a fila segue; o pedido só retorna `sem_alteracao` se todas retornarem. `desfazer_ajuste` alcança o último ajuste do mesmo operador na sessão do laço; a fala "desfaz" não deve nomear o processamento.

**Limites.** Nenhuma fala real, mesa física ou provedor foi avaliado.

### Controles por voz

Pedido do usuário em 24/12/2026: os [controles de canal, envio, efeito e grupo de mute](aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute) ficam disponíveis também à voz. Os 16 ajustes são os mesmos registros do catálogo comum, com a exposição `harness`: mesmo ID, parâmetros, executor e permissão. `canal` é referência `modelo.canal`, `saida` é referência `modelo.saida_digital`, `efeito` vai de `fx-1` a `fx-4` e `mesa` é preenchida localmente. As consultas ficam fora do intérprete e seguem a [leitura da mesa por voz](aplicacao/leitura-mesa-voz.md).

**Ativação.** Como nos processamentos, e somente quando a porta composta também lê os controles. Hoje, o [pedido de voz pelo laço](aplicacao/casos/voz/executar-pedido-pelo-laco.md), na CLI com `retorno testar-voz --laco true`, em loopback.

**Autorização.** Só a ACL decide o alcance. A projeção oferece o controle de canal em `permitidosNoCanal`, o de envio AUX nos pares (destino, canal), sem `principal`, e o de efeito e grupo em `permitidosSemCanal`, quando há concessão para algum efeito ou grupo. O executor confere o alvo exato e tudo o que a escrita alcança, antes da leitura e do efeito. Nas regras iniciais, só o perfil de administrador tem essas permissões, pela permissão `todas`, com ou sem evento definido.

**Sentido, alvo e valor.** Uma [análise local](../../src/harness/valores-controle.js) exige que cada oração de um controle case por inteiro com uma forma conhecida. O Jev só escolhe entre opções oferecidas e entre os valores que saíram da transcrição. O pedido é separado em orações pela pontuação e por "e" ou "depois" seguidos de verbo.

| Controle | Forma aceita (exemplos) |
| --- | --- |
| phantom | "liga o phantom do canal 3"; "tira", "desliga" ou "deixa o phantom do canal 3 desligado". Só liga com "liga" ou "ativa" |
| solo | "liga o solo do canal 3", "coloca o canal 3 em solo"; "desliga o solo", "tira o canal 3 do solo" |
| polaridade | "inverte a polaridade do violão"; "desinverte a fase", "restaura a polaridade" |
| pan | "coloca o pan do canal 3 no centro", "joga o pan do violão 30 para a esquerda", "tudo para a direita". Envio: com "no aux 1" ou "no meu retorno" |
| pré/pós | "coloca o envio do canal 3 no aux 2 em pós-fader"; o mesmo com "para o efeito 1" |
| envio e retorno de efeito | "manda o canal 3 no efeito 1 em menos 6 dB"; "silencia o retorno do efeito 1"; "libera" |
| grupo de mute | "liga o grupo de mute 2"; "desliga o grupo de mute dois". `todos` e `efeitos` só como "grupo de mute todos", "grupo de mute dos efeitos", "mute all" ou "mute fx" |
| ganho e atraso | "coloca o ganho do canal 3 em 20 dB"; "coloca o atraso do canal 3 em 10 milissegundos". Verbo de variar exige "para" |
| BPM e parâmetro | "coloca o bpm do efeito 2 em 120"; "coloca o parâmetro 1 do reverb no efeito 1 em zero vírgula três" |

O algoritmo de um parâmetro é o dito na fala, e o executor o confere contra o que a mesa mostra; o modelo não o escolhe.

**Incerto, e por isso sem escrita.** Negação ou pergunta em qualquer parte de um pedido com controle; oração que não é controle e não gera ação, como uma condição; frase sem verbo; número sem unidade ou direção; variação ("em 3 dB" com verbo de variar); dois canais, saídas, efeitos ou grupos na mesma oração; "ganho" em forma de controle num pedido que cita um processamento.

**Conferência local do plano.** As ações de controle precisam ser as intenções ditas, uma a uma e na ordem, com o mesmo alvo e os mesmos valores. Um pedido com phantom não tem nenhuma outra ação nem outra oração. Outra ação do mesmo pedido só alcança canal citado fora das orações de controle. Ação de controle sem fala de controle é `duvida`.

**Efeito.** Preflight, semântica, fila e executor, como nos processamentos. Depois de um phantom aplicado por voz o operador fica sem ajuste a desfazer: "desfaz" nunca religa os 48 V.

**Limites.** Nenhuma fala real, mesa física ou provedor foi avaliado. As formas são um recorte: fala fora delas é recusada, não adivinhada.

#### Saídas, matriz, nome e opções

Pedido do usuário em 24/12/2026: os controles da [segunda leva](aplicacao/executor-operacoes.md#segunda-leva-saídas-mesa-inteira-e-transporte) ficam nas três interfaces. Valem as regras acima. As consultas continuam fora.

| Controle | Forma aceita (exemplos) |
| --- | --- |
| automix do canal | "coloca o canal 3 no grupo A do automix", "tira o canal 3 do automix"; "coloca o peso do canal 3 no automix em menos 3 dB" |
| automix da mesa | "liga o automix do grupo A", "desliga o grupo B do automix"; "coloca o tempo de resposta do automix em 500 milissegundos" |
| dim | "liga o dim", "desliga o dim", "deixa o dim ligado" |
| EQ gráfico | "sobe 1 kHz do gráfico do meu retorno para mais 3 dB", "coloca 31,5 hertz do gráfico da master em menos 6 dB"; "liga o bypass do gráfico do retorno 9" |
| nome do canal | "muda o nome do canal 3 para Violão do Zé", "renomeia o violão para Viola" |
| envio de matriz | "manda o principal na matriz do aux 3 em menos 6 dB", "silencia o aux 1 na matriz do aux 3", "coloca o subgrupo 2 na matriz do aux 3 em pós-processamento" |
| pan de matriz | "joga o pan do principal na matriz do aux 3 30 para a esquerda" |
| ordem aleatória e modo do player | "liga a ordem aleatória", "coloca o player em modo automático" |
| seleção do multipista | "inclui o canal 3 na gravação multipista", "tira o canal 3 do multipista" |
| DigiTech | "liga o digitech do canal 1", "coloca os graves do digitech do canal 1 em menos 20" |

**EQ gráfico.** A frequência dita, com unidade, precisa coincidir com uma das 31 bandas, e o valor é o final: "em 3 dB" com verbo de variar é recusado. O fork não publica as frequências; valem as centrais ISO de 1/3 de oitava, de 20 Hz a 20 kHz, **suposição não conferida na mesa**. A saída é um dos retornos das pessoas ou a master; AUX sem pessoa não tem forma por voz.

**Matriz.** A saída é sempre "matriz do aux N"; "matriz 3" é recusada, por não dizer se é a terceira matriz ou o AUX 3. As opções de saída e fonte vão ao provedor por chaves próprias (`m1`, `f1`), e o plano devolvido a ele também.

**Nome dito.** O pedido inteiro é o comando: o que vem depois de "para" ou "como" é gravado como trecho literal da fala, sem a pontuação final e o "por favor"; a mesa o grava em maiúsculas. Pontuação no meio, `^`, um segundo verbo, outro canal, negação ou pergunta recusam. O provedor recebe o nome somente como parte do texto do pedido: a opção e o plano levam o rótulo `k1`, trocado de volta depois da conferência local.

#### Player e gravação

| Controle | Forma aceita |
| --- | --- |
| player e sessão do multipista | "toca o player", "dá play no player", "pausa o player", "para o player"; o mesmo com "multipista" |
| gravação em 2 pistas e multipista | "inicia a gravação em 2 pistas", "grava em duas pistas", "começa a gravar em multipista", "para a gravação multipista", "encerra a gravação em 2 pistas", "para de gravar em 2 pistas" |
| playlist e faixa | "carrega a playlist Entrada", "troca a playlist do player para Entrada", "carrega a faixa hino.mp3 da playlist Entrada" |

O alvo é sempre dito: "toca a música" e "para a gravação" são recusados. "Para" é verbo somente diante do player, do multipista ou da gravação.

**Playlist e faixa.** O pedido inteiro é o comando. O trecho dito é comparado com as listas que a mesa informa naquele pedido, sem acento, sem caixa e sem espaço repetido. Só a faixa também aceita o nome sem a extensão do arquivo, quando nenhuma coincide por inteiro. A playlist precisa coincidir com exatamente uma, e a faixa, com exatamente um item dela. A lista só é lida para quem tem a permissão da operação. Sem permissão, sem lista ou sem coincidência única, o desfecho é `duvida` sem chamar o Jev. O provedor recebe o nome somente dentro do texto do pedido; a lista nunca.

#### Comandos que trocam a mesa inteira ou o roteamento

Sem volta. Valem as regras acima e, além delas, as desta seção.

| Controle | Forma aceita |
| --- | --- |
| snapshot e cue | "carrega o snapshot Abertura", "carrega o cue Um do show Domingo" |
| soundcheck | "liga o soundcheck", "ativa o soundcheck", "desliga o soundcheck", "desativa o soundcheck" |
| modo matriz | "coloca o aux 3 em modo matriz", "tira o aux 3 do modo matriz" |

- O comando é o único pedido da frase. Snapshot e cue só aceitam "carregar".
- Nome de snapshot e cue segue a regra de playlist e faixa. Sem show dito, só vale o nome que existe em exatamente um show.
- Os quatro comandos e o phantom dependem só do perfil de quem pede, com ou sem evento definido.
- Um comando aplicado, ou de resultado desconhecido, descarta o histórico: "desfaz" em seguida não escreve nada.

### Operações que exigem evento definido

**Retirada em 24/12/2026.** A lista de operações que só valiam com evento definido (PU-52 e PU-62) saiu do código pela decisão da [ACL única](dominio/acesso/gestao-acesso.md#acl-única). Phantom, ganho, filtros, cue e as demais dependem só do perfil de quem pede, com ou sem evento definido. O catálogo deixa de declarar `exigeEvento`, e o motivo `evento_nao_definido` deixa de existir.

### Contexto projetado pela ACL

O retrato local conserva referências, fontes e revisões. O provedor recebe uma projeção com IDs opacos por pedido, mapeados localmente. Regras de inclusão:

1. Entra o par (destino, canal) com canal em uso no evento e concessão da ACL para ao menos uma operação disponível sobre ele. Cada grupo lista apenas as operações concedidas. No piloto, os canais em uso são as `fontes` da configuração. A definição geral de canal em uso está na PU-31.
2. Destino ou canal sem par fica ausente. Não há lista do que foi negado.
3. **Master:** só o perfil de operador de mesa recebe concessões de canal (`nivel_canal_mesa` e `mute_canal_mesa`), como nos [perfis iniciais](dominio/acesso/gestao-acesso.md#perfis-iniciais-pu-05). Sem elas, a master fica fora do contexto e o executor responde `negado` a qualquer pedido que a envolva, mesmo que a resposta do provedor a cite.
4. `proprio` marca o retorno da pessoa conforme o cadastro. A marca não concede acesso.
5. Saem os rótulos e IDs opacos. Nome e ID da pessoa, papéis, regras da ACL, mesa, endereço, vias USB, níveis observados e revisões ficam locais.

Músico com acesso a um único AUX:

```json
{
  "pedido": "aumenta um pouco o violão",
  "destinos": [{ "id": "d1", "rotulo": "meu retorno", "proprio": true }],
  "canais": [{ "id": "c1", "rotulo": "violão" }, { "id": "c2", "rotulo": "voz guia" }],
  "permitidos": [{ "destino": "d1", "canais": ["c1", "c2"], "operacoes": ["ajustar_nivel", "desfazer_ajuste"] }],
  "plano": []
}
```

Operador de mesa, com os auxiliares e a master:

```json
{
  "pedido": "tira três da voz guia na master e muta o violão no retorno do baixista",
  "destinos": [
    { "id": "d1", "rotulo": "retorno do baixista" },
    { "id": "d2", "rotulo": "retorno da cantora" },
    { "id": "dm", "rotulo": "master" }
  ],
  "canais": [{ "id": "c1", "rotulo": "violão" }, { "id": "c2", "rotulo": "voz guia" }],
  "permitidos": [
    { "destino": "d1", "canais": ["c1", "c2"], "operacoes": ["ajustar_nivel", "definir_mute", "desfazer_ajuste"] },
    { "destino": "d2", "canais": ["c1", "c2"], "operacoes": ["ajustar_nivel", "definir_mute", "desfazer_ajuste"] },
    { "destino": "dm", "canais": ["c1", "c2"], "operacoes": ["ajustar_nivel", "definir_mute", "desfazer_ajuste"] }
  ],
  "plano": []
}
```

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_projecao_loop",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    { "nome": "pedido", "tipo": "texto", "restricoes": "obrigatorio; transcricao ou texto integral, tratado como dado" },
    { "nome": "destinos", "tipo": "lista de objeto", "restricoes": "obrigatorio; nao vazia; somente destinos com par permitido; master somente com concessao de canal", "campos": [
      { "nome": "id", "tipo": "texto", "restricoes": "obrigatorio; opaco e unico no pedido" },
      { "nome": "rotulo", "tipo": "texto", "restricoes": "obrigatorio; rotulo compartilhavel" },
      { "nome": "proprio", "tipo": "booleano", "restricoes": "opcional; retorno da pessoa conforme o cadastro" }
    ] },
    { "nome": "canais", "tipo": "lista de objeto", "restricoes": "obrigatorio; nao vazia; somente canais em uso com par permitido", "campos": [
      { "nome": "id", "tipo": "texto", "restricoes": "obrigatorio; opaco e unico no pedido" },
      { "nome": "rotulo", "tipo": "texto", "restricoes": "obrigatorio; rotulo compartilhavel" }
    ] },
    { "nome": "permitidos", "tipo": "lista de objeto", "restricoes": "obrigatorio; derivada da ACL do pedido", "campos": [
      { "nome": "destino", "tipo": "texto", "restricoes": "obrigatorio; id de destinos" },
      { "nome": "canais", "tipo": "lista de texto", "restricoes": "obrigatorio; ids de canais" },
      { "nome": "operacoes", "tipo": "lista de texto", "restricoes": "obrigatorio; ids do catalogo projetado" }
    ] },
    { "nome": "plano", "tipo": "lista de objeto", "restricoes": "obrigatorio; vazia na primeira rodada", "campos": [
      { "nome": "posicao", "tipo": "inteiro", "restricoes": "obrigatorio; consecutivo desde 1" },
      { "nome": "operacao_id", "tipo": "texto", "restricoes": "obrigatorio; id do catalogo projetado" },
      { "nome": "parametros", "tipo": "objeto", "restricoes": "obrigatorio; referencias pelos ids opacos" }
    ] }
  ],
  "referencias_entidades": ["modelo.harness_contexto", "modelo.harness_catalogo"],
  "limitacoes": "Projecao local implementada; plano das rodadas seguintes e envio ao provedor sem codigo. Ambiguidade entre rotulos iguais retira a condicao de interpretar e resulta em duvida."
}
```

A filtragem da projeção não substitui a revalidação: o executor avalia cada ação contra a ACL persistida, por destino.

#### Implementação da projeção

`criarComposicaoContextoAcl({ banco, operacoesMesa }).projetar({ pedido, mesa, destinos, canais, proprio? })` usa o autor, a ACL persistida e a concessão por destino do [executor](#execução-das-operações-genéricas). A política `projetarContextoPelaAcl`, no harness, recebe os candidatos locais `{ id, rotulo }` e um `permite` injetado, sem regra por perfil.

- Os candidatos vêm do chamador. O filtro de canal em uso (PU-31) entra na escolha de `canais`, antes desta chamada.
- O sucesso separa `projecao`, o único conteúdo que pode sair, de `mapa` (IDs opacos para locais), `catalogo` (operações com ao menos um par) e `revisoes` do evento e da ACL.
- IDs opacos são numerados só entre os itens incluídos. `desfazer_ajuste` aparece no par com concessão de nível ou de mute.
- Recusas, sem projeção: `entrada_invalida`, `nada_concedido`, `rotulo_ambiguo` (desfecho `duvida`), `conflito` de revisão e `indisponivel`, inclusive sem evento definido quando a composição não habilita o evento padrão.
- Com `eventoPadrao`, habilitado pelo pedido de voz pelo laço, a ausência de evento lida com sucesso projeta pelo [acesso do evento padrão](aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md). `revalidar` vale durante a interpretação; `revalidarEfeito`, antes de cada efeito, deixa a troca de evento para a avaliação do executor.
- Capacidade da mesa e sessão ainda não filtram o catálogo.

#### Porta de interpretação pela ACL

`criarPortaInterpretacaoAcl({ provedores, autorizarEnvio, revalidarContexto, registrarUso, limiteBytes, prazoMs, agora? })` envia uma rodada do laço ao provedor. Fica em `src/harness/porta-interpretacao-acl.js` e é neutra quanto ao provedor: cada item de `provedores` declara `montar(rodada)`, `consultar(envio, { signal })`, `validar(envio, resposta)` e `traduzir(rodada, resposta)`. Os quatro vêm do [adapter Jev](integracoes/adapters/jev.md#perguntas-das-operações-genéricas).

`interpretar({ selecao, consentimentoId, pedidoId, contexto, plano, operacao?, signal? })` recebe em `contexto` a `projecao`, o `catalogo` e as `revisoes` da [projeção pela ACL](#implementação-da-projeção). A porta não lê o `mapa` de IDs opacos. Sem `operacao`, é a rodada de escolha; com ela, a de argumentos.

- `montar` recebe cópias de `{ projecao, catalogo, plano, operacao? }` e devolve `{ state, questions, expectativas }`, ou `{ erro }` sem chamada. `limiteBytes` vale sobre esse envio.
- `revalidarContexto(revisoes)` e `autorizarEnvio({ pedidoId, consentimentoId, revisoes })` precisam devolver literalmente `true` antes da chamada, após a resposta e após a validação. Recusam com `contexto_obsoleto` e `negado`; exceção vira `indisponivel`.
- `consultar` é chamada uma única vez por rodada e devolve `{ resposta, medicao? }`. Não há nova tentativa. Falha vira `falha`, e resposta que `validar` não aceita vira `resposta_invalida`.
- O sucesso é `{ estado: "interpretado", resultado, uso }`, em que `resultado` é a tradução local: `operacao`, `fim`, `duvida` ou `argumentos`.
- Cada chamada iniciada produz o mesmo [registro de uso](#registro-de-uso-e-custo), com `retrato_id` nulo, porque a projeção pela ACL não tem identificador de retrato. Falha ao registrar retorna `falha_registro`, sem resultado.
- `prazoMs` vale por rodada. O sinal do chamador permite cancelar. Na voz não há limite de ações nem de duração total. Custo e confiança seguem na PU-30.

`criarEtapasInterpretacao(porta, { selecao, consentimentoId, pedidoId, contexto, signal? })` liga a porta ao [laço](#ações-do-plano). Devolve `dados` (`catalogo` e `opcoes`, os IDs opacos) e `etapas` (`escolher` e `resolver`). A `mesa` de `contexto.mapa` é acrescentada localmente aos argumentos e retirada do plano enviado. O preflight, a tradução dos IDs opacos e o executor continuam com o chamador. A composição do teste de voz compõe a porta no [pedido de voz pelo laço](aplicacao/casos/voz/executar-pedido-pelo-laco.md), somente com mesa e transporte simulados; nenhum argumento de CLI o seleciona.

### Invariantes, falhas e provas

| Invariante | Onde vive | Sucesso e recusa a demonstrar |
| --- | --- | --- |
| Quem fala vem do vínculo da entrada, fora do evento padrão. | Aplicação, antes da transcrição chegar ao provedor. | Via vinculada usa os papéis da pessoa. Via sem vínculo ou troca de geração não gera chamada nem escrita. |
| Contexto limitado pela ACL. | Projeção. | Músico vê o próprio AUX. Nenhum rótulo ou ID não concedido aparece no corpo HTTP. |
| Master só com concessão de canal. | ACL, aplicada pela projeção e pelo executor. | Operador ajusta a master. Dirigente e músico não a veem, e uma resposta forjada com ela termina em `negado` sem escrita. |
| Argumentos só das tabelas enviadas. | Adapter e preflight. | Par permitido vira ação. Par fora de `permitidos` descarta o plano. |
| Plano inteiro antes do primeiro efeito. | Laço, preflight e fila. | Duas ações executam em ordem. `duvida` na segunda não escreve a primeira. |
| Variação limitada. | Caso de uso do ajuste. | Passo configurado aplicado sobre o nível observado. Acima do passo máximo ou do teto, recusa. |
| Uma emissão por ação. | Sessão de controle. | Efeito observado. Entrega desconhecida para a fila sem reenvio e conserva os efeitos anteriores. |

## Cadastros por voz

**Pedido do usuário (23/12/2026):** o Jev deve fazer o que a CLI e o terminal fazem, como cadastrar pessoas e equipamentos, criar os vínculos e criar evento por voz. Contrato proposto. Têm código, em simulação, a [declaração no harness e os candidatos de trecho](#declaração-no-harness-e-candidatos-de-trecho), as [perguntas fechadas](#contexto-local-do-cadastro) e a [execução](#execução-do-cadastro-por-voz) de `pessoa_cadastrar`, `equipamento_cadastrar` e `vinculo_entrada_definir`, além da [escala](#escala-de-evento-por-voz), dos [vínculos](#vínculos-por-voz) e de [criar](#criar-evento-por-voz), [selecionar e encerrar evento](#selecionar-e-encerrar-evento-por-voz) e da [manutenção](#manutenção-por-voz). Usa o mesmo [loop](#loop-de-interpretação-com-jev), [catálogo comum](#fonte-dos-schemas-de-parâmetros) e executor dos ajustes de mesa. Entrega: VOZ-CADASTROS.

Exemplo: "cadastra a Maria Souza, cadastra o microfone dela, um SM58, e põe na entrada 5" gera três ações em ordem: `pessoa_cadastrar`, `equipamento_cadastrar` e `vinculo_entrada_definir`.

### Paridade do catálogo

Cada operação exposta declara `exposicao.harness` com `escopo: "cadastro"`, `efeito: "cadastro"`, `capacidade` igual ao ID, `confirmacao: "politica_local"`, `revisao_exigida` quando a operação recebe revisão, e a origem de cada parâmetro. A permissão é `gestao_<id>` no escopo `{cadastro: <grupo>}`, e a das mesas segue as [operações genéricas](#operações-genéricas-do-catálogo-harnessv1). O [ator vem da entrada](dominio/acesso/gestao-acesso.md#acesso-às-operações-de-cadastro-pela-voz), nunca do operador local.

| Origem do parâmetro | Quem produz | Exemplos |
| --- | --- | --- |
| `referencia` | Jev escolhe entre candidatos consultados localmente, com IDs opacos. | pessoa, equipamento, equipe, papel, evento, etapa, canal, saída. |
| `trecho` | Jev escolhe um [trecho da transcrição](#valores-livres), copiado sem alteração. | nome de pessoa, equipamento, equipe, papel, etapa e evento. |
| `fechado` | Jev escolhe entre enum, booleano ou inteiros enumerados, com `nao_informado`. | função de áudio, tipo de equipamento, entrada, canal, retorno digital. |
| `local` | A aplicação preenche. O valor não vai ao provedor. | `id` e `codigo` novos, `mesa`, `porta` única, `revisao`, `encarnacao`, evento atual. |

| Onda | Operações | Observações |
| --- | --- | --- |
| 1: o pedido do usuário | `pessoa_cadastrar`, `equipamento_cadastrar`, `vinculo_entrada_definir`, `evento_criar`, `evento_adicionar_participante`, `evento_adicionar_equipamento`, `evento_selecionar`, `evento_etapa_trocar` | `tipo` do equipamento é escolha entre os tipos do cadastro e a lista inicial (microfone, instrumento, fone, mesa). Porta e função de áudio são locais para microfone e instrumento. O [nome do evento](dominio/eventos/evento.md#nome-do-evento) é o trecho dito, e o `id` é derivado dele. |
| 2: manutenção | `pessoa_atualizar`, `pessoa_inativar`, `pessoa_reativar`, `pessoa_associar_papel`, `pessoa_remover_papel`, `pessoa_associar_equipamento`, `pessoa_remover_equipamento`, `equipamento_atualizar`, `equipamento_inativar`, `equipamento_reativar`, `vinculo_entrada_remover`, `vinculo_retorno_definir`, `vinculo_retorno_remover`, `papel_atualizar`, `evento_atualizar`, `equipe_criar`, `equipe_atualizar`, `equipe_adicionar_integrante`, `equipe_remover_integrante`, `evento_remover_participante`, `evento_remover_equipamento`, `evento_etapa_criar`, `evento_etapa_renomear` | Mesmas regras da CLI, incluindo a proteção do papel administrador e do último administrador. A edição de portas ainda não é exposta por voz; `papel_cadastrar` tem declaração, mas está bloqueado. |
| 3: administração | `equipe_excluir`, `acl_conceder`, `acl_revogar` | Exigem confirmação individual e as concessões da ACL. Gestão de ACL por voz aceita somente o evento atual e o alcance `qualquer`. `papel_excluir` e `evento_excluir` estão declarados, mas bloqueados; `evento_etapa_excluir` ainda não é exposto. |
| Consultas | Consultas e listagens básicas de pessoa, equipamento, evento, equipe e papel, e as [consultas de relações](#consultas-de-relações-por-voz) | Retornam somente os campos autorizados. Patch, conexão de rede, configurações, ACL, histórico e detalhe de uma etapa ficam na CLI e no terminal. As leituras da mesa seguem [contrato próprio](aplicacao/leitura-mesa-voz.md), fora do intérprete. |

As operações de mesa da CLI ficam cobertas por `ajustar_nivel`, `definir_mute` e `desfazer_ajuste`. `nivel_envio` e `mute_contribuicoes_mesa`, hoje expostas, saem conforme as operações genéricas.

A conexão externa de portas por voz está em implementação. O primeiro recorte, suas permissões de leitura, confirmação e conferência local de cada par estão descritos na [proposta da ação](aplicacao/casos/voz/executar-acao-cadastro.md#conexão-entre-portas-por-voz--proposta); a expansão de intervalos e o cadastro de amplificadores e medusas com múltiplas portas continuam pendentes.

**Etapas por voz — contrato da próxima implementação.** `evento_etapa_criar`, `evento_etapa_renomear` e `evento_etapa_excluir` reutilizam as operações e regras de revisão da CLI. A etapa é identificada pelo par `(evento, etapa)`: nomes iguais em eventos diferentes não são intercambiáveis. O pedido identifica um evento, que a aplicação resolve entre candidatos autorizados. No recorte inicial, evento não informado resulta em dúvida ou recusa, inclusive quando existe evento atual: não é possível comprovar que uma referência omitida pelo intérprete não foi dita. Para renomear ou excluir, oferece somente etapas cujo nome e evento possam ser projetados conforme a ACL, identifica o evento no rótulo e mantém sua identidade no escopo local da referência. A aplicação confere o par escolhido antes do efeito; ambiguidade, referência de outro evento, ausência de acesso ou mudança do evento resulta em recusa sem escrita. O intérprete escolhe apenas candidatos apresentados e trechos da fala; identificadores novos, encarnação e revisão são resolvidos localmente. O preflight e o despacho verificam ACL, origem, identidade do evento e revisão novamente. A exclusão exige confirmação explícita da própria ação na via prevista; confirmação ausente, de outra via ou desatualizada não produz efeito. Conflito ou resultado desconhecido não é reenviado automaticamente. O escopo inicial não expõe leitura de etapas ou dados não autorizados ao intérprete nem à resposta.

Para renomear, a identificação inicial é deliberadamente restrita: antes da primeira palavra `para` ou `como`, a frase deve mencionar `evento` seguido do nome completo do evento e `etapa` seguido do nome completo da etapa, em qualquer ordem. O delimitador é obrigatório. Os trechos têm de ser distintos; nomes normalizados iguais não são resolvidos automaticamente. O nome novo depois do delimitador não identifica a etapa anterior. Exemplo: “no evento Culto especial renomeie a etapa Ensaio para Louvor”; sem ambas as menções, não oferecer a etapa nem escrever. O filtro é local, usa apenas nomes autorizados e os componentes não são enviados como metadados ao intérprete.

A fronteira após o nome também é explícita: o nome do evento termina antes de `renomeie` ou `renomear` ou imediatamente antes do delimitador; o nome da etapa termina antes de `do evento`, `no evento` ou imediatamente antes do delimitador. Não se interpreta um prefixo de nome como se fosse o nome completo. Nomes que contêm o primeiro delimitador ou não se encaixam nessa forma são recusados neste recorte.

O novo nome deve coincidir integralmente com o trecho logo após o delimitador, até o fim da frase ou até uma vírgula ou ponto e vírgula que separe o próximo pedido. A comparação ignora diferenças de acentos, maiúsculas e sequência de espaços. A aplicação valida essa correspondência localmente antes do despacho; um trecho anterior, um prefixo do nome novo ou uma divisão ambígua é recusado. Para este recorte, comandos posteriores devem ser separados por vírgula ou ponto e vírgula; nomes com esses separadores não são aceitos por voz.

**Estado observado:** o catálogo expõe `evento_etapa_trocar`; criar e renomear estão em implementação e ainda aguardam validação completa da revisão atual. Excluir ainda não está exposto. A etapa criada não é oferecida como referência a ações seguintes: o laço ainda não preserva o evento junto ao ID, e a reutilização poderia atuar em etapa homônima de outro evento. A implementação deve associar candidatos ao evento resolvido, obter revisão e encarnação sem fornecê-las ao intérprete e cobrir sucesso, homônimos em eventos distintos, recusa por ACL, confirmação ausente ou de outra via e conflito de revisão, verificando a ausência de escrita nas recusas.

O recorte de criação foi exercitado no banco JSON. O banco SQLite experimental não compõe atualmente todas as portas exigidas pelo laço de cadastro, incluindo vínculos de entrada e retorno; a tentativa integrada parou antes do despacho. A revalidação dentro da transação SQLite também exige examinar a compatibilidade com leituras transacionais aninhadas antes de declarar suporte. Os logs locais preservam as primeiras tentativas; não há evidência de criação por voz nesse adapter.

Ficam fora da voz, por proposta sujeita à PU-35:

| Fora | Motivo |
| --- | --- |
| Recuperação do administrador | É do instalador e não está no catálogo da CLI. Por voz seria autoconcessão. |
| Concessões do papel administrador e permissões administrativas, de histórico e restauração | O catálogo já as recusa em qualquer interface. |
| Confirmação do patch observado | Exige revisar as diferenças na tela, na mesma sessão. |
| Comandos do piloto: configuração, simulações, testes, comissionamento, sessões, transcrição de arquivo e troca de etapa simulada | Ferramentas de ensaio, com caminhos de arquivo e autorizações explícitas por invocação. |
| Edição do levantamento (`instalacao registrar`, `porta`, `fonte` e `retorno`) e `ensaio`/`retorno escolher` | Levantamento por arquivo e cadastro provisório do piloto. O vínculo de entrada e os cadastros comuns cobrem o uso por voz. |

### Valores livres

O Jev não tem tipo de pergunta de texto livre nem de extração. Os [tipos disponíveis](https://docs.typesafe.ai/primitives.md) são Choice, Score, Noul e Box, todos limitados às opções enviadas, e a documentação afirma que o [Jev não é treinado para gerar texto](https://docs.typesafe.ai/model-jaggedness.md). O caminho documentado pelo fornecedor é o [código gerar candidatos e o Jev escolher um, copiado sem alteração](https://docs.typesafe.ai/cookbooks/pre_parsed_value_extraction_cookbook.md). Consulta em 23/12/2026.

1. A aplicação separa a transcrição em palavras e gera os trechos contíguos de até 6 palavras, sem pontuação nas bordas. O limite é configurável.
2. Para cada parâmetro `trecho`, um Choice com os trechos e `nao_informado`, e um [Noul que pergunta se o pedido informa o valor](https://docs.typesafe.ai/patterns/companion-noul.md). Noul e Choice precisam concordar: a discordância resulta em `duvida`. Quando os dois dizem que o valor não foi informado, o parâmetro obrigatório resulta em `duvida` e o opcional é omitido. Os limiares do Noul não têm padrão (PU-30): sem eles, ou com probabilidade entre os dois, o resultado é `duvida`. Um [Choice aceita até 255 opções](https://docs.typesafe.ai/primitives/choice.md). Acima disso, recusar por limite, sem truncar.
3. O valor é o texto da transcrição. A aplicação não corrige grafia. O nome gravado aparece no histórico e é corrigido pela CLI ou pelo terminal.
4. `id` e `codigo` novos são derivados localmente do nome, sem acentos e com hífens. O modelo não os vê nem os escolhe.

A avaliação precisa medir trechos sobrepostos ("Maria" e "Maria Souza"), porque o fornecedor registra [preferência pelas primeiras opções](https://docs.typesafe.ai/model-jaggedness.md), e nomes próprios em pt-BR, cujo suporte não está documentado. Se o trecho não atingir o critério, as alternativas são um provedor gerativo só para a extração, pela [porta de interpretação](#porta-de-interpretação-sobre-o-retrato), que acrescenta destinatário, custo, consentimento e texto que pode não ter sido dito, ou um diálogo campo a campo, que depende de canal de resposta e de estado de conversa. Nenhuma das duas faz parte deste desenho.

### Declaração no harness e candidatos de trecho

A declaração de um cadastro em `exposicao.harness` usa `escopo: "cadastro"` e acrescenta `origens`, um objeto com a origem de cada parâmetro. `projetarOperacoesHarness` lança erro, sem projetar, quando a declaração foge destas regras:

- `efeito` é `"cadastro"`, `capacidade` é o ID da operação e `confirmacao` é `"politica_local"`.
- `origens` tem exatamente os nomes dos parâmetros. `origens`, `referenciaOpcional` e `valores` só existem no escopo `cadastro`.
- `referencia` vale para os nomes de `referencias`, e somente para eles.
- `referenciaOpcional` pode nomear uma referência obrigatória do catálogo comum que a voz pode omitir. A projeção marca só essa referência como opcional e a aplicação preenche o valor antes do despacho.
- `trecho` vale para parâmetro `texto` sem `formato`.
- `fechado` vale para `enum`, `booleano`, `inteiro` com `minimo` e `maximo`, e para `texto` ou `inteiro` com opções em `valores[nome]`, lista não vazia, sem repetição, do tipo do parâmetro e dentro dos limites dele. São no máximo 254 opções, porque `nao_informado` ocupa uma das 255 do Choice.
- `local` retira o parâmetro da projeção. A aplicação o acrescenta depois do planejamento, e uma resposta que o cite é recusada como parâmetro desconhecido.
- `cria`, opcional e só no escopo `cadastro`, é o tipo de referência do item que a operação cria, como `modelo.pessoa`. A projeção o copia para a operação do catálogo.

No `harness.v1`, o parâmetro projetado leva a origem em `restricoes.origem` (`referencia`, `trecho` ou `fechado`), e as opções de `valores` em `restricoes.enum`. A validação semântica recusa origem incoerente com o tipo.

`gerarCandidatosTrecho(transcricao, { maximoPalavras?, maximoTrechos? })`, em `src/harness/candidatos-trecho.js`, devolve `{ valido: true, trechos }` com os trechos contíguos de até 6 palavras, sem repetição. Sem `maximoPalavras`, uma frase que excede o limite usa trechos de até 5 e depois de até 4 palavras; além disso, recusa. Palavra é o que há entre espaços, da primeira à última letra ou número; o que não tem letra nem número é ignorado. Cada trecho é o segmento original da transcrição entre a primeira e a última palavra, inclusive a pontuação interna. `maximoTrechos` vai até 254. Excedê-lo recusa com `limite`, sem truncar, e texto vazio ou opção inválida recusa com `entrada_invalida`. Pedidos de mais de 44 palavras distintas encurtam os trechos, e acima de 65 são recusados.

O cadastro por voz e o preflight usam `gerarCandidatosTrechoPaginados`: primeiro tentam esse recorte; se ultrapassar as 254 opções, geram todos os trechos contíguos de até quatro palavras, sem truncar. A soma dos bytes dos trechos tem teto de 64 KiB, e a composição e o transporte aplicam seus próprios limites. O adapter separa as opções em páginas dentro da mesma chamada, sem aceitar escolhas contraditórias. A função limitada original continua disponível para seus consumidores anteriores.

O [laço](#ações-do-plano) recebe os `trechos` junto com `catalogo` e `opcoes`. Valor de parâmetro `trecho` fora dessa lista, ou sem lista, resulta em `interpretacao_invalida`, e o plano não sai do laço.

### Contexto local do cadastro

`montarContextoCadastro({ pedido, catalogo, cadastros, revisoes })`, em `src/harness/contexto-cadastro.js`, recebe os cadastros já filtrados pela autorização, como `{ [tipo]: [{ id, rotulo, escopo? }] }`, e devolve `projecao`, `catalogo`, `opcoes`, `mapa` e `revisoes` para a [porta pela ACL](#porta-de-interpretação-pela-acl).

- Só entra o cadastro com ao menos uma palavra do rótulo no pedido, sem contar `a`, `as`, `o`, `os`, `e`, `de`, `da`, `do`, `das` e `dos`, comparada sem acentos e caixa.
- O rótulo enviado tem somente as palavras ditas, com a grafia do pedido, na ordem do cadastro. Os IDs são opacos (`r1`, `r2`), numerados só entre os incluídos. A projeção leva `pedido`, `plano`, `trechos` e `candidatos`; IDs locais ficam no `mapa`.
- A opção é `ambiguo` quando outro candidato do mesmo tipo casa com todas as palavras ditas dela. A marca é local, e o laço devolve `duvida` quando o provedor a escolhe.
- `trechos` só é gerado se o catálogo tiver parâmetro de trecho. Acima do [limite](#declaração-no-harness-e-candidatos-de-trecho), o contexto é recusado com `limite`.

No plano, a referência a um item citado é o ID opaco. A referência ao item criado por uma ação anterior é `{ "tipo": "modelo.pessoa", "acao": 1 }`, em que `acao` é a posição da ação. Ela vale somente para trás e quando a operação daquela posição declara `cria` com o mesmo tipo. Exceção estritamente unidirecional: um item criado como `modelo.equipamento` também é compatível com parâmetro `modelo.equipamento_consultavel` da operação `equipamento_consultar`; a direção inversa, outras operações e os demais tipos divergentes são recusados. O tipo na referência deve continuar igual ao tipo exigido pelo parâmetro. `traduzirReferenciasCadastro` troca os IDs opacos por `{ tipo, id, escopo }` antes do preflight; a referência a ação segue como está. O ID do item criado não existe no planejamento: a composição o resolve localmente na execução, a partir da posição.

**Próxima versão (CADASTRO-APELIDOS-CONJUNTOS, a implementar):** a [resolução local](aplicacao/identificacao-cadastro.md#resolução-local) acrescenta apelidos e atributos do equipamento e substitui a inclusão por qualquer palavra e a marca `ambiguo` descritas acima. O rótulo continua só com palavras do pedido.

### Referências, ambiguidade e duplicidade

- Só viram candidatos os cadastros cujo nome tem ao menos uma palavra presente na transcrição, comparada sem acentos e caixa. O evento atual e a mesa única entram localmente. O provedor não recebe a lista inteira. O usuário autorizou o envio dos nomes de pessoas e equipamentos citados na frase (PU-36, 23/12/2026).
- "O microfone do João" é resolvido pelo rótulo local do equipamento com o nome de quem o usa no evento ou o tem como opção.
- Depois da escolha, a conferência local verifica se outro candidato casa com as mesmas palavras ditas. Nesse caso o resultado é `duvida`, sem plano nem efeito. Referência implícita sem nome no pedido resulta em `duvida`.
- Cadastrar um nome que, normalizado, já existe no mesmo tipo, ativo ou inativo, resulta em `nome_duplicado`, sem efeito. A regra é da voz. A CLI e o terminal continuam aceitando homônimos com IDs distintos.
- Uma ação pode citar o que uma ação anterior do plano cria ("o microfone dela"). A [referência aponta para a posição da ação](#contexto-local-do-cadastro), entra nos candidatos das posições seguintes e é conferida pelo laço e pelo preflight. A execução segue a ordem. Se uma ação falhar, as anteriores permanecem e as posteriores ficam pendentes.
- O custo segue a PU-30. O pedido de cadastro com vínculo pede ao menos três ações, mais que as duas do ensaio de texto.

### Cenário de referência: evento novo por voz

**Fluxo decidido pelo usuário (23/12/2026, PU-34):** do geral para o restrito. Sem evento vale o [evento padrão](dominio/acesso/gestao-acesso.md#evento-padrão-sem-evento-definido), e qualquer pessoa, em qualquer microfone, pode selecionar um evento cadastrado, como em "agora é o culto da equipe do Felipe". O Jev escolhe entre os cadastrados, e a seleção passa a aplicar os perfis e as concessões desse evento. Um evento novo é pedido numa única frase, mas criá-lo não o torna ativo: a ativação exige um pedido explícito de seleção por voz, CLI ou TUI (PU-38, resolvida em 23/12/2026). Contrato proposto; o recorte com código está em [criar evento por voz](#criar-evento-por-voz).

Frase de referência, nas palavras do usuário (o trecho "..." é dele):

> "teremos um novo evento, será a cantata de natal, usaremos o microfone azul sem fio para a Michele, violão no canal 7 da medusa e quem vai tocar é o Felipe, o Felipe vai cantar no microfone preto com fio e ele será o dirigente, o operador da mesa vai usar o canal 20, ..."

Plano esperado, nesta ordem:

| Passo | Operação | Conteúdo |
| --- | --- | --- |
| 1 | `evento_criar` | Cantata de natal. |
| 2 | `equipamento_cadastrar`, só para o que não existir | Microfone azul sem fio, violão e microfone preto com fio. |
| 3 | `vinculo_entrada_definir` | Violão no canal 7 da medusa e os demais vínculos que o pedido informar. |
| 4 | `pessoa_cadastrar`, se necessário, e `evento_adicionar_participante` | Michele; Felipe como músico e dirigente; o operador de mesa (PU-37). |
| 5 | `evento_adicionar_equipamento` | Quem usa cada equipamento e em que canal; o operador no canal 20. |
| 6 | `evento_selecionar`, só com pedido explícito de seleção | Aplica o evento como o atual, com os perfis dos papéis informados. A frase da cantata não basta para isso: sem um pedido explícito de seleção, o plano para em `evento_criar` a `evento_adicionar_equipamento` e o evento segue criado, mas não ativo. |

O que o cenário exige e ainda não existe:

- **Equipe do evento.** "O culto da equipe do Felipe" precisa de candidatos que descrevam cada evento pela equipe ou pelos participantes. A associação entre evento e equipe segue indefinida (PU-42).
- **Canal da medusa.** Passa por equipamento de conexão e vale a cadeia do [vínculo de entrada](dominio/instalacao/vinculo-entrada.md#identidade). O vínculo grava a entrada física da mesa, e falta definir como o canal 7 da medusa chega a essa entrada.
- **Perfis no evento novo.** Os papéis só dão acesso com as concessões aplicadas ao evento, e o papel de operador de mesa (administrador) é hoje reservado ao instalador (PU-37).
- **Plano longo.** O pedido pede da ordem de 10 a 15 ações (PU-30).

Lacunas já resolvidas no cadastro, ainda sem exposição ao harness:

- **Equipamento citado por descrição.** O cadastro tem os [atributos descritivos](dominio/equipamentos/equipamento.md#atributos-descritivos) opcionais `cor`, `conexao`, `modelo` e `fabricante`, como em "o microfone azul sem fio".
- **Evento citado por nome.** O evento tem [nome](dominio/eventos/evento.md#nome-do-evento) obrigatório e único, como "Cantata de Natal".

Continuam abertos: o operador não informado e a ativação sem operador (PU-37), e a falha no meio do plano (PU-39). As datas e o término do evento seguem o [calendário](dominio/eventos/calendario.md).

### Ordem das entregas

**Decisão do usuário (23/12/2026):** "quero atualizar o voz para seguir junto com a cli e tui, e depois implementar para as 3 os metodos que faltam do fork". A ordem é: primeiro a voz alcança a CLI e a TUI; depois os métodos que faltam do fork entram nas três interfaces.

### Ator e candidatos por voz

O ator é a pessoa vinculada à entrada de áudio capturada. A composição o resolve por uma porta; hoje a origem é o vínculo de `canal_usb` da configuração do piloto. A identidade do terminal não participa.

- Cada operação exposta é oferecida somente com `gestao_<id>` no escopo `{cadastro: <grupo>}`, pela ACL do evento atual, que sem evento definido é o evento padrão. Sem nenhuma, o pedido é `recusado` com `nada_concedido`, sem chamada ao Jev.
- Os candidatos são consultados somente para os tipos que uma operação concedida referencia e somente com autorização de leitura para `nome` e/ou `id`; sem esses campos não há consulta de candidatos. As variantes para reativação só listam itens inativos; o tipo específico de consulta de equipamento inclui a mesa ativa, que continua excluída do tipo usado por escrita.
- Os rótulos contêm somente os campos `nome` e/ou `id` autorizados. A projeção inclui somente palavras ditas, sem atributos descritivos nem relações não autorizadas.
- A concessão é conferida de novo antes de cada efeito, e a revisão do evento e da ACL precisa ser a interpretada.

Casos de uso: [selecionar candidatos do cadastro](aplicacao/casos/voz/selecionar-candidatos-cadastro.md) e [listar candidatos](aplicacao/casos/voz/listar-candidatos-cadastro.md).

### Guarda da frase do cadastro

Conferência determinística, além do julgamento do provedor. Qualquer falha resulta em `duvida`, sem gravação.

- `não`, `nem`, `nunca` ou `jamais` na frase: `negacao_na_frase`, antes de chamar o provedor.
- Número dito, em algarismos ou por extenso a partir de dois, que nenhum parâmetro do plano usa: `numero_nao_usado`. Vale o número dentro de um nome escolhido ou citado.
- `evento_selecionar`, `evento_encerrar`, `pessoa_inativar`, `equipamento_inativar` e as remoções de vínculo, participante, uso, opção da pessoa e integrante da equipe exigem um verbo explícito na frase (para a seleção, também "agora"): `pedido_sem_verbo_explicito`.

### Criar evento por voz

`evento_criar`, `evento_adicionar_participante` e `evento_adicionar_equipamento` seguem a ordem do [cenário de referência](#cenário-de-referência-evento-novo-por-voz).

- `evento_criar` recebe só o nome dito; o ID é derivado dele e participantes entram por ação própria. Nome repetido resulta em `nome_duplicado`.
- Criar não grava concessões: as regras gerais da [ACL única](dominio/acesso/gestao-acesso.md#acl-única) valem em todo evento.
- Dar o papel `administrador` exige a permissão `atribuir_perfil_administrador` (`acesso_negado`). O retorno digital não é informado por voz. O canal do uso vai de 1 a 24 e é só a informação dita: não descreve o caminho pela medusa.
- Uma pessoa tem um papel por pedido, o dito em `evento_adicionar_participante`.
- Criar não torna o evento atual (PU-38). O mesmo pedido pode mandar selecioná-lo, mesmo sem ninguém na escala dele.
- A falha de uma ação interrompe o plano: o que já foi gravado fica, é informado por posição, e o evento não é selecionado (PU-39).

### Escala de evento por voz

Em 24/12/2026 o usuário confirmou que o operador pode mudar a escala de evento já cadastrado (PU-59). A ACL do contexto vigente decide cada `gestao_<id>`.

- `evento_adicionar_participante`, `evento_remover_participante`, `evento_adicionar_equipamento` e `evento_remover_equipamento` usam o evento citado ou criado no pedido. Sem nome, a voz preenche o ID do evento atual, que pode ser o evento padrão. Se houver candidato de evento citado e a escala omitir o ID, resulta em `duvida`. CLI e TUI exigem ID. A escala recusa com `contexto_obsoleto` quando mudam o evento atual ou as revisões da interpretação. Uma alteração da própria escala no evento atual atualiza a revisão para as ações seguintes do pedido.
- A remoção exige a pessoa na escala (`participante_nao_encontrado`). Os usos dela ficam sem participante. Mais de uma participação da pessoa resulta em `participacao_ambigua`. A voz usa o ID gravado da participação ou do uso, inclusive em eventos com IDs próprios. A voz recusa retirar da escala quem tem o perfil administrador (`privilegio_protegido`).
- A remoção de equipamento exige um uso do equipamento no canal dito, se houver (`uso_nao_encontrado`). Sem canal, só um uso único pode ser retirado. Mais de um resulta em `uso_ambiguo`.

### Manutenção por voz

Alterar e inativar pessoa e equipamento, trocar ou remover o vínculo de entrada, e definir ou remover o [vínculo de retorno](dominio/instalacao/vinculo-retorno.md). O alvo é sempre um candidato citado; homônimo resulta em `duvida`.

| Operação | Parâmetros por voz | Recusas locais |
| --- | --- | --- |
| `pessoa_atualizar` | pessoa e o nome novo dito | `nome_duplicado`, `nome_invalido` |
| `pessoa_inativar` | pessoa | `ultimo_administrador`, do domínio |
| `equipamento_atualizar` | equipamento e ao menos um de nome, cor, conexão, modelo e fabricante. O tipo não muda. | `alteracao_invalida`, `nome_duplicado` |
| `equipamento_inativar` | equipamento | do domínio |
| `vinculo_entrada_definir` | troca o vínculo da única porta de saída | `entrada_ocupada`, `porta_ambigua` |
| `vinculo_entrada_remover` | equipamento; mesa, porta e revisão são locais | `vinculo_nao_encontrado`, `porta_ambigua`, `vinculo_em_uso` |
| `vinculo_retorno_definir` | equipamento, auxiliar e, no estéreo, o direito ("o fone verde está no auxiliar três"); mesa e revisão são locais | `equipamento_invalido`, `alteracao_invalida` |
| `vinculo_retorno_remover` | equipamento; mesa e revisão são locais | `vinculo_nao_encontrado` |

O ID não muda ao renomear. Inativar e remover exigem o verbo na frase. Reativar e editar portas ficam fora deste recorte.

#### Cadastro de papéis pela voz

`papel_atualizar` recebe uma referência única ao papel citado e o nome ou código ditos; exige verbo explícito, ao menos uma alteração, concessão correspondente e conserva o ID. A alteração do perfil administrador também exige confirmação e permissão própria. `papel_cadastrar` e `papel_excluir` têm declaração no catálogo, mas sua execução por voz está bloqueada pela política de ACL descrita abaixo.

`equipe_excluir` recebe referência única, exige verbo de exclusão, confirmação individual e a concessão correspondente. A exclusão que retira perfil de administrador de integrante requer também a permissão própria. `evento_excluir` tem declaração no catálogo, mas sua execução por voz está bloqueada pela política de ACL descrita abaixo. A confirmação não substitui qualquer dessas verificações.

### Vínculos por voz

- `pessoa_associar_papel` e `pessoa_remover_papel` usam pessoa e papel. `pessoa_associar_equipamento` e `pessoa_remover_equipamento` usam pessoa e equipamento.
- `equipe_adicionar_integrante` usa equipe, pessoa e papel habitual opcional. `equipe_remover_integrante` usa equipe e pessoa.
- A CLI e a voz usam a mesma operação. Associação repetida e remoção de vínculo ausente são recusadas sem gravar. A voz protege o perfil administrador também na equipe, inclusive ao retirar um integrante com esse papel. Os lotes `*_vincular_*` e `evento_definir_papeis` ficam fora da voz.

### Selecionar e encerrar evento por voz

- `evento_selecionar` escolhe entre os eventos citados pelo nome. A seleção passa a aplicar as concessões do evento (PU-34). Nomes que casam as mesmas palavras resultam em `duvida`.
- `evento_encerrar` encerra somente o evento atual e volta ao padrão. No evento padrão, encerrar esvazia o próprio padrão. Nome de outro evento resulta em `evento_nao_e_o_atual`. Exige `gestao_evento_encerrar` no evento atual.
- A associação entre evento e equipe (PU-42) não existe: a frase precisa citar o nome do evento.

### Trocar de etapa por voz

- `evento_etapa_trocar` escolhe pelo nome entre as [etapas](dominio/eventos/etapa.md#etapa-inicial-e-acesso) do evento atual, que vai como parâmetro local. Exige `gestao_evento_etapa_trocar`.
- A frase precisa de verbo de troca (trocar, mudar, passar, vamos, começar, iniciar, voltar ou "agora"). Negação, número não usado e nomes indistinguíveis resultam em `duvida`, sem gravar.
- Quando o perfil da etapa não concede algo que os da participação concederiam, a recusa é `perfil_da_etapa`, com a etapa e o perfil na explicação, sem envio ao Jev quando nada resta.
- Etapa com [configurações da mesa](dominio/eventos/etapa.md#configurações-da-mesa-na-etapa) as carrega na mesa simulada antes de ser confirmada. Além da permissão de trocar, cada carga exige `carregar_cue_mesa` ou `carregar_snapshot_mesa`, que não valem sem evento definido. Troca sem confirmação não é sucesso e encerra o pedido.
- O acesso de uma etapa não é oferecido por voz.

### Execução do cadastro por voz

O cadastro de equipe, a alteração de equipe e a alteração do nome de evento usam os mesmos registros da CLI. A criação de equipe aceita nome e código opcional da frase, com ID derivado localmente. A equipe criada pode ser referenciada por posição no mesmo pedido. As alterações exigem alvo único e verbo explícito, preservam o ID e revalidam o acesso.

Reativar pessoa ou equipamento usa o registro correspondente da CLI, com concessão própria e confirmação por ação. A seleção consulta candidatos inativos somente quando a respectiva operação foi autorizada, usando os tipos locais `modelo.pessoa_inativa` e `modelo.equipamento_inativo`. Uma referência deve distinguir um único cadastro e a frase deve conter verbo explícito de reativação. O executor revalida acesso e estado após a confirmação. A reativação de pessoa não altera seus papéis, mas volta a habilitar concessões preexistentes; a política específica desse efeito permanece em revisão.

A voz pode solicitar alteração da conexão cadastrada da mesa com `conexao_mesa_salvar`: exige concessão própria, verbo explícito, mesa ativa identificada unicamente e endereço copiado literalmente da fala. O adapter `fork-fixado` e a revisão da conexão são preenchidos localmente. Antes de gravar exige confirmação individual da mesa, endereço, adapter e revisão. Após a confirmação revalida origem, evento, ACL e revisão; não estabelece conexão física nem ignora a restrição de loopback da escuta. Endereço ambíguo, alterado ou inválido é recusado sem gravação.

As consultas e listagens de pessoas, equipes, papéis, equipamentos e eventos usam os registros e concessões da CLI. O item consultado deve ser identificado por referência autorizada e única; as listas de pessoas e equipamentos incluem somente ativos. A consulta de equipamento ainda não seleciona a mesa, e a de evento não seleciona o evento padrão. A saída limita-se a identificador, nome e, quando aplicável, código, tipo e situação, com a [concessão de leitura de cada campo](dominio/acesso/gestao-acesso.md#projeção-pura-de-campos-autorizados); não inclui integrantes, papéis, equipamentos, portas ou participantes vinculados, que têm [consultas próprias](#consultas-de-relações-por-voz). Referências internas dos alvos não aparecem na resposta nem no histórico dessas consultas. A consulta é local e não altera os itens consultados. O serviço pode atualizar o instante do último pedido e seu histórico de desfecho. Os dados retornados não são enviados ao intérprete nem incorporados ao histórico operacional. Cada consulta preserva sua revisão de leitura. Antes de divulgar, inclusive após a gravação do histórico ou ações posteriores do plano, a interface revalida origem, evento e concessão contra essa revisão; qualquer mudança ou perda de autorização suprime os dados. Falha não equivale a lista vazia.

#### Consultas de relações por voz

Pedido do usuário em 30/12/2026: levar à voz as consultas que faltam. São os mesmos registros da CLI, sem escrita e sem confirmação. A resposta sai na interface local, com a mesma [divulgação revalidada](#execução-do-cadastro-por-voz) das consultas básicas; não vai ao intérprete nem ao histórico.

Cada consulta exige `gestao_<id>`, as leituras da tabela e a identificação do item principal: `ler_<tipo>_nome` ou `ler_<tipo>_id`; no equipamento, o nome exige também `ler_equipamento_modelo`. Sem elas, recusa com `campos_nao_autorizados` antes de consultar. Nome e ID de cada item relacionado saem somente com a concessão própria.

| Operação | Quem preenche | Leituras exigidas | Resposta |
| --- | --- | --- | --- |
| `evento_atual` | nenhum parâmetro | `evento_padrao` | evento |
| `evento_etapa_atual` | evento atual, local | `etapa_evento`, `evento_padrao` | evento e etapa |
| `evento_etapa_listar` | evento dito; sem ele, o atual | `etapa_evento`, `evento_padrao` | evento e etapas, com a atual marcada |
| `evento_ocorrencia_listar` | período local, de hoje a 30 dias; evento dito, opcional | `ocorrencia_inicio`, `ocorrencia_fim`, `evento_padrao` | período consultado e datas |
| `vinculo_entrada_consultar` | mesa da instalação, local | `instalacao_mesa`, `vinculo_entrada_entrada`, `vinculo_entrada_canal` | equipamento, entrada e canais declarados |
| `vinculo_retorno_consultar` | mesa da instalação, local | `instalacao_mesa`, `vinculo_retorno_auxiliares` | equipamento e auxiliares |
| `conexao_portas_consultar` | equipamento dito, opcional | nome, ID, modelo e atividade do equipamento, `porta_codigo` e `porta_equipamento` | as duas pontas de cada conexão |
| `pessoa`, `equipamento`, `evento`, `papel` e `equipe` com `_vinculos_consultar` | item dito | `evento_padrao` na ficha do evento | as relações autorizadas |

A ficha divulga pessoas, equipamentos, papéis, equipes, eventos, etapas e datas ligados ao item. Uma seção sem a leitura do outro cadastro é omitida; sem nenhuma seção autorizada, a consulta é recusada. Entrada de áudio do computador, portas, conexão de rede, vínculos com a mesa e perfis e configurações por etapa não saem na ficha.

A lista vazia só aparece quando a leitura foi autorizada e feita. O evento e o período consultados acompanham a resposta, para a pessoa perceber quando não era o que pediu. A resposta é escrita na tela; não há fala sintetizada.

O recorte administrativo exposto exige confirmação local por ação antes do despacho, vinculada à posição, ao ator, ao alvo e aos parâmetros já resolvidos, conforme [executar ação](aplicacao/casos/voz/executar-acao-cadastro.md#confirmação-de-ação-administrativa-por-voz). A confirmação não concede acesso. A ausência de confirmação, a recusa ou a mudança de contexto impedem o efeito. A paridade administrativa é parcial: concessão e revogação de ACL estão expostas no escopo restrito descrito no contrato da ação; outras operações continuam fora da voz.

Enquanto a política de concessões e escalada estiver pendente, o executor de voz recusa `papel_cadastrar`, `papel_excluir` e `evento_excluir` com `politica_acl_pendente`: excluir papel pode deixar concessões que seriam retomadas pelo mesmo ID, e excluir evento também remove regras ACL do contexto. Os registros continuam utilizáveis pelas interfaces administrativas existentes; a confirmação falada não concede permissão para esses efeitos indiretos.

`retorno testar-voz --cadastro true` usa a mesma captura e transcrição do teste de voz e troca o ajuste pelo laço de cadastro. Um pedido é de ajuste ou de cadastro, não dos dois. No [residente](aplicacao/casos/voz/escutar-palavra-de-aviso.md#simulação-na-cli) com `--cadastro true`, uma [pergunta fechada anterior](aplicacao/casos/voz/rotear-pedido-por-tipo.md) escolhe o laço: `som`, `cadastro` ou `duvida`. Ela envia somente o texto do pedido, inclusive o negado, antes da conferência de permissão; a regra de não enviar candidatos de pedido negado continua valendo no laço de cadastro. O preflight confere o plano antes da primeira gravação, e cada ação executa por [executar ação de cadastro](aplicacao/casos/voz/executar-acao-cadastro.md), pela operação do catálogo comum, dentro de [executar cadastro por voz](aplicacao/casos/voz/executar-cadastro-voz.md).

**Limites (PU-30), sem valor padrão.** A [configuração do serviço de voz](dominio/voz/configuracao-servico-voz.md) permite salvar os limites e compor as substituições do ambiente. A composição os recebe por configuração explícita; na CLI, pelo ambiente. Sem algum deles o pedido é `recusado` com `limites_de_voz_ausentes`, e fora da faixa com `limites_de_voz_invalidos`, antes da captura.

| Variável | Valor |
| --- | --- |
| `SOUNDCRAFT_VOZ_NOUL_SIM` | 0 a 1, maior que o limiar de não. |
| `SOUNDCRAFT_VOZ_NOUL_NAO` | 0 a 1. |
| `SOUNDCRAFT_VOZ_CONFIANCA_MINIMA` | 0 a 1 para as escolhas; 0 não recusa nenhuma. |

Recorte atual dos parâmetros locais e fechados:

- `tipo` do equipamento é escolha somente entre `microfone` e `instrumento`, com a porta `saida` e a função de áudio `saida`. A porta e a função de áudio de `fone`, `mesa` e dos tipos cadastrados não têm regra definida.
- `id` é derivado do nome. ID já usado por outro nome resulta em `id_duplicado`.
- `vinculo_entrada_definir` usa a única porta de saída do equipamento (`porta_ambigua` ou `porta_invalida` nos outros casos), a mesa do documento e a revisão lida antes de gravar.
- Sem histórico disponível o pedido é `recusado` com `registro_indisponivel`, antes de capturar, consultar cadastros ou chamar o Jev.
- Sem evento atual o cadastro permitido é feito e [registrado como evento padrão](dominio/analise/registro-operacional.md#cadastro-sem-evento-atual) (PU-33).
- O vínculo de entrada gravado não muda quem fala: o ator vem da configuração do piloto. A trava de escalada da PU-35 precisa existir antes de o ator passar a vir dos vínculos.

### Retorno ao usuário

A voz não tem fala sintetizada nem aviso no retorno de áudio. A CLI apresenta no terminal os dados de cada confirmação solicitada e recebe a resposta pela mesma via de captura.

| Desfecho | Efeito | Registro |
| --- | --- | --- |
| `concluido` | Gravação feita. | Operação, IDs e valores gravados. |
| `incompleto` | Nenhum. | Operação e campo que faltou. |
| `ambiguo` ou `duvida` | Nenhum. | Motivo e tipo do alvo. |
| `recusado` | Nenhum na ação recusada. | Código do domínio, como `negado`, `nome_duplicado` ou `entrada_ocupada`. |
| `parcial` | Ações anteriores mantidas. | Desfecho de cada posição. |

No histórico, `incompleto` e `ambiguo` são gravados como `duvida` com o motivo, e `parcial` aparece nas ações do pedido, conforme os [desfechos do cadastro por voz](dominio/analise/registro-operacional.md#desfechos-do-cadastro-por-voz). Os eventos vão para o [registro local](aplicacao/piloto-voz-retorno.md#registro-local), consultado por `registro consultar`, com a política de texto e de acesso já vigente. Uma vista de pedidos de voz no terminal entra depois, pela mesma consulta. Quem falou no palco não recebe resposta: o operador confere na tela. Para completar um pedido, a pessoa repete a frase inteira, ou o operador faz o cadastro no terminal. Quando o registro não está disponível, o cadastro por voz é recusado antes da gravação, porque o resultado ficaria invisível.

### Critérios de aceite dos cadastros por voz

Com transporte falso e documento temporário:

- A frase de exemplo grava pessoa, equipamento e vínculo, com os valores exatos, em ordem.
- Nome ausente, homônimo, nome duplicado, entrada ocupada e ator sem `gestao_<id>` não gravam nada.
- O corpo HTTP não contém ID interno nem nome de cadastro que a transcrição não cite.
- Um valor de `trecho` é sempre uma sequência presente na transcrição. Resposta fora das opções descarta o plano.
- A identidade do terminal local não concede nada a um pedido de voz.

## Fronteiras e evidências

O harness recebe um único texto digitado ou transcrito, prepara projeção autorizada e catálogo, consulta o adapter selecionado e valida sintaticamente o resultado. `origem_voz` referencia a interface de origem configurada; o vínculo por microfone é uma implementação proposta dessa interface, não uma identidade de falante. A interface coleta a entrada. Na voz, a captura fornece áudio à transcrição, que não autentica o falante. O catálogo descreve operações efetivamente disponíveis e seus parâmetros; o adapter traduz a porta comum para o fornecedor e não acessa banco ou mesa. O [executor](aplicacao/executor-operacoes.md) coordena identidade, ACL, revalidação e despacho explícito para os casos de uso; estes validam invariantes e usam portas de persistência ou mesa. O adapter da mesa traduz comandos para seu equipamento. Não executar shell ou código recebido de modelo; seleção explícita, sem fallback automático.

O [adaptador Jev da reconstrução](integracoes/adapters/jev.md) tem contrato próprio. A [integração Jev do sistema anterior](../historico/sistema-anterior/especificacoes/integracao-jev.md) e sua [matriz](../historico/jev/matriz.md) registram os fluxos do protótipo.

## Contratos estruturados propostos

Os blocos seguintes usam a convenção documental `soundcraft.entidade.v1`; `harness.v1` é a versão proposta do protocolo comum. Os nomes indicados são canônicos para este desenho, não provam campos persistidos ou implementados. Objeto fechado: chaves adicionais são inválidas, exceto objetos `atributos` e `parametros`, limitados pelo esquema de domínio ou operação indicado. Obrigatório significa presente e não nulo, salvo indicação explícita. Identificadores são textos não vazios e opacos; datas seguem RFC 3339 UTC. Campos ausentes não equivalem a zero, falso, vazio ou ausência física. Um JSON Schema executável futuro pode formalizar estes contratos, discriminadores e `oneOf`; o bloco documental atual não é esse schema nem garante comparação automatizada.

### Pedido

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_pedido",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; valor fixo harness.v1"
    },
    {
      "nome": "pedido_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; identificador opaco gerado localmente, unico entre pedidos ativos e estavel durante seu ciclo; nao e credencial"
    },
    {
      "nome": "texto",
      "tipo": "texto",
      "restricoes": "obrigatorio; nao vazio; tamanho maximo por politica e capacidade; sem truncamento silencioso"
    },
    {
      "nome": "origem",
      "tipo": "enum",
      "restricoes": "obrigatorio; texto ou transcricao"
    },
    {
      "nome": "origem_voz",
      "tipo": "referencia ou nulo",
      "restricoes": "obrigatorio; referencia verificada a modelo.origem_captura_voz quando conhecida e autorizada; nao autentica falante",
      "campos": [
        {
          "nome": "tipo",
          "tipo": "texto",
          "restricoes": "obrigatorio; valor fixo modelo.origem_captura_voz"
        },
        {
          "nome": "id",
          "tipo": "texto",
          "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
        },
        {
          "nome": "escopo",
          "tipo": "texto ou nulo",
          "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
        }
      ]
    },
    {
      "nome": "provedor",
      "tipo": "texto",
      "restricoes": "obrigatorio; selecionado explicitamente pela configuracao local"
    },
    {
      "nome": "consentimento_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; referencia a concessao local valida para provedor, dados e finalidade no momento da chamada; revogacao invalida resultado pendente; formato e persistencia da concessao pendentes"
    },
    {
      "nome": "retrato_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; identifica retrato usado"
    },
    {
      "nome": "catalogo_versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; identificador imutavel da projecao para este pedido e solicitante; muda quando projecao ou politica mudar"
    }
  ],
  "referencias_entidades": [
    "modelo.origem_captura_voz"
  ],
  "limitacoes": "Proposto; validação executável e integração pendentes."
}
```

### Contexto

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_contexto",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; harness.v1"
    },
    {
      "nome": "retrato_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; referencia local opaca unica por montagem"
    },
    {
      "nome": "gerado_em",
      "tipo": "data-hora",
      "restricoes": "obrigatorio; coleta nao implica atomicidade entre fontes"
    },
    {
      "nome": "completude",
      "tipo": "enum",
      "restricoes": "obrigatorio; completa_no_escopo somente se todas fontes do escopo foram avaliadas e incluidas; parcial se qualquer fonte falha, e omitida ou nao e avaliada; nao significa completude da mesa"
    },
    {
      "nome": "escopo",
      "tipo": "texto",
      "restricoes": "obrigatorio; descricao do escopo autorizado e limites de origem"
    },
    {
      "nome": "entidades",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; pode ser vazia quando explicitamente sem dados; tipos e atributos permitidos por politica e dominio",
      "campos": [
        {
          "nome": "ref",
          "tipo": "referencia",
          "restricoes": "obrigatorio; identidade tipada e escopo",
          "campos": [
            {
              "nome": "tipo",
              "tipo": "texto",
              "restricoes": "obrigatorio; id do contrato de dominio existente, por exemplo modelo.canal"
            },
            {
              "nome": "id",
              "tipo": "texto",
              "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
            },
            {
              "nome": "escopo",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
            }
          ]
        },
        {
          "nome": "fonte",
          "tipo": "proveniencia",
          "restricoes": "obrigatorio; cadastro, observacao ou derivado",
          "campos": [
            {
              "nome": "origem",
              "tipo": "enum",
              "restricoes": "obrigatorio; cadastro, observacao_mesa ou derivado"
            },
            {
              "nome": "revisao",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; token de fonte verificavel; null se indisponivel e nao autoriza alteracao que a exija"
            },
            {
              "nome": "observado_em",
              "tipo": "data-hora ou nulo",
              "restricoes": "obrigatorio; momento de coleta para observacao, null se nao aplicavel"
            }
          ]
        },
        {
          "nome": "atributos",
          "tipo": "objeto",
          "restricoes": "obrigatorio; somente atributos autorizados do dominio, conforme contrato de origem; valores ausentes sao desconhecidos"
        },
        {
          "nome": "relacoes",
          "tipo": "lista de referencia",
          "restricoes": "obrigatorio; liga campo de referencia declarado pelo dominio a alvo verificavel no retrato; vazia nao prova inexistencia",
          "campos": [
            {
              "nome": "campo",
              "tipo": "texto",
              "restricoes": "obrigatorio; nome exato do campo de relacao definido no contrato da entidade de origem"
            },
            {
              "nome": "alvo",
              "tipo": "referencia",
              "restricoes": "obrigatorio; resolve em entidades do mesmo retrato",
              "campos": [
                {
                  "nome": "tipo",
                  "tipo": "texto",
                  "restricoes": "obrigatorio; id do contrato de dominio existente, por exemplo modelo.canal"
                },
                {
                  "nome": "id",
                  "tipo": "texto",
                  "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
                },
                {
                  "nome": "escopo",
                  "tipo": "texto ou nulo",
                  "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
                }
              ]
            }
          ]
        }
      ]
    },
    {
      "nome": "observacoes",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; pode ser vazia; nao confundir observacao com cadastro",
      "campos": [
        {
          "nome": "alvo",
          "tipo": "referencia",
          "restricoes": "obrigatorio; resolve em entidades do retrato",
          "campos": [
            {
              "nome": "tipo",
              "tipo": "texto",
              "restricoes": "obrigatorio; id do contrato de dominio existente, por exemplo modelo.canal"
            },
            {
              "nome": "id",
              "tipo": "texto",
              "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
            },
            {
              "nome": "escopo",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
            }
          ]
        },
        {
          "nome": "propriedade",
          "tipo": "texto",
          "restricoes": "obrigatorio; propriedade reconhecida na capacidade local"
        },
        {
          "nome": "valor",
          "tipo": "valor JSON ou nulo",
          "restricoes": "obrigatorio; null somente com estado desconhecido"
        },
        {
          "nome": "estado",
          "tipo": "enum",
          "restricoes": "obrigatorio; conhecido ou desconhecido"
        },
        {
          "nome": "unidade",
          "tipo": "texto ou nulo",
          "restricoes": "obrigatorio; explicita quando pertinente"
        },
        {
          "nome": "fonte",
          "tipo": "proveniencia",
          "restricoes": "obrigatorio; origem observacao_mesa, revisao e horario verificaveis quando existentes",
          "campos": [
            {
              "nome": "origem",
              "tipo": "enum",
              "restricoes": "obrigatorio; cadastro, observacao_mesa ou derivado"
            },
            {
              "nome": "revisao",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; token de fonte verificavel; null se indisponivel e nao autoriza alteracao que a exija"
            },
            {
              "nome": "observado_em",
              "tipo": "data-hora ou nulo",
              "restricoes": "obrigatorio; momento de coleta para observacao, null se nao aplicavel"
            }
          ]
        }
      ]
    }
  ],
  "referencias_entidades": [
    "modelo.evento",
    "modelo.etapa_evento",
    "modelo.participante_evento",
    "modelo.uso_equipamento_evento",
    "modelo.equipamento",
    "modelo.equipamento_mesa",
    "modelo.canal",
    "modelo.saida_digital",
    "modelo.envio"
  ],
  "limitacoes": "Projecao da aplicacao; modelos de evento e mesa ainda propostos e nao equivalem a tabelas atuais. Sem garantia de revisao ou snapshot atomico."
}
```

### Catálogo

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_catalogo",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; revisao do catalogo projetado"
    },
    {
      "nome": "completude",
      "tipo": "enum",
      "restricoes": "obrigatorio; completa_no_escopo ou parcial"
    },
    {
      "nome": "operacoes",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; ids unicos; somente implementadas, habilitadas e autorizadas para exposicao",
      "campos": [
        {
          "nome": "id",
          "tipo": "texto",
          "restricoes": "obrigatorio; identificador estavel atribuido pelo sistema"
        },
        {
          "nome": "descricao",
          "tipo": "texto",
          "restricoes": "obrigatorio; significado para interpretacao"
        },
        {
          "nome": "parametros",
          "tipo": "lista de objeto",
          "restricoes": "obrigatorio; nomes unicos; esquema completo por operacao",
          "campos": [
            {
              "nome": "nome",
              "tipo": "texto",
              "restricoes": "obrigatorio"
            },
            {
              "nome": "tipo",
              "tipo": "enum",
              "restricoes": "obrigatorio; texto, numero, inteiro, booleano, enum, referencia, objeto ou lista"
            },
            {
              "nome": "obrigatorio",
              "tipo": "booleano",
              "restricoes": "obrigatorio"
            },
            {
              "nome": "restricoes",
              "tipo": "objeto",
              "restricoes": "obrigatorio; enum, unidades, faixas, nulidade e tipo de referencia quando pertinentes; para objeto ou lista inclui schema JSON Schema 2020-12 de propriedades ou itens; vazio se nao aplicavel"
            }
          ]
        },
        {
          "nome": "efeito",
          "tipo": "enum",
          "restricoes": "obrigatorio; leitura, cadastro, mesa ou administracao"
        },
        {
          "nome": "capacidade",
          "tipo": "texto ou nulo",
          "restricoes": "obrigatorio; capacidade exigida ou null quando nao aplicavel"
        },
        {
          "nome": "confirmacao",
          "tipo": "enum",
          "restricoes": "Obrigatório no formato v1. Usar politica_local nos catálogos novos. O valor exigida é aceito por compatibilidade estrutural. O campo não solicita aprovação nem concede autorização"
        },
        {
          "nome": "revisao_exigida",
          "tipo": "booleano",
          "restricoes": "obrigatorio; revalidacao local conforme operacao"
        },
        {
          "nome": "cria",
          "tipo": "texto",
          "restricoes": "opcional; tipo de referencia do item que a operacao cria"
        }
      ]
    }
  ],
  "referencias_entidades": [],
  "limitacoes": "Autorizacao real e regras de operacao nao derivam do catalogo recebido pelo modelo."
}
```

### Capacidades do adapter

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_capacidades_adapter",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "provedor",
      "tipo": "texto",
      "restricoes": "obrigatorio; id selecionado explicitamente"
    },
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; versao da declaracao do adapter"
    },
    {
      "nome": "multiplas_acoes",
      "tipo": "enum",
      "restricoes": "obrigatorio; suportado, limitado ou desconhecido; nao garante qualidade"
    },
    {
      "nome": "saida_estruturada",
      "tipo": "enum",
      "restricoes": "obrigatorio; nativa, traduzida ou desconhecida"
    },
    {
      "nome": "limite_entrada",
      "tipo": "inteiro ou nulo",
      "restricoes": "obrigatorio; limite positivo conhecido na unidade descrita; null desconhecido"
    },
    {
      "nome": "unidade_limite",
      "tipo": "enum ou nulo",
      "restricoes": "obrigatorio; caracteres, bytes ou tokens; null quando limite desconhecido"
    },
    {
      "nome": "cancelamento",
      "tipo": "enum",
      "restricoes": "obrigatorio; suportado, melhor_esforco ou desconhecido; nao garante estorno; refere-se ao transporte local, nao a parada ou ausencia de custo no provedor"
    },
    {
      "nome": "observacoes",
      "tipo": "texto",
      "restricoes": "obrigatorio; limites de versao e suporte, sem segredos"
    }
  ],
  "referencias_entidades": [],
  "limitacoes": "Proposto; validação executável e integração pendentes."
}
```

### Resultado de interpretação

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_resultado",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; harness.v1"
    },
    {
      "nome": "pedido_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; igual ao pedido"
    },
    {
      "nome": "retrato_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; igual ao pedido"
    },
    {
      "nome": "catalogo_versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; igual ao pedido"
    },
    {
      "nome": "tipo",
      "tipo": "enum",
      "restricoes": "obrigatorio; proposta, esclarecimento, erro ou cancelado"
    },
    {
      "nome": "acoes",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; nao vazia apenas para proposta, vazia nos demais tipos; ordem e significativa",
      "campos": [
        {
          "nome": "posicao",
          "tipo": "inteiro",
          "restricoes": "obrigatorio; consecutivo, inicia em 1"
        },
        {
          "nome": "operacao_id",
          "tipo": "texto",
          "restricoes": "obrigatorio; presente no catalogo do pedido"
        },
        {
          "nome": "parametros",
          "tipo": "objeto",
          "restricoes": "obrigatorio; somente chaves e valores validados pelo contrato da operacao; referencias pertencem ao retrato"
        },
        {
          "nome": "trecho",
          "tipo": "texto",
          "restricoes": "obrigatorio; trecho da mensagem associado; nao prova completude ou intencao"
        }
      ]
    },
    {
      "nome": "esclarecimento",
      "tipo": "objeto ou nulo",
      "restricoes": "obrigatorio; nao nulo se e somente se tipo esclarecimento; null nos demais tipos",
      "campos": [
        {
          "nome": "pergunta",
          "tipo": "texto",
          "restricoes": "obrigatorio; identifica informacao faltante ou ambigua"
        },
        {
          "nome": "opcoes",
          "tipo": "lista de referencia",
          "restricoes": "obrigatorio; somente referencias locais verificaveis; pode ser vazia",
          "campos": [
            {
              "nome": "tipo",
              "tipo": "texto",
              "restricoes": "obrigatorio; id do contrato de dominio existente, por exemplo modelo.canal"
            },
            {
              "nome": "id",
              "tipo": "texto",
              "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
            },
            {
              "nome": "escopo",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
            }
          ]
        }
      ]
    },
    {
      "nome": "erro",
      "tipo": "objeto ou nulo",
      "restricoes": "obrigatorio; nao nulo se e somente se tipo erro; null nos demais tipos",
      "campos": [
        {
          "nome": "codigo",
          "tipo": "enum",
          "restricoes": "obrigatorio; entrada_invalida, nao_autorizado, limite, configuracao, indisponivel, timeout, resposta_invalida ou contexto_obsoleto; nao_autorizado e produzido apenas pelo controle local, nunca por decisao do modelo"
        },
        {
          "nome": "mensagem",
          "tipo": "texto",
          "restricoes": "obrigatorio; sanitizada, sem credenciais ou conteudo sensivel"
        }
      ]
    }
  ],
  "referencias_entidades": [],
  "limitacoes": "Confianca nao e autorizacao; nenhum resultado executa acoes. Codigos sao proposta comum, nao afirmam distincao no adapter atual."
}
```

### Semântica do contrato e fronteira de chamada

O catálogo usa `restricoes` como objeto fechado: chaves opcionais `enum` (lista não vazia de valores do tipo), `minimo` e `maximo` (números finitos inclusivos), `unidade` (texto), `tipo` (ID de domínio exigido para referência), `nulo_permitido` (booleano) e `schema` ([subconjunto fechado do JSON Schema 2020-12](#fonte-dos-schemas-de-parâmetros); obrigatório para objeto ou lista e proibido nos demais tipos). Quando omitido, `nulo_permitido` é falso; parâmetros desconhecidos, números não finitos e valores fora da restrição são recusados. Cada catálogo deve definir limites necessários e revisões próprias da operação; schemas compostos e seus identificadores precisam ser validados localmente antes da publicação. A validação local implementa o subconjunto descrito; a compatibilidade com os subconjuntos de schema dos fornecedores depende do adapter.

### Validação semântica restrita após o preflight estrutural

`validarSemanticaLote({ preflight, catalogo })` é uma etapa pura separada do preflight estrutural: recebe um resultado estrutural válido já produzido por `preflightLoteProposto` e não altera, substitui nem alarga o contrato dessa função. Rejeita preflight não válido ou ausente como `incompleto`. Ela recebe o mesmo catálogo `harness.v1` usado no preflight, [derivado do catálogo comum](#fonte-dos-schemas-de-parâmetros). Retorna `invalido` com erro, posição, parâmetro e caminho diante de restrição inválida, parâmetro obrigatório ausente ou valor violador; retorna `incompleto` para enum em referência; retorna `valido_no_recorte` quando todas as verificações suportadas passam. Esse último estado significa apenas que os parâmetros avaliáveis passaram; não significa intenção correta, capacidade real, autorização ou liberação de execução. A função não produz nem altera plano.

Nesta decisão local, `tipo: "enum"` exige `restricoes.enum` não vazia, evitando aceitar qualquer escalar sem domínio declarado. A lista enum contém valores primitivos JSON do tipo declarado; cada valor da ação deve corresponder exatamente a um membro. Para `numero` e `inteiro`, `minimo` e `maximo`, quando presentes, devem ser finitos, aplicáveis a esses tipos e coerentes (`minimo <= maximo`); comparação é inclusiva. `enum` e os limites só restringem o que foi explicitamente declarado. Não há busca, inferência ou preenchimento de limites a partir da mesa. Restrições desconhecidas ou malformadas invalidam o lote inteiro, com posição e parâmetro; nenhum resultado parcial é produzido.

Parâmetros `objeto` e `lista` são conferidos contra `restricoes.schema` pela mesma função usada no preflight, o que recusa um preflight montado com valor divergente. Schema ausente resulta em `schema_obrigatorio`; schema malformado, fora do subconjunto ou de raiz divergente resulta em `schema_invalido`; `restricoes.enum` não se aplica a objeto ou lista. Enum em referência fica incompleto, pois este passo não duplica a resolução estrutural do preflight. Referências permanecem avaliadas estruturalmente pelo preflight existente, sem duplicação neste passo. Ausência de `unidade` ou restrição não autoriza uso físico; esta etapa não interpreta unidades nem limites operacionais.

O resultado é uma união exclusiva: `proposta` exige pelo menos uma ação e os dois outros campos nulos; `esclarecimento` exige ações vazias, objeto de esclarecimento e erro nulo; `erro` exige ações vazias, esclarecimento nulo e objeto de erro; `cancelado` exige ações vazias e ambos nulos. `nao_autorizado` pode ser produzido pelo serviço local ao compor o resultado, nunca concedido ou decidido pela LLM. O harness gera `cancelado` ao receber cancelamento local e descarta qualquer resposta tardia; deve solicitar interrupção ao transporte quando possível. Abort não garante término do processamento remoto ou ausência de cobrança.

O serviço guarda fora da projeção o contexto do ator resolvido pelo sistema, a revisão imutável da seleção do provedor, consentimento e associação da proposta ao pedido. Na voz por microfone, o ator é o participante da atribuição persistida, sem autenticação do falante; a identificação das demais interfaces permanece a definir. Confere vínculos e revogação antes da chamada, ao receber resultado e antes de cada execução. O identificador no JSON não é prova de identidade nem autorização. Se uma fonte não puder ser lida, o retrato é parcial. Recusar quando faltar informação necessária. Fontes não atômicas não formam uma revisão transacional comum. A disponibilidade de versões confiáveis, o tempo máximo de validade e o mecanismo de concessão/revogação ainda dependem de contratos e testes locais.

## Gestão do contexto e execução

O retrato é montado a partir das fontes locais autorizadas. Evento pode referenciar participantes, etapas e usos de equipamento; uso pode ser coletivo, sem pessoa. Mesa possui canais e saídas digitais; envio relaciona canal e saída, sem confundir seu fader com o fader geral. São modelos propostos; relações, capacidades e identificadores só são incluídos quando uma fonte local os comprova. Para voz, o participante e seus papéis são resolvidos pelo vínculo persistido e ACL, não pela LLM ou por autenticação de falante; o vínculo não prova quem fala. A etapa não altera automaticamente os acessos, conforme [gestão de acesso](dominio/acesso/gestao-acesso.md).

Em 09/12/2026, o usuário autorizou incluir nomes necessários à interpretação e o IP da mesa na projeção enviada ao Jev. O serviço filtra o texto do pedido, o catálogo disponível ao solicitante e o retrato operacional pelo escopo autorizado. Exclui segredos, credenciais, tokens e backups. Se faltar informação indispensável por restrição de compartilhamento, o serviço recusa o pedido.

O envio ao Jev exige autorização para cada pedido. Ela cobre as chamadas necessárias ao mesmo pedido, enquanto permanecer válida. O serviço resolve os papéis vigentes da pessoa no evento a cada pedido e revalida a ACL antes de cada ação. Uma mudança de papéis que altera a revisão invalida a proposta em curso. O mecanismo de registro e revogação da autorização, os limites de tamanho e de prazo e o cache ainda exigem contrato executável. Excesso de tamanho retorna `limite`. A seleção do provedor é explícita e sua alteração durante a espera invalida o resultado. As chamadas seguem os limites do pedido e não têm retentativa automática.

O orçamento mensal aceito para Jev é de **R$ 25**. A conta precisa de regra de medição e bloqueio compatível com esse teto e da configuração descrita em [retenção no provedor](integracoes/adapters/jev.md#retenção-no-provedor). O histórico local segue o [contrato de registro](aplicacao/piloto-voz-retorno.md#registro-local).

O serviço recebe proposta somente se todos os IDs, versões, campos e parâmetros forem válidos, o pedido completo estiver representado e a associação ação/alvo/valor estiver demonstrada pela estratégia e testes. Validade estrutural não comprova intenção, correção semântica ou autorização. Ausência, homônimos, negação com escopo incerto, parâmetros ou unidades implícitos impedem a execução do lote. Nenhuma pontuação concede acesso. Identidade e ACL são locais e verificadas também para leitura de dados e retorno de resultados.

O executor revalida identidade, ACL, capacidade, referência, política e as revisões aplicáveis imediatamente antes de cada ação. Um pedido completo e autorizado segue para despacho sem aprovação adicional. Uma lista é sequencial e para no primeiro erro, recusa, cancelamento ou contexto obsoleto; os itens anteriores conservam seus efeitos e posteriores são não tentados. Para uma ação já enviada, cancelamento não prova que não ocorreu; retorno deve distinguir sucesso local confirmado, envio sem confirmação física, entrega desconhecida e não tentado. Não repetir comandos de entrega incerta nem presumir rollback ou transação entre SQLite e mesa. O formato exato dos resultados de execução e a atomicidade de cada operação pertencem ao executor e seguem pendentes.

## Eventos de interpretação

O harness emite eventos estruturados para o início e o desfecho da interpretação, cada ciclo do loop e cada decisão local que aceita, recusa ou descarta uma proposta. Um ciclo associa a posição no plano, a etapa (escolha da ação ou dos argumentos), o resultado e o motivo de falha, recusa ou cancelamento, quando houver. Para cada chamada, o adapter informa a duração, o provedor, o modelo efetivo e os tokens de entrada e saída quando conhecidos. O custo observado é registrado apenas quando houver dado de cobrança atribuível à chamada ou ao pedido.

A aplicação fornece um `pedido_id` comum à entrada, à interpretação e ao executor. O mesmo identificador acompanha eventos dos ciclos e da validação. O executor registra separadamente sua decisão de autorização e o efeito observado na mesa. O registro local recebe esses eventos e preserva a ordem de cada comando para análise, inclusive quando a interpretação termina sem proposta. Cada componente registra os resultados que observou.

Usar o modelo de logs do OpenTelemetry como referência para data e hora, nome do evento, componente, severidade e atributos estruturados. Na adoção de rastreamento, um `trace_id` identifica o fluxo do comando e um `span_id` identifica a etapa. `pedido_id` é o identificador de domínio em qualquer armazenamento adotado pela [porta de registro](../arquitetura.md#persistência-e-estado-operacional-da-mesa). [Modelo de logs do OpenTelemetry](https://opentelemetry.io/docs/specs/otel/logs/data-model/) e [correlação em formatos JSON](https://opentelemetry.io/docs/specs/otel/compatibility/logging_trace_context/).

O histórico segue a política local de acesso e minimização de conteúdo. Registrar resultados e motivos estruturados, com texto somente quando o registro estiver habilitado para isso. Excluir credenciais, cabeçalhos de autenticação e áudio bruto. [Guia de logs da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) e [contrato do registro local](aplicacao/piloto-voz-retorno.md#registro-local).

## Exemplos de contrato

Todos os IDs, operações e valores seguintes são **fictícios**, exclusivamente para ilustrar o formato futuro; os IDs de operação não liberam funções. `contexto` e `catalogo` abaixo são compartilhados pelos quatro pedidos; limites são hipóteses do exemplo, não limites universais nem capacidades comprovadas. O retrato é parcial: não comprova que a mesa pertence ao evento, a ligação de microfone ao canal ou a identidade e ACL da pessoa; não inclui o envio observado. Nenhuma autorização pode ser inferida dele. A solicitação conceitual de interpretação é a composição de `pedido`, `contexto`, `catalogo` e `capacidades_adapter`; somente a projeção consentida chega ao provedor. O sinal local de cancelamento e prazo acompanha a chamada fora do JSON. A saída de `interpretar` é o `modelo.harness_resultado`; nenhum exemplo executa efeitos.

### Dados compartilhados

```json
{
  "contexto": {
    "versao": "harness.v1",
    "retrato_id": "r-1",
    "gerado_em": "2026-11-27T12:00:00Z",
    "completude": "parcial",
    "escopo": "exemplo ficticio; subconjunto ilustrativo",
    "entidades": [
      {
        "ref": {
          "tipo": "modelo.evento",
          "id": "evento-A",
          "escopo": null
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "ev-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Culto"
        },
        "relacoes": [
          {
            "campo": "etapas",
            "alvo": {
              "tipo": "modelo.etapa_evento",
              "id": "etapa-A",
              "escopo": "evento-A"
            }
          },
          {
            "campo": "participantes",
            "alvo": {
              "tipo": "modelo.participante_evento",
              "id": "participante-A",
              "escopo": "evento-A"
            }
          },
          {
            "campo": "usosEquipamento",
            "alvo": {
              "tipo": "modelo.uso_equipamento_evento",
              "id": "uso-A",
              "escopo": "evento-A"
            }
          }
        ]
      },
      {
        "ref": {
          "tipo": "modelo.etapa_evento",
          "id": "etapa-A",
          "escopo": "evento-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "et-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Passagem"
        },
        "relacoes": [
          {
            "campo": "evento",
            "alvo": {
              "tipo": "modelo.evento",
              "id": "evento-A",
              "escopo": null
            }
          }
        ]
      },
      {
        "ref": {
          "tipo": "modelo.equipamento_mesa",
          "id": "mesa-A",
          "escopo": null
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "mesa-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Mesa A"
        },
        "relacoes": [
          {
            "campo": "canais",
            "alvo": {
              "tipo": "modelo.canal",
              "id": "ch-3",
              "escopo": "mesa-A"
            }
          },
          {
            "campo": "saidasDigitais",
            "alvo": {
              "tipo": "modelo.saida_digital",
              "id": "aux-2",
              "escopo": "mesa-A"
            }
          }
        ]
      },
      {
        "ref": {
          "tipo": "modelo.canal",
          "id": "ch-3",
          "escopo": "mesa-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "ch-rev-1",
          "observado_em": null
        },
        "atributos": {
          "codigo": "3",
          "nome": "Voz"
        },
        "relacoes": []
      },
      {
        "ref": {
          "tipo": "modelo.saida_digital",
          "id": "aux-2",
          "escopo": "mesa-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "aux-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "AUX 2"
        },
        "relacoes": []
      },
      {
        "ref": {
          "tipo": "modelo.pessoa",
          "id": "pessoa-A",
          "escopo": null
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "pessoa-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Ana"
        },
        "relacoes": []
      },
      {
        "ref": {
          "tipo": "modelo.participante_evento",
          "id": "participante-A",
          "escopo": "evento-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "participante-rev-1",
          "observado_em": null
        },
        "atributos": {},
        "relacoes": [
          {
            "campo": "evento",
            "alvo": {
              "tipo": "modelo.evento",
              "id": "evento-A",
              "escopo": null
            }
          },
          {
            "campo": "pessoa",
            "alvo": {
              "tipo": "modelo.pessoa",
              "id": "pessoa-A",
              "escopo": null
            }
          }
        ]
      },
      {
        "ref": {
          "tipo": "modelo.equipamento",
          "id": "microfone-A",
          "escopo": null
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "equip-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Microfone A"
        },
        "relacoes": []
      },
      {
        "ref": {
          "tipo": "modelo.uso_equipamento_evento",
          "id": "uso-A",
          "escopo": "evento-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "uso-rev-1",
          "observado_em": null
        },
        "atributos": {},
        "relacoes": [
          {
            "campo": "evento",
            "alvo": {
              "tipo": "modelo.evento",
              "id": "evento-A",
              "escopo": null
            }
          },
          {
            "campo": "participante",
            "alvo": {
              "tipo": "modelo.participante_evento",
              "id": "participante-A",
              "escopo": "evento-A"
            }
          },
          {
            "campo": "equipamento",
            "alvo": {
              "tipo": "modelo.equipamento",
              "id": "microfone-A",
              "escopo": null
            }
          }
        ]
      }
    ],
    "observacoes": [
      {
        "alvo": {
          "tipo": "modelo.canal",
          "id": "ch-3",
          "escopo": "mesa-A"
        },
        "propriedade": "mute",
        "valor": false,
        "estado": "conhecido",
        "unidade": null,
        "fonte": {
          "origem": "observacao_mesa",
          "revisao": "obs-1",
          "observado_em": "2026-11-27T11:59:59Z"
        }
      }
    ]
  },
  "catalogo": {
    "versao": "catalogo-exemplo-1",
    "completude": "parcial",
    "operacoes": [
      {
        "id": "exemplo.mute_canal",
        "descricao": "Silenciar um canal.",
        "parametros": [
          {
            "nome": "canal",
            "tipo": "referencia",
            "obrigatorio": true,
            "restricoes": {
              "tipo": "modelo.canal"
            }
          }
        ],
        "efeito": "mesa",
        "capacidade": "exemplo.mute",
        "confirmacao": "politica_local",
        "revisao_exigida": true
      },
      {
        "id": "exemplo.nivel_envio",
        "descricao": "Ajustar nivel relativo de envio de canal para saida.",
        "parametros": [
          {
            "nome": "canal",
            "tipo": "referencia",
            "obrigatorio": true,
            "restricoes": {
              "tipo": "modelo.canal"
            }
          },
          {
            "nome": "saida",
            "tipo": "referencia",
            "obrigatorio": true,
            "restricoes": {
              "tipo": "modelo.saida_digital"
            }
          },
          {
            "nome": "variacao",
            "tipo": "numero",
            "obrigatorio": true,
            "restricoes": {
              "unidade": "pontos"
            }
          }
        ],
        "efeito": "mesa",
        "capacidade": "exemplo.envio_relativo",
        "confirmacao": "politica_local",
        "revisao_exigida": true
      }
    ]
  },
  "capacidades_adapter": {
    "provedor": "provedor-exemplo",
    "versao": "1",
    "multiplas_acoes": "desconhecido",
    "saida_estruturada": "traduzida",
    "limite_entrada": null,
    "unidade_limite": null,
    "cancelamento": "melhor_esforco",
    "observacoes": "Apenas ilustrativo; nenhuma capacidade foi comprovada."
  }
}
```

### Uma ação

```json
{
  "pedido": {
    "versao": "harness.v1",
    "pedido_id": "p-1",
    "texto": "silencie o canal 3",
    "origem": "transcricao",
    "origem_voz": null,
    "provedor": "provedor-exemplo",
    "consentimento_id": "consentimento-exemplo",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1"
  },
  "resultado": {
    "versao": "harness.v1",
    "pedido_id": "p-1",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1",
    "tipo": "proposta",
    "acoes": [
      {
        "posicao": 1,
        "operacao_id": "exemplo.mute_canal",
        "parametros": {
          "canal": {
            "tipo": "modelo.canal",
            "id": "ch-3",
            "escopo": "mesa-A"
          }
        },
        "trecho": "silencie o canal 3"
      }
    ],
    "esclarecimento": null,
    "erro": null
  }
}
```

Verificar referência, capacidade de mute, ACL e revisão antes do despacho. Registrar o estado observado separadamente do envio à mesa.

### Duas ações

```json
{
  "pedido": {
    "versao": "harness.v1",
    "pedido_id": "p-2",
    "texto": "silencie o canal 3 e reduza o canal 3 no AUX 2 em 5 pontos",
    "origem": "transcricao",
    "origem_voz": null,
    "provedor": "provedor-exemplo",
    "consentimento_id": "consentimento-exemplo",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1"
  },
  "resultado": {
    "versao": "harness.v1",
    "pedido_id": "p-2",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1",
    "tipo": "proposta",
    "acoes": [
      {
        "posicao": 1,
        "operacao_id": "exemplo.mute_canal",
        "parametros": {
          "canal": {
            "tipo": "modelo.canal",
            "id": "ch-3",
            "escopo": "mesa-A"
          }
        },
        "trecho": "silencie o canal 3"
      },
      {
        "posicao": 2,
        "operacao_id": "exemplo.nivel_envio",
        "parametros": {
          "canal": {
            "tipo": "modelo.canal",
            "id": "ch-3",
            "escopo": "mesa-A"
          },
          "saida": {
            "tipo": "modelo.saida_digital",
            "id": "aux-2",
            "escopo": "mesa-A"
          },
          "variacao": -5
        },
        "trecho": "reduza o canal 3 no AUX 2 em 5 pontos"
      }
    ],
    "esclarecimento": null,
    "erro": null
  }
}
```

A proposta inteira só é aceitável após verificar associação e ordem conforme estratégia testada; nenhuma verificação elimina a possibilidade de erro semântico; o ajuste relativo também exige observação atual e revisão do envio. Como não há essa observação no retrato ilustrado, a execução deve ser bloqueada até consulta autorizada e nova revisão; nunca inventar nível.

### Ambiguidade — formato de esclarecimento para evolução futura

```json
{
  "pedido": {
    "versao": "harness.v1",
    "pedido_id": "p-3",
    "texto": "reduza o volume no meu retorno",
    "origem": "transcricao",
    "origem_voz": null,
    "provedor": "provedor-exemplo",
    "consentimento_id": "consentimento-exemplo",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1"
  },
  "resultado": {
    "versao": "harness.v1",
    "pedido_id": "p-3",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1",
    "tipo": "esclarecimento",
    "acoes": [],
    "esclarecimento": {
      "pergunta": "Qual canal, saída e variação com unidade você deseja?",
      "opcoes": []
    },
    "erro": null
  }
}
```

Sem canal, saída e quantidade verificáveis, nenhuma ação é proposta ou aplicada.

### Falha

```json
{
  "pedido": {
    "versao": "harness.v1",
    "pedido_id": "p-4",
    "texto": "silencie o canal 3",
    "origem": "transcricao",
    "origem_voz": null,
    "provedor": "provedor-exemplo",
    "consentimento_id": "consentimento-exemplo",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1"
  },
  "resultado": {
    "versao": "harness.v1",
    "pedido_id": "p-4",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1",
    "tipo": "erro",
    "acoes": [],
    "esclarecimento": null,
    "erro": {
      "codigo": "timeout",
      "mensagem": "O provedor não respondeu no prazo."
    }
  }
}
```

O timeout impede proposta e execução locais. O provedor pode ter processado ou cobrado a chamada.

## Protocolos, interoperabilidade e avaliação

A versão de contrato é do sistema; a projeção para cada fornecedor pode ser diferente. O adapter recebe somente dados aprovados para a chamada. `Choice` Jev seleciona uma opção fechada; perguntas independentes não garantem associação entre parâmetros ou ordem. O [adapter Jev](integracoes/adapters/jev.md) é a fonte para tradução e estratégia ainda não comprovada. Uma API com ferramentas ou JSON estruturado pode representar outra estratégia; nenhuma libera execução nem garante completude. MCP é uma possível interface externa de descoberta e invocação de ferramentas, não componente obrigatório do harness e não substitui ACL. Referências oficiais consultadas em 27/11/2026: [JSON Schema](https://json-schema.org/specification), [MCP tools, versão 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) e [Choice Jev](https://docs.typesafe.ai/primitives/choice.md).

Antes de liberar implementação, criar schema executável e validadores independentes, catálogo efetivo por operação e adaptadores testados com o mesmo contrato. Exercitar frases com várias ações, associação, ordem, omissão, negação, dados conflitantes, permissões, alterações concorrentes, valores inválidos, limite, falha e cancelamento com provedores e mesa simulados; testes de segurança devem demonstrar ausência de caminhos alternativos ao executor. Avaliar precisão e completude com dados rotulados, inclusive falsos positivos, separadamente para cada provedor e versão. Definir métricas, limiares e teto específico da bateria. Ensaios reais de serviço e de mesa exigem acionamento explícito, operador, política de privacidade e evidências; testes de estrutura não medem qualidade do modelo.
