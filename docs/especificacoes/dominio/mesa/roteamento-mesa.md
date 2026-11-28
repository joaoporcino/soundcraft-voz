---
nome: "Roteamento da mesa"
resumo: "Modelo de domínio proposto para roteamento da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["equipamento-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; entidade e contrato não implementados.
- Integração: Relacionado ao [EquipamentoMesa](equipamento-mesa.md); não representa o SQLite atual.
- Validação: Pesquisa documental; sem validação de implementação, firmware ou mesa física.

# Roteamento da mesa

Um roteamento relaciona pontos de sinal compatíveis. Exemplos: porta física de entrada para entrada digital; mixagem para porta física de saída; origem ou ponto de captação para uma via USB DAW; via USB de retorno para uma entrada da mesa. A porta USB pode transportar múltiplas vias em ambos os sentidos. A direção da porta, número de vias e possibilidades de patch dependem do equipamento e da configuração. Não impor uma cardinalidade universal um-para-um nem assumir que toda via USB é uma saída com fader próprio. Identificação das portas embutidas, critérios de compatibilidade, ciclos e regras de alteração ainda precisam ser especificados.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.roteamento_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/roteamento-mesa.md",
  "campos": [
    {
      "nome": "origem",
      "tipo": "referencia a ponto de sinal",
      "restricoes": "porta, canal, mixagem ou ponto suportado; tipo e identidade dependem do equipamento; Classificação: relação/visão para origem, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "destino",
      "tipo": "referencia a ponto de sinal",
      "restricoes": "entrada digital, porta ou fluxo suportado; tipo e identidade dependem do equipamento; Classificação: relação/visão para destino, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "pontoCaptacao",
      "tipo": "referencia ou valor",
      "restricoes": "quando aplicavel; ponto de sinal e dependencia de fader conforme mesa e configuracao; Classificação: relação/visão para pontoCaptacao, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "via",
      "tipo": "identificacao de via",
      "restricoes": "quando aplicavel em interface multicanal; formato e escopo pendentes; Classificação: relação/visão para via, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.entrada_digital",
    "modelo.saida_digital",
    "modelo.canal"
  ],
  "operacoes": [
    {
      "nome": "correspondeExtremos",
      "estado": "proposto_incompleto",
      "entrada": "origem e destino",
      "saida": "resultado de correspondência ou desconhecido",
      "regras": "Compara extremos registrados; não prova que o patch físico esteja aplicado ou que exista relação 1:1."
    }
  ],
  "limitacoes": "Modelo de dominio proposto; nao implementado nem validado em equipamento. Formato de persistencia, metodos e limites dependem de especificacao. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

O método no contrato compara apenas extremos declarados da relação; não valida compatibilidade de tipos, direção, capacidade nem patch instalado. Não há base suficiente para propor um validador de compatibilidade até que o contrato de pontos de sinal e a matriz de capacidade definam esses aspectos. Nenhuma operação foi implementada ou liberada por este registro. O método não persiste nem envia comandos.
