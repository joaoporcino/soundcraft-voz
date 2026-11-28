---
nome: "Conexão externa entre portas"
resumo: "Contrato proposto de conexão externa entre portas."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../equipamentos/equipamento.md", "via-interna.md"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado aos contratos indicados; não comprova mudança no sistema existente.
- Validação: Conferência documental das decisões do usuário e fontes referenciadas; sem teste físico, driver ou verificação funcional.

# Conexão externa entre portas

Relação proposta entre duas portas pertencentes a equipamentos; não cria uma porta independente de seu equipamento.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.conexao_portas",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/instalacao/conexao-portas.md",
  "campos": [
    {
      "nome": "extremidadeA",
      "tipo": "objeto de referencia a porta embutida",
      "restricoes": "equipamento e porta identificados localmente; formato e obrigatoriedade pendentes; Classificação: vínculo de instalação configurado explicitamente; fonte: associação cadastrada de equipamentos/portas; preservar entre sessões; decisão proposta: reter vínculo entre sessões; identidade, mecanismo/esquema e regra de exclusão pendentes.",
      "campos": [
        {
          "nome": "equipamento",
          "tipo": "referencia a modelo.equipamento",
          "restricoes": "proprietario da porta; formato pendente; Classificação: vínculo de instalação configurado explicitamente; fonte: associação cadastrada de equipamentos/portas; preservar entre sessões; decisão proposta: reter vínculo entre sessões; identidade, mecanismo/esquema e regra de exclusão pendentes."
        },
        {
          "nome": "porta",
          "tipo": "identificador local",
          "restricoes": "identifica porta pertencente ao equipamento; formato e unicidade pendentes; Classificação: vínculo de instalação configurado explicitamente; fonte: associação cadastrada de equipamentos/portas; preservar entre sessões; decisão proposta: reter vínculo entre sessões; identidade, mecanismo/esquema e regra de exclusão pendentes."
        }
      ]
    },
    {
      "nome": "extremidadeB",
      "tipo": "objeto de referencia a porta embutida",
      "restricoes": "equipamento e porta identificados localmente; formato e obrigatoriedade pendentes; Classificação: vínculo de instalação configurado explicitamente; fonte: associação cadastrada de equipamentos/portas; preservar entre sessões; decisão proposta: reter vínculo entre sessões; identidade, mecanismo/esquema e regra de exclusão pendentes.",
      "campos": [
        {
          "nome": "equipamento",
          "tipo": "referencia a modelo.equipamento",
          "restricoes": "proprietario da porta; formato pendente; Classificação: vínculo de instalação configurado explicitamente; fonte: associação cadastrada de equipamentos/portas; preservar entre sessões; decisão proposta: reter vínculo entre sessões; identidade, mecanismo/esquema e regra de exclusão pendentes."
        },
        {
          "nome": "porta",
          "tipo": "identificador local",
          "restricoes": "identifica porta pertencente ao equipamento; formato e unicidade pendentes; Classificação: vínculo de instalação configurado explicitamente; fonte: associação cadastrada de equipamentos/portas; preservar entre sessões; decisão proposta: reter vínculo entre sessões; identidade, mecanismo/esquema e regra de exclusão pendentes."
        }
      ]
    },
    {
      "nome": "sentidoSinal",
      "tipo": "valor de sentido a definir",
      "restricoes": "sentido efetivo permitido ou desconhecido; representacao e regras pendentes; Classificação: sentido permitido/desconhecido ainda não definido; fonte: regra/evidência específica do equipamento; não presumir valor; validade e atualização pendentes."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "consultarOutraExtremidade",
      "estado": "proposto_incompleto",
      "entrada": "referência de uma extremidade",
      "saida": "outra extremidade ou ausência",
      "regras": "Consulta a topologia nos dois sentidos; isso não comprova fluxo de sinal bidirecional."
    },
    {
      "nome": "avaliarSentidoSinal",
      "estado": "proposto_incompleto",
      "entrada": "extremidades de origem e destino; sentido registrado",
      "saida": "permitido, não permitido ou desconhecido",
      "regras": "Considerar somente o sentido registrado para a relação e as extremidades informadas; ausência de sentido resulta em desconhecido. Formato, regras de compatibilidade e verificação física pendentes."
    }
  ],
  "limitacoes": "Modelo proposto; compatibilidade, identificacao de portas, ocupacao, direcao e verificacao fisica pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Campos

| Campo | Tipo | Regra |
| --- | --- | --- |
| `extremidadeA` | objeto de referencia a porta embutida | equipamento e porta identificados localmente; formato e obrigatoriedade pendentes |
| `extremidadeB` | objeto de referencia a porta embutida | equipamento e porta identificados localmente; formato e obrigatoriedade pendentes |
| `sentidoSinal` | valor de sentido a definir | sentido efetivo permitido ou desconhecido; representacao e regras pendentes |

## Regras e pendências

Cada extremidade identifica o equipamento e a porta nele embutida. Consulta topológica pode partir de qualquer ponta; isso não comprova sinal bidirecional nem compatibilidade. Múltiplas ligações são possíveis no modelo somente onde a porta e a instalação permitirem; compartilhamento e ocupação devem ser definidos. Ligação cadastrada não comprova conexão física.

As extremidades A e B são descritores embutidos de equipamento e porta, sem ciclo de vida ou método próprio definido nesta revisão. As operações de comparação, percurso e avaliação do sentido pertencem à conexão; resolução da referência e verificação física exigem outras dependências e ainda não estão especificadas.

Tipos são conceituais: identidade, obrigatoriedade, nulidade, operações, mecanismo/esquema de persistência e transações não estão prontos para implementação. Ausência de informação não comprova estado, permissão ou ligação.

## Ciclo de vida comum

Decisão proposta: reter vínculos de instalação explicitamente configurados entre sessões; mecanismo e esquema de persistência não estão implementados. Alterações em equipamento ou porta exigem revalidar referências; estado físico atual e direção efetiva não são inferidos nem atribuídos por padrão.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, valores desconhecidos e validação permanecem pendentes. Não executam persistência, autorização, captura nem comandos externos; casos de uso coordenam esses efeitos. Nenhuma operação foi implementada ou liberada por este registro.
