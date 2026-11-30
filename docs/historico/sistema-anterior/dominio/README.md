---
nome: "Contratos do cadastro atual"
resumo: "Índice dos contratos de tabelas SQLite da implementação existente."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["../mapa-dados-sqlite.md", "../../../especificacoes/dominio/indice.md"]
---
## Situação atual

- Estado: Inventário documental do cadastro SQLite existente; não estabelece o novo modelo de classes.
- Integração: Referencia contratos documentais e o esquema da implementação atual.
- Validação: Conteúdo preservado e links verificados na reorganização; sem nova validação de banco.

# Contratos do cadastro atual

- [Pessoas e equipes](pessoas/pessoa.md), incluindo [equipe](pessoas/equipe.md), [papel](pessoas/papel.md), [integrante](pessoas/integrante-equipe.md) e [papel de integrante](pessoas/papel-integrante.md).
- [Sessão](sessoes/sessao.md), [equipe](sessoes/equipe-sessao.md), [participante](sessoes/participante-sessao.md), [papel](sessoes/papel-sessao.md), [vínculo](sessoes/vinculo-fonte.md), [entrada](sessoes/entrada-fonte.md) e [proposta de voz](sessoes/proposta-voz.md).
- [Retorno](retornos/retorno.md), [vínculo](retornos/vinculo-retorno.md) e [configuração AUX](retornos/configuracao-aux.md).
- [Dispositivo físico](instalacao/dispositivo-fisico.md), [ponto de sinal](instalacao/ponto-sinal.md) e [ligação de sinal](instalacao/ligacao-sinal.md).

O contrato de `equipment` está em seção histórica no documento misto de [Equipamento](../../../especificacoes/dominio/equipamentos/equipamento.md), separado do contrato futuro na mesma página. O [mapa do SQLite](../mapa-dados-sqlite.md) não demonstra implementação do modelo futuro.
