---
nome: "Entrada digital"
resumo: "Modelo de domínio proposto para entrada digital."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["equipamento-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; entidade e contrato não implementados.
- Integração: Relacionado ao [EquipamentoMesa](equipamento-mesa.md); não representa o SQLite atual.
- Validação: Pesquisa documental; sem validação de implementação, firmware ou mesa física.

# Entrada digital

Representa a entrada lógica associada ao canal na proposta. O [roteamento](roteamento-mesa.md) determina sua origem, que pode ser física ou digital conforme a mesa. A cardinalidade entre entradas digitais e canais, a existência de entradas virtuais e o significado exato do termo em cada fabricante precisam ser validados; não presumir associação universal de um para um.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.entrada_digital",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/entrada-digital.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "identificador",
      "restricoes": "unico no escopo da mesa; formato pendente; Classificação: identidade da entidade; fonte (gerada pelo sistema ou fornecida pela mesa) não definida. Decidir a autoridade e o mapeamento antes de sincronizar, para evitar colisões ou troca de identidade."
    },
    {
      "nome": "codigo",
      "tipo": "texto",
      "restricoes": "identificacao na mesa; formato pendente; Classificação: identificador ou metadado fornecido/observado pela mesa conforme a restrição; escopo, estabilidade e atualização continuam sujeitos ao adapter."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "presenca e limites pendentes; Classificação: dado descritivo/metadado (nome); fonte de verdade entre cadastro, adapter e mesa ainda não definida. Definir autoridade e atualização para evitar sobrescrita ou valor obsoleto."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.canal"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Modelo de dominio proposto; nao implementado nem validado em equipamento. Formato de persistencia, identidade, cardinalidade e mapeamento dependem de especificacao. Nenhum metodo proprio independente de CRUD foi identificado; nao ha operacoes de dominio propostas neste contrato."
}
```

## Métodos de domínio

Nenhum método próprio independente de CRUD foi definido nesta revisão. Identificação e mapeamento ainda estão em definição; consultar o código não é um método de negócio adicional. Não há implementação ou exposição decorrente deste registro.## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.
