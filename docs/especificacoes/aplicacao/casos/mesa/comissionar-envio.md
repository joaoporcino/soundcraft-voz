---
nome: "Comissionar um envio"
resumo: "Prova um ajuste de 0 a 1 ponto e a restauração, observados por duas conexões."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../piloto-voz-retorno.md"]
---
## Situação atual

- Entregas: APP-COMPOSICAO

# Comissionar um envio

Código: [comissionar-envio.js](../../../../../src/aplicacao/casos-de-uso/mesa/comissionar-envio.js). IDs de catálogo: MESA-03. O contrato e o formato da evidência estão em [Comissionamento de nível de envio no T5](../../piloto-voz-retorno.md#comissionamento-de-nível-de-envio-no-t5).

## Objetivo

O operador obtém evidência de que um par canal e AUX aceita escrita e restauração. Não declara capacidade operacional. Nível: composto.

## Entrada

`alvo` (mesa, revisão da conexão, canal e AUX), `firmware` declarado e `sinal`, já validados por quem chama. Portas recebidas: `controle` e `observador` (conexões independentes), `fixarGeracoes`, `contextoValido` e `identificar`.

## Fluxo

1. Iniciar as duas sessões e aguardar a leitura inicial com identidade.
2. Exigir nível 0 nas duas, fixar as gerações e conferir o contexto.
3. Aplicar `0.01` pelo controlador, uma vez.
4. Aguardar o observador ver o valor em revisão posterior.
5. Se o controlador ainda confirmar a revisão e o valor do ajuste, e o contexto valer, restaurar para 0, sem o sinal de interrupção.
6. Aguardar o observador ver o 0.
7. Encerrar as duas sessões, mesmo após falha.

## Autorização

O caso não decide acesso. A composição exige [terminal local](../../../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador), `autorizarTeste`, conexão cadastrada na revisão informada e argumentos válidos antes de criar as sessões. O contexto (gerações, cadastro e identidade da mesa) é conferido antes das escritas pela porta de controle.

## Resultado e falhas

`comprovado` só com ajuste e restauração observados e os dois encerramentos `confirmado`. `recusado` quando nada foi emitido. `inconclusivo` depois de emissão observada ou desconhecida. Motivos: `sessao_indisponivel`, `interrompido`, `observacao_inicial_ou_identidade_indisponivel`, `nivel_inicial_fora_do_teste`, `contexto_divergente`, `restauracao_sem_contexto`, `restauracao_nao_confirmada`, `efeito_independente_nao_confirmado`, `falha_sessao`, `encerramento_incerto` ou o motivo ou estado devolvido pelo ajuste. `recuperacao: verificar_e_restaurar_manualmente` pede conferência. Nenhuma escrita é repetida.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `COMISSIONAMENTO-POR-DUAS-CONEXOES`: a outra conexão observa ajuste e restauração; efeito incerto não repete a escrita nem comprova; interrupção após o ajuste observado restaura sem comprovar.
