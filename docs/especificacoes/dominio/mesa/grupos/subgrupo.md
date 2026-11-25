---
nome: "Subgrupo de áudio"
resumo: "Contrato proposto de subgrupo de áudio da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["../equipamento-mesa.md", "../recursos-agrupamento.md", "../../../integracoes/capacidade-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado a [EquipamentoMesa](../equipamento-mesa.md) e [capacidades](../../../integracoes/capacidade-mesa.md).
- Validação: Pesquisa documental registrada em [recursos de agrupamento](../recursos-agrupamento.md); sem teste de mesa, firmware ou adapter.

# Subgrupo de áudio

Subgrupo transporta e combina áudio; é diferente de um VCA. Roteamento, ponto de soma e processamento disponíveis devem ser validados no modelo e configuração da mesa. A estrutura não presume que toda mesa tenha subgrupos.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.subgrupo_audio",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/grupos/subgrupo.md",
  "campos": [
    {
      "nome": "codigo",
      "tipo": "identificador",
      "restricoes": "identidade apresentada pela mesa; formato, unicidade e obrigatoriedade pendentes"
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome do grupo quando suportado; limites e obrigatoriedade pendentes"
    },
    {
      "nome": "membros",
      "tipo": "colecao de referencias a fontes de audio",
      "restricoes": "fontes elegiveis, associacao e cardinalidade dependem da mesa"
    },
    {
      "nome": "saida",
      "tipo": "referencia a saida ou barramento",
      "restricoes": "destino e estrutura dependem da mesa; obrigatoriedade pendente"
    },
    {
      "nome": "nivel",
      "tipo": "controle de nivel",
      "restricoes": "controle do subgrupo quando suportado; unidade e faixa pendentes"
    },
    {
      "nome": "processamentos",
      "tipo": "colecao de referencias a processamentos",
      "restricoes": "quando suportados; tipos e cardinalidade dependem da mesa"
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.canal",
    "modelo.saida_digital"
  ],
  "operacoes": [
    {
      "nome": "contemMembro",
      "estado": "proposto_incompleto",
      "entrada": "referência de membro",
      "saida": "resultado de associação ou desconhecido",
      "regras": "Consulta composição do subgrupo; não confundir soma de áudio com controle VCA."
    },
    {
      "nome": "adicionarMembro",
      "estado": "proposto_incompleto",
      "entrada": "referência de membro elegível proposta",
      "saida": "composição resultante proposta ou recusa",
      "regras": "Valida e produz uma proposta de composição sem alterar o estado observado nem efetivar associação na mesa. Elegibilidade, duplicidade, cardinalidade, sobreposição, identidade e dados obrigatórios dependem do tipo de grupo e da mesa e permanecem pendentes."
    },
    {
      "nome": "removerMembro",
      "estado": "proposto_incompleto",
      "entrada": "referência estável para identificar o membro; no automix, referência do canal, não os dados embutidos do membro",
      "saida": "composição resultante proposta ou recusa",
      "regras": "Valida e produz uma proposta de composição sem alterar o estado observado nem efetivar remoção na mesa. Identidade, membro ausente, duplicidade e efeitos de remoção dependem do tipo de grupo e da mesa e permanecem pendentes."
    },
    {
      "nome": "configurarNivel",
      "estado": "proposto_incompleto",
      "entrada": "nível pretendido e capacidades conhecidas, quando fornecidas pelo caso de uso",
      "saida": "configuração local proposta ou recusa",
      "regras": "Produz somente uma proposta para alterar o nível do subgrupo; unidade, faixa, ponto de soma e distinção entre nível pretendido e observado dependem da mesa. Não envia comando."
    }
  ],
  "limitacoes": "Proposta nao implementada; parametros, identificadores, disponibilidade, persistencia e comportamento por firmware e adapter pendentes. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Campos e relações

| Campo | Tipo | Regra |
| --- | --- | --- |
| `codigo` | identificador | identidade apresentada pela mesa; formato, unicidade e obrigatoriedade pendentes |
| `nome` | texto | nome do grupo quando suportado; limites e obrigatoriedade pendentes |
| `membros` | colecao de referencias a fontes de audio | fontes elegiveis, associacao e cardinalidade dependem da mesa |
| `saida` | referencia a saida ou barramento | destino e estrutura dependem da mesa; obrigatoriedade pendente |
| `nivel` | controle de nivel | controle do subgrupo quando suportado; unidade e faixa pendentes |
| `processamentos` | colecao de referencias a processamentos | quando suportados; tipos e cardinalidade dependem da mesa |

## Operações e limites

Operações abrangentes e assinaturas executáveis ainda não definidas; o contrato inclui método inicial proposto. A capacidade deve ser consultada por mesa e operação; autorização, confirmação, parâmetros e estado efetivo precisam ser verificados antes da execução. Comando enviado não comprova aplicação. Número de grupos, membros, faixas e limites não são universais. Persistência, concorrência, sobreposições e recuperação de falhas permanecem pendentes.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../../referencias/Manual.pdf), seções 4.5; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
