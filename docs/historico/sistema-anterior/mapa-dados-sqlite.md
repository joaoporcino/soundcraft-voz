---
nome: "Mapa geral de dados"
resumo: "Este documento dá uma visão única das relações, sem duplicar tabelas de campos. A definição detalhada e as operações de cada entidade ficam nos arquivos vinculados pelo índice. O diagrama representa r"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["../../especificacoes/dominio/indice.md", "../../arquitetura.md"]
---
## Situação atual

- Estado: Mapa inicial do cadastro persistido no SQLite v7; o domínio de áudio e a arquitetura POO são propostas ainda incompletas.
- Integração: Índice conceitual das especificações de entidade e do esquema em `src/registry.js`.
- Validação: Relações principais conferidas documentalmente contra o esquema; não há conferência automática de aderência ou validação física nesta entrega.

# Mapa geral de dados

O [mapa gerado dos contratos](../../especificacoes/dominio/mapa-gerado.md) complementa este histórico e inclui os modelos propostos, conforme as referências documentadas.

Este documento dá uma visão única das relações, sem duplicar tabelas de campos. A definição detalhada e as operações de cada entidade ficam nos arquivos vinculados pelo [índice](../../especificacoes/dominio/indice.md). O diagrama representa referências de cadastro implementadas, não uma hierarquia de classes nem prova de roteamento físico.

```mermaid
erDiagram
    PEOPLE ||--o{ TEAM_MEMBERS : participa
    TEAMS ||--o{ TEAM_MEMBERS : possui
    TEAM_MEMBERS ||--o{ TEAM_MEMBER_ROLES : possui
    ROLES ||--o{ TEAM_MEMBER_ROLES : classifica
    SESSIONS ||--o{ SESSION_TEAMS : associa
    TEAMS ||--o{ SESSION_TEAMS : participa
    SESSION_TEAMS ||--o{ SESSION_MEMBERS : possui
    TEAM_MEMBERS ||--o{ SESSION_MEMBERS : participa
    SESSION_MEMBERS ||--o{ SESSION_ROLES : possui
    ROLES ||--o{ SESSION_ROLES : classifica
    SESSIONS ||--o{ ASSIGNMENTS : possui
    PEOPLE ||--o{ ASSIGNMENTS : utiliza
    EQUIPMENT ||--o{ ASSIGNMENTS : vinculado
    SESSIONS ||--o{ INPUT_SOURCES : possui
    ASSIGNMENTS ||--o{ INPUT_SOURCES : associado
    SESSIONS ||--o{ MONITOR_RETURNS : possui
    SESSIONS ||--o{ MONITOR_ASSIGNMENTS : possui
    PEOPLE ||--o{ MONITOR_ASSIGNMENTS : utiliza
    MONITOR_RETURNS ||--o{ MONITOR_ASSIGNMENTS : associado
    PHYSICAL_DEVICES o|--o{ SIGNAL_POINTS : referencia
    EQUIPMENT o|--o{ SIGNAL_POINTS : referencia
    PEOPLE o|--o{ SIGNAL_POINTS : referencia
    MONITOR_RETURNS o|--o{ SIGNAL_POINTS : referencia
    SESSIONS ||--o{ SIGNAL_LINKS : possui
    SIGNAL_POINTS ||--o{ SIGNAL_LINKS : origem
    SIGNAL_POINTS o|--o{ SIGNAL_LINKS : destino
    SESSIONS ||--o{ VOICE_PROPOSALS : possui
    PEOPLE o|--o{ VOICE_PROPOSALS : referencia
    EQUIPMENT o|--o{ VOICE_PROPOSALS : referencia
    ASSIGNMENTS o|--o{ VOICE_PROPOSALS : gera
```

As chaves compostas e condições de obrigatoriedade constam em cada especificação e no esquema. `monitor_config` é configuração singular sem relação de chave estrangeira; `registry_corrections` e `retired_assignments` são histórico técnico e ainda não têm especificações individuais nesta rodada. O grafo de pontos e ligações registra declarações e revisões do operador; não é leitura do patch real. O IP pertence à configuração em arquivo, não ao cadastro SQLite. Instrumento é hoje tipo textual de equipamento, e não existe tabela geral de saídas, envios ou processamento de áudio.

As entidades de canal, barramento, envio, processamento e interfaces de provider descritas na [arquitetura](../../arquitetura.md) são propostas conceituais; não foram incluídas como tabelas existentes. O mapa deverá evoluir quando esses contratos forem definidos e implementados.
