---
nome: "Coleção nativa de configurações da mesa"
resumo: "Contrato proposto de coleção nativa de configurações da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["configuracao-salva.md", "equipamento-mesa.md", "https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado aos contratos indicados; não comprova mudança no sistema existente.
- Validação: Conferência documental das decisões do usuário e fontes referenciadas; sem teste físico, driver ou verificação funcional.

# Coleção nativa de configurações da mesa

Agrupamento nativo de configurações salvas quando a mesa oferecer esse recurso.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.colecao_configuracoes_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/colecao-configuracoes.md",
  "campos": [
    {
      "nome": "mesa",
      "tipo": "referencia a modelo.equipamento_mesa",
      "restricoes": "equipamento de origem; formato e obrigatoriedade pendentes; Classificação: vínculo com o equipamento de origem; identidade do equipamento segue o contrato de cadastro e não é a configuração salva."
    },
    {
      "nome": "identificacaoNativa",
      "tipo": "identificador",
      "restricoes": "identificacao obtida pelo adapter quando disponivel; formato e escopo pendentes; Classificação: metadado do recurso nativo; recurso pertence à mesa e sua leitura depende do adapter. Cópia no sistema e identificação estável não estão definidas."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome quando conhecido; limites e obrigatoriedade pendentes; Classificação: metadado do recurso nativo; recurso pertence à mesa e sua leitura depende do adapter. Cópia no sistema e identificação estável não estão definidas."
    },
    {
      "nome": "configuracoes",
      "tipo": "colecao de referencias a modelo.configuracao_salva_mesa",
      "restricoes": "membros conhecidos; cardinalidade, versao e forma de obtencao dependem da mesa; Classificação: membro da coleção nativa; recurso pertence à mesa e sua leitura depende do adapter. Cópia no sistema e identificação estável não estão definidas."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.configuracao_salva_mesa"
  ],
  "operacoes": [
    {
      "nome": "contemConfiguracao",
      "estado": "proposto_incompleto",
      "entrada": "referência de configuração",
      "saida": "resultado de associação ou desconhecido",
      "regras": "Consulta pertencimento nos membros atualmente registrados nesta coleção; ausência só informa a coleção conhecida e não prova ausência no equipamento se a leitura estiver incompleta ou desatualizada. Não presume equivalência entre show, snapshot e cue de fabricantes diferentes nem confirma estado sincronizado na mesa."
    }
  ],
  "limitacoes": "Modelo proposto; tipos de colecao, cardinalidades, sincronizacao, suporte do adapter e persistencia pendentes. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Campos

| Campo | Tipo | Regra |
| --- | --- | --- |
| `mesa` | referencia a modelo.equipamento_mesa | equipamento de origem; formato e obrigatoriedade pendentes |
| `identificacaoNativa` | identificador | identificacao obtida pelo adapter quando disponivel; formato e escopo pendentes |
| `nome` | texto | nome quando conhecido; limites e obrigatoriedade pendentes |
| `configuracoes` | colecao de referencias a modelo.configuracao_salva_mesa | membros conhecidos; cardinalidade, versao e forma de obtencao dependem da mesa |

## Regras e pendências

O manual Ui24R descreve show como coleção de snapshots; cue v3 é estado parcial de mixagem, não presumir ser apenas referência ao snapshot. Identidade, versão, alteração e exclusão nativas dependem da mesa. Não presumir capacidade de listar ou alterar pelo adapter nem execução automática ao trocar etapa. Sequências e itens em outras mesas exigem contratos próprios.

Tipos são conceituais: identidade, obrigatoriedade, nulidade, operações, persistência e transações não estão prontos para implementação. Ausência de informação não comprova estado, permissão ou ligação.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../referencias/Manual.pdf), seções 8.0; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
