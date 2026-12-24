---
nome: "Listar candidatos do cadastro por voz"
resumo: "Devolve os cadastros ativos de cada tipo de referência, com o rótulo pelo qual podem ser citados."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../harness-interpretacao.md", "selecionar-candidatos-cadastro.md"]
---
## Situação atual

- Entregas: VOZ-CADASTROS

# Listar candidatos do cadastro por voz

Código: [listar-candidatos-cadastro.js](../../../../../src/aplicacao/casos-de-uso/voz/listar-candidatos-cadastro.js). IDs de catálogo: nenhum. Contrato: [ator e candidatos por voz](../../../harness-interpretacao.md#ator-e-candidatos-por-voz).

## Objetivo

É a porta `listar` da [seleção de candidatos](selecionar-candidatos-cadastro.md). Nível: básico. Somente leitura.

## Entrada

Portas `pessoas`, `equipes`, `equipamentos`, `eventos`, `mesa()` e `eventoAtual()` e `etapas(evento)`. `listar(tipo)` aceita `modelo.pessoa`, `modelo.equipamento`, `modelo.evento`, `modelo.papel`, `modelo.equipe` e `modelo.etapa_evento`.

## Fluxo

1. Pessoas, equipes, eventos e papéis usam o nome.
2. Equipamento junta nome, `cor`, `conexao` ("sem fio" ou "com fio"), `modelo`, `fabricante` e o nome de quem o tem como opção ou o usa no evento atual. A mesa não é candidata.
3. Etapa usa o nome e só lista as do evento atual, inclusive a passagem de som; sem evento atual a lista é vazia.
4. Outro tipo devolve lista vazia.

## Autorização

Nenhuma própria: a seleção só consulta os tipos que uma operação concedida referencia.

## Resultado e falhas

Lista de `{ id, rotulo }`. Falha de leitura é propagada.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VOZ-CADASTRO-ATOR-ACL`: só o ativo entra, sem a mesa, com o nome de quem usa no rótulo local.
