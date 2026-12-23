---
nome: "Filtro passa-altas"
resumo: "Contrato proposto de filtro passa-altas no modelo da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../canal.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf", "https://support.allen-heath.com/hc/en-gb/articles/45946563062929-SQ-Processing"]
---
## Situação atual

- Entregas: SOUNDCRAFT-PROCESSAMENTOS
- Estado: Contrato de domínio proposto e incompleto; a entidade não está implementada.
- Integração: Relacionado ao [canal](../canal.md) e ao adapter da mesa; não descreve esquema SQLite existente.
- Validação: Análise de manual e documentação oficial; não testado na mesa física, no firmware ou no adapter.
- Operação: ajuste de canal de entrada pela CLI em mesa simulada, conforme [Processamentos de canal](../../../aplicacao/executor-operacoes.md#processamentos-de-canal).

# Filtro passa-altas

Filtro de frequência com controle independente; sua posição no caminho de sinal e disponibilidade dependem da mesa.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.filtro_passa_altas",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/processamentos/passa-altas.md",
  "campos": [
    {
      "nome": "ativo",
      "tipo": "booleano",
      "restricoes": "quando suportado e conhecido; obrigatoriedade, formato de valor nao observado e capacidade pendentes; Classificação: configuração de ativação do processamento; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    },
    {
      "nome": "frequenciaCorteHz",
      "tipo": "numero",
      "restricoes": "frequencia em Hz quando suportada; limites dependem da mesa; obrigatoriedade pendente; Classificação: parâmetro de configuração (frequência de corte); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "inclinacao",
      "tipo": "valor de inclinacao",
      "restricoes": "quando selecionavel; unidade, valores e representacao dependem da mesa; obrigatoriedade pendente; Classificação: configuração de inclinação do filtro; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    }
  ],
  "referencias_entidades": [
    "modelo.canal"
  ],
  "operacoes": [
    {
      "nome": "configurarCorte",
      "estado": "proposto_incompleto",
      "entrada": "frequência, inclinação quando aplicável e capacidades conhecidas",
      "saida": "configuração proposta ou recusa",
      "regras": "Validar unidade, faixa e inclinação conforme capacidades; não presumir opções universais."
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
| `frequenciaCorteHz` | numero | frequencia em Hz quando suportada; limites dependem da mesa; obrigatoriedade pendente |
| `inclinacao` | valor de inclinacao | quando selecionavel; unidade, valores e representacao dependem da mesa; obrigatoriedade pendente |

## Relações e regras

Associado ao canal quando suportado. Não ligar seu estado ao bypass do equalizador por suposição. O ponto de captação da via USB ou do envio determina se esse processamento afeta aquele sinal.

Atributos não observados não devem ser interpretados como zero, desativado ou indisponível. `booleano` e `numero` indicam tipos lógicos da proposta, não formato de persistência nem contrato de transporte definido. Valores extremos como −∞ ou razão infinita, quando suportados, exigem representação explícita ainda não definida; não usar `null` ou número arbitrário como substituto. Os limites e valores legais são definidos por capacidade específica do equipamento e devem ser validados antes de enviar comandos; ausência de capacidade comprovada não autoriza operação.

## Evidência da Ui24R

A tabela do manual apresenta frequência de corte de 20 Hz a 1 kHz e inclinação selecionável. A unidade e as opções exatas de inclinação exigem conferência; não inferi-las do texto ambíguo. [Manual Ui24R v1.0, especificações e seções de edição](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf). Os valores referem-se ao manual, não a uma medição nem à confirmação do firmware ou adapter em uso.

## Comparação e limitações

Na SQ, o HPF é um processo separado do EQ paramétrico; sua frequência e opções de inclinação divergem das de outros equipamentos. [Documentação oficial de comparação](https://support.allen-heath.com/hc/en-gb/articles/45946563062929-SQ-Processing). Comandos, assinaturas, representação executável de valores desconhecidos, conversão do protocolo, precisão, persistência e sincronização continuam pendentes. Alteração enviada não significa alteração confirmada.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../../referencias/Manual.pdf), seções 5.2; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
