---
nome: "Configuração salva da mesa"
resumo: "Modelo neutro proposto para identificar configurações salvas e descrever diferenças entre mesas."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["equipamento-mesa.md", "../eventos/evento.md", "https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf", "https://support.allen-heath.com/hc/en-gb/articles/45946971277201-SQ-Saving-and-Recalling-Shows-Scenes-Libraries", "https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/6296221195.html", "https://cdn-media.empowertribe.com/2f4ea7e0bddc49fcb0880c598930ae2f/X32_M_EN.pdf"]
---
## Situação atual

- Estado: Modelo proposto; não implementado.
- Integração: Referência opcional de uma configuração nativa da [mesa](equipamento-mesa.md) a uma etapa do [evento](../eventos/evento.md), ainda em discussão.
- Validação: Manuais oficiais de fabricantes consultados em 2026-11-24; sem mesa física, verificação de firmware nem teste do adapter.

# Configuração salva da mesa

Representa uma configuração identificável na própria mesa que pode ser salva ou chamada conforme o equipamento. Seu nome é neutro; não iguala recursos de fabricantes diferentes e não indica que o sistema possua uma cópia de seus valores.

## O que a Ui24R recupera em cue e snapshot

Fonte: [complemento do firmware v3 da Ui24R](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf), p. 13.

- **Cue:** recupera somente nível, pan e mute da mixagem; nível, pan, mute e pré/pós dos envios de AUX; nível, mute e pré/pós dos envios de FX; e níveis e balanço do HOST. "No DSP process type or routing changes are recalled."
- **Snapshot:** registra todas as configurações, menos os canais em Channel Safes (manual base, seção 8).

Isto descreve os manuais; não houve verificação com a mesa física. O uso na etapa do evento está em [configurações da mesa na etapa](../eventos/etapa.md#configurações-da-mesa-na-etapa).

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.configuracao_salva_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/configuracao-salva.md",
  "campos": [
    {
      "nome": "mesa",
      "tipo": "referencia a modelo.equipamento_mesa",
      "restricoes": "mesa a que o recurso pertence; forma da referencia pendente; Classificação: vínculo com o equipamento de origem; identidade do equipamento segue o contrato de cadastro e não é a configuração salva."
    },
    {
      "nome": "identificacaoNativa",
      "tipo": "identificador",
      "restricoes": "identificacao apresentada pelo adapter; escopo e formato dependem da mesa; obrigatoriedade pendente; Classificação: metadado do recurso nativo; recurso pertence à mesa e sua leitura depende do adapter. Cópia no sistema e identificação estável não estão definidas."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome apresentado na mesa quando disponivel; obrigatoriedade e limites pendentes; Classificação: metadado do recurso nativo; recurso pertence à mesa e sua leitura depende do adapter. Cópia no sistema e identificação estável não estão definidas."
    },
    {
      "nome": "tipoNativo",
      "tipo": "texto",
      "restricoes": "identificacao do tipo disponibilizada pelo adapter, como snapshot, cue, scene ou snippet; nao implica equivalencia entre fabricantes; Classificação: metadado do recurso nativo; recurso pertence à mesa e sua leitura depende do adapter. Cópia no sistema e identificação estável não estão definidas."
    },
    {
      "nome": "escopo",
      "tipo": "descricao estruturada a definir",
      "restricoes": "parametros e objetos potencialmente afetados, somente quando conhecidos; desconhecido nao significa completo nem vazio; Classificação: metadado do recurso nativo; recurso pertence à mesa e sua leitura depende do adapter. Cópia no sistema e identificação estável não estão definidas."
    },
    {
      "nome": "colecaoNativa",
      "tipo": "referencia a definir",
      "restricoes": "agrupamento nativo quando suportado; identidade e cardinalidade pendentes; Classificação: membro da coleção nativa; recurso pertence à mesa e sua leitura depende do adapter. Cópia no sistema e identificação estável não estão definidas."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.evento"
  ],
  "operacoes": [
    {
      "nome": "abrangeAlvo",
      "estado": "proposto_incompleto",
      "entrada": "referência de alvo",
      "saida": "resultado de abrangência ou desconhecido",
      "regras": "Avalia somente escopo conhecido; não carrega nem aplica configuração na mesa."
    }
  ],
  "limitacoes": "Contrato conceitual nao implementado; sem contrato executavel de capacidade, identificacao, leitura, escopo, aplicacao, sincronizacao ou confirmacao. Nao garante suporte a nenhuma mesa. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

O contrato de [preset](preset.md) e sua [referência externa](referencia-preset-externo.md) tratam recursos reutilizáveis por alvo; a relação formal com configuração salva ainda não foi decidida. Não presumir equivalência a show, snapshot ou cue, nem duplicar automaticamente sua identidade.

## Campos e relações

| Campo | Significado |
| --- | --- |
| `mesa` | Mesa de origem da referência. |
| `identificacaoNativa` | Identificação consultada ou fornecida pelo adapter, sem inventar ID. |
| `nome` | Nome conhecido do recurso na mesa. |
| `tipoNativo` | Nome nativo e específico da mesa; não determina sozinho seu comportamento. |
| `escopo` | Dados que podem ser afetados, apenas se conhecidos. Safes e filtros podem reduzir o efeito efetivo. |
| `colecaoNativa` | Agrupamento nativo quando houver; a existência e a semântica variam por fabricante. |

A etapa do evento é independente do recurso da mesa. A associação e sua cardinalidade ainda não foram definidas. Não se decide aqui se trocar etapa chama configuração automaticamente. Uma sequência nativa de cues pode referenciar configurações, mas não é representada automaticamente como uma configuração salva: contratos de sequência e item ainda precisam ser definidos a partir de seus usos.

## Evidências e diferenças

| Mesa e versão documentada | Configurações e agrupamento | Chamada parcial e sequência |
| --- | --- | --- |
| Ui24R v1.0 e complemento v3 | Show agrupa snapshots; snapshot registra configurações da mesa. | Cue v3 salva estado limitado de mixagem; sua chamada não muda roteamento nem tipos de DSP. Channel safes e AFS2 têm tratamento próprio. [Manual v1](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf), [complemento v3](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf). |
| Allen & Heath SQ, documentação consultada | Show reúne scenes e outras configurações; scene armazena estado de mixagem. | Filtros e safes determinam o que é restaurado; cue é item de uma lista que referencia scene. [Fabricante](https://support.allen-heath.com/hc/en-gb/articles/45946971277201-SQ-Saving-and-Recalling-Shows-Scenes-Libraries). |
| Yamaha DM3 | Scene salva configuração da mesa. | Recall safe exclui configurações da chamada; sequência cue equivalente não foi confirmada. [Fabricante](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/6296221195.html). |
| Behringer X32 | Scene salva configurações da mesa. | Snippet salva seleção parcial e cue pode associar scene e snippet; não assumir equivalência ao cue Ui24R. [Manual](https://cdn-media.empowertribe.com/2f4ea7e0bddc49fcb0880c598930ae2f/X32_M_EN.pdf). |

## Regras de segurança e pendências

O adapter deve identificar capacidades comprovadas por modelo e firmware e traduzir operações explícitas. A aplicação depende de autorização e confirmação adequadas aos efeitos, deve respeitar safes e filtros nativos e distinguir pedido enviado de resultado observado. Falhas ou confirmação indisponível não significam aplicação integral nem permitem presumir rollback. Essas são exigências de arquitetura, não funcionalidades implementadas.

O contrato de capacidade, estrutura legível por máquina do escopo e dos efeitos, identidade e atualização das referências, alterações concorrentes, sequências e seus itens, decisão de ativação de etapa, assinaturas e persistência permanecem pendentes. Manuais não comprovam o estado do equipamento, versão instalada, dados existentes ou suporte do adapter. Nenhum teste com mesa foi realizado.


## Escopo atual da modelagem

Conforme orientação do usuário, avançar com a Ui24R e os recursos fundamentados em seu manual; adequações para outros modelos serão feitas quando forem necessários. O contrato continua neutro e não pressupõe equivalência entre nomes ou comportamentos de fabricantes.


A [coleção nativa de configurações](colecao-configuracoes.md) documenta o agrupamento proposto, incluindo o show da Ui24R. A forma de vinculação entre os contratos permanece pendente.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../referencias/Manual.pdf), seções 8.0; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
