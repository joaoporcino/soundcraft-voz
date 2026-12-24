---
nome: "Dar e retirar perfis de uma pessoa"
resumo: "Dá ou retira um perfil de uma pessoa, na participação de um evento ou no registro habitual; o de Administrador exige permissão própria."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/acesso/gestao-acesso.md", "avaliar-acesso-pelo-evento-atual.md", "identificar-terminal-local.md"]
---
## Situação atual

- Entregas: ACL-CONCESSOES, ACL-UNICA
- Estado: CLI e TUI pelo catálogo comum. A voz foi provada somente em simulação.

# Dar e retirar perfis de uma pessoa

Código: [atribuir-perfil-administrador.js](../../../../../src/aplicacao/casos-de-uso/acesso/atribuir-perfil-administrador.js). IDs de catálogo: `pessoa_associar_papel`, `pessoa_remover_papel`, `evento_adicionar_participante` e `evento_criar`.

## Objetivo

Dar e retirar o perfil de uma pessoa, com a regra própria do [perfil Administrador](../../../dominio/acesso/gestao-acesso.md#perfil-de-administrador-e-última-proteção). Nível: básico.

## Entrada

`pessoa`, `papel` e, opcional, `evento`. Portas: `pessoas` e `eventos` do banco local e `podeAtribuirAdministrador`, que a composição liga ao terminal local ou à permissão `atribuir_perfil_administrador` de quem pede.

## Fluxo

1. Para o papel `administrador`, ao dar ou retirar, exigir `podeAtribuirAdministrador`.
2. Ao dar o `administrador`, exigir pessoa cadastrada e ativa. O papel é cadastrado se faltar.
3. Sem evento, gravar ou remover o perfil habitual da pessoa.
4. Com evento, exigir pessoa ativa ao dar e que ela participe do evento uma única vez; acrescentar ou retirar o papel da participação. Quem ainda não participa entra por `evento adicionar-participante --papel`.
5. Ao retirar o `administrador`, a porta recusa o último administrador ativo na mesma escrita.

Nenhum passo grava concessões: o alcance vem das [regras da ACL](../../../dominio/acesso/gestao-acesso.md#acl-única) sobre o papel.

## Autorização

Para os demais papéis, a da operação que chamou: o terminal local ou a permissão `gestao_<id>` de quem pede. Para o `administrador`, só o [terminal local](identificar-terminal-local.md) ou a permissão `atribuir_perfil_administrador`, que `todas` não inclui e nenhum perfil inicial recebe.

## Resultado e falhas

Devolve a pessoa ou o evento alterado. Recusas: `acesso_negado` (com `permissao`), `pessoa_ausente_ou_inativa`, `evento_nao_encontrado`, `pessoa_fora_do_evento`, `participacao_ambigua`, `perfil_ja_atribuido`, `perfil_nao_atribuido` e `ultimo_administrador`. Recusa não grava participação nem perfil. O papel `administrador` não é excluído enquanto alguma participação o tiver (`ultimo_administrador`).

## Casos de uso usados

[Identificar o terminal local](identificar-terminal-local.md).

## Critérios de aceite

- `PERFIL-ADMIN-TERMINAL`: pela CLI e pela TUI o perfil é dado, persiste após reabrir e é retirado; pessoa ausente ou inativa e o último administrador do evento são recusados.
- `PERFIL-ADMIN-SO-TERMINAL`: a voz sem a permissão `atribuir_perfil_administrador`, mesmo com a concessão de gestão, é recusada sem gravação; com a permissão, concede.
- `PERFIL-POR-EVENTO`: pela CLI, qualquer papel é dado e retirado na participação do evento sem mudar o habitual; repetição, pessoa inativa e pessoa fora do evento são recusadas sem gravar.
- `PERFIL-ADMIN-VOZ`: com evento, a pessoa com o perfil ajusta a principal; sem o perfil é recusada sem comando na mesa.
