---
nome: "Equipamento de entrada"
resumo: "Fornece sinal ao sistema. Os exemplos acordados são microfone, violão e piano. O nome considera a função do equipamento no sistema."
status: "nao_avaliado"
ultima_alteracao: "2026-11-27"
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
      "restricoes": "proposto; obrigatoriedade pendente; Classificação: dado cadastral configurado explicitamente; fonte: cadastro do equipamento; recuperar do cadastro, sem inferir do estado físico; decisão proposta: reter entre sessões; identidade e mecanismo/esquema de persistência pendentes."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "proposto; obrigatoriedade pendente; Classificação: dado cadastral configurado explicitamente; fonte: cadastro do equipamento; recuperar do cadastro, sem inferir do estado físico; decisão proposta: reter entre sessões; identidade e mecanismo/esquema de persistência pendentes."
    },
    {
      "nome": "portas",
      "tipo": "lista de porta embutida",
      "restricoes": "inclui porta padrao de saida criada automaticamente; identificacao da porta padrao pendente; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes."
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

Os nomes são propostos; obrigatoriedade, limites e identidade ainda não foram definidos. A decisão proposta é reter o cadastro entre sessões; mecanismo e esquema de persistência permanecem pendentes.

## Regra acordada

O sistema criará a porta padrão automaticamente, sem exigir seu cadastro. Sua seleção poderá ficar implícita na interface ao conectar o equipamento. Código e tipo físico do conector não foram definidos e não devem ser presumidos.

## Pendências

Definir métodos, criação e persistência, portas adicionais e tratamento de equipamentos com capacidades combinadas.

## Ciclo de vida comum

Decisão proposta: reter cadastro e portas embutidas junto ao equipamento entre sessões; mecanismo e esquema de persistência não estão implementados, e portas não têm ciclo independente. Estes contratos não definem estado físico detectado: quando observado em outro contexto, deve ser sincronizado após conexão/reconexão e nunca atribuído por padrão.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, valores desconhecidos e validação permanecem pendentes. Não executam persistência, autorização, captura nem comandos externos; casos de uso coordenam esses efeitos. Nenhuma operação foi implementada ou liberada por este registro.
