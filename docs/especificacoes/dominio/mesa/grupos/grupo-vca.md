---
nome: "Grupo VCA"
resumo: "Contrato proposto de grupo vca da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["../equipamento-mesa.md", "../recursos-agrupamento.md", "../../../integracoes/capacidade-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado a [EquipamentoMesa](../equipamento-mesa.md) e [capacidades](../../../integracoes/capacidade-mesa.md).
- Validação: Pesquisa documental registrada em [recursos de agrupamento](../recursos-agrupamento.md); sem teste de mesa, firmware ou adapter.

# Grupo VCA

Controla conjuntamente níveis de canais sem ser presumido como barramento que soma áudio. Mute, offsets e interações com outros controles dependem da mesa. A UI, protocolo e adapter podem usar VCA ou DCA conforme o equipamento.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.grupo_vca",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/grupos/grupo-vca.md",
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
      "tipo": "colecao de referencias a canais",
      "restricoes": "membros elegiveis, cardinalidade e sobreposicao dependem da mesa"
    },
    {
      "nome": "nivel",
      "tipo": "controle de nivel",
      "restricoes": "controle mestre; unidade, representacao e limites dependem da mesa"
    },
    {
      "nome": "mute",
      "tipo": "controle de mute",
      "restricoes": "quando suportado; estado desconhecido nao significa desativado"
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
      "regras": "Consulta composição; controle VCA não é soma de áudio. Elegibilidade e efeitos dependem da mesa."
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
      "regras": "Produz somente uma proposta para alterar o nível mestre; unidade, faixa, curva, efeito sobre membros e distinção entre nível pretendido e observado dependem da mesa. Não envia comando."
    },
    {
      "nome": "configurarMute",
      "estado": "proposto_incompleto",
      "entrada": "estado de mute pretendido",
      "saida": "configuração local proposta ou recusa",
      "regras": "Produz somente uma proposta para alterar a configuração local; suporte, interação com mute individual/grupos e distinção entre estado pretendido e observado dependem da mesa. Não envia comando."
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
| `membros` | colecao de referencias a canais | membros elegiveis, cardinalidade e sobreposicao dependem da mesa |
| `nivel` | controle de nivel | controle mestre; unidade, representacao e limites dependem da mesa |
| `mute` | controle de mute | quando suportado; estado desconhecido nao significa desativado |

## Operações e limites

Operações abrangentes e assinaturas executáveis ainda não definidas; o contrato inclui método inicial proposto. A capacidade deve ser consultada por mesa e operação; autorização, confirmação, parâmetros e estado efetivo precisam ser verificados antes da execução. Comando enviado não comprova aplicação. Número de grupos, membros, faixas e limites não são universais. Persistência, concorrência, sobreposições e recuperação de falhas permanecem pendentes.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Capacidades e comportamento precisam de evidência específica por mesa e adapter.
