---
nome: "Grupo de visualização"
resumo: "Contrato proposto de grupo de visualização da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["../equipamento-mesa.md", "../recursos-agrupamento.md", "../../../integracoes/capacidade-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado a [EquipamentoMesa](../equipamento-mesa.md) e [capacidades](../../../integracoes/capacidade-mesa.md).
- Validação: Pesquisa documental registrada em [recursos de agrupamento](../recursos-agrupamento.md); sem teste de mesa, firmware ou adapter.

# Grupo de visualização

Organiza elementos para uma visualização. Seu estado ativo e escopo por dispositivo ou usuário ainda precisam de verificação; não confundir com mute, mudança de áudio ou regra de acesso a campos.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.grupo_visualizacao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/grupos/grupo-view.md",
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
      "tipo": "colecao de referencias a elementos de visualizacao",
      "restricoes": "canais e outros elementos elegiveis dependem da mesa; ordem e cardinalidade pendentes"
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
      "regras": "Consulta composição; grupo de visualização não deve ser tratado como roteamento de áudio."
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
| `membros` | colecao de referencias a elementos de visualizacao | canais e outros elementos elegiveis dependem da mesa; ordem e cardinalidade pendentes |

## Operações e limites

Operações abrangentes e assinaturas executáveis ainda não definidas; o contrato inclui método inicial proposto. A capacidade deve ser consultada por mesa e operação; autorização, confirmação, parâmetros e estado efetivo precisam ser verificados antes da execução. Comando enviado não comprova aplicação. Número de grupos, membros, faixas e limites não são universais. Persistência, concorrência, sobreposições e recuperação de falhas permanecem pendentes.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../../referencias/Manual.pdf), seções 6.1; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
