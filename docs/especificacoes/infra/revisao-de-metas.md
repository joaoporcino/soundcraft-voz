---
nome: "Gancho de revisão de metas"
resumo: "Entrada, eventos e resposta do gancho local que orienta a revisão de metas."
status: "implementado"
ultima_alteracao: "2026-12-10"
links_referencia: ["../../../AGENTS.md", "../../../.agents/skills/modelar-metas/SKILL.md"]
---
## Situação atual

- Entregas: INFRA-HOOK-METAS

# Gancho de revisão de metas

## Comportamento

O [goal-review-hook.mjs](../../../scripts/goal-review-hook.mjs) recebe um evento JSON pela entrada padrão. A [configuração do projeto](../../../.codex/hooks.json) o registra em dois eventos.

| Evento | Entrada examinada |
| --- | --- |
| `UserPromptSubmit` | Texto após `/goal`, com exceção dos comandos `pause`, `resume` e `clear`. |
| `PreToolUse` | `tool_input.objective` para a ferramenta `create_goal`, inclusive quando o nome vem precedido por namespace separado por ponto ou sublinhado. Objetivo ausente ou de outro tipo é tratado como texto vazio. |

O gancho procura sinais de resultado, aceite e evidências, limites, iteração e condições de parada. Em eventos aplicáveis, escreve um JSON com `hookSpecificOutput`, o nome do evento em `hookEventName` e a orientação em `additionalContext`. A orientação cita os grupos sem sinais e remete à revisão semântica da skill. O parecer é consultivo e omite o texto de entrada. Os demais eventos terminam sem saída. JSON inválido gera mensagem genérica em stderr e código 1.

## Validação

Os [testes do gancho](../../../test/goal-review-hook.test.js) verificam os dois eventos, comandos de ciclo de vida, o protocolo de entrada e saída e a omissão do conteúdo privado.
