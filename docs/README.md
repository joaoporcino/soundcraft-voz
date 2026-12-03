---
nome: "Guia da documentação"
resumo: "Organização das especificações, do estado, do histórico e das referências."
status: "em_construcao"
ultima_alteracao: "2026-12-03"
links_referencia: ["arquitetura.md", "estado/README.md", "plano-de-execucao.md", "especificacoes/dominio/indice.md"]
---
# Guia da documentação

Para iniciar uma tarefa, localize o marco e a entrega no plano gerado. Confira o contrato indicado pela entrega e a origem das decisões que orientam o trabalho conforme as [regras do projeto](../AGENTS.md).

- [Especificações](especificacoes/): comportamento e modelo desejados, incluindo contratos de domínio propostos e o padrão do harness. Alguns documentos de domínio preservam lado a lado um contrato proposto e o SQLite atual; consulte o estado de cada contrato.
- [Casos de uso de pessoas, equipes e eventos](especificacoes/aplicacao/casos-uso-pessoas-eventos.md): cadastros, escala, etapas, acesso e origens de voz propostos.
- [Casos de uso de equipamentos](especificacoes/aplicacao/casos-uso-equipamentos.md): cadastro, portas, instalação e uso no evento, como propostas incompletas.
- [Casos de uso da mesa](especificacoes/aplicacao/casos-uso-mesa.md): catálogo proposto de objetivos, dependências e validações pendentes.
- [Interfaces de operação](especificacoes/interfaces/indice.md): evolução da CLI, terminal administrativo em Ink, interface web futura e fronteiras de API e MCP.
- [Adapters](especificacoes/integracoes/adapters/README.md): índice para especificações de integrações concretas e referências aos contratos compartilhados.
- [Documentação do sistema anterior](historico/sistema-anterior/): especificações, diagramas e procedimentos do protótipo substituído pela reconstrução. Evidência histórica, não requisito.
- [Código do sistema anterior](https://github.com/joaoporcino/soundcraft-voz/tree/sistema-anterior-final/sistema-anterior): fonte histórica isolada; o guia, scripts e testes preservados podem exigir adaptação após a movimentação. Não determinam os contratos do sistema novo.
- [Histórico](historico/): registros datados de rodadas e análises. Inclui a rodada Jev, o plano em prosa e a EAP anteriores a 30/11/2026; pendências abertas estão no estado.
- [Referências](referencias/): manual disponibilizado pelo usuário e fontes de apoio.
- [Arquitetura](arquitetura.md): decisões e comportamento pretendido, com estado e limitações.
- [Estado da implementação](estado/README.md): `estado.json` é a fonte única de entregas, marcos, evidências e pendências do usuário.
- [Plano de execução](plano-de-execucao.md) e [suas pendências](suas-pendencias.md): vistas geradas a partir do estado; não editar à mão.
- [Mapa gerado](especificacoes/dominio/mapa-gerado.md): campos e referências declaradas nos contratos; não prova implementação ou cardinalidade.

A organização não confirma que todas as especificações já estejam completas nem que o projeto tenha sido reiniciado.
