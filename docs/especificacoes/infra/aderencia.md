---
nome: "Verificação de aderência por mudança"
resumo: "Relaciona critérios de aceite, código e cenários de teste e permite revisão consultiva com Jev em loopback."
status: "em_construcao"
ultima_alteracao: "2027-01-01"
links_referencia: ["../../arquitetura.md", "../../estado/README.md", "../interfaces/indice.md", "../integracoes/adapters/jev.md"]
---

## Situação atual

- Entregas: INFRA-ADERENCIA, INFRA-CI, INFRA-ESTADO, INFRA-FRONTEIRAS, ORGANIZACAO-APLICACAO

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
| composição (`src/composicao/`) | qualquer camada exceto interfaces | |
| demais `src/aplicacao/` | domínio, casos de uso, aplicação, harness e módulos nativos | integrações, interfaces e pacotes |
| `src/interfaces/tui/` | o próprio diretório, `ink` e `react` | demais camadas, módulos nativos e outros pacotes; globais como `process` e `fetch` |
| demais `src/interfaces/` | domínio, aplicação, harness, interfaces, módulos nativos e pacotes | integrações; leitura de `SOUNDCRAFT_BANCO`, `SOUNDCRAFT_REGISTRO` e `SOUNDCRAFT_SESSAO_RETORNO` |

`src/composicao/` só é importada por `src/interfaces/` e pela própria pasta. As demais camadas recusam o import.

Os módulos de aplicação listados em `NAO_CLASSIFICADOS` seguem a regra da composição até serem organizados. Um teste falha quando um módulo da lista não existe mais ou já não importa integrações, para que seja retirado. As listas de tolerância só diminuem.

Os adapters de escrita na mesa ficam em `ESCRITA_MESA`. Só um adapter dessa lista ou um módulo de composição pode importá-los. Uma importação fora desse escopo recebe a recusa `adapter de escrita na mesa`. A mesma restrição vale para reexportações.

Em todas as camadas, um caminho relativo que sai de `src/` é recusado. As exceções ficam em `scripts/regras-fronteiras.js`, cada uma com arquivo de origem, caminho importado exatamente como escrito e motivo. A exceção libera só esse import. Um teste falha quando o import de uma exceção não existe mais no arquivo. A mensagem do lint informa a camada, o destino e a regra violada. [Arquitetura](../../arquitetura.md#verificação-executável-das-fronteiras)

### Tolerâncias por revisão

O relatório de aderência compara os caminhos de `NAO_CLASSIFICADOS` e os pares (arquivo, import) de `EXCECOES` usando a mesma base Git do diff. A base é lida como texto e analisada como JavaScript literal. A comparação nunca importa o arquivo de outra revisão. Reordenar ou remover entradas é permitido. Uma inclusão bloqueia a checagem mesmo quando outra entrada sai na mesma revisão. Se a base ainda não tem o arquivo de regras, o relatório indica que falta o ponto de comparação. Sintaxe ou listas inválidas e desaparecimento do arquivo quando presente na base são erros operacionais.

### Inventário de efeitos externos

`npm run arquitetura:check` executa o lint e verifica a correspondência entre `ESCRITA_MESA` e os módulos JavaScript de `src/` com escrita conhecida. A análise usa a árvore sintática. Ela reconhece chamadas de setters Soundcraft por membro ou chave literal, aliases locais resolvíveis, o uso do resolvedor `localizarMetodo` para setters conhecidos e quadros de escrita `3:::SETD`/`3:::SETS` em strings ou templates. Comentários e regex não constituem evidência de escrita. A lista rejeita escrita conhecida fora da classificação e classificação sem escrita conhecida. Acesso dinâmico sem resolução em contexto Soundcraft é diagnóstico para revisão, sem presumir que o acesso escreve na mesa.

O inventário começa pela captura USB. O adapter inicia o interpretador Python selecionado por `pythonCaptura`, executa `scripts/diagnostico-usb.py` como primeiro argumento e transmite os demais parâmetros como argumentos separados, sem shell. A verificação estrutural confere os caminhos do adapter e do script no repositório. Um processo simulado verifica o interpretador e os argumentos efetivamente usados pelo adapter. Caminho indisponível gera falha de captura e encerra a tentativa.

No ajuste de fader simulado, o caso de uso autoriza antes de observar a mesa e reautoriza antes de aplicar a intenção. Isso protege também chamadores diretos. No teste supervisionado de voz, a composição liga as portas concretas. O caso de uso coordena os consentimentos, o vínculo, a carga do transcritor, a captura, a escolha e o ajuste simulado. A pré-carga indisponível encerra a sessão antes de capturar ou consultar o provedor.

## Organização da camada de aplicação

`npm run organizacao:check` aplica as regras da [organização da camada de aplicação](../../arquitetura.md#organização-da-camada-de-aplicação). Roda dentro de `npm run arquitetura:check` e de `npm run qualidade`, também no CI. Os módulos, o grafo entre eles, o limite de profundidade e as listas de soltos e de casos sem documento ficam num único arquivo, [modulos-aplicacao.cjs](../../../scripts/modulos-aplicacao.cjs). Código 0 indica sem violações, 1 indica violação e 2 indica erro de uso ou operação.

### Grafo de módulos e escrita indireta

O dependency-cruiser, com [.dependency-cruiser.cjs](../../../.dependency-cruiser.cjs), analisa imports, reexportações e imports dinâmicos de `src/` e recusa:

- ciclo entre arquivos;
- dependência entre módulos fora do grafo declarado;
- import de um arquivo de módulo que não seja o `index.js`, vindo de fora ou de outro módulo, e import do próprio `index.js`;
- caso de uso importando operações, composição, integrações ou interfaces;
- composição importada por quem não é composição nem interface;
- arquivo de `src/aplicacao/` que alcança adapter de escrita na mesa, direta ou indiretamente.

A regra de ESLint continua responsável pela direção entre camadas.

### Raiz congelada e composição

[verificar-organizacao.cjs](../../../scripts/verificar-organizacao.cjs) aceita em `src/aplicacao/` somente `casos-de-uso/<módulo declarado>/` e `operacoes/`. A lista `SOLTOS` está vazia: um arquivo solto novo é erro, inclusive um `composicao-*.js`, porque a composição mora em `src/composicao/`. Item de `SOLTOS` sem arquivo é erro, para que seja retirado.

Em `src/composicao/`, são erro `export ... from` e a exportação direta de um nome importado ou de um membro dele. Uma função que só repassa a chamada passa pelo script e fica para a revisão.

### Profundidade da cadeia

A cadeia conta os arquivos de caso de uso ligados por import dentro de `casos-de-uso/`. `index.js` e `apoio/` são atravessados sem contar. Mais de 3 é erro. Chamadas por porta injetada não aparecem no grafo e ficam para a revisão.

### Documento por caso de uso

Cada arquivo de caso de uso exige o documento de mesmo caminho relativo em `docs/especificacoes/aplicacao/casos/`, com as seções do [modelo](../aplicacao/casos/MODELO.md) e um link para o código. Documento sem código correspondente é erro. Os casos que ainda não têm documento ficam em `SEM_DOCUMENTO`; um item que já ganhou documento ou deixou de existir precisa sair.

### Linhas de base

`SOLTOS`, `SEM_DOCUMENTO` e [.dependency-cruiser-known-violations.json](../../../.dependency-cruiser-known-violations.json) registram as tolerâncias. Os três estão vazios desde 24/12/2026 e só podem diminuir. O script compara com o ancestral comum entre `origin/main` e `HEAD`, lido como texto e nunca executado, e recusa item acrescentado, mesmo quando outro sai. `--base REV` troca o ponto de comparação; sem a referência, o comando falha com código 2. Uma base sem o arquivo correspondente aceita a linha de base inicial.

Violação corrigida que continua registrada é erro. `npm run organizacao:base` a retira, no modo `shrink-only`, que não acrescenta violações.

Nas operações de nível de envio, a composição injeta a sessão de controle, a leitura da configuração do piloto e o adapter do Jev, de modo que `operacoes/` não alcança integração nem escrita na mesa.

## Comportamento e integrações

`npm run aderencia:check -- [--base REV | --ci] [--todos] [--jev-local PORTA] [--json]` executa [verificar-aderencia.js](../../../scripts/verificar-aderencia.js). No modo local, usa o commit de `--base` ou `HEAD` e reúne alterações no índice, na árvore de trabalho e arquivos novos não ignorados. Cada caminho entra uma vez. A lista inclui ambos os caminhos de renomeações e o caminho anterior de exclusões. Os testes usam a árvore de trabalho. `--todos` seleciona todos os critérios registrados e preserva a base escolhida para detectar arquivos alterados. `--help` mostra as opções sem executar Git, testes ou rede.

### Ordem da qualidade completa

`npm run qualidade` executa, nesta ordem, a checagem rápida, o lint, a organização, a suíte Node e a aderência de todos os critérios. A primeira falha interrompe a sequência e seu código de saída é propagado. A suíte vem antes porque costuma acusar uma falha comum em menos tempo. As duas continuam obrigatórias. A suíte executa também os testes sem vínculo e a convivência dos testes de um arquivo. A aderência confere cada cenário vinculado com o [resultado da suíte](#resultado-da-suíte). Quando a suíte falha, a aderência fica sem executar e sem resumo no CI.

### Resultado da suíte

`npm test -- --saida ARQUIVO` executa [a suíte](../../../scripts/executar-suite.js) e grava os cenários aprovados. `aderencia:check -- --resultado-suite CAMINHO` aproveita essas aprovações em vez de executar o cenário de novo. `npm run qualidade` liga os dois por um arquivo temporário.

- **Mesma árvore:** o resultado leva uma assinatura do commit, das alterações locais, dos arquivos novos não ignorados, do sistema e da versão do Node. Ela é calculada antes e depois da suíte e refeita na aderência. Arquivos ignorados pelo Git, como `node_modules/` e `.env`, ficam fora dela.
- **O que vale como aprovação:** o teste de primeiro nível que passou e cujo nome aparece uma só vez no arquivo, contando os subtestes. Nome repetido, de subteste, pulado, pendente ou não encontrado é executado isolado, com o diagnóstico de sempre.
- **Falha:** uma suíte com falha, erro fora de um teste ou árvore alterada durante a execução não grava resultado e apaga o anterior.
- **Recusa:** com resultado ausente, inválido, de outra árvore, com parte faltando ou sem algum arquivo de `test/`, a aderência local informa o motivo e executa todos os cenários isolados. No CI, a recusa é erro operacional, porque os testes sem vínculo ficariam sem prova.
- **Ambiente:** a suíte e o cenário isolado recebem o mesmo ambiente, sem a chave do Jev e sem as variáveis do verificador.

O relatório marca a referência com `origem: "suite"` e informa `da_suite` e `suite_recusada` na medição. `aderencia:check -- --todos`, sem o resultado, continua executando cada cenário em processo próprio.

Aproveitar o resultado abre mão da prova de que o cenário passa sozinho. O workflow [cenarios-isolados.yml](../../../.github/workflows/cenarios-isolados.yml) a mantém uma vez por dia na `main`, nos dois sistemas, e aceita execução manual. Ele não bloqueia merge. Uma falha nele indica teste que depende de outro e vira correção. O GitHub desativa o agendamento de repositório público após 60 dias sem atividade.

### Suíte em partes no CI

`npm test -- --parte N/TOTAL` executa uma parte. A divisão depende só do tamanho dos arquivos de teste, do maior para o menor, e repete o mesmo resultado na mesma árvore. No CI, três jobs por sistema executam as partes e publicam o resultado por um dia. O job Node do mesmo sistema reúne as três, confere que nenhuma parte nem arquivo de teste ficou de fora e executa as demais verificações com `npm run qualidade -- --ci --resultado-suite PASTA`. Se os runners receberem versões diferentes do Node durante uma troca de imagem, a assinatura diverge e basta executar todos os jobs de novo. Mudar a quantidade de partes exige mudar juntos o workflow e a lista do [verificador de evidências](../../../scripts/verificar-evidencia-ci.js).

### Entradas geradas

Regras de voz que valem para qualquer entrada têm, além dos exemplos, um teste com entradas geradas pelo `fast-check`: [limites de nível, números falados e fila](../../../test/harness/regras-de-voz-geradas.test.js). A falha informa a semente e a menor entrada que a reproduz.

- **Na suíte:** a [semente é fixa](../../../test/fixtures/entradas-geradas.js), com 300 entradas por regra. A mesma árvore testa sempre as mesmas entradas.
- **Na rodada diária:** a semente é o número da execução, em `SOUNDCRAFT_SEMENTE_TESTES`. Para reproduzir uma falha, execute o teste com o mesmo valor.
- **Caso encontrado:** vira também um exemplo fixo no teste da regra.

A conferência fica fora do código testado quando ele captura exceções; dentro dele, a falha seria tratada como recusa. Antes de aceitar um teste desses, quebre a regra de propósito e confirme que ele falha.

### Execução isolada em paralelo

Cada referência Node sem aprovação aproveitada inicia um executor próprio, [executar-cenario.js](../../../scripts/executar-cenario.js), que roda somente o cenário nomeado em um processo de teste. O executor carrega apenas o diagnóstico de cenários.

- **Faixas por arquivo:** as referências do mesmo arquivo formam uma faixa e rodam uma por vez, na ordem dos critérios. Faixas de arquivos diferentes rodam ao mesmo tempo, como na suíte. As faixas com mais referências começam antes.
- **Concorrência:** o padrão é 4. `SOUNDCRAFT_ADERENCIA_CONCORRENCIA` aceita um inteiro de 1 a 8. Outro valor é erro operacional, com código 2, antes de iniciar testes. Com 1, as referências rodam em série na ordem dos critérios. A variável fica fora do ambiente dos cenários.
- **Resultado:** a ordem do relatório, os estados, as lacunas e os códigos de saída independem da concorrência. O parecer do simulador é pedido depois de todos os cenários.
- **Prazo:** cada executor tem 120 segundos. O vencimento encerra o executor e seus descendentes e registra `prazo_excedido`.
- **Interrupção:** SIGINT, SIGTERM, SIGHUP, SIGQUIT no POSIX ou erro do verificador encerram todos os processos iniciados. A falha de um executor encerra os descendentes dele e a rodada continua. No POSIX, cada executor lidera um grupo de processos, encerrado por inteiro. O encerramento forçado do verificador por SIGKILL fica fora dessa garantia no POSIX. No Windows, cada processo Node encerra com ele os filhos diretos não destacados; o que um `cmd.exe` ou outro programa abrir pode sobrar. Um processo que o teste destaque por conta própria fica fora dessa garantia.

### Revisões por evento no CI

O [workflow](../../../.github/workflows/ci.yml) executa a matriz completa por PR e por push na `main`. Uma atualização cancela a execução anterior da mesma PR. As execuções da `main` usam grupos próprios por execução. O GitHub exige a base atualizada e o check agregado antes do merge.

Cada job tem prazo: 30 minutos em cada parte da suíte, 45 no Node, 15 no Python e 5 no agregado. Um teste preso encerra o job como falha, sem ocupar o limite padrão do GitHub.

As Actions usam SHAs completos e permissões de leitura. O checkout desabilita a persistência de credenciais em todos os jobs. O [Dependabot](../../../.github/dependabot.yml) propõe atualizações semanais das Actions por PR. O job Node usa histórico completo. Se faltar um objeto e a busca em origin falhar, a verificação recusa a revisão.

O job Node chama `npm run qualidade -- --ci --resultado-suite PASTA`. A qualidade encaminha `--ci` apenas à execução única de aderência com `--todos`. A aderência lê `GITHUB_EVENT_NAME`, `GITHUB_EVENT_PATH`, `GITHUB_REF` e `GITHUB_SHA`, confirma a revisão do checkout e exige uma árvore limpa. Use o modo CI separadamente de `--base` e `--jev-local`.

| Evento | Base | Revisão testada |
| --- | --- | --- |
| Pull request | `pull_request.base.sha` | Commit de merge do GitHub. Seus pais são a base e a ponta do PR, nessa ordem |
| Push em referência existente | Commit de `before` | Commit de `after`, confirmado contra o checkout |
| Criação de branch ou tag | Ancestral comum único com a branch padrão do repositório | Commit de `after`. Na criação da branch padrão com um commit raiz, inclui toda a árvore |
| Exclusão de referência | Fora do escopo de validação | Jobs ignorados |

O relatório identifica as revisões usadas, a ponta do PR e, quando consultado, o commit da branch padrão. Commits referenciados por tags anotadas são resolvidos antes do diff. Um objeto ausente ou checkout raso pode acionar busca em `origin`. Históricos ainda incompletos, revisões inconsistentes e ancestrais comuns ausentes ou ambíguos resultam em erro operacional.

### Check agregado para merge

`Qualidade obrigatória (Node e Python)` é o resultado do GitHub Actions exigido para merge por PR em `main`. O job aguarda as três matrizes mesmo quando uma dependência falha. Ele consulta todas as páginas de jobs da tentativa atual, com permissão de leitura de Actions. Exige exatamente um job concluído como `success` para cada combinação de Node e Python com Ubuntu e Windows e para cada [parte da suíte](#suíte-em-partes-no-ci). Quando uma parte falha, o job Node do CI é pulado e também é recusado. Job ausente, duplicado, pulado, neutro, cancelado ou com falha impede o sucesso do agregado, assim como consulta indisponível ou inconsistente.

O agregador reutiliza o critério de sucesso do [verificador de evidências](../../../scripts/verificar-evidencia-ci.js). Ao recuperar uma tentativa parcial, use **Re-run all jobs** para produzir todos os resultados na mesma tentativa. As evidências de CI já registradas continuam conferidas pelos quatro jobs de Node e Python. O ruleset de `main` exige PR e vincula o nome do check à integração GitHub Actions.

As entregas que optam pela checagem têm `rastreabilidade` em `docs/estado/estado.json`. Cada critério possui `id`, `secao` (`caminho.md#ancora`), `codigo` (lista de caminhos) e `testes`. A referência padrão `{arquivo, cenario}` usa o nome exato de um teste `node:test`. Uma referência Python acrescenta `executor: "pytest"`. O formato e as referências são verificados por `estado:check`.

O script seleciona critérios cujo arquivo de seção, código ou teste foi afetado, ou cuja definição mudou no estado em relação à base. Outras mudanças no estado, como evidências e textos, não selecionam critérios. Verifica a existência da seção e do código vinculado e executa os cenários nomeados. Cenário ausente, pulado, marcado como pendente ou que falha deixa evidência insuficiente. O critério insuficiente traz em `motivos` a seção, o código ou o cenário que faltou, e a saída legível diz o que corrigir. No sentido inverso, código alterado de uma entrega com a lista `rastreabilidade` declarada que não aparece em nenhum critério dessa entrega é reportado como `sem_rastro`.

### Seleção experimental por impacto

Use `npm run qualidade -- --impacto --base main` durante a edição. A base padrão é HEAD. A qualidade executa as verificações rápidas, lint e organização antes de `aderencia:check -- --impacto`. O modo local aceita `--base REV` e `--json` na aderência e recusa combinação com `--todos`, `--ci`, `--jev-local` e reúso. A execução completa no fechamento e no CI continua obrigatória.

O seletor em `scripts/selecionar-impacto.js` usa as diferenças do inventário por entrega e ID, os arquivos de contrato, código e testes e os consumidores transitivos de JS no grafo do dependency-cruiser. Alterar apenas evidências ou a descrição de uma entrega não dispara seus cenários. O inventário, as referências órfãs, as tolerâncias e a verificação de código sem vínculo continuam globais. Instruções locais em `CLAUDE.md` e `.claude/skills/*/SKILL.md` sem vínculo ficam fora do recorte de cenários.

Mudanças de código em voz, ACL, composição, harness ou integração com a mesa incluem as provas de autorização, destino e parâmetros, revogação, perda de parte do pedido e perda de confirmação sem reenvio. A seleção volta a todos os critérios se faltar uma prova obrigatória, houver remoção de vínculo ou arquivo, mudança de infraestrutura, fixture, Python, caminho sem cobertura ou grafo indisponível. A perda de um único cenário, código ou seção também exige esse retorno, inclusive na troca de nome. O inventário mantém os vínculos anteriores para a revisão. A execução de aderência continua limitada aos cenários registrados. Para testes fora do inventário, use a suíte completa.

O relatório inclui `medicao.impacto` com contagens de critérios e referências, motivo de seleção completa e falhas fora da seleção. No CI o mesmo cálculo é diagnóstico e a execução cobre todos os critérios. O resumo registra a contagem de omissões, sem conteúdo de pedidos, credenciais ou mensagens de asserção. A comparação cobre a aderência Node. A suíte geral e o pytest conservam seus próprios resultados.

Antes de substituir a validação local completa, comparar o tempo até a primeira falha e a duração em Windows e Linux, simular regressões críticas e confirmar que nenhuma falha observada ficou fora da seleção. Manter o modo experimental se houver omissão ou evidência insuficiente.

### Cenários por linguagem

Para `pytest`, `arquivo` é um arquivo `.py` de `test/` e `cenario` é a parte exata do identificador coletado após `arquivo::`. Inclua a classe e o ID parametrizado quando aplicáveis. A referência sem o sufixo parametrizado é ausente quando a coleta contém apenas variantes.

O job Node verifica a seção, os arquivos e os cenários Node. Uma referência Python existente recebe `delegado_python`. O critério também recebe `delegado_python` quando suas checagens locais passaram e há prova Python a verificar. Falha estrutural ou Node continua deixando o critério em `evidencia_insuficiente`. A revisão consultiva só recebe critérios verificados pelo comando.

`npm run qualidade:python` descobre arquivos Python versionados ou novos e não ignorados em `scripts/`, `src/` e `test/`. Ruff verifica esses arquivos. Pytest executa, uma vez, os arquivos de teste em `test/` que seguem `test_*.py` ou `*_test.py`. O comando fixa as opções de execução e usa os plugins embutidos e a configuração dos testes no repositório. Isso preserva a coleta e as marcas de falha esperada quando o ambiente ou `addopts` sugere filtros. Uma referência fora da coleta, duplicada na coleta, pulada, marcada como falha esperada ou que não passou nas fases do pytest impede a prova Python. O relatório `soundcraft.aderencia-python.v1` identifica modo, revisão, arquivos de Ruff e pytest e resultado por identificador referenciado.

`requirements-dev.txt` fixa as dependências de desenvolvimento Python instaladas pelo job: pytest, Ruff e o NumPy usado pelos testes com sinais sintéticos.

No CI, `npm run qualidade:python -- --ci` confirma o checkout limpo e resolve `GITHUB_SHA` para o commit testado. Node e Python executam seus próprios cenários Windows e Linux e identificam a mesma revisão do evento. Cada job Python publica um resumo com o SHA e o resultado. As verificações funcionam de forma independente e sem baixar resultados de outros jobs. No modo local, o relatório identifica o HEAD como base da árvore de trabalho. A confirmação de CI depende do resultado dos jobs da revisão correspondente.

### Diagnóstico de cenários Node

A prova exige exatamente uma ocorrência do cenário. Cenários ausentes, duplicados, pulados ou marcados como pendentes não constituem evidência. O relatório v1 mantém os estados de execução e acrescenta aos cenários Node executados `duracao_ms`, `versao_node` e, em falhas, `primeira_falha` com tipo e, quando disponível, linha reportada pelo runner. A classificação distingue asserção, prazo excedido, cancelamento, ausência, duplicidade, pulo, pendência, erro no cenário e falha do processo. Asserção, interrupção do cenário ou prazo vencido resultam em pendência. Falha no lançamento do executor ou resposta inválida resultam em erro operacional.

O JSON ocupa sozinho o stdout no modo `--json`. O diagnóstico usa arquivo e cenário registrados e metadados permitidos. Mensagens de exceções, valores de asserções, stack e saídas dos processos de teste ficam fora do relatório. A execução verificadora do pytest também oculta tracebacks e a saída capturada em falhas, mantendo o resultado por ID. No CI, a aderência acrescenta ao resumo a revisão testada, a base efetiva, a contagem dos critérios por estado e os tipos de falha observados. O workflow resume também as etapas anteriores à aderência.

### Reutilização de cenários

A rodada informa sistema, versão do Node, revisão, duração total, referências selecionadas, pares distintos de arquivo e cenário, executores iniciados, resultados reutilizados e concorrência. O padrão executa cada referência Node isoladamente, inclusive as repetidas. As provas delegadas ao pytest aparecem nas referências e nos pares, com zero processos Node para essas provas.

`--reutilizar-cenarios` é um modo experimental local. Dentro de uma rodada, ele reaproveita somente aprovações do mesmo par de arquivo e nome. Uma referência reutilizada continua no critério e traz `reutilizado: true`. Uma falha impede o reúso do par durante a rodada. A ordem, o diagnóstico e a seleção de critérios continuam visíveis. `--base` permite selecionar a alteração e repetir o cenário de interesse no modo isolado.

Para medir, capture o relatório da execução padrão e o de `npm run --silent aderencia:check -- --todos --reutilizar-cenarios --json` na mesma árvore, revisão e ambiente. `SOUNDCRAFT_RELATORIO_ADERENCIA` grava o relatório em arquivo quando definido. A medição identifica o conteúdo rastreado e os arquivos novos do inventário. Compare os relatórios com `node scripts/comparar-rodadas-aderencia.js ISOLADA.json OUTRA.json`. A primeira rodada é isolada. A segunda pode ser reutilizada ou outra isolada, para comparar concorrências diferentes ou repetir a mesma. A comparação recusa árvore alterada, revisão ou escopo incompatível, resultado alterado, pendência ou resultado alternante do mesmo par em uma rodada isolada. Entre duas rodadas isoladas, exige também a mesma quantidade de executores iniciados. Duração, concorrência e marca de reúso são desconsideradas na comparação semântica. O CI usa a execução isolada até a comparação no Windows e no Linux e a revisão das instabilidades.

### Inventário comparativo de rastreabilidade

O inventário lê os caminhos e o JSON do estado do commit base como dados do Git. Uma base vazia, ou anterior ao arquivo de estado, tem zero vínculos declarados. JSON ou vínculos inválidos são erro operacional. No CI, os caminhos candidatos vêm da revisão testada. Localmente, vêm dos arquivos presentes na árvore de trabalho que estão no índice ou são novos e não ignorados. Uma remoção permanece no diff, mas sai do inventário candidato.

As classes distinguem fontes JS e Python em `src/` (`fonte`) e `scripts/` (`script`), configurações operacionais (`operacional`), `test/` (`teste`), `test/fixtures/` (`fixture`), `vendor/` (`artefato`) e vistas geradas (`vista`). Configurações operacionais abrangem workflows, hooks, configuração de agentes e Codex, manifestos npm, requisitos Python, ESLint e atributos do Git. Outros caminhos declarados em `codigo` ou apontados como seção de critério entram como `referenciado`. As vistas incluem o README com a EAP gerada. Testes, fixtures, artefatos e vistas ficam fora da exigência diagnóstica de cobertura de código.

O estoque candidato lista cada caminho classificado, a classe e os respectivos vínculos por entrega e ID de critério. Para fontes, scripts, configurações operacionais e demais caminhos declarados em `codigo`, distingue `sem_entrega`, `entrega_sem_criterios` (lista ausente ou vazia) e `sem_criterio` na própria entrega. Uma referência candidata em `spec`, `codigo` ou `testes` cujo caminho está fora dos arquivos inventariáveis ou não resolve para um arquivo dentro do projeto aparece como `referencia_orfa`. O relatório identifica `cenario_sem_execucao_valida` somente para cenários selecionados nesta rodada cujo resultado não passou. Não há execução de cenários na base.

A comparação identifica caminhos e critérios introduzidos, removidos ou alterados. Cada mudança compara os valores anterior e atual. Uma troca de dono ou de ID de critério é visível mesmo com o total de vínculos preservado. Mudanças de critérios incluem seção, caminhos associados e referências a cenários. A mudança isolada no conteúdo de uma seção entra no diff do documento e seleciona seus critérios para execução. Uma renomeação aparece como remoção do caminho antigo e introdução do novo.

As novas lacunas de cobertura entram primeiro em diagnóstico. Candidatos a bloqueio após revisão são código novo sem vínculo, perda de vínculo sem substituição equivalente e mudança crítica sem cenário de recusa ou falha. A criticidade e a pertinência de um cenário dependem da revisão do contrato e das asserções. Uma exclusão com referências corrigidas dispensa cenário novo. Referências órfãs e os bloqueios de aderência existentes continuam impedindo aprovação.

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
    { "nome": "erro_operacional", "tipo": "booleano", "restricoes": "Presente e verdadeiro quando há erro operacional do executor em um cenário. O comando retorna 2." },
    { "nome": "medicao", "tipo": "objeto", "restricoes": "Inclui modo, sistema, versão do Node, SHA do checkout, duração em milissegundos, referências, pares únicos, executores Node iniciados, resultados reutilizados e concorrência usada." },
    { "nome": "criterios", "tipo": "lista de objetos", "restricoes": "Obrigatória. Critérios afetados, na ordem do estado do projeto.", "campos": [
      { "nome": "entrega", "tipo": "texto", "restricoes": "Obrigatório. ID da entrega no estado." },
      { "nome": "id", "tipo": "texto", "restricoes": "Obrigatório. ID do critério na entrega." },
      { "nome": "secao", "tipo": "texto", "restricoes": "Obrigatório. Caminho relativo e âncora da seção Markdown." },
      { "nome": "codigo", "tipo": "lista de textos", "restricoes": "Obrigatória. Caminhos de código vinculados ao critério." },
      { "nome": "testes", "tipo": "lista de objetos", "restricoes": "Obrigatória. Cada teste informa arquivo, cenario, executor quando explicitado e estado: passou, falhou, ausente ou delegado_python. A execução Node acrescenta duracao_ms e versao_node, e falhas informam primeira_falha com tipo e linha quando disponível. Duplicidade também informa ocorrencias. Erro de execução do próprio verificador marca erro_operacional." },
      { "nome": "estado", "tipo": "enum", "restricoes": "Obrigatório. verificado com provas locais completas, delegado_python com checagens Node aprovadas e pytest delegado ou evidencia_insuficiente em caso de falha." },
      { "nome": "revisao_jev", "tipo": "enum", "restricoes": "Presente quando solicitada. aderente, divergente, evidencia_insuficiente ou indisponivel." },
      { "nome": "evidencia_jev", "tipo": "objeto", "restricoes": "Presente em parecer aderente ou divergente. Contém arquivo vinculado e tipo do trecho apresentado, diff ou fonte." }
    ] },
    { "nome": "sem_rastro", "tipo": "lista de objetos", "restricoes": "Obrigatória. Entradas com entrega e arquivo para código alterado sem vínculo de critério em entregas com lista de rastreabilidade declarada." },
    { "nome": "inventario", "tipo": "objeto", "restricoes": "Obrigatório. Estoque candidato e mudanças diagnósticas.", "campos": [
      { "nome": "arquivos", "tipo": "lista de objetos", "restricoes": "Caminhos classificados, com arquivo, classe e vinculos, uma lista de entrega e IDs em criterios." },
      { "nome": "lacunas", "tipo": "lista de objetos", "restricoes": "Cada entrada tem tipo e arquivo. Conforme o tipo, informa entrega, campo da referência órfã ou criterio, cenario e estado da execução." },
      { "nome": "mudancas", "tipo": "objeto", "restricoes": "Listas arquivos e criterios. Cada entrada identifica arquivo ou entrega e id, informa tipo introduzido, removido ou alterado, e os valores antes e depois, nulos quando ausentes." }
    ] },
    { "nome": "tolerancias_fronteiras", "tipo": "objeto", "restricoes": "Informa estado (comparado ou sem_base) e listas introduzidas e removidas com entradas de NAO_CLASSIFICADOS e pares de EXCECOES. Inclusões causam pendência." }
  ]
}
```

## Revisão consultiva

A avaliação local confronta os pareceres de loopback com rótulos fictícios e registra acertos, omissões, falsos alertas e indisponibilidade. Uma asserção pode passar mesmo com catálogo duplicado. O simulador mede o transporte e o contabilizador. Uma avaliação do modelo exige decisões próprias sobre dados, versão, autorização e custo.

`--jev-local PORTA` usa o transporte Choice existente para um simulador em `http://127.0.0.1:PORTA/v1/systemone`, sem credencial, redirecionamento ou chamada externa. Para cada critério selecionado, envia sua referência e seção, os diffs dos arquivos vinculados ou o fonte atual quando não houver diff, e os resultados dos cenários. O parecer escolhe `aderente`, `divergente` ou `evidencia_insuficiente`. Um parecer aderente ou divergente exige a seleção de um dos trechos fornecidos. O relatório registra a referência do critério e o arquivo escolhido. Quando faltarem evidências locais, o parecer fica `evidencia_insuficiente` sem chamada. Falha de transporte, resposta incompatível ou contexto acima de 65.536 bytes retorna `indisponivel`. O parecer é consultivo e não altera o código de saída das checagens locais.

## Critérios de aceite

- Demonstrar em repositórios de teste as três situações da fachada. Um catálogo próprio contradiz o critério, um registro compartilhado tem teste comprobatório e um registro sem cenário executado fica sem evidência. O simulador oferece respostas rotuladas para conferir o transporte e o tratamento do parecer.
- Detectar código alterado sem vínculo e cenário inexistente. Uma checagem bem-sucedida registra quais testes rodaram. Falha de chamada local não altera o resultado das checagens locais.
- Em checkout limpo, detectar arquivos já commitados num push de vários commits e no merge de uma pull request. Exercitar criação de referência, commit raiz, renomeação, exclusão, histórico indisponível e checkout divergente com repositórios temporários.
- Inventariar fontes JS e Python, scripts, testes, fixtures, artefatos e vistas separadamente. Demonstrar remoção do último critério, troca de vínculos com total constante, renomeação com referências corrigidas, referência órfã e alteração isolada de seção. Verificar quais lacunas ficam em diagnóstico e quais causam falha.
- Executar cenários de arquivos diferentes ao mesmo tempo e os do mesmo arquivo um por vez, com o mesmo relatório da execução em série, salvo tempos e concorrência. Conferir cenário ausente, duplicado, pulado, pendente, com asserção, com prazo vencido, com saída do processo e que só passa acompanhado. Conferir que interrupção, prazo e falha do executor encerram os descendentes.
- Recusar reposição de tolerância com tamanho constante e aceitar remoção e reordenação. Conferir parse sem execução da base.
- Exercitar setter direto, chave literal, alias, quadro de protocolo, reexportação e comentário. Verificar `ESCRITA_MESA` nos dois sentidos e distinguir acesso dinâmico.
- Verificar, com portas simuladas, comando de captura USB, falha de caminho, ordem de autorização do fader e recusa de voz antes de capturar.
- Vincular as provas simuladas de leitura, controle, captura e voz na ordem do piloto. Conferir via e alvo, os parâmetros, o resultado e a ausência de efeito nas recusas.
- Conferir identificador Python ausente, duplicado, pulado e parametrizado, além da recusa de checkout divergente no CI. Preservar a execução Node existente.
- Associar ao primeiro critério do projeto o despacho de `nivel_envio` pelo mesmo registro a partir da CLI e do harness.

## Questões abertas

O envio de trechos reais a um provedor externo depende da avaliação com corpus rotulado e da definição e autorização do escopo de dados.
