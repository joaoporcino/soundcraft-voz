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

**Situação:** contrato em implementação. A exposição de cada operação depende também da autorização própria e de testes de recusa, alteração de contexto e ausência de efeito. A gestão de ACL pela voz ainda não pode herdar a identidade do terminal local nem a permissão ampla do evento padrão.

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
