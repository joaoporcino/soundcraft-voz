---
nome: "Equipamento conector"
resumo: "Na proposta, implementa Equipamento. A medusa foi discutida como exemplo de equipamento com múltiplas vias."
status: "nao_avaliado"
ultima_alteracao: "2026-11-27"
links_referencia: ["equipamento.md"]
---
## Situação atual

- Estado: Modelo futuro proposto e incompleto; classe não implementada.
- Integração: Implementação proposta da interface [Equipamento](equipamento.md); medusa discutida como exemplo.
- Validação: Inventário da proposta do usuário; sem comprovação de implementação ou de ligações físicas.

# Equipamento conector

Na proposta, implementa `Equipamento`. A medusa foi discutida como exemplo de equipamento com múltiplas vias.

## Contrato estruturado do modelo futuro

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equipamento_conector",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/equipamentos/equipamento-conector.md",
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
      "restricoes": "estrutura de porta definida em modelo.equipamento; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes."
    },
    {
      "nome": "conexoes",
      "tipo": "colecao de relacoes entre portas",
      "restricoes": "estrutura e alcance pendentes; diferenciar vias internas de ligacoes externas; Classificação: dado cadastral configurado explicitamente; fonte: cadastro do equipamento; recuperar do cadastro, sem inferir do estado físico; decisão proposta: reter entre sessões; identidade e mecanismo/esquema de persistência pendentes."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "consultarViasDaPorta",
      "estado": "proposto_incompleto",
      "entrada": "identificador de porta do equipamento",
      "saida": "vias internas conhecidas relacionadas à porta",
      "regras": "Não inferir passagem ou direção do sinal quando desconhecida; estrutura e cardinalidade das vias pendentes."
    }
  ],
  "limitacoes": "Sem classe implementada; representacao de cabos e vias ainda nao definida. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Campos e relações propostos

| Campo ou relação | Tipo conceitual | Descrição |
| --- | --- | --- |
| `tipo` | Tipo de equipamento, representação a definir | Identifica o tipo de conector. |
| `nome` | Texto | Nome do equipamento. |
| `portas` | Lista de objetos embutidos | Portas que pertencem ao equipamento, conforme o contrato comum. |
| `conexoes` | Coleção de relações entre portas, estrutura a definir | Lista proposta de vínculos entre portas; seu alcance e representação precisam ser definidos. |

Os nomes são propostos; obrigatoriedade e identidade ainda não foram definidas. A decisão proposta é reter o cadastro entre sessões; mecanismo e esquema de persistência permanecem pendentes.

Para representar um caminho através de uma medusa, é necessário identificar a correspondência entre as extremidades de cada via. Isso é distinto das conexões externas que ligam essas extremidades a outros equipamentos. Ainda precisamos definir como guardar esse vínculo e se o conector terá campos ou estruturas específicas para isso.

A representação das vias e suas extremidades, os tipos e métodos e o mecanismo/esquema de persistência ainda precisam ser definidos; a decisão proposta é reter a configuração entre sessões. Ainda não foi decidido se cabos serão equipamentos conectores ou como serão representados.


## Consulta das conexões — direção ainda em definição

Para inspecionar um caminho físico, deve ser possível percorrer as conexões a partir de qualquer extremidade. Isso não significa que o sinal trafegue validamente nos dois sentidos: sentido permitido, divisões, mistura e compatibilidade dependem das portas e do equipamento. A proposta distingue conexões externas entre equipamentos de correspondências internas entre portas de um mesmo conector, sem decidir ainda se serão uma classe ou tipos diferentes. A geometria de um cabo não comprova que fontes de sinal possam ser combinadas com segurança.


A proposta de [via interna](../instalacao/via-interna.md) detalha correspondências entre portas deste equipamento; [conexões externas](../instalacao/conexao-portas.md) relacionam portas de equipamentos. O campo `conexoes` permanece em revisão: sua equivalência ou substituição pela coleção de vias internas ainda não foi decidida.

## Ciclo de vida comum

Decisão proposta: reter cadastro e portas embutidas junto ao equipamento entre sessões; mecanismo e esquema de persistência não estão implementados, e portas não têm ciclo independente. Estes contratos não definem estado físico detectado: quando observado em outro contexto, deve ser sincronizado após conexão/reconexão e nunca atribuído por padrão.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, valores desconhecidos e validação permanecem pendentes. Não executam persistência, autorização, captura nem comandos externos; casos de uso coordenam esses efeitos. Nenhuma operação foi implementada ou liberada por este registro.
