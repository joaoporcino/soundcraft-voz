---
nome: "Grupo de automix"
resumo: "Contrato proposto de grupo de automix da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../equipamento-mesa.md", "../recursos-agrupamento.md", "../../../integracoes/capacidade-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado a [EquipamentoMesa](../equipamento-mesa.md) e [capacidades](../../../integracoes/capacidade-mesa.md).
- Validação: Pesquisa documental registrada em [recursos de agrupamento](../recursos-agrupamento.md); sem teste de mesa, firmware ou adapter.

# Grupo de automix

Representa um grupo de canais submetidos a automix quando disponível. Cada membro proposto contém referência ao canal e, quando suportado, peso; a unidade e os limites dependem da mesa. Na Ui24R documentada o tempo de resposta é global, portanto dois grupos não devem manter valores independentes desse mesmo controle. Atribuições, modo, sinal e efeitos de ativação/desativação variam. Não confundir automix com mute group ou VCA.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.grupo_automix",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/grupos/grupo-automix.md",
  "campos": [
    {
      "nome": "codigo",
      "tipo": "identificador",
      "restricoes": "identidade apresentada pela mesa; formato, unicidade e obrigatoriedade pendentes; Classificação: identificador ou metadado fornecido/observado pela mesa conforme a restrição; escopo, estabilidade e atualização continuam sujeitos ao adapter."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome do grupo quando suportado; limites e obrigatoriedade pendentes; Classificação: dado descritivo/metadado (nome); fonte de verdade entre cadastro, adapter e mesa ainda não definida. Definir autoridade e atualização para evitar sobrescrita ou valor obsoleto."
    },
    {
      "nome": "ativo",
      "tipo": "booleano",
      "restricoes": "estado observado quando disponivel; desconhecido nao significa falso; Classificação: configuração de ativação do processamento; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    },
    {
      "nome": "membros",
      "tipo": "colecao de objetos embutidos",
      "restricoes": "canais elegiveis, quantidade e formato de identidade dependem da mesa; cada membro pode ter peso documentado; Classificação: relação/visão para membros, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado.",
      "campos": [
        {
          "nome": "canal",
          "tipo": "referencia a modelo.canal",
          "restricoes": "canal associado; identificacao, elegibilidade e obrigatoriedade pendentes; Classificação: relação/visão para canal, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
        },
        {
          "nome": "peso",
          "tipo": "numero",
          "restricoes": "peso por canal quando suportado; unidade, faixa e obrigatoriedade dependem da mesa; Classificação: parâmetro de configuração (peso); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
        }
      ]
    },
    {
      "nome": "tempoResposta",
      "tipo": "controle ou referencia",
      "restricoes": "quando suportado; unidade, faixa e escopo global ou por grupo dependem da mesa; nao duplicar estado global; Classificação: relação/visão para tempoResposta, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.canal"
  ],
  "operacoes": [
    {
      "nome": "contemMembro",
      "estado": "proposto_incompleto",
      "entrada": "referência de membro",
      "saida": "resultado de associação ou desconhecido",
      "regras": "Consulta composição conhecida; algoritmo, elegibilidade e efeito dependem da mesa."
    },
    {
      "nome": "adicionarMembro",
      "estado": "proposto_incompleto",
      "entrada": "objeto de membro proposto: referência de canal e peso quando aplicável",
      "saida": "composição resultante proposta ou recusa",
      "regras": "Valida e produz uma proposta de composição sem alterar o estado observado, criar/excluir a entidade grupo nem efetivar associação na mesa. Elegibilidade, duplicidade, cardinalidade, sobreposição, identidade e dados obrigatórios dependem do tipo de grupo e da mesa e permanecem pendentes."
    },
    {
      "nome": "removerMembro",
      "estado": "proposto_incompleto",
      "entrada": "referência estável para identificar o membro; no automix, referência do canal, não os dados embutidos do membro",
      "saida": "composição resultante proposta ou recusa",
      "regras": "Valida e produz uma proposta de composição sem alterar o estado observado, criar/excluir a entidade grupo nem efetivar remoção na mesa. Identidade, membro ausente, duplicidade e efeitos de remoção dependem do tipo de grupo e da mesa e permanecem pendentes."
    },
    {
      "nome": "ativar",
      "estado": "proposto_incompleto",
      "entrada": "estado pretendido ativo; estado observado atual, se disponível, como contexto",
      "saida": "proposta para ativo ou recusa",
      "regras": "Produz somente uma proposta local para alterar a configuração do automix; não modifica estado observado nem envia comando. O significado de estado ativo, as pré-condições e sua distinção do estado físico permanecem pendentes por mesa."
    },
    {
      "nome": "desativar",
      "estado": "proposto_incompleto",
      "entrada": "estado pretendido inativo; estado observado atual, se disponível, como contexto",
      "saida": "proposta para inativo ou recusa",
      "regras": "Produz somente uma proposta local para alterar a configuração do automix; não modifica estado observado nem envia comando. Efeitos sobre membros e roteamento dependem da mesa e permanecem pendentes."
    },
    {
      "nome": "configurarPesoMembro",
      "estado": "proposto_incompleto",
      "entrada": "referência do canal membro e peso pretendido",
      "saida": "configuração local proposta ou recusa",
      "regras": "Produz somente uma proposta para alterar o peso de membro existente; existência de controle por membro, unidade, faixa, elegibilidade e distinção entre valor pretendido e observado dependem da mesa."
    }
  ],
  "limitacoes": "Proposta nao implementada; parametros, identificadores, disponibilidade, persistencia e comportamento por firmware e adapter pendentes. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Campos e relações

O membro de automix é embutido no grupo. Sua composição e, quando suportado, seu peso são tratados no contexto dos métodos do grupo; não há método próprio ou cadastro independente de membro definido. Suporte a peso, identidade e elegibilidade dependem da mesa.

| Campo | Tipo | Regra |
| --- | --- | --- |
| `codigo` | identificador | identidade apresentada pela mesa; formato, unicidade e obrigatoriedade pendentes |
| `nome` | texto | nome do grupo quando suportado; limites e obrigatoriedade pendentes |
| `ativo` | booleano | estado observado quando disponivel; desconhecido nao significa falso |
| `membros` | colecao de objetos embutidos | canais elegiveis, quantidade e formato de identidade dependem da mesa; cada membro pode ter peso documentado |
| `tempoResposta` | controle ou referencia | quando suportado; unidade, faixa e escopo global ou por grupo dependem da mesa; nao duplicar estado global |

## Operações e limites

Operações abrangentes e assinaturas executáveis ainda não definidas; o contrato inclui método inicial proposto. A capacidade deve ser consultada por mesa e operação; autorização, confirmação, parâmetros e estado efetivo precisam ser verificados antes da execução. Comando enviado não comprova aplicação. Número de grupos, membros, faixas e limites não são universais. Persistência, concorrência, sobreposições e recuperação de falhas permanecem pendentes.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Capacidades e comportamento precisam de evidência específica por mesa e adapter.
