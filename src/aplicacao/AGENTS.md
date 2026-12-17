---
nome: "Orientações para src/aplicacao"
resumo: "Particularidades para mudanças em src/aplicacao."
status: "em_construcao"
ultima_alteracao: "2026-12-16"
links_referencia: ["../../AGENTS.md"]
---
# Orientações para aplicacao

Percorra da operação registrada ao efeito. Casos de uso recebem portas. A composição escolhe implementações e o executor autoriza e revalida. Use o [contrato do executor](../../docs/especificacoes/aplicacao/executor-operacoes.md) e a [matriz de fronteiras](../../docs/arquitetura.md#verificação-executável-das-fronteiras). Em mudança de efeito, observe as chamadas da porta e a recusa após mudança de revisão, permissão ou capacidade quando aplicável.
