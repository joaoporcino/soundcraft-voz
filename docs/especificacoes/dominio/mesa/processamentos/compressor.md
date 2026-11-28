---
nome: "Compressor"
resumo: "Contrato proposto de compressor no modelo da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../canal.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf", "https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/7451694347.html"]
---
## Situação atual

- Estado: Contrato de domínio proposto e incompleto; não implementado.
- Integração: Relacionado ao [canal](../canal.md) e ao adapter da mesa; não descreve esquema SQLite existente.
- Validação: Análise de manual e documentação oficial; não testado na mesa física, no firmware ou no adapter.

# Compressor

O compressor reduz a faixa dinâmica conforme o limiar e a relação de compressão; não é equivalente ao gate.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.compressor",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/processamentos/compressor.md",
  "campos": [
    {
      "nome": "ativo",
      "tipo": "booleano",
      "restricoes": "quando suportado e conhecido; obrigatoriedade, formato de valor nao observado e capacidade pendentes; Classificação: configuração de ativação do processamento; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    },
    {
      "nome": "thresholdDb",
      "tipo": "numero",
      "restricoes": "limiar em dB quando suportado; faixa e obrigatoriedade dependem da mesa; Classificação: parâmetro de configuração (limiar do processador); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "ratio",
      "tipo": "numero ou infinito",
      "restricoes": "razao de compressao quando suportada; representacao de infinito e limites pendentes; Classificação: parâmetro de configuração (relação de compressão); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "attackMs",
      "tipo": "numero",
      "restricoes": "tempo em milissegundos quando suportado; faixa e obrigatoriedade dependem da mesa; Classificação: parâmetro de configuração (tempo de ataque); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "releaseMs",
      "tipo": "numero",
      "restricoes": "tempo em milissegundos quando suportado; faixa e obrigatoriedade dependem da mesa; Classificação: parâmetro de configuração (tempo de liberação); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "makeupGainDb",
      "tipo": "numero",
      "restricoes": "ganho de compensacao em dB quando suportado; faixa e obrigatoriedade dependem da mesa; Classificação: parâmetro de configuração (ganho de compensação); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "knee",
      "tipo": "valor de knee",
      "restricoes": "quando suportado; forma e opcoes dependem da mesa; obrigatoriedade pendente; Classificação: parâmetro de configuração (curva de joelho); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "holdMs",
      "tipo": "numero",
      "restricoes": "quando suportado; faixa, significado e obrigatoriedade dependem da mesa; Classificação: parâmetro de configuração (tempo de retenção); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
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
      "regras": "Validar parâmetros, unidades e faixas suportadas; variantes e limites dependem da mesa; não presumir hold universal."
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
| `thresholdDb` | numero | limiar em dB quando suportado; faixa e obrigatoriedade dependem da mesa |
| `ratio` | numero ou infinito | razao de compressao quando suportada; representacao de infinito e limites pendentes |
| `attackMs` | numero | tempo em milissegundos quando suportado; faixa e obrigatoriedade dependem da mesa |
| `releaseMs` | numero | tempo em milissegundos quando suportado; faixa e obrigatoriedade dependem da mesa |
| `makeupGainDb` | numero | ganho de compensacao em dB quando suportado; faixa e obrigatoriedade dependem da mesa |
| `knee` | valor de knee | quando suportado; forma e opcoes dependem da mesa; obrigatoriedade pendente |
| `holdMs` | numero | quando suportado; faixa, significado e obrigatoriedade dependem da mesa |

## Relações e regras

Associado ao canal ou saída que o suporte. Não aplicar automaticamente os limites da Ui24R a outros equipamentos. Modo de controle simplificado e parâmetros adicionais devem ser especificados antes de operação.

Atributos não observados não devem ser interpretados como zero, desativado ou indisponível. `booleano` e `numero` indicam tipos lógicos da proposta, não formato de persistência nem contrato de transporte definido. Valores extremos como −∞ ou razão infinita, quando suportados, exigem representação explícita ainda não definida; não usar `null` ou número arbitrário como substituto. Os limites e valores legais são definidos por capacidade específica do equipamento e devem ser validados antes de enviar comandos; ausência de capacidade comprovada não autoriza operação.

## Evidência da Ui24R

A tabela do manual traz threshold −90 a +6 dB, ratio 1:1–50:1, attack 1–400 ms, release 10–2000 ms e makeup gain −24 a +48 dB. O texto de edição menciona hold com descrição aparentemente copiada do gate e informa unidade de attack inconsistente com a tabela; não assumir a semântica de hold sem validação. [Manual Ui24R v1.0, especificações e seções de edição](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf). Os valores referem-se ao manual, não a uma medição nem à confirmação do firmware ou adapter em uso.

## Comparação e limitações

A Yamaha DM3 tem modo de um controle que altera parâmetros em conjunto; mudança de modo pode sobrescrever configurações. [Documentação oficial de comparação](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/7451694347.html). Comandos, assinaturas, representação executável de valores desconhecidos, conversão do protocolo, precisão, persistência e sincronização continuam pendentes. Alteração enviada não significa alteração confirmada.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../../referencias/Manual.pdf), seções 5.4; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
