---
nome: "Banda de equalização"
resumo: "Contrato proposto de banda de equalização no modelo da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../canal.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf", "https://support.allen-heath.com/hc/en-gb/articles/45946563062929-SQ-Processing"]
---
## Situação atual

- Estado: Contrato de domínio proposto e incompleto; não implementado.
- Integração: Relacionado ao [canal](../canal.md) e ao adapter da mesa; não descreve esquema SQLite existente.
- Validação: Análise de manual e documentação oficial; não testado na mesa física, no firmware ou no adapter.

# Banda de equalização

Uma banda descreve os parâmetros de uma faixa do equalizador paramétrico; não é um canal nem porta física.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.banda_equalizacao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/processamentos/banda-equalizacao.md",
  "campos": [
    {
      "nome": "codigo",
      "tipo": "texto",
      "restricoes": "identificador da banda dentro do equalizador; formato e obrigatoriedade pendentes; Classificação: identidade da entidade; fonte (gerada pelo sistema ou fornecida pela mesa) não definida. Decidir a autoridade e o mapeamento antes de sincronizar, para evitar colisões ou troca de identidade."
    },
    {
      "nome": "frequenciaHz",
      "tipo": "numero",
      "restricoes": "frequencia central em Hz quando suportada; faixa e obrigatoriedade dependem do equipamento; Classificação: parâmetro de configuração (frequência da banda); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "ganhoDb",
      "tipo": "numero",
      "restricoes": "ganho em dB quando suportado; faixa e obrigatoriedade dependem do equipamento; Classificação: parâmetro de configuração (ganho da banda); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "q",
      "tipo": "numero",
      "restricoes": "Q adimensional quando suportado; faixa e obrigatoriedade dependem do equipamento; Classificação: parâmetro de configuração (largura/Q da banda); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "tipo",
      "tipo": "texto",
      "restricoes": "forma da banda quando selecionavel; opcoes e obrigatoriedade dependem do equipamento; Classificação: dado descritivo/metadado (tipo); fonte de verdade entre cadastro, adapter e mesa ainda não definida. Definir autoridade e atualização para evitar sobrescrita ou valor obsoleto."
    }
  ],
  "referencias_entidades": [
    "modelo.equalizador_parametrico"
  ],
  "operacoes": [
    {
      "nome": "configurarParametros",
      "estado": "proposto_incompleto",
      "entrada": "frequência, ganho e Q quando aplicáveis; capacidades conhecidas",
      "saida": "configuração proposta ou recusa",
      "regras": "Validar apenas parâmetros e limites conhecidos para a banda e mesa; não presumir que toda banda tenha Q ajustável."
    }
  ],
  "limitacoes": "Modelo proposto; nao implementado. Presenca, tipos executaveis, formato de desconhecido, autorizacao, faixas e valores suportados dependem da mesa e ainda devem ser especificados e validados. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Campos

| Campo | Tipo | Presença e regra |
| --- | --- | --- |
| `codigo` | texto | identificador da banda dentro do equalizador; formato e obrigatoriedade pendentes |
| `frequenciaHz` | numero | frequencia central em Hz quando suportada; faixa e obrigatoriedade dependem do equipamento |
| `ganhoDb` | numero | ganho em dB quando suportado; faixa e obrigatoriedade dependem do equipamento |
| `q` | numero | Q adimensional quando suportado; faixa e obrigatoriedade dependem do equipamento |
| `tipo` | texto | forma da banda quando selecionavel; opcoes e obrigatoriedade dependem do equipamento |

## Relações e regras

Pertence a um equalizador. Frequência, ganho e Q só podem ser alterados quando suportados e aplicáveis ao modo atual. Identificação por código não implica numeração universal.

Atributos não observados não devem ser interpretados como zero, desativado ou indisponível. `booleano` e `numero` indicam tipos lógicos da proposta, não formato de persistência nem contrato de transporte definido. Valores extremos como −∞ ou razão infinita, quando suportados, exigem representação explícita ainda não definida; não usar `null` ou número arbitrário como substituto. Os limites e valores legais são definidos por capacidade específica do equipamento e devem ser validados antes de enviar comandos; ausência de capacidade comprovada não autoriza operação.

## Evidência da Ui24R

Para cada uma das quatro bandas, o manual informa frequência 20 Hz a 22 kHz, Q 0,05 a 15 e ganho −20 a +20 dB. Essas faixas não são universais. [Manual Ui24R v1.0, especificações e seções de edição](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf). Os valores referem-se ao manual, não a uma medição nem à confirmação do firmware ou adapter em uso.

## Comparação e limitações

A SQ oferece opções de tipo em bandas extremas e descreve também largura em oitavas; não converter Q e largura sem fórmula e limites verificados. [Documentação oficial de comparação](https://support.allen-heath.com/hc/en-gb/articles/45946563062929-SQ-Processing). Comandos, assinaturas, representação executável de valores desconhecidos, conversão do protocolo, precisão, persistência e sincronização continuam pendentes. Alteração enviada não significa alteração confirmada.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../../referencias/Manual.pdf), seções 5.2; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
