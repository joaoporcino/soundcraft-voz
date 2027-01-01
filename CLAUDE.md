# Claude Code

@AGENTS.md

## Neste cliente

- As skills de `.claude/skills/` são cópias de `.agents/skills/`. Altere a fonte e rode `npm run agentes:sincronizar`.
- Os revisores ficam em `.claude/agents/` e só leem. Entregue a eles o diff em arquivo, porque não executam comandos.

## Compact Instructions

Preserve o pedido do usuário com as autorizações e recusas, a branch e o último commit, as etapas feitas e as que faltam, as abordagens que falharam com a causa e os comandos de verificação com o resultado. Descarte saídas de comando e trechos de arquivo que podem ser relidos.
