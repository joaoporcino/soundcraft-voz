---
nome: "Soundcraft por voz — reconstrução"
resumo: "Entrada para especificações da reconstrução e referência ao sistema anterior."
status: "em_construcao"
ultima_alteracao: "2026-11-30"
links_referencia: ["AGENTS.md", "docs/arquitetura.md", "docs/plano-de-execucao.md", "docs/README.md", "https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/README.md"]
---
# Soundcraft por voz

O sistema será reconstruído a partir das decisões vigentes e das [especificações](docs/especificacoes/). O código da reconstrução está em `src/`, com testes em `test/`. O estado de cada entrega, os marcos e o que depende de você estão no [plano](docs/plano-de-execucao.md) e em [suas pendências](docs/suas-pendencias.md), gerados a partir de [`docs/estado/estado.json`](docs/estado/README.md). As decisões ficam na [arquitetura](docs/arquitetura.md) e as regras de trabalho em [AGENTS.md](AGENTS.md).

O [sistema anterior](https://github.com/joaoporcino/soundcraft-voz/tree/sistema-anterior-final/sistema-anterior) está preservado somente como referência e não define requisitos da reconstrução. Seu [guia original](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/README.md), scripts e caminhos refletem a organização antiga e podem precisar de adaptação; não execute operações físicas ou pagas sem autorização específica. Dados locais e bancos não são apagados ou migrados por esta reorganização.

Verificações (as mesmas do CI): `npm test`, `npm run lint`, `npm run docs:check`, `npm run docs:map:check` e `npm run estado:check`. Depois de alterar `docs/estado/estado.json`, execute `npm run estado`; depois de alterar contratos, `npm run docs:map`.
