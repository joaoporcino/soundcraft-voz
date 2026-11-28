---
nome: "Equalizador paramétrico"
resumo: "Contrato proposto de equalizador paramétrico no modelo da mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../canal.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf", "https://support.allen-heath.com/hc/en-gb/articles/45946563062929-SQ-Processing"]
---
## Situação atual

- Estado: Contrato de domínio proposto e incompleto; não implementado.
- Integração: Relacionado ao [canal](../canal.md) e ao adapter da mesa; não descreve esquema SQLite existente.
- Validação: Análise de manual e documentação oficial; não testado na mesa física, no firmware ou no adapter.

# Equalizador paramétrico

Organiza o estado de um EQ paramétrico e suas bandas. HPF, LPF e de-esser têm contratos próprios; estar na mesma tela não implica mesmo processamento. Este contrato não representa o EQ gráfico de saída.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equalizador_parametrico",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/processamentos/equalizador.md",
  "campos": [
    {
      "nome": "ativo",
      "tipo": "booleano",
      "restricoes": "quando suportado e conhecido; obrigatoriedade, formato de valor nao observado e capacidade pendentes; bypass afeta apenas o processamento especificado; Classificação: configuração de ativação do processamento; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    },
    {
      "nome": "bandas",
      "tipo": "lista ordenada de modelo.banda_equalizacao",
      "restricoes": "quando suportado; numero e tipos disponiveis dependem da mesa; identificacao e obrigatoriedade pendentes; Classificação: parâmetro de configuração (bandas); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "modo",
      "tipo": "texto",
      "restricoes": "quando suportado; opcoes e alteracao de modo dependem da mesa; obrigatoriedade pendente; Classificação: parâmetro de configuração (modo); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    }
  ],
  "referencias_entidades": [
    "modelo.canal",
    "modelo.banda_equalizacao"
  ],
  "operacoes": [
    {
      "nome": "configurarBanda",
      "estado": "proposto_incompleto",
      "entrada": "identificador de banda, parâmetros e capacidades conhecidas",
      "saida": "configuração proposta ou recusa",
      "regras": "Usar bandas e limites suportados pela mesa; não substituir o estado dos filtros independentes por bypass do EQ."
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
    },
    {
      "nome": "alterarModo",
      "estado": "proposto_incompleto",
      "entrada": "modo pretendido e capacidades conhecidas, quando fornecidas pelo caso de uso",
      "saida": "mudança local proposta ou recusa; pode indicar necessidade de confirmação",
      "regras": "Produz uma proposta de alteração sem modificar o estado observado nem enviar comando. A troca pode substituir ajustes existentes (como na Ui24R Easy EQ); impacto, compatibilidade e confirmação exigida devem ser resolvidos pelo caso de uso antes de qualquer efeito externo."
    }
  ],
  "limitacoes": "Modelo proposto; nao implementado. Presenca, tipos executaveis, formato de desconhecido, autorizacao, faixas e valores suportados dependem da mesa e ainda devem ser especificados e validados. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Campos

| Campo | Tipo | Presença e regra |
| --- | --- | --- |
| `ativo` | booleano | quando suportado e conhecido; obrigatoriedade, formato de valor nao observado e capacidade pendentes; bypass afeta apenas o processamento especificado |
| `bandas` | lista ordenada de modelo.banda_equalizacao | quando suportado; numero e tipos disponiveis dependem da mesa; identificacao e obrigatoriedade pendentes |
| `modo` | texto | quando suportado; opcoes e alteracao de modo dependem da mesa; obrigatoriedade pendente |

## Relações e regras

As bandas são componentes do equalizador, com identidade na ordem ou código provido pela mesa. Alternar modo pode substituir ajustes e requer confirmação e revisão de comportamento antes da operação. O estado não é compartilhado por suposição entre canais vinculados; vínculo depende da mesa.

Atributos não observados não devem ser interpretados como zero, desativado ou indisponível. `booleano` e `numero` indicam tipos lógicos da proposta, não formato de persistência nem contrato de transporte definido. Valores extremos como −∞ ou razão infinita, quando suportados, exigem representação explícita ainda não definida; não usar `null` ou número arbitrário como substituto. Os limites e valores legais são definidos por capacidade específica do equipamento e devem ser validados antes de enviar comandos; ausência de capacidade comprovada não autoriza operação.

## Evidência da Ui24R

Os canais de entrada possuem EQ paramétrico de quatro bandas e modo Easy EQ de três bandas de frequência e Q fixos. O bypass do EQ paramétrico não desativa HPF nem de-esser. Ativar Easy EQ redefine a curva; não tratar a troca como alteração sem efeitos. [Manual Ui24R v1.0, especificações e seções de edição](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf). Os valores referem-se ao manual, não a uma medição nem à confirmação do firmware ou adapter em uso.

## Comparação e limitações

A Allen & Heath SQ oferece modos por banda e um HPF independente, enquanto sua representação de largura varia em relação a Q. [Documentação oficial de comparação](https://support.allen-heath.com/hc/en-gb/articles/45946563062929-SQ-Processing). Comandos, assinaturas, representação executável de valores desconhecidos, conversão do protocolo, precisão, persistência e sincronização continuam pendentes. Alteração enviada não significa alteração confirmada.


## Curva paramétrica e EQ gráfico

A curva mostrada no editor paramétrico representa a resposta das bandas ajustadas por frequência, ganho e Q. Isso é distinto do processamento chamado GEQ no [manual Ui24R v1.0, seção 5.3](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf), descrito para masters AUX e estéreo como 31 bandas de frequências fixas com ganho ajustável. O contrato do GEQ ainda não está definido; não inferir automaticamente que suas 31 bandas derivam das quatro bandas paramétricas.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../../referencias/Manual.pdf), seções 5.2; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
