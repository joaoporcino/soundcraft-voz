---
nome: "Verificação de aderência por mudança"
resumo: "Relaciona critérios de aceite, código e cenários de teste e permite revisão consultiva com Jev em loopback."
status: "em_construcao"
ultima_alteracao: "2026-12-16"
links_referencia: ["../../estado/README.md", "../interfaces/indice.md", "../integracoes/adapters/jev.md"]
---

## Situação atual

- Entregas: INFRA-ADERENCIA, INFRA-CI, INFRA-ESTADO, INFRA-FRONTEIRAS

# Verificação de aderência por mudança

## Problema e objetivo

Relacionar os critérios alterados às implementações e aos testes e identificar código alterado cuja entrega ainda carece de vínculo com o contrato. O texto do critério permanece na especificação. O estado guarda as referências e as evidências já registradas.

## Dependências entre camadas

`npm run arquitetura:check` usa o ESLint para validar as dependências de `src/` conforme [regras-fronteiras.js](../../../scripts/regras-fronteiras.js). Verifica imports, reexportações e imports dinâmicos, e recusa caminho não literal em qualquer camada. As mesmas regras rodam em `npm run lint` no CI.

| Origem | Pode importar | Recusa também |
| --- | --- | --- |
| `src/dominio/` | domínio | módulos nativos e pacotes; globais como `process` e `fetch` |
| `src/aplicacao/casos-de-uso/` | domínio e casos de uso | módulos nativos e pacotes; globais como `process` e `fetch` |
| `src/harness/` | harness, domínio e módulos `node:` | pacotes |
| `src/integracoes/` | domínio, integrações, módulos nativos e pacotes | aplicação, harness e interfaces |
| composição (`src/aplicacao/composicao-*.js`) | qualquer camada exceto interfaces | |
| demais `src/aplicacao/` | domínio, casos de uso, aplicação, harness e módulos nativos | integrações, interfaces e pacotes |
| `src/interfaces/` | qualquer camada | |

Os módulos de aplicação listados em `NAO_CLASSIFICADOS` seguem a regra da composição até serem organizados. Um teste falha quando um módulo da lista não existe mais ou já não importa integrações, para que seja retirado. A lista só cresce por edição explícita do arquivo de regras, visível na revisão. `npm run arquitetura:check` informa quantos módulos restam.

Os adapters de escrita na mesa ficam em `ESCRITA_MESA`. Só um adapter dessa lista ou um módulo de composição pode importá-los; os demais recebem a recusa `adapter de escrita na mesa`. Um teste procura em `src/` as chamadas de escrita da biblioteca Soundcraft (`setFaderLevel`, `setMute`, `mute()`, `unmute()` e similares, e quadros `3:::SETD`/`3:::SETS`). O teste falha quando um arquivo com essas chamadas falta na lista ou quando um item da lista não tem mais nenhuma.

Em todas as camadas, um caminho relativo que sai de `src/` é recusado. As exceções ficam em `scripts/regras-fronteiras.js`, cada uma com arquivo de origem, caminho importado exatamente como escrito e motivo. A exceção libera só esse import. Um teste falha quando o import de uma exceção não existe mais no arquivo. A mensagem do lint informa a camada, o destino e a regra violada. [Arquitetura](../../arquitetura.md#verificação-executável-das-fronteiras)

## Comportamento e integrações

`npm run aderencia:check -- [--base REV | --ci] [--todos] [--jev-local PORTA] [--json]` executa [verificar-aderencia.js](../../../scripts/verificar-aderencia.js). No modo local, usa o commit de `--base` ou `HEAD` e reúne alterações no índice, na árvore de trabalho e arquivos novos não ignorados. Cada caminho entra uma vez. A lista inclui ambos os caminhos de renomeações e o caminho anterior de exclusões. Os testes usam a árvore de trabalho. `--todos` seleciona todos os critérios registrados e preserva a base escolhida para detectar arquivos alterados. `--help` mostra as opções sem executar Git, testes ou rede.

### Revisões por evento no CI

O [workflow](../../../.github/workflows/ci.yml) usa checkout com histórico completo no job Node e chama `npm run qualidade -- --ci`. A qualidade executa seu fluxo habitual e encaminha `--ci` apenas à execução única de aderência com `--todos`. A aderência lê `GITHUB_EVENT_NAME`, `GITHUB_EVENT_PATH`, `GITHUB_REF` e `GITHUB_SHA`, confirma a revisão do checkout e exige uma árvore limpa. Use o modo CI separadamente de `--base` e `--jev-local`.

| Evento | Base | Revisão testada |
| --- | --- | --- |
| Pull request | `pull_request.base.sha` | Commit de merge do GitHub. Seus pais são a base e a ponta do PR, nessa ordem |
| Push em referência existente | Commit de `before` | Commit de `after`, confirmado contra o checkout |
| Criação de branch ou tag | Ancestral comum único com a branch padrão do repositório | Commit de `after`. Na criação da branch padrão com um commit raiz, inclui toda a árvore |
| Exclusão de referência | Fora do escopo de validação | Jobs ignorados |

O relatório identifica as revisões usadas, a ponta do PR e, quando consultado, o commit da branch padrão. Commits referenciados por tags anotadas são resolvidos antes do diff. Um objeto ausente ou checkout raso pode acionar busca em `origin`. Históricos ainda incompletos, revisões inconsistentes e ancestrais comuns ausentes ou ambíguos resultam em erro operacional.

As entregas que optam pela checagem têm `rastreabilidade` em `docs/estado/estado.json`. Cada critério possui `id`, `secao` (`caminho.md#ancora`), `codigo` (lista de caminhos) e `testes` (lista de `{arquivo, cenario}`). O cenário é o nome exato de um teste `node:test`. O formato e as referências de arquivos são verificados por `estado:check`.

O script seleciona critérios cuja seção, código ou arquivo de teste foi afetado, ou todos os critérios registrados quando o arquivo de estado muda. Verifica a existência da seção e do código vinculado e executa os cenários nomeados. Cenário ausente, pulado, marcado como pendente ou que falha deixa evidência insuficiente. No sentido inverso, código alterado de uma entrega com rastreabilidade que não aparece em nenhum critério dessa entrega é reportado como `sem_rastro`. Código de outras entregas permanece fora da checagem desta fatia.

Código de saída 0 indica checagem local sem pendências, 1 indica lacuna de evidência ou código sem vínculo e 2 indica erro de uso ou operação. Por padrão, apresentar texto legível. Para receber somente o relatório JSON em `stdout`, use `npm run --silent aderencia:check -- --json`.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.relatorio_aderencia",
  "estado": "proposto",
  "fonte": "scripts/verificar-aderencia.js",
  "campos": [
    { "nome": "formato", "tipo": "texto", "restricoes": "Obrigatório. Valor soundcraft.aderencia.v1." },
    { "nome": "base", "tipo": "texto ou nulo", "restricoes": "Obrigatório. SHA do commit Git usado para a comparação. Nulo apenas para a comparação inicial do CI com a árvore vazia." },
    { "nome": "arquivos_alterados", "tipo": "lista de textos", "restricoes": "Obrigatória. Caminhos distintos da comparação, relativos à raiz." },
    { "nome": "ci", "tipo": "objeto", "restricoes": "Presente no modo CI.", "campos": [
      { "nome": "evento", "tipo": "enum", "restricoes": "Obrigatório. pull_request ou push." },
      { "nome": "testada", "tipo": "texto", "restricoes": "Obrigatório. SHA do commit testado." },
      { "nome": "ponta_pr", "tipo": "texto", "restricoes": "SHA da ponta da pull request, presente nesse evento." },
      { "nome": "padrao", "tipo": "texto", "restricoes": "SHA da branch padrão consultada na criação de referência, quando aplicável." }
    ] },
    { "nome": "estado", "tipo": "enum", "restricoes": "Obrigatório. ok ou pendencias, segundo as checagens locais." },
    { "nome": "criterios", "tipo": "lista de objetos", "restricoes": "Obrigatória. Critérios afetados, na ordem do estado do projeto.", "campos": [
      { "nome": "entrega", "tipo": "texto", "restricoes": "Obrigatório. ID da entrega no estado." },
      { "nome": "id", "tipo": "texto", "restricoes": "Obrigatório. ID do critério na entrega." },
      { "nome": "secao", "tipo": "texto", "restricoes": "Obrigatório. Caminho relativo e âncora da seção Markdown." },
      { "nome": "codigo", "tipo": "lista de textos", "restricoes": "Obrigatória. Caminhos de código vinculados ao critério." },
      { "nome": "testes", "tipo": "lista de objetos", "restricoes": "Obrigatória. Cada teste informa arquivo, cenario e estado: passou, falhou ou ausente." },
      { "nome": "estado", "tipo": "enum", "restricoes": "Obrigatório. verificado quando seção e código foram localizados e todos os cenários passaram; evidencia_insuficiente nos demais casos." },
      { "nome": "revisao_jev", "tipo": "enum", "restricoes": "Presente quando solicitada. aderente, divergente, evidencia_insuficiente ou indisponivel." },
      { "nome": "evidencia_jev", "tipo": "objeto", "restricoes": "Presente em parecer aderente ou divergente. Contém arquivo vinculado e tipo do trecho apresentado, diff ou fonte." }
    ] },
    { "nome": "sem_rastro", "tipo": "lista de objetos", "restricoes": "Obrigatória. Entradas com entrega e arquivo para código alterado sem vínculo de critério." }
  ]
}
```

## Revisão consultiva

`--jev-local PORTA` usa o transporte Choice existente para um simulador em `http://127.0.0.1:PORTA/v1/systemone`, sem credencial, redirecionamento ou chamada externa. Para cada critério selecionado, envia sua referência e seção, os diffs dos arquivos vinculados ou o fonte atual quando não houver diff, e os resultados dos cenários. O parecer escolhe `aderente`, `divergente` ou `evidencia_insuficiente`. Um parecer aderente ou divergente exige a seleção de um dos trechos fornecidos. O relatório registra a referência do critério e o arquivo escolhido. Quando faltarem evidências locais, o parecer fica `evidencia_insuficiente` sem chamada. Falha de transporte, resposta incompatível ou contexto acima de 65.536 bytes retorna `indisponivel`. O parecer é consultivo e não altera o código de saída das checagens locais.

## Critérios de aceite

- Demonstrar em repositórios de teste as três situações da fachada. Um catálogo próprio contradiz o critério, um registro compartilhado tem teste comprobatório e um registro sem cenário executado fica sem evidência. O simulador oferece respostas rotuladas para conferir o transporte e o tratamento do parecer.
- Detectar código alterado sem vínculo e cenário inexistente. Uma checagem bem-sucedida registra quais testes rodaram. Falha de chamada local não altera o resultado das checagens locais.
- Em checkout limpo, detectar arquivos já commitados num push de vários commits e no merge de uma pull request. Exercitar criação de referência, commit raiz, renomeação, exclusão, histórico indisponível e checkout divergente com repositórios temporários.
- Associar ao primeiro critério do projeto o despacho de `nivel_envio` pelo mesmo registro a partir da CLI e do harness.

## Questões abertas

O envio de trechos reais a um provedor externo depende da avaliação com corpus rotulado e da definição e autorização do escopo de dados.
