---
nome: "Via interna de equipamento conector"
resumo: "Contrato proposto de via interna de equipamento conector."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../equipamentos/equipamento-conector.md", "conexao-portas.md"]
---
## Situação atual

- Estado: O cadastro JSON aceita dados legados `vias` com `numero`, `pontoPalco` e `pontoLadoMesa` e valida a referência às portas. Operações genéricas de via, a representação neutra e o cálculo de percurso continuam propostos.
- Integração: Relacionado aos contratos indicados; não comprova mudança no sistema existente.
- Validação: Conferência documental das decisões do usuário e fontes referenciadas; sem teste físico, driver ou verificação funcional.

# Via interna de equipamento conector

Correspondência proposta entre portas de um equipamento conector, para representar vias e derivações quando aplicável.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.via_interna",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/instalacao/via-interna.md",
  "campos": [
    {
      "nome": "equipamento",
      "tipo": "referencia a modelo.equipamento_conector",
      "restricoes": "equipamento proprietario das portas; formato e obrigatoriedade pendentes; Classificação: vínculo de instalação configurado explicitamente; fonte: associação cadastrada de equipamentos/portas; preservar entre sessões; decisão proposta: reter vínculo entre sessões; identidade, mecanismo/esquema e regra de exclusão pendentes."
    },
    {
      "nome": "portas",
      "tipo": "colecao de identificadores locais",
      "restricoes": "portas do mesmo equipamento participantes da via; quantidade, referencia e obrigatoriedade pendentes; Classificação: vínculo de instalação configurado explicitamente; fonte: associação cadastrada de equipamentos/portas; preservar entre sessões; decisão proposta: reter vínculo entre sessões; identidade, mecanismo/esquema e regra de exclusão pendentes."
    },
    {
      "nome": "sentidoSinal",
      "tipo": "valor de sentido a definir",
      "restricoes": "sentidos permitidos ou desconhecidos; sem inferir combinacao segura de fontes; Classificação: sentido permitido/desconhecido ainda não definido; fonte: regra/evidência específica do equipamento; não presumir valor; validade e atualização pendentes."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_conector"
  ],
  "operacoes": [
    {
      "nome": "consultarPortasRelacionadas",
      "estado": "proposto_incompleto",
      "entrada": "identificador local de porta",
      "saida": "portas relacionadas na via conhecida",
      "regras": "Não assumir mistura segura, direção de sinal ou percurso não documentado."
    },
    {
      "nome": "avaliarSentidoSinal",
      "estado": "proposto_incompleto",
      "entrada": "portas locais de origem e destino; informação de sentido conhecida",
      "saida": "permitido, não permitido ou desconhecido",
      "regras": "Considerar somente correspondências e sentidos registrados; sem dados suficientes retornar desconhecido. Não inferir mistura segura nem conexão física."
    }
  ],
  "limitacoes": "Modelo proposto; sem conclusao sobre equivalencia entre conexao externa e via interna; representacao eletrica e persistencia pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Campos

| Campo | Tipo | Regra |
| --- | --- | --- |
| `equipamento` | referencia a modelo.equipamento_conector | equipamento proprietario das portas; formato e obrigatoriedade pendentes |
| `portas` | colecao de identificadores locais | portas do mesmo equipamento participantes da via; quantidade, referencia e obrigatoriedade pendentes |
| `sentidoSinal` | valor de sentido a definir | sentidos permitidos ou desconhecidos; sem inferir combinacao segura de fontes |

## Regras e pendências

Uma via pode envolver mais de duas portas, como em uma derivação, sem assumir que sinais de várias fontes possam ser combinados. Percorrer a relação em ambos os sentidos para consulta não comprova transporte nos dois sentidos. Associação entre porta e via, caminhos, isolamento, compatibilidade e compartilhamento precisam ser definidos por tipo de equipamento.

Para o primeiro recorte da medusa descrita pelo usuário, propõe-se `vias: [{ numero, extremidadeA, extremidadeB }]`, com número inteiro positivo único por equipamento e duas referências textuais a códigos de portas distintas do mesmo equipamento, além de dados opcionais do conector em cada porta. `A` e `B` são identificadores neutros, sem significado de localização ou sentido. Os dados legados com `pontoPalco` e `pontoLadoMesa` continuam legíveis; cada via usa exatamente uma das duas formas, sem misturá-las. Uma migração explícita pode preservar os IDs antigos como A e B, mas não deve inferir gênero ou localização física a partir deles. Uma via neutra não contém direção permanente, e omissão de dados continua significando desconhecido. A representação proposta ainda não está implementada.

Tipos são conceituais: identidade, obrigatoriedade, nulidade, operações, mecanismo/esquema de persistência e transações não estão prontos para implementação. Ausência de informação não comprova estado, permissão ou ligação.

## Ciclo de vida comum

Decisão proposta: reter vínculos de instalação explicitamente configurados entre sessões; mecanismo e esquema de persistência não estão implementados. Alterações em equipamento ou porta exigem revalidar referências; estado físico atual e direção efetiva não são inferidos nem atribuídos por padrão.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, valores desconhecidos e validação permanecem pendentes. Não executam persistência, autorização, captura nem comandos externos; casos de uso coordenam esses efeitos. Nenhuma operação foi implementada ou liberada por este registro.
