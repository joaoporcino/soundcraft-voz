---
nome: "Equipamento de entrada"
resumo: "Fornece sinal ao sistema. Os exemplos acordados são microfone, violão e piano. O nome considera a função do equipamento no sistema."
status: "nao_avaliado"
ultima_alteracao: "2026-11-23"
links_referencia: ["equipamento.md"]
---
## Situação atual

- Estado: Modelo futuro acordado em parte; classe não implementada.
- Integração: Implementação proposta da interface [Equipamento](equipamento.md), que descreve a porta embutida.
- Validação: Decisões registradas a partir da conversa; sem validação de implementação.

# Equipamento de entrada

Fornece sinal ao sistema. Os exemplos acordados são microfone, violão e piano. O nome considera a função do equipamento no sistema.

## Contrato estruturado do modelo futuro

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equipamento_entrada",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/equipamentos/equipamento-entrada.md",
  "campos": [
    {
      "nome": "tipo",
      "tipo": "texto ou tipo a definir",
      "restricoes": "proposto; obrigatoriedade pendente"
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "proposto; obrigatoriedade pendente"
    },
    {
      "nome": "portas",
      "tipo": "lista de porta embutida",
      "restricoes": "inclui porta padrao de saida criada automaticamente; identificacao da porta padrao pendente"
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "definirPortaPadrao",
      "estado": "proposto_incompleto",
      "entrada": "nenhuma",
      "saida": "configuração inicial com porta padrão",
      "regras": "A porta padrão tem direção de saída; identidade, conector e modo de construção pendentes."
    }
  ],
  "limitacoes": "Sem classe implementada; criacao automatica depende da definicao do codigo da porta padrao. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Dados e relações em definição

| Campo ou relação | Tipo conceitual | Descrição |
| --- | --- | --- |
| `tipo` | Tipo de equipamento, representação a definir | Identifica o tipo, como microfone, violão ou piano. |
| `nome` | Texto | Nome do equipamento. |
| `portas` | Lista de objetos embutidos | Inclui a porta padrão de saída criada automaticamente; como identificá-la ainda será definido. |

Os nomes são propostos; obrigatoriedade, limites, identificador e representação de persistência ainda não foram definidos.

## Regra acordada

O sistema criará a porta padrão automaticamente, sem exigir seu cadastro. Sua seleção poderá ficar implícita na interface ao conectar o equipamento. Código e tipo físico do conector não foram definidos e não devem ser presumidos.

## Pendências

Definir métodos, criação e persistência, portas adicionais e tratamento de equipamentos com capacidades combinadas.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, valores desconhecidos e validação permanecem pendentes. Não executam persistência, autorização, captura nem comandos externos; casos de uso coordenam esses efeitos. Nenhuma operação foi implementada ou liberada por este registro.
