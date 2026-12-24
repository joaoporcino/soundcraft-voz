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

Código: [executar-acao-cadastro.js](../../../../../src/aplicacao/casos-de-uso/voz/executar-acao-cadastro.js). IDs de catálogo: `pessoa_cadastrar`, `equipamento_cadastrar`, `vinculo_entrada_definir`, `evento_criar`, `evento_adicionar_participante`, `evento_adicionar_equipamento`, `evento_remover_participante`, `evento_remover_equipamento`, `pessoa_associar_papel`, `pessoa_remover_papel`, `pessoa_associar_equipamento`, `pessoa_remover_equipamento`, `equipe_adicionar_integrante`, `equipe_remover_integrante`, `evento_selecionar`, `evento_encerrar`, `pessoa_atualizar`, `pessoa_inativar`, `equipamento_atualizar`, `equipamento_inativar`, `vinculo_entrada_remover`, `evento_etapa_trocar`. Contrato: [execução do cadastro por voz](../../../harness-interpretacao.md#execução-do-cadastro-por-voz).

## Objetivo

É a porta `executar` do [cadastro por voz](executar-cadastro-voz.md): uma ação do plano vira uma gravação conferida. Nível: básico.

## Entrada

`acao` (`posicao`, `operacao_id`, `parametros` com trechos, escolhas fechadas e referências) e `criados`, o ID criado por posição. Portas: `vigente`, `atualizarRevisaoDaEscala`, `permitido`, `existentes`, `mesa`, `portasDeSaida`, `revisaoVinculos`, `evento`, `eventoAtual`, `pessoasAtivas`, `concessoes`, `aplicarPerfis`, `vinculosDe`, `etapas`, `motivoDaNegacao` e `despachar`.

## Fluxo

1. Recusa operação sem preenchimento local, contexto obsoleto, ou concessão ausente.
2. Troca as referências pelos IDs, inclusive o criado por ação anterior.
3. Preenche os parâmetros locais e recusa nome ou ID já existente, evento a selecionar sem operador de mesa, etapa fora do evento atual e encerramento que não é do evento atual.
   Na escala, usa o evento indicado ou o atual. Confere a pessoa e o uso a remover, incluindo o canal quando dito. Recusa uso ambíguo e protege o perfil administrador na escala e nos vínculos.
4. Despacha uma única vez pela operação do catálogo e classifica a resposta.
5. Depois de criar um evento, aplica os perfis iniciais nele. Falha aqui é `resultado_desconhecido`.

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
