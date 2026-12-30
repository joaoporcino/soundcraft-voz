---
nome: "Conferir o patch salvo"
resumo: "Compara o patch salvo com o que a mesa informa e avisa a diferença, sem gravar nem suspender a voz."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["../../../dominio/mesa/roteamento-mesa.md", "sessao-estado-mesa.md", "../equipamentos/cadastrar-patch-observado.md"]
---
## Situação atual

- Entregas: MESA-PATCH-CONFERENCIA-ABERTURA

# Conferir o patch salvo

Código: [conferir-patch-salvo.js](../../../../../src/aplicacao/casos-de-uso/mesa/conferir-patch-salvo.js). Não é operação de catálogo nem é exposto à voz. As regras e os resultados estão em [Conferência do patch salvo](../../../dominio/mesa/roteamento-mesa.md#conferência-do-patch-salvo).

## Objetivo

Quem opera o sistema sabe, desde a abertura, se o patch salvo ainda corresponde ao da mesa. Nível: básico.

## Entrada

`conexao` cadastrada (`mesa`, `endereco`, `revisao`) e as portas `consultarPatchSalvo`, `consultarConexao`, `consultarObservacoes`, `agendar` e `publicar`. As observações vêm da [sessão de estado da mesa](sessao-estado-mesa.md). O tempo entra por porta para que os testes não dependam do relógio.

## Fluxo

1. Publicar `conferindo` e aguardar a observação. A abertura do sistema segue sem esperar.
2. Quando a leitura estabilizar, reler o patch salvo e a revisão da conexão.
3. Comparar pela mesma função de domínio usada em [cadastrar o patch observado](../equipamentos/cadastrar-patch-observado.md) e publicar o resultado.
4. Repetir a comparação quando uma rota mudar, a mesa reconectar ou o patch for confirmado.
5. Publicar somente quando o resultado ou suas diferenças mudarem.
6. Ao encerrar, cancelar o que estiver agendado e não publicar mais.

## Autorização

A composição exige o terminal local antes de abrir a observação. O caso só lê. A gravação continua em `confirmar`, do cadastro do patch observado.

## Resultado e falhas

`conferindo`, `conferido`, `divergente`, `parcial`, `sem_patch_salvo` ou `nao_conferido`, conforme a [tabela de resultados](../../../dominio/mesa/roteamento-mesa.md#conferência-do-patch-salvo). Exceção de porta vira `nao_conferido` com `falha_consulta`, sem interromper a voz nem a interface.

## Casos de uso usados

Nenhum. A composição entrega as observações da sessão de estado e oferece a revisão do cadastro do patch observado.

## Critérios de aceite

Definidos em [Conferência do patch salvo](../../../dominio/mesa/roteamento-mesa.md#critérios-da-conferência): `PATCH-CONFERENCIA-RESULTADO`, `PATCH-CONFERENCIA-NAO-BLOQUEIA`, `PATCH-CONFERENCIA-ACOMPANHA` e `PATCH-CONFERENCIA-CONFIRMACAO`.
