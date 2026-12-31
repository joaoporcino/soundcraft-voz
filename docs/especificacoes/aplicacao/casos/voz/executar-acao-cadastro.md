---
nome: "Executar ação de cadastro por voz"
resumo: "Grava uma ação do plano de cadastro pela operação do catálogo e classifica o desfecho."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../harness-interpretacao.md", "../../executor-operacoes.md", "executar-cadastro-voz.md"]
---
## Situação atual

- Entregas: VOZ-CADASTROS

# Executar ação de cadastro por voz

Código: [executar-acao-cadastro.js](../../../../../src/aplicacao/casos-de-uso/voz/executar-acao-cadastro.js). IDs de catálogo: `equipe_criar`, `equipe_atualizar`, `evento_atualizar`, `pessoa_cadastrar`, `equipamento_cadastrar`, `vinculo_entrada_definir`, `evento_criar`, `evento_adicionar_participante`, `evento_adicionar_equipamento`, `evento_remover_participante`, `evento_remover_equipamento`, `pessoa_associar_papel`, `pessoa_remover_papel`, `pessoa_associar_equipamento`, `pessoa_remover_equipamento`, `equipe_adicionar_integrante`, `equipe_remover_integrante`, `evento_selecionar`, `evento_encerrar`, `pessoa_atualizar`, `pessoa_inativar`, `equipamento_atualizar`, `equipamento_inativar`, `vinculo_entrada_remover`, `evento_etapa_trocar`. Contrato: [execução do cadastro por voz](../../../harness-interpretacao.md#execução-do-cadastro-por-voz).

## Objetivo

É a porta `executar` do [cadastro por voz](executar-cadastro-voz.md): uma ação do plano vira uma gravação conferida. Nível: básico.

## Entrada

`acao` (`posicao`, `operacao_id`, `parametros` com trechos, escolhas fechadas e referências) e `criados`, o ID criado por posição. Portas: `vigente`, `atualizarRevisaoDaEscala`, `permitido`, `existentes`, `mesa`, `portasDeSaida`, `revisaoVinculos`, `evento`, `eventoAtual`, `pessoasAtivas`, `concessoes`, `aplicarPerfis`, `vinculosDe`, `etapas`, `motivoDaNegacao` e `despachar`.

## Fluxo

1. Recusa operação sem preenchimento local, contexto obsoleto, ou concessão ausente.
2. Troca as referências pelos IDs, inclusive o criado por ação anterior.
3. Preenche os parâmetros locais e recusa nome ou ID já existente, etapa fora do evento atual e encerramento que não é do evento atual.
   Na escala, usa o evento indicado ou o atual. Confere a pessoa e o uso a remover, incluindo o canal quando dito. Recusa uso ambíguo e dar ou retirar o perfil administrador exige a permissão própria.
4. Despacha uma única vez pela operação do catálogo e classifica a resposta.

## Confirmação de ação administrativa por voz

O executor recebe uma porta local opcional `confirmar({ posicao, operacao, parametros })`. Operações explicitamente classificadas como administrativas só são despachadas após ela responder literalmente `true`. A porta recebe parâmetros já resolvidos e a posição de uma única ação; qualquer outra resposta, ausência, exceção ou cancelamento recusa antes do efeito. A aprovação não é reutilizável. Depois da espera, a ação revalida a origem, a vigência e a concessão antes de despachar uma única vez. A confirmação não concede acesso nem substitui as regras especiais de administração da ACL e de perfil administrador.

No recorte de cadastros, a confirmação vale para exclusões liberadas, inativação ou reativação de pessoas ou equipamentos, alteração da conexão da mesa, qualquer associação ou retirada de papel de uma pessoa, adição de integrante ou participante com papel informado e remoção de integrante ou participante. O nome de um papel não demonstra quais concessões ele contém: um papel diferente de `administrador` também pode dar acesso amplo. Alterar o papel reservado `administrador` exige confirmação além da permissão especial; cadastrá-lo segue bloqueado pela política de ACL pendente.

Na escuta, o desafio informa a ação e seus parâmetros no terminal local e pede a fala literal “confirmo” ou “cancelo”. O publicador do desafio deve retornar literalmente `true` ao aceitar a apresentação; ausência, erro ou outra resposta recusam a ação antes da espera. Só uma fala iniciada depois do desafio na mesma via e com o mesmo vínculo pode respondê-lo. Outra via, fala anterior, alteração de origem, queda, interrupção e resposta não reconhecida não confirmam. A resposta é tratada localmente, sem envio ao intérprete, e não vira outro pedido. A escuta deve continuar transcrevendo enquanto a execução espera, sem executar outros pedidos em paralelo; o cancelamento resolve a espera. A via identifica o vínculo configurado, não autentica o locutor.

Antes de apresentar qualquer desafio, a composição revalida a origem, a operação e a leitura dos IDs de cadastro incluídos nos parâmetros. Sem essas leituras, ou se não puder classificar um ID, o desafio não é publicado e a ação não é executada.

**Situação:** contrato em implementação. A exposição de cada operação depende também da autorização própria e de testes de recusa, alteração de contexto e ausência de efeito. A gestão de ACL pela voz ainda não pode herdar a identidade do terminal local nem a permissão ampla do evento padrão.

### Conexão entre portas por voz — proposta

O primeiro recorte proposto registra uma conexão externa entre duas portas **já cadastradas**. Ele reutiliza `conexao_portas_conectar`, sem enviar comando à mesa, e recebe duas referências de equipamento e duas de porta, cada porta vinculada localmente ao respectivo equipamento. Equipamento ou porta não citados, ambíguos, inativos, inexistentes ou ocupados resultam em dúvida ou recusa sem gravação. Neste recorte o sentido é `desconhecido`, sem inferir a direção do sinal.

A operação exige `gestao_conexao_portas_conectar`, as concessões `ler_porta_codigo` e `ler_porta_equipamento` para identificar cada porta e as concessões de identificação e atividade dos equipamentos. Também exige confirmação individual das duas extremidades e do sentido. Se o desafio mostrar IDs dos equipamentos, `ler_equipamento_id` é obrigatório; não se pode divulgar um identificador não autorizado. Não há concessão implícita por nome de perfil. A origem, as concessões de operação e leitura e a ocupação das portas são novamente avaliadas sob a trava do repositório imediatamente antes da escrita. Os identificadores e o vínculo entre porta e equipamento permanecem locais; o intérprete escolhe somente candidatos opacos e autorizados. Mudança de contexto, revogação, confirmação ausente ou de outra via e conflito na ocupação impedem a conexão. Resultado desconhecido após o envio não é repetido automaticamente.

Esse recorte conecta um par explícito por ação. Faixas ou vários pares exigem uma ação independente para cada conexão comprovada; não se deduz pareamento entre listas de tamanhos diferentes. Não se infere a rota interna do amplificador ou da medusa. O cenário completo depende do cadastro dos equipamentos e de suas portas e da definição ou declaração explícita dos caminhos internos. A inclusão das permissões de leitura de portas e a revalidação na trava precisam ser implementadas e verificadas antes de expor a operação por voz; esta seção não declara a implementação pronta. O armazenamento SQLite ainda não implementa esta porta.

Na identificação inicial, cada extremidade deve aparecer na forma `porta <código completo> do equipamento <nome completo>`, com os dois trechos separados por `e`, `com` ou `a`. O candidato da porta carrega o equipamento apenas no mapa local e o executor confere a correspondência. Um prefixo de nome ou código não basta. Neste primeiro recorte, o sentido gravado é sempre `desconhecido`: não se atribui direção apenas pela ordem em que o modelo escolheu as extremidades. Outras formas de expressão e sentido explícito exigem contrato e verificação adicionais.

O pareamento é resolvido localmente por trechos separados por vírgula ou ponto e vírgula: cada trecho de conexão começa com um verbo explícito de conectar seguido imediatamente das duas menções completas de portas e do conector entre elas. O plano precisa representar todos os pares reconhecidos e só aceita ações correspondentes às duas extremidades de um desses trechos; cada ocorrência do trecho é usada uma vez. Três pontas num trecho, verbo referido a outro objeto, cruzamento entre trechos, omissão ou duplicação de uma ocorrência e correspondência ambígua resultam em dúvida antes da confirmação e sem gravação. Não há limite imposto à quantidade de trechos; o limite técnico de bytes por chamada continua existindo.

**Cenário informado pelo usuário:** oito saídas auxiliares físicas da mesa estão ligadas diretamente a oito entradas da medusa, em ordem: AUX 1 à entrada 13, AUX 2 à 14, até AUX 8 à 20. Esses pares são dados da instalação, não regras fixas do programa. Antes de gravá-los é necessário identificar os equipamentos e os códigos reais de suas portas no cadastro; testes usam cadastros sintéticos. A frase resumida por intervalos ainda requer interpretação e expansão determinísticas, fora deste primeiro recorte.

### Concessão e revogação de ACL por voz

As operações `acl_conceder` e `acl_revogar` usam a pessoa vinculada à via e, respectivamente, as concessões `gestao_acl_conceder` e `gestao_acl_revogar`. A ACL avalia os perfis efetivos no evento atual; a identidade de terminal nunca é inventada. Cada ação exige confirmação própria apresentando o papel, a permissão, o alcance, o evento e a revisão. A confirmação é seguida de nova verificação estrita da origem, do evento, da ACL e dos parâmetros. A transação reutilizada confere a revisão da ACL e novamente a autorização antes de alterar a regra; revisão vencida ou negação não produzem alteração.

Neste primeiro recorte, é obrigatório dizer um evento existente que seja o atual e o alcance `qualquer`; a ausência não significa todos os eventos nem um alcance global implícito. São recusados os demais escopos. A permissão separada `atribuir_perfil_administrador` exige que a própria ACL a conceda ao ator. As permissões de gestão, inclusive para conceder `todas`, são decididas pela ACL, sem nomes de perfil fixados em código. A inclusão de regras para outros eventos, todos os eventos ou alvos fixos permanece pendente.

Para conferir intenção localmente neste recorte, cada pedido que altera ACL contém uma única ação e diz literalmente `alcance qualquer` e `permissão`, seguidos pelo identificador completo da permissão (sublinhados podem ser falados como espaços). A expressão precisa corresponder à escolha fechada proposta; palavra isolada em outro trecho, escopo concorrente ou mais de uma ação recusam antes do desafio. Confirmação não corrige parâmetro incompatível com a fala.

Como o desafio identifica o papel e o evento por seus IDs locais, exige previamente `ler_papel_id` e `ler_evento_id`; a composição revalida essas leituras imediatamente antes de apresentar o desafio e no despacho. A resposta e o histórico não publicam os parâmetros locais da alteração de ACL.

## Autorização

`gestao_<id>` do ator, conferida antes do despacho e de novo na operação do catálogo.

## Resultado e falhas

`concluido` com `referencias`; `recusado` com o código do domínio; `falha` com `resultado_desconhecido` quando o motivo não é uma recusa conhecida, sem repetição. A troca de etapa `nao_confirmada` é `falha` com `troca_nao_confirmada` quando alguma carga foi observada ou ficou indeterminada, e `recusado` com o motivo da primeira quando nenhuma teve efeito.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VOZ-ESCALA-E-VINCULOS` e `VOZ-VINCULOS-PESSOA-EQUIPE` verificam o destino, a gravação e as recusas sem efeito.
- `VOZ-CADASTRO-ONDA1`: a frase de exemplo grava pessoa, equipamento e vínculo, em ordem.
- `VOZ-CADASTRO-RECUSAS`: recusa, dúvida e perda de confirmação não repetem a gravação.
- `VOZ-CARREGA-ETAPA`: a troca carrega as configurações na ordem com a ACL da pessoa, e sem confirmação mantém a etapa anterior sem reenviar.
