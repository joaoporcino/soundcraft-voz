---
nome: "Modelo de documento de caso de uso"
resumo: "Modelo do documento exigido para cada arquivo de caso de uso."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../infra/aderencia.md", "../formato-caso-uso.md"]
---
## Situação atual

- Entregas: ORGANIZACAO-APLICACAO

# Modelo de documento de caso de uso

Cada arquivo em `src/aplicacao/casos-de-uso/<modulo>/`, fora de `index.js` e de `apoio/`, tem um documento em `docs/especificacoes/aplicacao/casos/<modulo>/<nome>.md`, com o mesmo nome do arquivo. O verificador confere o caminho, as seções `##` abaixo e o link para o código. Ele não confere se o texto está certo: isso é da revisão.

Mantenha o documento curto e ligue às seções de contrato existentes em vez de repeti-las. Cada documento entra em `spec` da entrega dona. A decisão está na [arquitetura](../../../arquitetura.md#organização-da-camada-de-aplicação).

```markdown
---
nome: "Nome do caso de uso"
resumo: "Uma frase sobre o efeito ou a resposta."
status: "em_construcao"
ultima_alteracao: "AAAA-MM-DD"
links_referencia: ["../../executor-operacoes.md"]
---
## Situação atual

- Entregas: ID-DA-ENTREGA

# Nome do caso de uso

Código: [nome.js](../../../../../src/aplicacao/casos-de-uso/modulo/nome.js). IDs de catálogo: MESA-00.

## Objetivo

Quem pede e que resultado obtém. Nível: básico, composto ou orquestrador.

## Entrada

Parâmetros, unidades, obrigatoriedade e origem confiável. Portas recebidas.

## Fluxo

Passos numerados, na ordem real.

## Autorização

Operação, alvo e momento da revalidação.

## Resultado e falhas

Estados retornados, recusas e efeito desconhecido.

## Casos de uso usados

Links para os documentos dos casos chamados, ou "Nenhum".

## Critérios de aceite

Cada critério com o ID usado em `rastreabilidade` do estado.
```
