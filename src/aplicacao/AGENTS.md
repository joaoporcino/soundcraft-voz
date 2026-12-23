---
nome: "Orientações para src/aplicacao"
resumo: "Particularidades para mudanças em src/aplicacao."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../AGENTS.md"]
---
# Orientações para aplicacao

Percorra da operação registrada ao efeito. Casos de uso recebem portas. A composição escolhe implementações e o executor autoriza e revalida. Use o [contrato do executor](../../docs/especificacoes/aplicacao/executor-operacoes.md) e a [matriz de fronteiras](../../docs/arquitetura.md#verificação-executável-das-fronteiras). Em mudança de efeito, observe as chamadas da porta e a recusa após mudança de revisão, permissão ou capacidade quando aplicável.

Arquivo novo nasce em `casos-de-uso/<módulo>/` (`acesso`, `equipamentos`, `eventos`, `instalacao`, `mesa`, `pessoas`, `voz`; `mesa` usa `acesso`, `voz` usa `acesso` e `mesa`), com documento em `docs/especificacoes/aplicacao/casos/<módulo>/<nome>.md`, em `operacoes/` ou em `src/composicao/`; a migração gradual vale só para o que já está na `main`. Declare o destino no plano conforme a [organização da camada](../../docs/arquitetura.md#organização-da-camada-de-aplicação) e rode `npm run organizacao:check`.
