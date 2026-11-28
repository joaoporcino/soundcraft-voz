---
nome: "Soundcraft por voz — reconstrução"
resumo: "Entrada para especificações da reconstrução e referência ao sistema anterior."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["AGENTS.md", "docs/arquitetura.md", "docs/plano-de-execucao.md", "docs/README.md", "sistema-anterior/README.md"]
---
# Soundcraft por voz

O sistema será reconstruído a partir das decisões vigentes e das [especificações](docs/especificacoes/). A implementação nova ainda não foi iniciada. Consulte a [arquitetura](docs/arquitetura.md) e o [plano](docs/plano-de-execucao.md) para verificar decisões, pendências e evidências.

O [sistema anterior](sistema-anterior/) está preservado somente como referência e não define requisitos da reconstrução. Seu [guia original](sistema-anterior/README.md), scripts e caminhos refletem a organização antiga e podem precisar de adaptação; não execute operações físicas ou pagas sem autorização específica. Dados locais e bancos não são apagados ou migrados por esta reorganização.

Na raiz permanecem ferramentas de verificação documental e de revisão de metas. Para verificar as especificações, execute `npm run docs:check` e `npm run docs:map:check`; alterações nos contratos exigem `npm run docs:map`. Essas verificações não comprovam implementação nem correção funcional.
