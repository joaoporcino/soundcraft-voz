---
nome: "De-esser"
resumo: "Contrato proposto de de-esser no modelo da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../canal.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf", "https://manual.yamaha.com/pa/mixers/RIVAGE_PM_series/en-US/10776910603.html"]
---
## Situação atual

- Entregas: SOUNDCRAFT-PROCESSAMENTOS
- Estado: Contrato de domínio proposto e incompleto; a entidade não está implementada.
- Integração: Relacionado ao [canal](../canal.md) e ao adapter da mesa; não descreve esquema SQLite existente.
- Validação: Análise de manual e documentação oficial; não testado na mesa física, no firmware ou no adapter.
- Operação: ajuste de canal de entrada pela CLI em mesa simulada, conforme [Processamentos de canal](../../../aplicacao/executor-operacoes.md#processamentos-de-canal).

# De-esser

Processamento dinâmico associado a frequências de sibilância. Não é uma banda comum de EQ nem necessariamente compartilha seu bypass.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.de_esser",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/processamentos/de-esser.md",
  "campos": [
    {
      "nome": "ativo",
      "tipo": "booleano",
      "restricoes": "quando suportado e conhecido; obrigatoriedade, formato de valor nao observado e capacidade pendentes; Classificação: configuração de ativação do processamento; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    },
    {
      "nome": "frequenciaHz",
      "tipo": "numero",
      "restricoes": "frequencia central em Hz quando suportada; faixa e obrigatoriedade dependem da mesa; Classificação: parâmetro de configuração (frequência da banda); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "thresholdDb",
      "tipo": "numero",
      "restricoes": "limiar em dB quando suportado; faixa e obrigatoriedade dependem da mesa; Classificação: parâmetro de configuração (limiar do processador); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "ratio",
      "tipo": "numero ou infinito",
      "restricoes": "razao de atenuacao quando suportada; representacao de infinito e limites pendentes; Classificação: parâmetro de configuração (relação de compressão); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    }
  ],
  "referencias_entidades": [
    "modelo.canal"
  ],
  "operacoes": [
    {
      "nome": "configurarParametros",
      "estado": "proposto_incompleto",
      "entrada": "parâmetros tipados e capacidades conhecidas",
      "saida": "configuração proposta ou recusa",
      "regras": "Validar parâmetros, unidades e faixas suportadas; processamento e bypass dependem da mesa."
    },
    {
      "nome": "ativar",
      "estado": "proposto_incompleto",
      "entrada": "estado pretendido ativo; estado observado atual, se disponível, como contexto",
      "saida": "proposta de alteração para ativo ou recusa",
      "regras": "Produz uma proposta de alteração sem modificar o estado observado da entidade nem enviar comando. A representação separada do estado pretendido, o significado de bypass e as pré-condições dependem do processamento e permanecem pendentes."
    },
    {
      "nome": "desativar",
      "estado": "proposto_incompleto",
      "entrada": "estado pretendido inativo; estado observado atual, se disponível, como contexto",
      "saida": "proposta de alteração para inativo ou recusa",
      "regras": "Produz uma proposta de alteração sem modificar o estado observado da entidade nem enviar comando. A representação separada do estado pretendido, o significado de bypass e as pré-condições dependem do processamento e permanecem pendentes."
    }
  ],
  "limitacoes": "Modelo proposto; nao implementado. Presenca, tipos executaveis, formato de desconhecido, autorizacao, faixas e valores suportados dependem da mesa e ainda devem ser especificados e validados. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Campos

| Campo | Tipo | Presença e regra |
| --- | --- | --- |
| `ativo` | booleano | quando suportado e conhecido; obrigatoriedade, formato de valor nao observado e capacidade pendentes |
| `frequenciaHz` | numero | frequencia central em Hz quando suportada; faixa e obrigatoriedade dependem da mesa |
| `thresholdDb` | numero | limiar em dB quando suportado; faixa e obrigatoriedade dependem da mesa |
| `ratio` | numero ou infinito | razao de atenuacao quando suportada; representacao de infinito e limites pendentes |

## Relações e regras

Associado a canal ou saída suportados pela mesa. Valores e disponibilidade devem ser declarados pelo equipamento, sem presumir que todos os canais tenham esse processamento.

Atributos não observados não devem ser interpretados como zero, desativado ou indisponível. `booleano` e `numero` indicam tipos lógicos da proposta, não formato de persistência nem contrato de transporte definido. Valores extremos como −∞ ou razão infinita, quando suportados, exigem representação explícita ainda não definida; não usar `null` ou número arbitrário como substituto. Os limites e valores legais são definidos por capacidade específica do equipamento e devem ser validados antes de enviar comandos; ausência de capacidade comprovada não autoriza operação.

## Evidência da Ui24R

O manual apresenta frequência 2–15 kHz, threshold −90 a +6 dB e razão de 1:1 a infinito. O de-esser tem ativação própria e não é desativado pelo bypass do EQ paramétrico. [Manual Ui24R v1.0, especificações e seções de edição](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf). Os valores referem-se ao manual, não a uma medição nem à confirmação do firmware ou adapter em uso.

## Comparação e limitações

Outros processadores podem oferecer parâmetros como tipo de filtro e Q; isso não os torna parâmetros confirmados da Ui24R. [Documentação oficial de comparação](https://manual.yamaha.com/pa/mixers/RIVAGE_PM_series/en-US/10776910603.html). Comandos, assinaturas, representação executável de valores desconhecidos, conversão do protocolo, precisão, persistência e sincronização continuam pendentes. Alteração enviada não significa alteração confirmada.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../../referencias/Manual.pdf), seções 5.2; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
