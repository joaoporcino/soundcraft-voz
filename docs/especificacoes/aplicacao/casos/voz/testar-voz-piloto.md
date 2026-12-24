---
nome: "Testar a voz do piloto"
resumo: "Captura um trecho, transcreve, escolhe o comando e o entrega à execução selecionada pela composição."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../piloto-voz-retorno.md", "../../../interfaces/cli/especificacao.md"]
---
## Situação atual

- Entregas: PILOTO-VOZ-CLI

# Testar a voz do piloto

Código: [testar-voz-piloto.js](../../../../../src/aplicacao/casos-de-uso/voz/testar-voz-piloto.js). Os contratos estão em [Teste supervisionado do microfone na CLI](../../piloto-voz-retorno.md#teste-supervisionado-do-microfone-na-cli) e [Comissionamento de voz de um envio](../../piloto-voz-retorno.md#comissionamento-de-voz-de-um-envio).

## Objetivo

O operador ensaia um pedido falado de uma pessoa da configuração. Nível: orquestrador.

## Entrada

Arquivo de configuração, `pessoa`, `dispositivo`, `api`, `taxa`, `duracao`, `prazoMs`, `nivelSimulado`, `autorizarLocal`, `autorizarJev`, `sinal` e `pedidoId`. Portas: `lerConfig`, `validarPreparacao`, `prepararEscolha`, `prepararExecucao`, `criarTranscricao`, `capturar` e, opcionais, `aoVincularPessoa` e `aoConcluirEtapa`.

## Fluxo

1. No comissionamento, validar o alvo autorizado pela porta de envio. Exigir as duas autorizações e conferir o cancelamento.
2. Ler a configuração e conferir a pessoa e a via USB. Na entrada vinculada, exigir o índice da descoberta antes de capturar.
3. Validar a captura e a duração máxima de fala.
4. Preparar a escolha (credencial) e a execução. No comissionamento, conferir canal e AUX do vínculo, fonte única no mesmo canal e travas de um ponto.
5. Carregar a transcrição, capturar um trecho e transcrever.
6. Escolher o comando e executá-lo. Só a escolha de aumentar da pessoa vinculada para o canal combinado aciona o comissionamento.
7. Encerrar a transcrição, também no cancelamento.

## Autorização

Exige `autorizarLocal` e `autorizarJev` antes de ler a configuração. A aplicação restringe o ajuste simulado à pessoa e ao AUX vinculados. A execução recebida autoriza o efeito.

## Resultado e falhas

`recusado` com `consentimento_local_obrigatorio`, `provedor_nao_autorizado`, `vinculo_microfone_usb_ausente`, `configuracao_captura_ou_modelo_invalida`, `duracao_acima_do_limite`, `credencial_jev_ausente`, `entrada_computador_nao_verificado` ou `escolha_fora_do_comissionamento`; `configuracao_invalida`; `cancelado`; ou o estado da leitura, carga, captura, transcrição, escolha ou execução. Depois da transcrição, a saída leva a `origem` (`canal_microfone`, `canal_usb`, `aux_retorno`). Texto e áudio não saem.

## Casos de uso usados

Nenhum por import. A composição injeta a [escolha do comando](escolher-comando-pessoa.md) ou o [pedido pelo laço](executar-pedido-pelo-laco.md), a execução na [sessão de retorno](../mesa/sessao-retorno.md) ou o [comissionamento](../mesa/comissionar-envio.md), e grava o [desfecho](registrar-desfecho-piloto.md) depois do caso.

## Critérios de aceite

- `VOZ-CLI-CAPTURA-AJUSTE`: o microfone da pessoa chega ao ajuste no envio simulado, e falta de vínculo, consentimento, credencial ou escolha válida impede o efeito.
- `DESFECHO-DE-VOZ-CORRELACIONADO`: o desfecho é consultável e a falha de gravação não refaz o ajuste.
- `VOZ-CLI-COMISSIONAMENTO`: só a escolha aceita leva à prova por duas conexões.
