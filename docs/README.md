---
nome: "Guia da documentação"
resumo: "Organização das especificações, do sistema atual, do histórico e das referências."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["arquitetura.md", "plano-de-execucao.md", "especificacoes/dominio/indice.md"]
---
# Guia da documentação

- [Especificações](especificacoes/): comportamento e modelo desejados, incluindo contratos de domínio propostos e o padrão do harness. Alguns documentos de domínio preservam lado a lado um contrato proposto e o SQLite atual; consulte o estado de cada contrato.
- [Casos de uso de pessoas, equipes e eventos](especificacoes/aplicacao/casos-uso-pessoas-eventos.md): cadastros, escala, etapas, acesso e origens de voz propostos.
- [Casos de uso de equipamentos](especificacoes/aplicacao/casos-uso-equipamentos.md): cadastro, portas, instalação e uso no evento, como propostas incompletas.
- [Casos de uso da mesa](especificacoes/aplicacao/casos-uso-mesa.md): catálogo proposto de objetivos, dependências e validações pendentes.
- [Interfaces e TUI administrativa](especificacoes/aplicacao/interfaces.md): arquitetura proposta, padrão de telas, catálogo inicial e limites de API e MCP.
- [Adapters](especificacoes/integracoes/adapters/README.md): índice para especificações de integrações concretas e referências aos contratos compartilhados.
- [Sistema atual](sistema-atual/): especificações, diagramas e procedimentos do código existente, com suas evidências e limitações. Não são automaticamente requisitos para reconstrução.
- [Código do sistema anterior](../sistema-anterior/): fonte histórica isolada; o guia, scripts e testes preservados podem exigir adaptação após a movimentação. Não determinam os contratos do sistema novo.
- [Histórico](historico/): registros datados de rodadas e análises. Inclui a rodada Jev; consulte o plano geral para pendências ainda abertas.
- [Referências](referencias/): manual disponibilizado pelo usuário e fontes de apoio.
- [Arquitetura](arquitetura.md): decisões e comportamento pretendido, com estado e limitações.
- [Plano de execução](plano-de-execucao.md): fonte de acompanhamento de tarefas e evidências, conforme as regras do projeto.
- [EAP da reconstrução](eap-reconstrucao.md): entregas, precedências e sequência visual ilustrativa, com estados resumidos vinculados ao plano.
- [Mapa gerado](especificacoes/dominio/mapa-gerado.md): campos e referências declaradas nos contratos; não prova implementação ou cardinalidade.

A organização não confirma que todas as especificações já estejam completas nem que o projeto tenha sido reiniciado.
