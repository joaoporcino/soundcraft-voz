---
nome: "Orientações para src/aplicacao"
resumo: "Particularidades para mudanças em src/aplicacao."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../AGENTS.md"]
---
# Orientações para aplicacao

## Onde nasce arquivo novo

- Caso de uso: `casos-de-uso/<módulo>/<nome>.js`, com documento em `docs/especificacoes/aplicacao/casos/<módulo>/<nome>.md` no [modelo](../../docs/especificacoes/aplicacao/casos/MODELO.md). Auxiliar que não é caso de uso vai em `apoio/`.
- Catálogo, executor, validação e perfis: `operacoes/`.
- Composição: `src/composicao/`, um arquivo por executável, sem reexportação.
- Módulos: `acesso`, `equipamentos`, `eventos`, `instalacao`, `mesa`, `pessoas` e `voz`. `mesa` usa `acesso`; `voz` usa `acesso` e `mesa`; os demais não usam outro módulo. Outro módulo só pelo `index.js`.

A migração gradual vale só para arquivos que já estão na `main`. O plano da entrega diz o destino de cada arquivo novo antes do código. Siga a [organização da camada](../../docs/arquitetura.md#organização-da-camada-de-aplicação) e rode `npm run organizacao:check`.

## Efeitos

Percorra da operação registrada ao efeito. Casos de uso recebem portas. A composição escolhe implementações e o executor autoriza e revalida. Use o [contrato do executor](../../docs/especificacoes/aplicacao/executor-operacoes.md) e a [matriz de fronteiras](../../docs/arquitetura.md#verificação-executável-das-fronteiras). Em mudança de efeito, observe as chamadas da porta e a recusa após mudança de revisão, permissão ou capacidade quando aplicável.
