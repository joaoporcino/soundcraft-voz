---
nome: "Saída digital"
resumo: "Modelo de domínio proposto para saída digital."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["equipamento-mesa.md"]
---
## Situação atual

- Estado: Modelo proposto; entidade e contrato não implementados.
- Integração: Relacionado ao [EquipamentoMesa](equipamento-mesa.md); não representa o SQLite atual.
- Validação: Pesquisa documental; sem validação de implementação, firmware ou mesa física.

# Saída digital

Representa uma saída ou mixagem lógica controlável, como principal ou auxiliar, sem confundir com a porta física. Seu fader geral controla o nível da saída; não substitui os níveis dos envios individuais. Uma saída lógica pode ter processamento próprio. A existência de fader e as possibilidades de patching dependem da mesa: um fluxo USB direto não deve ser presumido como uma mixagem com fader geral. A relação com portas é tratada em [roteamento](roteamento-mesa.md).

## Saída estéreo e vínculo

Uma saída lógica pode ser principal, auxiliar ou outra suportada pela mesa. Na Ui24R, a mixagem principal é estéreo e o seu fader geral não é o pan da contribuição de cada canal. Dois AUX podem formar par estéreo por [vínculo estéreo](vinculo-estereo.md); os membros continuam identificáveis e o vínculo não substitui o roteamento às portas físicas. O manual Ui24R v1.0, seção 4.6, também descreve um balance geral da master para ajustar os níveis esquerdo e direito da saída; esse controle é distinto do pan de cada canal. O manual, seções 4.3 e 4.6, fundamenta somente essas características dessa mesa; não garante pan próprio em cada envio nem suporte em outros modelos.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.saida_digital",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/saida-digital.md",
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
    },
    {
      "nome": "tipo",
      "tipo": "tipo de saida",
      "restricoes": "por exemplo principal ou auxiliar; conjunto permitido depende da mesa; Classificação: dado descritivo/metadado (tipo); fonte de verdade entre cadastro, adapter e mesa ainda não definida. Definir autoridade e atualização para evitar sobrescrita ou valor obsoleto."
    },
    {
      "nome": "faderGeral",
      "tipo": "controle de nivel",
      "restricoes": "nivel final da mixagem quando disponivel; representacao e limites dependem da mesa; Classificação: parâmetro de configuração (nível geral de saída); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "equilibrioGeral",
      "tipo": "controle opcional de equilibrio",
      "restricoes": "balance geral da saida estereo quando suportado; unidade, faixa, valores, efeitos e representacao dependem da mesa e do adapter; desconhecido nao significa centralizado; Classificação: parâmetro de configuração (equilíbrio estéreo geral); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "equalizadorGrafico",
      "tipo": "referencia ou objeto modelo.equalizador_grafico",
      "restricoes": "quando a saida e a mesa suportam; composicao e persistencia pendentes; Classificação: relação/visão para equalizadorGrafico, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.equalizador_grafico"
  ],
  "operacoes": [
    {
      "nome": "configurarFaderGeral",
      "estado": "proposto_incompleto",
      "entrada": "nível desejado para a saída e capacidade conhecida",
      "saida": "intenção local de alteração ou recusa",
      "regras": "O manual Ui24R distingue os faders de contribuição AUX dos faders AUX Master e descreve o canal MASTER como saída da mixagem estéreo principal. O fader desta saída é distinto dos envios individuais; nem toda via/saída lógica tem fader geral. Faixa, unidade, escala e suporte dependem da mesa e do adapter. A intenção não comprova estado observado ou aplicado e não envia comando físico."
    },
    {
      "nome": "configurarEquilibrioGeral",
      "estado": "proposto_incompleto",
      "entrada": "posição desejada de equilíbrio da saída estéreo e capacidade conhecida",
      "saida": "intenção local de alteração ou recusa",
      "regras": "Somente para saída e controle suportados; balance geral difere do pan por canal ou envio. Unidade, faixa, posição central e efeitos dependem da mesa e do adapter. A intenção não comprova alteração física nem envia comando."
    }
  ],
  "limitacoes": "Modelo de dominio proposto; nao implementado nem validado em equipamento. Formato de persistencia, metodos e limites dependem de especificacao. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```


Quando suportado, a saída pode ter um [equalizador gráfico](processamentos/equalizador-grafico.md); isso não implica que todas as saídas ou mesas tenham esse recurso.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../referencias/Manual.pdf), seções 4.3.1 e 4.6; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.

A posição normalizada de 0 a 100 é uma proposta condicionada a mapeamento confiável por adapter; não indica porcentagem de dB nem garante silêncio em 0. Faixa em dB, precisão, curva e −∞ dependem da capacidade concreta; ver [arquitetura](../../../arquitetura.md). Assinatura, valores indisponíveis e conversão permanecem pendentes.
