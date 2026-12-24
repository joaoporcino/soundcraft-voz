---
nome: "Alvos da pessoa"
resumo: "Lê os canais e retornos próprios de uma pessoa no evento, pelos usos de equipamento e pelos vínculos da mesa."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/instalacao/vinculo-retorno.md", "../../../dominio/instalacao/vinculo-entrada.md", "../../../dominio/acesso/gestao-acesso.md"]
---
## Situação atual

- Entregas: ACL-UNICA
- Estado: código e testes sobre JSON. A avaliação da ACL ainda não o consome.

# Alvos da pessoa

Código: [alvos-da-pessoa.js](../../../../../src/aplicacao/casos-de-uso/acesso/alvos-da-pessoa.js).

## Objetivo

Resolver os [alvos próprios](../../../dominio/instalacao/vinculo-retorno.md#alvos-da-pessoa) que os alcances `proprio_canal` e `proprio_retorno` da [ACL](../../../dominio/acesso/gestao-acesso.md#alcance) usam. Nível: básico.

## Entrada

`alvosDaPessoa(banco, { evento, pessoa })`. `evento` e `pessoa` vêm da aplicação, não do pedido. `banco` traz as portas `pessoas.estaAtiva`, `eventos.consultarEvento`, `equipamentos.estaAtivo`, `vinculosEntrada`, `vinculosRetorno` e, quando existir, `relacoesCadastro.ler`, que dá um só retrato a todas as leituras.

## Fluxo

1. Pessoa inativa não tem equipamento.
2. Valem os equipamentos ativos dos usos individuais dos participantes da pessoa no evento. Uso coletivo e o que o cadastro diz que ela pode usar não contam.
3. O canal vem do patch confirmado quando houver, e dos canais informados sem ele. Vínculo divergente não entra. Com patch confirmado, vínculo sem entrada ou sem rota não resolve canal.
4. O retorno vem dos auxiliares do [vínculo de retorno](../../../dominio/instalacao/vinculo-retorno.md).

## Autorização

Nenhuma própria: é leitura interna da avaliação de acesso e não é exposta a interface.

## Resultado e falhas

`{ canais: [{ mesa, canal: "canal-N" }], saidas: [{ mesa, saida: "aux-N" }] }`, sem repetição e em ordem numérica, com o ID de mesa do cadastro da instalação. Pessoa inativa, fora do evento ou sem uso, equipamento inativo, mesa inativa ou sem vínculo: listas vazias. Falha de leitura lança.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `ACL-ALVOS-DA-PESSOA`: trocar o fone da pessoa muda o retorno dela na leitura seguinte; canal do patch ou informado, sem o divergente; pessoa ou equipamento inativo, fora do evento e sem uso dão listas vazias; falha de leitura lança.
