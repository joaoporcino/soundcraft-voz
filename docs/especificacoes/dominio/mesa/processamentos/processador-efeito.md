---
nome: "Processador de efeito"
resumo: "Contrato proposto de processador de efeito no modelo da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../canal.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf", "https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/7432684939.html"]
---
## Situação atual

- Estado: Contrato de domínio proposto e incompleto; não implementado.
- Integração: Relacionado ao [canal](../canal.md) e ao adapter da mesa; não descreve esquema SQLite existente.
- Validação: Análise de manual e documentação oficial; não testado na mesa física, no firmware ou no adapter.

# Processador de efeito

O processador aplica um algoritmo como reverberação ou delay. Pode receber envios de vários canais e ter um retorno compartilhado; o nível de cada envio não é o parâmetro global do efeito.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.processador_efeito",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/processamentos/processador-efeito.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "identificador",
      "restricoes": "unico no escopo da mesa; formato e obrigatoriedade pendentes; Classificação: identidade da entidade; fonte (gerada pelo sistema ou fornecida pela mesa) não definida. Decidir a autoridade e o mapeamento antes de sincronizar, para evitar colisões ou troca de identidade."
    },
    {
      "nome": "tipo",
      "tipo": "texto",
      "restricoes": "tipo ou algoritmo efetivamente suportado; valores e obrigatoriedade dependem da mesa; Classificação: dado descritivo/metadado (tipo); fonte de verdade entre cadastro, adapter e mesa ainda não definida. Definir autoridade e atualização para evitar sobrescrita ou valor obsoleto."
    },
    {
      "nome": "parametros",
      "tipo": "estrutura tipada por algoritmo",
      "restricoes": "campos, unidades, faixas, obrigatoriedade e mudanca de algoritmo devem ser especificados por tipo e mesa; contrato ainda nao definido; Classificação: parâmetro de configuração (parâmetros do efeito); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "retorno",
      "tipo": "referencia",
      "restricoes": "retorno do efeito quando suportado; tipo, cardinalidade e obrigatoriedade pendentes; Classificação: relação/visão para retorno, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    }
  ],
  "referencias_entidades": [
    "modelo.canal",
    "modelo.envio"
  ],
  "operacoes": [
    {
      "nome": "configurarParametros",
      "estado": "proposto_incompleto",
      "entrada": "parâmetros e capacidades conhecidas do algoritmo",
      "saida": "configuração proposta ou recusa",
      "regras": "Parâmetros e limites dependem do algoritmo e da mesa; envios e retornos compartilhados não são processadores exclusivos do canal."
    },
    {
      "nome": "alterarTipo",
      "estado": "proposto_incompleto",
      "entrada": "tipo/algoritmo pretendido e capacidades conhecidas, quando fornecidas pelo caso de uso",
      "saida": "mudança local proposta ou recusa; pode indicar incompatibilidade de parâmetros",
      "regras": "Produz uma proposta de alteração sem modificar o estado observado nem enviar comando. Parâmetros válidos e perdidos ao trocar algoritmo são específicos do efeito e da mesa e permanecem pendentes; compatibilidade precisa ser resolvida antes de qualquer efeito externo."
    }
  ],
  "limitacoes": "Modelo proposto; nao implementado. Presenca, tipos executaveis, formato de desconhecido, autorizacao, faixas e valores suportados dependem da mesa e ainda devem ser especificados e validados. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Campos

| Campo | Tipo | Presença e regra |
| --- | --- | --- |
| `id` | identificador | unico no escopo da mesa; formato e obrigatoriedade pendentes |
| `tipo` | texto | tipo ou algoritmo efetivamente suportado; valores e obrigatoriedade dependem da mesa |
| `parametros` | estrutura tipada por algoritmo | campos, unidades, faixas, obrigatoriedade e mudanca de algoritmo devem ser especificados por tipo e mesa; contrato ainda nao definido |
| `retorno` | referencia | retorno do efeito quando suportado; tipo, cardinalidade e obrigatoriedade pendentes |

## Relações e regras

O canal referencia seu envio e o destino processador ou bus, conforme roteamento suportado. Não duplicar os parâmetros globais em cada canal. O campo parametros é deliberadamente bloqueado para implementação até existir contrato tipado do algoritmo e configuração específica, incluindo parâmetros obrigatórios, faixas e mudança de tipo.

Atributos não observados não devem ser interpretados como zero, desativado ou indisponível. `booleano` e `numero` indicam tipos lógicos da proposta, não formato de persistência nem contrato de transporte definido. Valores extremos como −∞ ou razão infinita, quando suportados, exigem representação explícita ainda não definida; não usar `null` ou número arbitrário como substituto. Os limites e valores legais são definidos por capacidade específica do equipamento e devem ser validados antes de enviar comandos; ausência de capacidade comprovada não autoriza operação.

## Evidência da Ui24R

O manual descreve envios FX e retornos FX; controles globais de parâmetros pertencem ao processador/retorno selecionado. As opções variam entre unidades FX; a configuração precisa ser conferida no equipamento e firmware. [Manual Ui24R v1.0, especificações e seções de edição](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf). Os valores referem-se ao manual, não a uma medição nem à confirmação do firmware ou adapter em uso.

## Comparação e limitações

Os efeitos da Yamaha DM3 exibem parâmetros que variam de acordo com o algoritmo, como tempo de reverberação ou feedback; uma lista fixa para todos não é segura. [Documentação oficial de comparação](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/7432684939.html). Comandos, assinaturas, representação executável de valores desconhecidos, conversão do protocolo, precisão, persistência e sincronização continuam pendentes. Alteração enviada não significa alteração confirmada.


## Parâmetros documentados na Ui24R v1.0

O [manual oficial, seções 7.0–7.3](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf), descreve envios e retornos FX separados e, entre os controles: reverb com HF damping, time, bass, LPF e HPF; delay com time, tempo/subdivisão, feedback e LPF; chorus com density, detune e LPF. O complemento v3 também introduz pré-delay de reverb. Isso é evidência documental para essa versão, não contrato exaustivo, faixas, suporte do adapter ou confirmação física. Os tipos e limites dos parâmetros, variantes e operação de cada efeito continuam pendentes antes da implementação.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../../referencias/Manual.pdf), seções 7.0 a 7.3; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
