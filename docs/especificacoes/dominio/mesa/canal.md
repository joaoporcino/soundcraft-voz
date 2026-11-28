---
nome: "Canal"
resumo: "Contrato proposto do canal de áudio, controles, processamentos e relacionamentos com a mesa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["equipamento-mesa.md", "entrada-digital.md", "envio.md", "vinculo-estereo.md", "roteamento-mesa.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf"]
---
## Situação atual

- Estado: Modelo proposto; entidade e contrato não implementados.
- Integração: Relacionado ao [EquipamentoMesa](equipamento-mesa.md); não representa o SQLite atual.
- Validação: Revisão documental conforme a discussão e manual oficial Ui24R v1.0; sem validação de implementação, firmware ou mesa física.

# Canal

O canal reúne controles e processamentos de áudio. A entrada digital associada e sua origem física ou digital não são o próprio canal. Os controles disponíveis, sua ordem e a localização do ganho devem ser descritos pelo modelo e pela configuração da mesa; não são inferidos apenas da existência do canal. Efeitos não precisam ser processadores exclusivos: podem envolver envios e retornos compartilhados. A existência e o formato de sintetizador estão pendentes de identificação no equipamento. Os níveis por saída pertencem aos [envios](envio.md); o fader principal do canal pode afetar envios pós-fader, conforme configuração.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.canal",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/canal.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "identificador",
      "restricoes": "identificador do canal no modelo; unico no escopo da mesa; formato e obrigatoriedade pendentes; Classificação: identidade da entidade; fonte (gerada pelo sistema ou fornecida pela mesa) não definida. Decidir a autoridade e o mapeamento antes de sincronizar, para evitar colisões ou troca de identidade."
    },
    {
      "nome": "codigo",
      "tipo": "texto",
      "restricoes": "identificacao na mesa; formato e obrigatoriedade pendentes; Classificação: identificador ou metadado fornecido/observado pela mesa conforme a restrição; escopo, estabilidade e atualização continuam sujeitos ao adapter."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "presenca e limites pendentes; Classificação: dado descritivo/metadado (nome); fonte de verdade entre cadastro, adapter e mesa ainda não definida. Definir autoridade e atualização para evitar sobrescrita ou valor obsoleto."
    },
    {
      "nome": "cor",
      "tipo": "representacao de cor",
      "restricoes": "presenca e valores pendentes; Classificação: parâmetro de configuração (cor de apresentação do canal); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "entradaDigital",
      "tipo": "referencia",
      "restricoes": "referencia a modelo.entrada_digital quando aplicavel; cardinalidade, obrigatoriedade e canais sem entrada pendentes; Classificação: relação/visão para entradaDigital, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "ganho",
      "tipo": "controle de ganho",
      "restricoes": "valor e unidade conforme adapter e mesa; existencia e localizacao do controle dependem da fonte e da mesa; formato e limites pendentes; Classificação: parâmetro de configuração (ganho de entrada); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "equalizador",
      "tipo": "modelo.equalizador_parametrico",
      "restricoes": "quando suportado; contrato do equalizador parametrico; outros tipos de EQ pendentes; Classificação: relação/visão para equalizador, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "filtroPassaAltas",
      "tipo": "modelo.filtro_passa_altas",
      "restricoes": "quando suportado; presenca e limites por mesa; Classificação: relação/visão para filtroPassaAltas, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "filtroPassaBaixas",
      "tipo": "modelo.filtro_passa_baixas",
      "restricoes": "quando suportado; presenca e limites por mesa; Classificação: relação/visão para filtroPassaBaixas, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "deEsser",
      "tipo": "modelo.de_esser",
      "restricoes": "quando suportado; presenca e limites por mesa; Classificação: relação/visão para deEsser, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "gate",
      "tipo": "modelo.gate",
      "restricoes": "quando suportado; parametros e limites por mesa no contrato de gate; Classificação: relação/visão para gate, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "compressor",
      "tipo": "modelo.compressor",
      "restricoes": "quando suportado; parametros e limites por mesa no contrato do compressor; Classificação: relação/visão para compressor, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "efeitos",
      "tipo": "visao de envios a processadores de efeito",
      "restricoes": "relacao de envio; configuracao global do processador nao e copiada no canal; Classificação: relação/visão para efeitos, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "sintetizador",
      "tipo": "processamento ou referencia",
      "restricoes": "somente quando suportado; identificacao, parametros e representacao pendentes; modelagem de amplificador nao comprova sintetizador; Classificação: relação/visão para sintetizador, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "mute",
      "tipo": "controle de ativacao",
      "restricoes": "quando suportado; estado, representacao e efeitos dependem do canal e da mesa; distinto do mute de envio; Classificação: configuração de estado de mute; valor corrente deve ser observado em memória. Pode integrar configuração nativa salva, mas inclusão e recuperação dependem da mesa/adapter e ainda não foram confirmadas."
    },
    {
      "nome": "pan",
      "tipo": "controle de posicionamento",
      "restricoes": "controle da contribuicao para a mixagem principal quando suportado; mono: pan, estereo: balance quando aplicavel; representacao, unidade, limites e mapeamento pendentes; Classificação: parâmetro de configuração (posicionamento/pan); valor corrente observado em memória e possível inclusão em configuração nativa salva dependem da mesa. O adapter precisa definir leitura e recuperação deste campo antes de tratá-lo como atual."
    },
    {
      "nome": "envios",
      "tipo": "visao de referencias a modelo.envio",
      "restricoes": "consulta dos envios cuja origem e este canal; nao duplicar estado; ausencia de registro nao significa nivel menos infinito; Classificação: relação/visão para envios, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "vinculosEstereo",
      "tipo": "visao de referencias a modelo.vinculo_estereo",
      "restricoes": "consulta dos vinculos dos quais o canal participa; parametros efetivamente vinculados dependem da mesa; Classificação: relação/visão para vinculosEstereo, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.entrada_digital",
    "modelo.envio",
    "modelo.vinculo_estereo",
    "modelo.equalizador_parametrico",
    "modelo.filtro_passa_altas",
    "modelo.filtro_passa_baixas",
    "modelo.gate",
    "modelo.compressor",
    "modelo.de_esser",
    "modelo.processador_efeito"
  ],
  "operacoes": [
    {
      "nome": "configurarGanho",
      "estado": "proposto_incompleto",
      "entrada": "valor desejado de ganho e capacidade conhecida",
      "saida": "intenção local de alteração ou recusa",
      "regras": "Validar unidade, limites e suporte conforme mesa e adapter; localização do ganho e tipos pendentes. O resultado representa intenção, não estado observado ou aplicado; não envia comando físico."
    },
    {
      "nome": "configurarMute",
      "estado": "proposto_incompleto",
      "entrada": "estado de mute desejado e capacidade conhecida",
      "saida": "intenção local de alteração ou recusa",
      "regras": "Somente quando suportado. Na Ui24R, o mute do canal silencia o bus estéreo principal e pode também silenciar envio AUX pós-fader, conforme estado PRE/POST; o mute independente do envio AUX é outro controle. Não presumir impacto equivalente em todas as mesas. A intenção não comprova estado físico e não envia comando."
    },
    {
      "nome": "configurarPanOuEquilibrio",
      "estado": "proposto_incompleto",
      "entrada": "posição de pan/equilíbrio desejada e tipo de canal e capacidade conhecidos",
      "saida": "intenção local de alteração ou recusa",
      "regras": "Na Ui24R, entrada mono usa pan e canal estéreo vinculado usa equilíbrio; os efeitos não são iguais. Representação, faixa e comportamento em outros tipos de canal dependem da capacidade conhecida. A intenção não comprova estado físico e não envia comando."
    }
  ],
  "limitacoes": "Modelo proposto, sem classe nem persistencia implementadas; disponibilidade, parametros, tipos concretos, cardinalidades, metodos e limites ainda precisam ser definidos e validados. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Campos e relações

| Campo | Papel no modelo | Presença e restrições |
| --- | --- | --- |
| `id` | Identidade do canal no escopo da mesa. | Formato e obrigatoriedade pendentes. Não confundir com o código mostrado pela mesa. |
| `codigo` | Identificação do canal usada pela mesa, como `CH 1`. | Formato, unicidade e obrigatoriedade pendentes; não inferir porta física pelo código. |
| `nome` | Nome atribuído ao canal. | Presença, limites e regras de edição pendentes. |
| `cor` | Cor atribuída ao canal. | Presença e representação pendentes. |
| `entradaDigital` | Referência à entrada lógica associada. | Quando aplicável; cardinalidade e canais sem entrada permanecem em aberto. A origem dessa entrada é definida pelo [roteamento](roteamento-mesa.md). |
| `ganho` | Controle do ganho associado à entrada, quando disponível. | Unidade, faixa e localização no caminho do sinal dependem do equipamento e da fonte; não confundir com fader. |
| `equalizador` | [Equalizador paramétrico](processamentos/equalizador.md), com [bandas](processamentos/banda-equalizacao.md). | Somente quando suportado; outros tipos de EQ pendentes. |
| `filtroPassaAltas` | [Filtro passa-altas](processamentos/passa-altas.md). | Somente quando suportado. |
| `filtroPassaBaixas` | [Filtro passa-baixas](processamentos/passa-baixas.md). | Somente quando suportado. |
| `deEsser` | [De-esser](processamentos/de-esser.md). | Somente quando suportado. |
| `gate` | [Gate](processamentos/gate.md). | Somente quando suportado; limites por mesa. |
| `compressor` | [Compressor](processamentos/compressor.md). | Somente quando suportado; limites por mesa. |
| `efeitos` | Visão de envios a [processadores de efeito](processamentos/processador-efeito.md). | Processadores podem ser compartilhados; parâmetros de cada algoritmo ainda exigem contrato. |
| `sintetizador` | Controle ou referência a sintetizador, quando houver. | Disponibilidade e estrutura não confirmadas na Ui24R; não presumir a partir de modelagem de amplificador. |
| `mute` | Controle de silenciamento do canal, quando disponível. | É distinto do mute de um envio; efeitos específicos dependem da mesa. |
| `pan` | Controle de posicionamento da contribuição do canal para a mixagem principal, quando disponível. | Em sinal mono, pan; em sinal estéreo, balance quando suportado. Representação, faixa e mapeamento pendentes; não implica controle dos envios AUX. |
| `envios` | Visão dos envios originados neste canal. | Cada envio é compartilhado com a visão da saída, sem duplicação de estado. |
| `vinculosEstereo` | Visão dos vínculos dos quais o canal participa. | O vínculo indica o outro membro e os parâmetros efetivamente vinculados, conforme a mesa. |

`controle` e `processamento` são tipos conceituais, não estruturas prontas para implementação. Os contratos vinculados descrevem parâmetros e exemplos de faixas da Ui24R; os tipos executáveis, presença, valores desconhecidos e limites por equipamento precisam ser formalizados antes de gerar código ou validar automaticamente. Disponibilidade depende do tipo de canal, modelo, configuração e firmware; ausência de informação não comprova ausência do recurso.

## Regras de relacionamento e comportamento

1. Um canal pertence a uma mesa. A relação é representada pela coleção `canais` em [EquipamentoMesa](equipamento-mesa.md); a forma de persistir e impor a pertença ainda não foi escolhida.
2. O canal não é uma porta física. O vínculo com a entrada lógica e o patch que seleciona a origem são relações distintas. Não presumir que o número do canal seja o da porta conectada.
3. Os níveis de envio são dados de [Envio](envio.md). Consultá-los por canal ou por saída produz duas visões do mesmo estado; o fader geral da saída é um controle diferente. Na Ui24R, a equivalência entre o fader principal e um envio genérico para master ainda precisa ser validada no adapter.
4. No vínculo estéreo, os canais continuam identificáveis separadamente. A propagação de alterações e quais parâmetros são vinculados dependem do equipamento; não presumir que nome, cor ou roteamento físico acompanhem o vínculo.
5. O domínio não deve supor que toda mesa tenha todos os processamentos ou a mesma ordem de sinal. O adapter informa e traduz os controles que consegue operar; operação enviada não equivale a estado confirmado.

## Operações e limites

As assinaturas executáveis e responsabilidades completas de criação, consulta, alteração, sincronização, validação, autorização e confirmação ainda não foram definidas; os métodos propostos estão no contrato estruturado. O manual Ui24R (seção 4.2) descreve um fader de canal que ajusta o nível na mixagem estéreo master, enquanto as seções 4.3–4.3.1 distinguem envios AUX por canal e fader AUX Master. O candidato a método para alterar esse fader está bloqueado: o contrato de [Envio](envio.md) ainda não decide se a contribuição do canal para a saída master será modelada como envio ou como controle próprio, e duplicar o estado não é aceitável. Resolver essa relação antes de registrar método/campo; não generalizar a Ui24R para outras mesas. Nenhum método deste contrato deve ser tratado como implementado. Não houve teste de mesa ou áudio nesta revisão.

A pesquisa anterior utilizou o [manual oficial Ui24R v1.0](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf), seções 2.3, 4.2.1 e 4.3, para o caminho de áudio e o vínculo estéreo. O manual descreve modelagem de amplificador em determinadas entradas; isso não demonstra um sintetizador. Parâmetros e capacidades devem ser conferidos para a versão e o equipamento efetivos.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, capacidades, valores desconhecidos e validação permanecem pendentes. Eles não persistem nem enviam comandos; casos de uso coordenam autorização, confirmação e efeitos externos. Nenhuma operação foi implementada ou liberada por este registro. Consulte o [manual local da Ui24R](../../../referencias/Manual.pdf), seções 4.1, 4.2 e 5.0; o manual fundamenta possibilidades dessa mesa e não prova comportamento universal, protocolo ou implementação.
