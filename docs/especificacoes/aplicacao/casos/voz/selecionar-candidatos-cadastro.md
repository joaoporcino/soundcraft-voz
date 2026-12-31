---
nome: "Selecionar candidatos do cadastro por voz"
resumo: "Reduz as operações de cadastro e os candidatos ao que a pessoa que fala pode fazer."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../harness-interpretacao.md", "../../../dominio/acesso/gestao-acesso.md"]
---
## Situação atual

- Entregas: VOZ-CADASTROS

# Selecionar candidatos do cadastro por voz

Código: [selecionar-candidatos-cadastro.js](../../../../../src/aplicacao/casos-de-uso/voz/selecionar-candidatos-cadastro.js). Contrato: [ator e candidatos por voz](../../../harness-interpretacao.md#ator-e-candidatos-por-voz).

## Objetivo

A pessoa que fala recebe somente as operações que a ACL lhe concede e os candidatos que elas citam. Nível: básico.

## Entrada

`operacoes`, projetadas do catálogo para o harness. Portas: `permitido(id)`, que confere `gestao_<id>` do ator, `campos(tipo)`, que fornece os campos de identificação autorizados no mesmo retrato de ACL, e `listar(tipo, campos)`, que devolve `{ id, rotulo }` usando somente os campos autorizados.

## Fluxo

1. Mantém as operações concedidas.
2. Sem nenhuma, recusa sem consultar cadastro.
3. Para cada tipo referenciado, consulta somente campos de identificação permitidos. Sem campo permitido, não consulta nem oferece candidatos daquele tipo. Nome e ID exigem concessões de leitura independentes; outros atributos e relações não compõem o rótulo.
4. Antes de listar, exige também as permissões dos campos e relações usados pelos filtros da lista: atividade da pessoa ou equipamento, vínculo da mesa, tipo da mesa, evento da etapa e condição de evento padrão quando aplicáveis. O nome público do equipamento pode vir do modelo legado; por isso identificá-lo pelo nome também exige leitura do modelo enquanto essa origem não distinguir os campos.

## Autorização

As portas de operação e de campo usam o ator da entrada de áudio e o mesmo retrato. Antes de cada envio ao provedor, a revisão desse retrato é revalidada. A execução confere a concessão de novo. Essas regras valem também quando uma operação de escrita referencia o mesmo tipo de cadastro.

## Resultado e falhas

`selecionado`, com `operacoes` e `cadastros`, ou `recusado` com `nada_concedido`.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VOZ-CADASTRO-ATOR-ACL`: sem concessão nada é oferecido nem consultado.
