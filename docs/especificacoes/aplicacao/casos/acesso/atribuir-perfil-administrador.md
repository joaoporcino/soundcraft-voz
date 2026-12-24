---
nome: "Atribuir o perfil Administrador"
resumo: "O terminal local dá ou retira o perfil Administrador de uma pessoa, na participação de um evento ou no registro habitual."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/acesso/gestao-acesso.md", "avaliar-acesso-pelo-evento-atual.md", "identificar-terminal-local.md"]
---
## Situação atual

- Entregas: ACL-CONCESSOES
- Estado: CLI e TUI pelo catálogo comum. O efeito na voz foi provado somente em simulação.

# Atribuir o perfil Administrador

Código: [atribuir-perfil-administrador.js](../../../../../src/aplicacao/casos-de-uso/acesso/atribuir-perfil-administrador.js). IDs de catálogo: `pessoa_associar_papel`, `pessoa_remover_papel`, `evento_adicionar_participante` e `evento_criar`.

## Objetivo

Aplicar o [perfil Administrador de pessoas](../../../dominio/acesso/gestao-acesso.md#perfil-administrador-de-pessoas). Nível: básico.

## Entrada

`terminal` (identidade criada pela composição), `pessoa` e, opcional, `evento`. Portas: `pessoas` e `eventos` do banco local e `semearPerfil(evento)`, que a composição do terminal liga à semeadura dos perfis iniciais, só para o administrador.

## Fluxo

1. Recusar quem não é o terminal local.
2. Ao dar, exigir pessoa cadastrada e ativa. O papel `administrador` é cadastrado se faltar.
3. Sem evento, gravar ou remover o perfil habitual da pessoa. Não concede acesso.
4. Com evento, exigir que a pessoa participe dele uma única vez e acrescentar ou retirar o papel da participação. Quem ainda não participa entra por `evento adicionar-participante --papel administrador`.
5. Depois de dar no evento, gravar as concessões do papel nele por `semearPerfil`. Sem a porta, recusar com `perfil_indisponivel` antes de escrever.
6. Ao retirar no evento, a porta recusa o último administrador ativo na mesma escrita.

## Autorização

Somente o [terminal local](identificar-terminal-local.md). A concessão `gestao_<id>` de uma pessoa não basta para o papel `administrador`.

## Resultado e falhas

Devolve a pessoa ou o evento alterado. Recusas: `privilegio_protegido`, `pessoa_ausente_ou_inativa`, `evento_nao_encontrado`, `pessoa_fora_do_evento`, `participacao_ambigua`, `perfil_ja_atribuido`, `perfil_nao_atribuido`, `perfil_indisponivel` e `ultimo_administrador`. Recusa não grava participação nem perfil.

## Casos de uso usados

[Identificar o terminal local](identificar-terminal-local.md).

## Critérios de aceite

- `PERFIL-ADMIN-TERMINAL`: pela CLI e pela TUI o perfil é dado, persiste após reabrir e é retirado; pessoa ausente ou inativa e o último administrador do evento são recusados.
- `PERFIL-ADMIN-SO-TERMINAL`: a voz, mesmo com a concessão de gestão, é recusada sem gravação.
- `PERFIL-ADMIN-VOZ`: com evento, a pessoa com o perfil ajusta a principal; sem o perfil é recusada sem comando na mesa.
