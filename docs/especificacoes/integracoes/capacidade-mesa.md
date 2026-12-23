---
nome: "Capacidade da mesa e suporte do adapter"
resumo: "Proposta de capacidade por recurso, operação, equipamento e adapter com evidência e estados desconhecidos."
status: "em_construcao"
ultima_alteracao: "2026-12-20"
links_referencia: ["../dominio/mesa/equipamento-mesa.md", "../dominio/mesa/recursos-agrupamento.md", "porta-mesa.md", "../../referencias/soundcraft-ui-biblioteca-7.0.3.md"]
---
## Situação atual

- Entregas: MESA-CAPACIDADE

# Capacidade da mesa e suporte do adapter

Descreve, por mesa, recurso e operação, o que se conhece sobre a mesa e sobre o adapter. Estados desconhecidos são diferentes de não suportado. A identidade do adapter e firmware vinculados à evidência precisa ser definida.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.capacidade_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/capacidade-mesa.md",
  "campos": [
    {
      "nome": "mesa",
      "tipo": "referencia a modelo.equipamento_mesa",
      "restricoes": "obrigatoria na consulta proposta; identifica equipamento concreto; formato persistente pendente"
    },
    {
      "nome": "recurso",
      "tipo": "identificador de recurso tipado",
      "restricoes": "obrigatorio na consulta proposta; identifica conceito e alvo concreto ou classe de alvo qualificado pela mesa; catalogo pendente"
    },
    {
      "nome": "operacao",
      "tipo": "identificador de operacao tipada",
      "restricoes": "obrigatoria na consulta proposta; identifica variante tipada e direcao de leitura ou escrita; catalogo e identificadores pendentes"
    },
    {
      "nome": "contextoAvaliacao",
      "tipo": "estrutura proposta de identificacao atual",
      "restricoes": "distingue contexto atual das versoes citadas nas evidencias; ausencia de dado necessario nao comprova aplicabilidade",
      "campos": [
        {"nome": "modelo", "tipo": "identificador tipado", "restricoes": "quando identificado com origem verificavel; ausente significa desconhecido"},
        {"nome": "firmware", "tipo": "versao identificada", "restricoes": "quando conhecido com origem verificavel; ausencia nao equivale a versao do manual"},
        {"nome": "adapter", "tipo": "identificador de implementacao", "restricoes": "obrigatorio para avaliar suporte de adapter; nao e nome de modelo de mesa"},
        {"nome": "versaoAdapter", "tipo": "versao identificada", "restricoes": "obrigatoria para atribuir suporte a versao concreta; desconhecida impede essa atribuicao"},
        {"nome": "configuracaoRelevante", "tipo": "referencias tipadas ou estado observado", "restricoes": "quando aplicavel e conhecido; configuracao necessaria desconhecida impede escrita dependente dela"},
        {"nome": "geracao", "tipo": "identificador opaco local", "restricoes": "quando a avaliacao depender da conexao; nao implica mudanca de firmware"}
      ]
    },
    {
      "nome": "suporteMesa",
      "tipo": "texto",
      "restricoes": "obrigatorio no resultado; valores propostos suportado, nao_suportado, desconhecido; evidencia e escopo por versao devem acompanhar declaracao"
    },
    {
      "nome": "suporteAdapter",
      "tipo": "texto",
      "restricoes": "obrigatorio no resultado; valores propostos suportado, nao_suportado, desconhecido; avaliado por implementacao e versao do adapter para a operacao"
    },
    {
      "nome": "restricoes",
      "tipo": "estrutura proposta de restricoes por variante",
      "restricoes": "condicoes e parametros quando conhecidos; desconhecido nao significa sem limite; formato executavel e validacao pendentes",
      "campos": [
        {"nome": "condicoes", "tipo": "lista de condicoes tipadas", "restricoes": "quando conhecidas; descreve elegibilidade de alvo, modo ou configuracao; catalogo e avaliacao pendentes"},
        {"nome": "parametros", "tipo": "lista de restricoes por parametro", "restricoes": "quando conhecidas; somente parametros da operacao identificada; nao inventar limites", "campos": [
          {"nome": "parametro", "tipo": "identificador tipado", "restricoes": "obrigatorio no item; pertence a variante consultada"},
          {"nome": "unidade", "tipo": "identificador tipado", "restricoes": "quando aplicavel e conhecida; nunca presumir unidade a partir de numero"},
          {"nome": "minimo", "tipo": "numero finito", "restricoes": "quando conhecido e aplicavel; inclusao do limite precisa ser definida pela variante"},
          {"nome": "maximo", "tipo": "numero finito", "restricoes": "quando conhecido e aplicavel; inclusao do limite precisa ser definida pela variante"},
          {"nome": "resolucao", "tipo": "numero finito positivo", "restricoes": "quando conhecida e aplicavel; nao equivale a tolerancia fisica"},
          {"nome": "valoresEspeciais", "tipo": "lista de identificadores tipados", "restricoes": "quando conhecidos e aplicaveis, por exemplo silencio; catalogo por variante pendente"}
        ]}
      ]
    },
    {
      "nome": "evidencia",
      "tipo": "lista proposta de evidencias ou referencias",
      "restricoes": "pode reunir fontes com escopos ou afirmacoes conflitantes; ausencia nao prova suporte; formato executavel e composicao pendentes",
      "campos": [
        {"nome": "origem", "tipo": "referencia a fonte verificavel", "restricoes": "obrigatoria por evidencia; nao incluir credenciais, endereco privado ou dados pessoais desnecessarios"},
        {"nome": "metodo", "tipo": "identificador tipado", "restricoes": "obrigatorio por evidencia; distingue manual, codigo, simulacao ou observacao fisica; catalogo fechado pendente"},
        {"nome": "afirmacao", "tipo": "descricao tipada da alegacao", "restricoes": "obrigatoria por evidencia; identifica o que a fonte sustenta sobre operacao e leitura ou escrita; nao extrapolar"},
        {"nome": "escopo", "tipo": "estrutura tipada", "restricoes": "obrigatoria por evidencia; especifica alvos e configuracoes abrangidos ou registra ausencia de informacao"},
        {"nome": "versoes", "tipo": "estrutura tipada", "restricoes": "quando conhecidas na fonte: modelo, firmware, biblioteca ou adapter; nao confundir versao documentada com versao observada"},
        {"nome": "data", "tipo": "data ou instante", "restricoes": "quando conhecido; registrar consulta ou observacao sem inferir validade futura"}
      ]
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Modelo proposto nao implementado; granularidade, comprovacao, cache, identidade e regras executaveis de capacidade pendentes."
}
```

## Campos e significado

| Campo | Significado |
| --- | --- |
| `mesa` | Equipamento ao qual a informação se refere. |
| `recurso` | Conceito ao qual a operação se aplica, como grupo de mute. |
| `operacao` | Ação específica, como consultar membros ou ativar; suporte a uma não implica suporte à outra. |
| `contextoAvaliacao` | Identificação atual e configuração relevante, com origem verificável quando conhecida; não substitui as fontes que fundamentam a capacidade. |
| `suporteMesa` | Conhecimento sobre capacidade da mesa para a operação. |
| `suporteAdapter` | Conhecimento sobre suporte do adapter àquela operação. |
| `restricoes` | Limites e parâmetros conhecidos; não inferir valores ausentes. |
| `evidencia` | Origem e escopo do conhecimento, incluindo versão quando conhecida. |

## Regra de uso

O modelo permite informar, por exemplo, que uma mesa possui Automix mas que o adapter ainda não sabe operá-lo. Documentação do fabricante é evidência da capacidade descrita, não comprova o firmware instalado ou implementação do adapter. Nenhum valor foi cadastrado para a mesa do usuário nesta proposta.

Antes de uma execução, o sistema deve verificar separadamente capacidade comprovada da operação, conexão e estado, autorização da pessoa, parâmetros, revisões e confirmação aplicável. Capacidade não concede permissão. O resultado precisa distinguir operação enviada de estado observado; falhas ou estado desconhecido não podem ser convertidos em sucesso. Consulta e escrita podem ter suportes diferentes. Como combinar evidências, resolver conflitos, versionar capacidades e invalidar cache após mudanças permanece em aberto.

### Aplicação à porta de mesa

Uma consulta de capacidade proposta recebe mesa, alvo ou classe de alvo aplicável e variante de operação, incluindo se é leitura ou escrita. A resposta apresenta suporte da mesa e do adapter separadamente, restrições e referências às evidências disponíveis. `suportado` exige base para o escopo concreto e não se deduz da existência de um campo no estado ou da documentação de outro firmware; `nao_suportado` exige evidência negativa aplicável; sem evidência suficiente usar `desconhecido`. A situação de leitura não determina a de escrita. Enquanto não houver critérios executáveis de suficiência de evidência, não afirmar que um recurso está liberado.

O contrato deste documento é a referência conceitual única para o campo `capacidade` da porta: seu `recurso` reúne o conceito e o alvo ou classe de alvo; sua `operacao` identifica a variante e a direção de leitura ou escrita. Consultar uma classe não comprova que todo alvo individual atende às condições. Para reutilizar uma avaliação é necessário comparar a instância da mesa, o alvo e a operação, além do modelo, firmware, adapter, versão e configuração relevantes quando conhecidos. O formato dessa chave e os critérios de equivalência ainda precisam ser definidos.

`contextoAvaliacao` descreve os dados identificados no momento da avaliação; `evidencia.versoes` descreve o alcance da fonte. A presença de uma versão apenas na fonte não preenche o contexto atual. A representação de origem e atualidade de cada dado identificado ainda deve ser formalizada, e um dado necessário sem origem ou validade suficiente continua desconhecido. Somente sinalizar `suportado` quando houver base aplicável ao contexto; se a identidade ou versão indispensável não puder ser avaliada, manter o suporte correspondente `desconhecido`.

Uma evidência pode descrever um modelo ou uma versão de biblioteca sem provar o firmware da instância conectada ou uma operação física. A [pesquisa sobre a biblioteca instalada e testes anteriores](../../referencias/soundcraft-ui-biblioteca-7.0.3.md) é fonte de evidências com esses limites, não um cadastro de capacidades liberadas. Registrar separadamente o que a fonte afirma e o contexto atual verificado; versão não observada permanece desconhecida. Quando uma condição indispensável de aplicabilidade estiver desconhecida ou houver evidências relevantes conflitantes sem regra de resolução, não usá-las para liberar a escrita. Não há precedência geral ou prazo de validade definido nesta proposta.

O campo `evidencia`, anteriormente descrito como uma referência singular neste contrato proposto, passa a admitir uma lista para preservar fontes distintas e eventuais conflitos. Cada item identifica sua fonte e escopo próprios; a lista vazia não comprova ausência de suporte. Uma observação física pontual não equivale a teste de todos os valores, e um teste simulado não comprova o firmware instalado. O formato executável do item, o catálogo de métodos e a política que decide suficiência e precedência continuam pendentes. Evitar segredos e dados pessoais desnecessários nas referências e resultados.

Suporte pode depender de alvo, modo ou configuração: o estado `suportado` refere-se somente ao escopo e às condições avaliadas. Antes de implementar, tipar para cada variante as restrições aplicáveis, inclusive unidade, faixa, resolução, valores especiais e conversão quando relevantes. Uma restrição ausente não é autorização para qualquer valor; não presumir que todas as mesas possuam a mesma escala ou os mesmos controles.

Os campos embutidos em `restricoes` são uma proposta comum para descrever o que foi efetivamente conhecido, não uma lista de faixas válidas de alguma mesa. Um parâmetro pode não ser numérico ou não usar algum desses campos; a variante deve indicar quais informações são aplicáveis e indispensáveis, incluindo se extremos são inclusivos e como converter ou arredondar. `minimo` e `maximo` ausentes não indicam intervalo aberto ou ausência de limite. Lista de condições vazia não prova ausência de condições se a avaliação estiver incompleta. Valores especiais são identificadores explícitos, não números não finitos em JSON. Enquanto qualquer condição ou limite indispensável estiver desconhecido, a operação correspondente não é liberada.

Para escrita, a capacidade sozinha não concede acesso: o executor e o caso de uso ainda verificam identidade, ACL, confirmação, alvo, estado, concorrência, unidade e limites antes de chamar a porta. Limite ausente é desconhecido, não ilimitado; suporte desconhecido ou restrição necessária desconhecida impede a variante cujo efeito depende deles. Preservar origem, data e versões conhecidas da evidência; não substituir dados ausentes por modelo, firmware ou valor suposto. Um documento do fabricante, uma declaração de método, um teste simulado e uma observação física têm escopos diferentes e não são intercambiáveis.

Quando modelo, firmware, adapter ou configuração capaz de mudar o recurso for alterado, a avaliação anterior deve ser invalidada ou reavaliada antes de nova escrita. A duração do cache, a composição de evidências conflitantes e a definição de suficiente para cada operação ainda dependem de contrato e testes: até então, a implementação não pode converter dado sem atualidade conhecida em suporte atual. A geração de conexão pode impor revalidação quando necessária, mas reconectar não comprova automaticamente que o modelo ou firmware mudou.

A lista é conceitual, não afirma entidade persistente independente; catálogo de recursos, estrutura de restrições, critérios de evidência e versão do adapter exigem especificação executável e testes.

### Geração de evidência para o primeiro T5

O [comissionamento do piloto](../aplicacao/piloto-voz-retorno.md#comissionamento-de-nível-de-envio-no-t5) produz uma observação pontual para um envio e firmware identificados. A autorização supervisionada e o limite do teste ficam na sessão de comissionamento. O resultado é evidência a revisar antes de compor uma fonte de capacidade. Consultas de capacidade e controle regular mantêm a regra de recusa sem declaração verificada.

## Consulta estrutural experimental

Esta fatia define somente como localizar uma declaração fornecida em memória. A consulta contém `mesa` como referência fechada `{tipo,id,escopo}`, `recurso` como texto opaco não vazio, `operacao` como `{id,direcao}` com `direcao` literalmente `leitura` ou `escrita`, e `contextoAvaliacao` como objeto JSON plano. `id` da operação é opaco: não há catálogo canônico nesta fatia. Direções e IDs diferentes são chaves diferentes; suporte de leitura não implica suporte de escrita.

Cada registro fornecido tem esses quatro campos de chave mais `suporteMesa`, `suporteAdapter`, `restricoes` e `evidencia`. Os dois estados de suporte devem ser um de `suportado`, `nao_suportado` ou `desconhecido`. Restrições devem ser objeto JSON e evidências uma lista JSON; seu conteúdo é preservado, sem avaliação. Valores não JSON, campos extras/ausentes e estruturas malformadas invalidam a consulta inteira para que uma entrada ignorada não esconda ambiguidade.

`resolverCapacidadeMesa({capacidades, mesa, recurso, operacao, contextoAvaliacao})` retorna `invalida`, `ausente`, `ambigua` ou `encontrada`. A correspondência exige igualdade estrutural exata de todos os componentes da chave; não aplica fallback de modelo/firmware, não trata contexto parcial como coringa e não consolida evidências. Nenhuma correspondência é `ausente`, não `nao_suportado`; duas ou mais correspondências são `ambigua`, inclusive registros idênticos. Uma correspondência única devolve a declaração separada de suporte da mesa e do adapter, restrições e evidências, sem alterar os dados.

O estado `encontrada` significa apenas que houve uma declaração local estruturalmente válida e única. Não significa que a declaração seja verdadeira, atual, aplicável, suficientemente evidenciada, nem que a operação esteja liberada. Esta consulta não interpreta `restricoes`, não autoriza, não lê nem escreve na mesa e não determina se uma direção precisa de limites específicos. Escrita permanece bloqueada por verificações do executor e do caso de uso; os critérios de atualidade, proveniência, suficiência de evidência, equivalência de contexto, limites executáveis e liberação continuam pendentes.

### Avaliação restrita da declaração resolvida

`avaliarCapacidadeMesa(resolucao, { verificarEvidencias })` recebe o resultado da consulta estrutural anterior. Não substitui nem repete a resolução: qualquer estado diferente de `encontrada` retorna `{estado:"bloqueada", motivo:<estado>}`. Para uma capacidade encontrada, valida estrutura fechada dos campos de suporte e das evidências. O suporte de mesa e o suporte do adapter são avaliados separadamente; qualquer `nao_suportado` produz `negada` com os motivos correspondentes; se algum for `desconhecido`, o estado é `desconhecida`. Nenhum estado é inferido pela ausência de registro.

Uma capacidade só pode ser classificada como `candidata` quando ambos os campos de suporte são literalmente `suportado`, há pelo menos uma evidência estruturalmente preenchida, e a função síncrona injetada `verificarEvidencias(evidencias, capacidade)` retorna literalmente `true`. Sem verificador, evidência ausente ou retorno diferente de `true`, o estado é `desconhecida`; verificador que lança também retorna desconhecida. Para esta fatia, cada item de evidência deve ser objeto JSON com `origem`, `metodo`, `afirmacao` como textos não vazios e `escopo` como objeto; `versoes` e `data` são opcionais e, se presentes, devem ser objetos e texto não vazio, respectivamente. Campos adicionais ou inválidos invalidam a avaliação. Este recorte só valida a forma mínima; não confirma autenticidade, escopo material ou veracidade das evidências.

Sem callback, com evidência vazia, callback que retorna valor diferente de `true` ou callback que lança, a avaliação retorna `desconhecida`. A função é determinística/pura somente quando o verificador injetado também for síncrono, determinístico e sem efeitos colaterais. O estado `candidata` significa apenas que declarações suportadas e verificadas por essa dependência passaram por este filtro local; não prova suporte físico real, atualidade, unidade, faixa, limites ou compatibilidade, não autoriza leitura/escrita e não deve liberar produção. Restrições são preservadas mas não interpretadas; limites ou unidades ausentes continuam desconhecidos.
