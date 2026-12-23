---
nome: "Identificar o terminal local"
resumo: "Reconhece quem usa o terminal como administrador, sem vinculá-lo a uma pessoa."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../dominio/acesso/gestao-acesso.md", "../../../interfaces/cli/especificacao.md", "../../../interfaces/tui/especificacao.md"]
---
## Situação atual

- Entregas: ACL-CONCESSOES

# Identificar o terminal local

Código: [identificar-terminal-local.js](../../../../../src/aplicacao/casos-de-uso/acesso/identificar-terminal-local.js). Não é operação de catálogo: as operações e a composição o consultam.

## Objetivo

Aplicar o [terminal local administrador](../../../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador) com uma regra só para CLI e TUI. Nível: básico.

## Entrada

Nenhuma. A identidade é criada pela composição do terminal e não vem de argumento nem de variável de ambiente.

## Fluxo

1. A composição do terminal cria a identidade.
2. Cada operação confere se o valor recebido no contexto é essa identidade.
3. Nas operações de mesa, a porta de acesso do terminal substitui a ACL de perfis.

## Autorização

Só a instância criada é aceita. Cópia, texto, objeto de mesma forma ou identidade de outra origem são recusados. A voz e o harness não a recebem.

## Resultado e falhas

Verdadeiro ou falso. Pedir a porta de acesso com outro valor lança `identidade_de_terminal_invalida`.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `ACL-TERMINAL`: o terminal faz a gestão, a ACL, as operações de mesa, o histórico e a restauração sem pessoa nem escala.
- `ACL-TERMINAL-VOZ`: a identidade não alcança a voz nem o harness, e a pessoa sem concessão continua negada sem chamada à mesa.
