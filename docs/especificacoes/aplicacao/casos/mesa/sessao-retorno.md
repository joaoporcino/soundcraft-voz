---
nome: "Sessão de controle do retorno"
resumo: "Serializa pedidos do piloto com travas, cota e desfazer de um nível por pessoa."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../piloto-voz-retorno.md"]
---
## Situação atual

- Entregas: PILOTO-TRAVAS

# Sessão de controle do retorno

Código: [sessao-retorno.js](../../../../../src/aplicacao/casos-de-uso/mesa/sessao-retorno.js). IDs de catálogo: MESA-03. Os contratos estão em [Sessão de ajuste simulado](../../piloto-voz-retorno.md#sessão-de-ajuste-simulado), [Sessão de controle do retorno](../../piloto-voz-retorno.md#sessão-de-controle-do-retorno) e [Restauração administrativa](../../piloto-voz-retorno.md#restauração-administrativa).

## Objetivo

CLI e voz consultam, ajustam, desfazem e restauram o próprio retorno sobre uma porta de mesa. Nível: composto. O arquivo também exporta `nivelPilotoValido`.

## Entrada

`criarSessaoRetorno` recebe `config`, a porta `mesa` (`geracaoAtual`, `observar`, `aplicar`), `agora`, `autorizarAjuste` e `criarAcessoRestauracao`. Configuração inválida devolve `null`. `executar(comando, sinal, pedidoId)` aceita `consultar`, `ajustar`, `desfazer` e `restaurar`. `executarVozSimulada({ intencao, pessoa, fonte }, sinal, pedidoId)` aceita também `aumentar` e `diminuir`; mute e desmute devolvem `operacao_indisponivel`.

## Fluxo

1. Copiar o comando, guardar a geração da entrada e enfileirar.
2. Conferir cancelamento, forma do comando, geração e alvo configurado.
3. Na restauração, autorizar o terminal antes de ler.
4. Observar o envio. A consulta responde aqui.
5. Conferir a cota da janela de 60 s e, ao reverter, a revisão do último ajuste.
6. Calcular o alvo e conferir `teto` e `passo_maximo`.
7. Autorizar de novo e conferir o cancelamento.
8. Aplicar pela porta e atualizar cota e último ajuste.

## Autorização

Na restauração, a permissão do terminal é conferida antes da leitura e antes da escrita. No ajuste e no desfazer, `autorizarAjuste` é consultado antes da escrita; na voz ele é obrigatório, e na CLI só quando a composição o fornece.

## Resultado e falhas

`aplicado_simulado`, `observado` ou `sem_alteracao`, com `destino`, `anterior` e `posterior` em pontos. Recusas: `cancelado`, `comando_invalido`, `conexao_indisponivel`, `sem_ajuste_para_desfazer`, `conflito`, `alvo_ou_nivel_invalido`, `acesso_negado` (ou a recusa da restauração), `frequencia_excedida`, `teto_excedido`, `passo_excedido` e os estados da porta. `resultado_desconhecido` consome cota e invalida o desfazer, sem reenvio. Estado, cota e histórico duram só a sessão.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VOZ-SIMULADA-COM-TRAVAS`: ajuste pela observação atual, desfazer do último e recusas sem alterar o envio.
- `RESTAURACAO-EXATA-E-COTA`: o desfazer preserva a fração exata, e a escrita incerta consome cota.
- `RESTAURACAO-ADMINISTRATIVA`: o operador restaura após revogação do músico, e revisão, geração, escopo e revogação recusam antes de aplicar.
- `RECUPERACAO-T6`: queda antes da resposta, com a mesa tendo aplicado ou não.
