---
nome: "Estado da implementação: formato"
resumo: "Contrato do arquivo estado.json, fonte única do estado das entregas, marcos e pendências do usuário; o plano e as pendências são gerados a partir dele."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["estado.json", "../plano-de-execucao.md", "../suas-pendencias.md", "../../AGENTS.md"]
---
# Estado da implementação: formato

[`estado.json`](estado.json) é a **única fonte** do estado da reconstrução. [`plano-de-execucao.md`](../plano-de-execucao.md), [`entregas.md`](entregas.md) e [`suas-pendencias.md`](../suas-pendencias.md) são gerados por `npm run estado` e não devem ser editados à mão. Os comandos `npm run estado` e `npm run estado:check` executam [estado.js](../../scripts/estado.js). O modo de checagem valida o arquivo contra o repositório, compara as vistas sem reescrevê-las e também roda no CI.

Especificações descrevem **contrato e comportamento**; não repetem estado nem evidências. Histórico de rodadas fica no Git (mensagens de commit) e em [`docs/historico/`](../historico/).

## EAP de implementação por documento

`npm run estado` usa [eap-documentacao.js](../../scripts/eap-documentacao.js) para atualizar a [EAP no guia da documentação](../README.md#eap-de-implementação-por-documento). `estado:check` confere o bloco gerado entre os marcadores e o restante do guia continua editável.

A EAP organiza os arquivos Markdown e PDF de `docs/` por pasta. Cada documento usa os vínculos explícitos em `entregas[].spec`. O percentual divide o número de entregas em `simulado` ou acima pelo total de entregas vinculadas, excluindo as descartadas. Um documento sem vínculo ativo aparece como **Sem entrega vinculada**. As pastas usam a união dos IDs de seus descendentes para que cada entrega conte uma única vez no subtotal. O indicador mede o progresso das entregas vinculadas ao documento.

A contagem de critérios declarados usa a seção em `rastreabilidade[].secao`, na entrega ativa à qual o critério pertence. A chave é o par de ID da entrega e ID do critério. Cada pasta conta os critérios distintos de seus documentos e subpastas. A contagem oferece visibilidade sobre a cobertura declarada e não mede execução ou aceite.

## Escala de evidência (`nivel`)

Cada entrega registra o nível mais alto **comprovado**. O nível já diz o que não foi validado; não repetir esses avisos em texto.

| Nível | Significa | Exige |
| --- | --- | --- |
| `proposto` | Ideia ou objetivo registrado, sem contrato fechado. | — |
| `contrato` | Especificação suficiente para implementar e testar. | `spec` não vazio |
| `simulado` | Código com testes automatizados usando dependências simuladas. | `codigo` e `testes` não vazios |
| `ci` | Igual a `simulado`, aprovado no CI em Windows e Linux. | evidência `ci` com `ref` de execução do GitHub Actions |
| `fisico` | Exercitado com equipamento ou provedor real, de forma autorizada. | evidência `ci` e evidência `fisico` |
| `liberado` | Entrega utilizável no escopo descrito, com as proteções aplicáveis. | CI, `andamento: concluido`, revisão de aderência registrada e evidência física ou dispensa justificada conforme abaixo |

Para `liberado`, a evidência física é exigida por padrão. Ela pode ser dispensada somente quando a entrega não depende de equipamento nem de serviço externo real: `dispensa_validacao_real` registra a justificativa específica. A área, o nome da entrega ou a ausência de testes não autorizam dispensa automática. O nível `fisico` sempre exige evidência física, inclusive quando existir uma justificativa de dispensa. A dispensa não é apropriada para controles da mesa, captura real ou provedores externos.

Antes de marcar uma entrega como `liberado`, registrar em `revisao_aderencia` como foram confrontados o contrato, o código, os testes e as evidências para o escopo liberado, incluindo limitações aplicáveis. O verificador exige uma justificativa textual; ele não consegue verificar se essa revisão ocorreu ou se testes e fontes comprovam a alegação. Uma pessoa responsável deve conferir o conteúdo e a correspondência com o commit e a execução de CI.

### Conferência de nova evidência de CI

Registre a evidência após a conclusão da execução. Em nova evidência de tipo `ci`, informe o permalink da execução em `ref` e o SHA completo do checkout testado em `revisao`. Evidências anteriores sem `revisao` ficam no histórico e não comprovam alterações posteriores. `estado:check` confere a forma dos campos e segue sem consulta à rede.

`node scripts/verificar-evidencia-ci.js CANDIDATO.json CONSULTA.json` confere uma evidência candidata separadamente. O candidato declara `ref`, `repositorio` esperado em formato dono/repositório, `revisao` e `jobs`, lista não vazia de nomes obrigatórios distintos. Use o repositório que executa o workflow, inclusive quando a evidência vem de um fork. Para `joaoporcino/soundcraft-voz`, o comando exige também os quatro jobs da [matriz do projeto](../../.github/workflows/ci.yml), de Node e Python em Windows e Ubuntu. Os nomes são os exibidos na tentativa do workflow.

A consulta normalizada vem da execução e dos jobs da mesma tentativa no GitHub Actions. Ela contém `execucao` com `id`, `repositorio`, `evento` (`push` ou `pull_request`), `tentativa`, `head_sha`, `status` e `conclusion`. Cada item de `jobs` inclui `nome`, `execucao` (ID), `tentativa`, `status` e `conclusion`. Em push, o verificador usa `head_sha`. Em PR, exige também `checkout` com `execucao`, `tentativa`, `revisao` do merge efetivamente testado e `ponta_pr` igual ao `head_sha`. O SHA do merge precisa ser distinto da ponta. Extraia a revisão testada do log de aderência da tentativa, conforme [S1](../especificacoes/infra/aderencia.md#revisões-por-evento-no-ci).

A saída JSON indica `verificada` (0) somente quando o repositório, a execução, a revisão e os jobs obrigatórios conferem, com execução e jobs concluídos com sucesso. Divergência ou evidência insuficiente retorna `recusada` (1). Consulta indisponível, dados ilegíveis ou formato inválido retornam `indisponivel` (2). O comando é local, usa a consulta fornecida como dado e não escreve no estado. A revisão humana confere a procedência da consulta e a pertinência do cenário antes do registro.

## Andamento (`andamento`)

`proximo`, `em_andamento`, `bloqueado`, `pausado`, `concluido`, `descartado`.

- No máximo `limite_em_andamento` entregas simultâneas em `em_andamento`.
- `bloqueado` exige `bloqueio` (causa concreta) e, se depender do usuário, `pendencias_usuario`.
- Entregas em `simulado`, `ci` ou `fisico` ainda não concluídas exigem `criterio_promocao`: o que falta, de forma verificável, para subir de nível ou ser descartada. Componente experimental sem critério de promoção não é aceito.

## Estrutura

```json
{
  "formato": "soundcraft.estado.v1",
  "atualizado_em": "AAAA-MM-DD",
  "limite_em_andamento": 3,
  "marcos": [
    {
      "id": "M1",
      "titulo": "texto curto",
      "objetivo": "resultado utilizável que o marco entrega",
      "criterio_saida": [
        {"id": "LEITURA", "descricao": "critério verificável", "exige": ["ci"], "aceite": ["CI-LEITURA"]}
      ],
      "andamento": "proximo | em_andamento | concluido",
      "entregas": ["ID-ENTREGA"]
    }
  ],
  "entregas": [
    {
      "id": "MESA-FADER-ENVIO",
      "titulo": "texto curto",
      "area": "mesa | acesso | cadastros | persistencia | harness | voz | interfaces | instalacao | infra",
      "nivel": "proposto | contrato | simulado | ci | fisico | liberado",
      "andamento": "proximo | em_andamento | bloqueado | pausado | concluido | descartado",
      "depende_de": ["OUTRO-ID"],
      "spec": ["docs/especificacoes/..."],
      "codigo": ["src/..."],
      "testes": ["test/..."],
      "rastreabilidade": [
        { "id": "CRITERIO-X", "secao": "docs/especificacoes/...md#criterio", "codigo": ["src/..."], "testes": [{ "arquivo": "test/...", "cenario": "nome exato do teste" }] }
      ],
      "evidencias": [
        { "id": "CI-LEITURA", "tipo": "ci", "data": "AAAA-MM-DD", "descricao": "cenário aprovado", "ref": "URL da execução", "revisao": "SHA completo testado" }
      ],
      "limitacoes": ["limitação específica desta entrega"],
      "bloqueio": "obrigatório se bloqueado",
      "dispensa_validacao_real": "justificativa específica, somente quando não se aplica equipamento ou serviço externo real",
      "revisao_aderencia": "revisão de contrato, código, testes e evidências do escopo liberado",
      "criterio_promocao": "obrigatório em simulado/ci/fisico não concluídos",
      "proximo_passo": "ação concreta seguinte",
      "pendencias_usuario": ["PU-01"]
    }
  ],
  "pendencias": [
    {
      "id": "PU-01",
      "tipo": "decisao | teste_fisico | acesso | informacao",
      "titulo": "texto curto",
      "descricao": "o que o usuário precisa fazer ou decidir",
      "estado": "aberta | resolvida",
      "resolucao": "obrigatório se resolvida: decisão ou resultado, com data"
    }
  ]
}
```

Campos de lista vazios podem ser omitidos. Caminhos são relativos à raiz do repositório. A ordem de `marcos[].entregas` é a ordem de execução; o marco atual é o primeiro não concluído.

## Planejamento e aceite de marcos

### Destinação das entregas

Toda nova entrega pertence a um marco ou declara em `justificativa_fora_marco` por que é independente. O vínculo a um marco é declarado em `marcos[].entregas`; uma dependência não substitui esse vínculo. A justificativa deve explicar a finalidade ou o motivo da independência, e sua pertinência depende de revisão humana. O verificador rejeita entrega sem marco e sem justificativa, em qualquer andamento. O trabalho em andamento fora do marco atual continua sujeito à regra própria de prioridade, mesmo quando a entrega pertence a outro marco.

Os IDs anteriores à adoção desta regra e já sem marco nem justificativa estão enumerados em `ENTREGAS_SEM_MARCO_LEGADAS` no verificador. São pendências de classificação, não declarações de independência. Não acrescente IDs à lista; ao classificar um desses registros, remova seu ID da lista. Ela não dispensa as demais validações. Metas persistentes de outras conversas não são acessíveis ao verificador e seu vínculo requer conferência própria.

`npm run planejamento` valida o estado e mostra um diagnóstico sem gravar arquivos. O plano separa entregas implementadas (nível ≥ `simulado`), concluídas, liberadas, com rastreabilidade e bloqueadas. Cada coluna conta entregas do marco sem as descartadas. O aceite conta critérios de saída. Nenhum desses indicadores substitui os demais. A tabela do marco atual mostra o próximo passo e as pendências abertas de cada entrega, na ordem planejada.

- Registre cada critério com `id` único no marco e `descricao`. Texto simples continua válido como critério pendente. A lista opcional `exige` especifica os tipos mínimos de evidência do critério segundo o contrato.
- Após revisar o resultado, dê um `id` globalmente único à evidência da entrega e informe os IDs em `aceite`. Ambos os IDs seguem o padrão de entrega. Omitir `aceite` mantém o critério pendente. Um aceite exige referências distintas, de entregas do próprio marco, com os tipos exigidos. Evidência de CI usada no aceite exige o link da execução. Um marco concluído exige aceite de todos os critérios e entregas encerradas. O verificador confere vínculos. Cabe à revisão confirmar cenário, versão, resultado e aplicabilidade.
- Toda entrega ativa precisa de `proximo_passo`. Fora do marco atual, registre em `justificativa_fora_marco` o pedido explícito ou o impedimento que ela resolve. A exceção não aumenta o limite de trabalho.
- Vincule em `pendencias_usuario` cada PU citada em `bloqueio`, `proximo_passo` ou `criterio_promocao`. Mantenha menções históricas nas evidências. Revise as pendências abertas antes de planejar uma validação.

`depende_de` registra pré-requisitos da entrega. Uma integração posterior registra as dependências dela. Por exemplo, a composição do harness depende da porta comum de interpretação e do transporte que ela usa. O transporte também pode ser usado pelo piloto antes dessa composição.

`rastreabilidade` é opcional. Os IDs de critério são únicos na entrega e seguem o mesmo padrão dos IDs de entrega. A seção aponta para uma âncora Markdown de `spec`. Cada critério referencia ao menos um caminho de `codigo` e um cenário de um arquivo em `testes`. Sem `executor`, o cenário usa o nome registrado no `node:test`. Para `executor: "pytest"`, use um arquivo Python em `test/` e o identificador exato coletado após `arquivo::`, com o sufixo da variante parametrizada quando houver. O mesmo par de arquivo e cenário só aparece uma vez por critério e pode sustentar mais de um critério. A [checagem de aderência](../especificacoes/infra/aderencia.md#cenários-por-linguagem) descreve a divisão entre Node e Python.

## Regras verificadas por `estado:check`

- `formato` igual a `soundcraft.estado.v1`; IDs únicos no padrão `MAIÚSCULAS-COM-HÍFEN` (`M` + número para marcos, `PU-` + número para pendências).
- Valores de enumeração válidos; datas `AAAA-MM-DD` válidas.
- Referências existentes: `depende_de`, `marcos[].entregas`, `pendencias_usuario`; sem ciclos em `depende_de`; cada entrega em no máximo um marco; marco `concluido` só com entregas `concluido` ou `descartado`.
- Entrega fora de todos os marcos exige justificativa não vazia, exceto os IDs legados enumerados no verificador antes da adoção da regra.
- Uma dependência no mesmo marco deve aparecer antes da entrega que depende dela. Entre marcos, o pré-requisito pertence ao marco de menor número.
- A relação entre entrega e pendência do usuário vive só em `entregas[].pendencias_usuario`; o "Bloqueia" das pendências é derivado na geração.
- Caminhos relativos à raiz, com `/`, sem `..`, `.` ou barra inicial.
- Caminhos de `spec`, `codigo` e `testes` existem.
- As referências de `rastreabilidade` pertencem à mesma entrega e têm formato válido.
- Exigências de nível, andamento e `criterio_promocao` da tabela acima.
- `liberado` exige `revisao_aderencia` e, por padrão, evidência física; uma justificativa específica de `dispensa_validacao_real` permite liberar sem essa evidência. O conteúdo da justificativa e da revisão exige avaliação humana.
- Todo arquivo `src/**/*.js` consta em `codigo` de alguma entrega (sem código órfão).
- Vistas geradas idênticas ao que `npm run estado` produziria.

Essas verificações são estruturais: não comprovam que o código cumpre o contrato nem que a evidência descrita é verdadeira. A revisão da entrega continua responsável por isso.
