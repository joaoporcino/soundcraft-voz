---
nome: "Plano de melhorias dos scripts de qualidade"
resumo: "Sequência técnica para conferir mudanças, vínculos, fronteiras, diagnósticos e evidências no CI."
status: "em_construcao"
ultima_alteracao: "2026-12-17"
links_referencia: ["regras-arquitetura-ci.md", "README.md", "../especificacoes/infra/aderencia.md", "../especificacoes/verificacao-documental.md", "../../package.json", "../../.github/workflows/ci.yml"]
---
# Melhorias dos scripts de qualidade

Proposta de [INFRA-GOVERNANCA](entregas.md#infra-governanca). Cada etapa indica as entregas responsáveis pelos arquivos. Abrir mudanças pequenas na ordem abaixo e aplicar a [política de implantação](regras-arquitetura-ci.md#ordem-de-implantação-e-bloqueio). Antes do código, ajustar o contrato correspondente quando mudar a interface, o escopo de falha ou o formato de dados. Manter os resultados das rodadas em [estado.json](estado.json).

## S1 — Revisões e arquivos alterados

**INFRA-CI, INFRA-ADERENCIA e INFRA-ESTADO.** O [contrato de revisões por evento](../especificacoes/infra/aderencia.md#revisões-por-evento-no-ci) define a base e a revisão testada. A escolha de `--todos` amplia a seleção dos critérios. A base do diff continua sendo a do evento ou a informada no modo local.

| Execução | Comparação proposta | Teste de aceitação |
| --- | --- | --- |
| Local | Preservar `HEAD` ou `--base REV` contra a árvore, incluindo índice e novos não ignorados | Arquivos preparados, não preparados e novos entram uma vez |
| PR com checkout padrão | Comparar o SHA da base da PR com o commit de merge efetivamente testado. Registrar também o SHA da ponta da PR | Alteração exclusiva da base não é atribuída à PR. Uma alteração trazida pela PR aparece mesmo em checkout limpo |
| Push de branch existente | Comparar `before` com o SHA testado, inclusive para vários commits | Detectar alteração no primeiro commit mesmo que o último só mude documentação |
| Nova branch | Quando `before` for nulo, resolver o ancestral comum com a branch padrão. No primeiro commit do repositório, inventariar a árvore inteira | Diferenciar criação de branch, início de repositório e histórico incompleto |
| Base esperada ausente | Buscar o histórico necessário e verificar os objetos Git. Se continuar indisponível, registrar erro operacional | Um clone raso ou SHA inválido jamais resulta em “nenhuma mudança” por substituição silenciosa por `HEAD` |

- Disponibilizar histórico suficiente no checkout. Resolver SHAs como argumentos separados, validar que pertencem à comparação esperada e conferir que o checkout corresponde à revisão avaliada. Distinguir exclusão de referência de uma revisão testável.
- Encaminhar a base à única execução completa de aderência dentro de `qualidade`. Exercitar `npm run aderencia:check -- --todos --base REV --json` em [repositórios temporários de teste](../../test/scripts/verificar-aderencia.test.js). Incluir renomeação, exclusão, caminho com espaços e troca de dono.
- Referências operacionais do GitHub — [merge de PR](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request), [evento push](https://docs.github.com/en/webhooks/webhook-events-and-payloads#push) e [histórico do checkout](https://github.com/actions/checkout#fetch-all-history-for-all-tags-and-branches).

## S2 — Inventário e regressões de rastreabilidade

**INFRA-ESTADO e INFRA-ADERENCIA**, após S1. Reutilizar [estado.js](../../scripts/estado.js) e a [validação de vínculos](../especificacoes/infra/aderencia.md#comportamento-e-integrações).

1. Comparar o inventário versionado de cada revisão com suas entregas e critérios. Ler a base como dados. Não executar scripts da revisão anterior. Incluir fontes JS e Python, scripts operacionais e validadores. Classificar testes, fixtures, artefatos distribuídos e vistas geradas separadamente.
2. Distinguir arquivo sem entrega, entrega sem critérios, arquivo sem critério na própria entrega e cenário sem execução válida. Considerar listas ausentes e vazias. Comparar por caminho, dono e critério para detectar perda de vínculo mesmo se o total permanecer igual.
3. Mostrar o estoque completo e o que foi introduzido, removido ou alterado. Propor bloqueio para código novo sem vínculo, vínculo removido sem substituição e alteração de fluxo crítico sem cenário de recusa ou falha. Revisar a criticidade na entrega e documentar o escopo antes de automatizá-lo. Arquivo realmente excluído não precisa de teste novo, mas referências órfãs devem falhar.
4. Em [estado.test.js](../../test/scripts/estado.test.js) e nos testes de aderência, criar uma entrega sem `rastreabilidade`, retirar o último critério, trocar dois arquivos mantendo o total, renomear com vínculo corrigido e alterar apenas uma seção. Verificar os caminhos relatados e os códigos de saída.

## S3 — Documentação, mapa e evidências

**INFRA-DOCS-CHECK, INFRA-ANCORAS, INFRA-EAP-DOCS e INFRA-ESTADO**, com o inventário de S2.

| Arquivos | Mudança proposta | Prova de aceitação |
| --- | --- | --- |
| [check-docs.js](../../scripts/check-docs.js) e [markdown.js](../../scripts/markdown.js) | Compartilhar a leitura de títulos e da seção de entregas. Comparar os pares documento e entrega com `entregas[].spec` nos dois sentidos. Separar menção contextual de vínculo contratual | Detectar ID válido no documento errado e vínculo ausente em cada direção. Ignorar exemplos em blocos de código. Tratar arquivos legados como migração explícita |
| [generate-domain-map.js](../../scripts/generate-domain-map.js) e [eap-documentacao.js](../../scripts/eap-documentacao.js) | Derivar as vistas da mesma fonte, manter ordem determinística, separar progresso por entrega de cobertura por critério | Duas gerações idênticas, teste com CRLF e LF, documento sem entrega e entrega compartilhada contada uma vez por pasta |
| [estado.js](../../scripts/estado.js) | Conferir referências e tipos localmente. Para evidência nova de CI, planejar conferência separada da execução, repositório, SHA, jobs e resultado. Distinguir evidência histórica de comprovação da alteração | Simular URL válida com execução vermelha, revisão divergente, job ausente e consulta indisponível. Nenhum desses casos promove a entrega. Tratar a evidência do fork no repositório de origem |

Usar os testes em [test/scripts](../../test/scripts/). Preservar `estado:check` e `docs:map:check` sem escrita nem acesso à rede. Não exigir que o commit já contenha o link da própria execução futura. Registrar a evidência depois da aprovação, identificando a revisão testada.

## S4 — Fronteiras e efeitos externos

**INFRA-FRONTEIRAS e INFRA-LINT**, após S1. Manter [regras-fronteiras.js](../../scripts/regras-fronteiras.js) como fonte da matriz importada pelo [ESLint](../../eslint.config.js).

- Comparar os membros de `NAO_CLASSIFICADOS` e os pares de `EXCECOES` com a base. Detectar inclusão mesmo quando outra entrada sai. Manter a recusa de entradas obsoletas. Exercitar remoção válida e substituição indevida em [fronteiras-arquitetura.test.js](../../test/scripts/fronteiras-arquitetura.test.js).
- Complementar a busca textual de escrita com análise da árvore sintática. Testar setter direto, acesso por chave literal, alias conhecido, reexportação e texto em comentário. Conferir `ESCRITA_MESA` nos dois sentidos. Casos dinâmicos sem resolução segura devem aparecer para revisão.
- Inventariar dependências de execução que escapam aos imports, começando pelo [capturador USB](../../src/integracoes/adapters/captura-usb-trecho.js) e seu [processo Python](../../scripts/diagnostico-usb.py). Testar caminho inexistente e troca indevida do executável com processo simulado.
- Revisar onde ficam a autorização do [fader simulado](../../src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js) e a coordenação do [teste de voz](../../src/aplicacao/composicao-teste-voz-piloto.js). Exercitar a ordem das chamadas antes de separar responsabilidades. A matriz vigente permite imports de integrações pelas interfaces, respeitada a restrição de escrita. Uma restrição adicional depende de decisão na arquitetura.

## S5 — Cenários do piloto e execução por linguagem

**INFRA-ADERENCIA e entregas do M1**, após S2. Seguir a [sequência do piloto](../especificacoes/aplicacao/piloto-voz-retorno.md#sequência-de-execução). Selecionar cenários existentes pelo nome exato, conferir as asserções e criar os ausentes antes de vinculá-los.

| Fase | Entregas prioritárias | Cenários a vincular |
| --- | --- | --- |
| Leitura | MESA-UI-WS-SIMULADA, SOUNDCRAFT-FORK-EMPACOTAMENTO | Estado inicial e reconexão, perda de leitura, integridade do pacote e recusa de versão incompatível |
| Controle | PILOTO-CONFIG, SOUNDCRAFT-ESCOPO-ENVIO, SOUNDCRAFT-FADER-ENVIO | Par válido, configuração inválida, vínculo estéreo ou modo AUX incompatível, perda de capacidade imediatamente antes do envio |
| Captura | TRANSCRICAO-PORTA, TRANSCRICAO-MOTOR-REAL, PILOTO-DIAG-USB | Entrada sintética válida, via divergente, cancelamento e descarte de resposta tardia |
| Voz | JEV-TRANSPORTE, PILOTO-INTERPRETADOR | Opção válida, resposta fora do catálogo, prazo esgotado e recusa sem efeito |
| Supressão, se adotada | SOUNDCRAFT-MUTE-CANAL | Exercitar alvo e capacidade no simulador, inclusive recusa e recuperação conforme o contrato escolhido |

Para Python, comparar os arquivos descobertos com o escopo de Ruff e pytest em `qualidade:python`. Projetar a referência ao identificador coletado pelo pytest antes de ampliar o [formato de estado](README.md#estrutura). Executar o cenário no job Python e relacionar seu resultado ao mesmo SHA do job Node. Testar identificador ausente, duplicado, pulado e parametrizado. Preservar os cenários Node existentes. Progredir depois para autorização e harness seguindo a ordem dos marcos.

## S6 — Diagnóstico e integração obrigatória

**INFRA-CI, INFRA-SEGURANCA, INFRA-ESTADO e INFRA-ADERENCIA**, após validar os bloqueios de S1 a S5.

- Distinguir asserção, prazo excedido, cancelamento, cenário ausente, duplicado, pulado ou pendente e falha de processo. Preservar a primeira falha, duração, versão, arquivo e nome do cenário. Manter JSON isolado em stdout e diagnósticos em stderr. Testar saídas 0, 1 e 2 conforme o [contrato](../especificacoes/infra/aderencia.md#comportamento-e-integrações). Versionar mudanças incompatíveis.
- Em [verificar-segredos.js](../../scripts/verificar-segredos.js), diferenciar arquivo removido de leitura negada. Testar os limites de tamanho, binários e marcadores fictícios. Nos relatórios, expor apenas metadados permitidos. Verificar que um valor fictício sensível não aparece mesmo em falha de cenário.
- Alinhar os arquivos considerados por [pre-commit](../../.githooks/pre-commit) e [pre-push](../../.githooks/pre-push) com os insumos do CI. Testar alteração fora do índice, configuração nova e push de revisão diferente do HEAD em repositório temporário. Manter os hooks opcionais.
- Em [ci.yml](../../.github/workflows/ci.yml), revisar versões das ações, preservar permissões mínimas e executar as suítes Node em sequência. Publicar resumo por sistema, SHA, base, critérios e falhas mesmo quando a cadeia interromper. Confirmar a instalação limpa e a auditoria de dependências.
- Depois de validar os nomes dos quatro resultados na PR, propor [proteção da main](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) com PR obrigatória e verificações de Node e Python em Windows e Linux. Testar resultado ausente ou pulado, falha e correção. Se necessário, exigir uma verificação agregada que aceite apenas quatro sucessos explícitos.

Na [PR de validação](https://github.com/joaoporcino/soundcraft-voz/pull/1), o agregado experimental recusou a primeira execução com duas falhas reais de Node. A etapa exercitou também a recusa de job ausente, duplicado, pulado e neutro, além do aceite com quatro sucessos explícitos. O erro da primeira execução veio da montagem do ensaio. O teste estático leu os jobs temporários depois do último job da matriz. Mover esses jobs para antes da matriz preservou a asserção existente. [Primeira execução](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50108906941)

Na rodada corrigida, a PR avaliou o merge `81af94e` contra `3751d74`, e o push avaliou `124e634` contra `8c69a98`. Os quatro jobs passaram em cada evento. O agregado da PR aprovou os quatro resultados da mesma tentativa. O verificador de evidências aceitou ambas as execuções. [CI da PR](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631) e [CI do push](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50109993194).

O [ruleset da main](https://github.com/joaoporcino/soundcraft-voz/rules/29832024) exige PR, base atual e o check `Qualidade obrigatória (Node e Python)` emitido pelo GitHub Actions. A regra está ativa sem exceções para usuários ou aplicativos. O agregado exige os quatro sucessos explícitos na mesma tentativa porque o GitHub aceita `skipped` e `neutral` em checks obrigatórios individuais. [Semântica dos checks obrigatórios](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

A [PR de produção](https://github.com/joaoporcino/soundcraft-voz/pull/2) passou pelo check obrigatório e integrou `55d4be2` em `main`. A [PR de ensaio](https://github.com/joaoporcino/soundcraft-voz/pull/3), aberta contra a regra ativa, recebeu `BLOCKED` nos três cenários controlados. O agregado recusou cada caso com os outros três jobs verdes. A PR de ensaio foi fechada.

| Job da matriz | Diagnóstico do agregado | Execução |
| --- | --- | --- |
| Ausente | `job_ausente` | [Ausência](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50117340229) |
| Pulado | `job_sem_sucesso` | [Salto](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50117471553) |
| Com falha | `job_sem_sucesso` | [Falha](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50117601238) |

No primeiro push após o merge, o teste de gravações concorrentes do registro JSONL falhou no Windows com `EEXIST` ao abrir a trava. A aderência havia passado. O check agregado recusou a matriz, e a primeira falha ficou registrada na tentativa original. [Primeira tentativa em main](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50117186451/attempts/1)

A reexecução completa no mesmo SHA aprovou os quatro jobs e o agregado. O verificador de evidência aceitou os cinco resultados da tentativa 2. A causa da falha intermitente do teste de registro permanece em aberto. [Segunda tentativa em main](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50117186451/attempts/2)

## S7 — Custo e revisão consultiva

**INFRA-ADERENCIA**, após S6. Medir por sistema o número de referências, pares únicos de arquivo e cenário, processos iniciados e duração. Comparar na mesma revisão a execução isolada com a reutilização de resultados idênticos dentro de uma rodada. Invalidar a otimização se mudar um desfecho ou mascarar instabilidade. Preservar ordem, identificação de cada critério e possibilidade de reproduzir a falha isolada.

Avaliar separadamente a [revisão consultiva](../especificacoes/infra/aderencia.md#revisão-consultiva) com exemplos fictícios rotulados de aderência, divergência e evidência insuficiente. Incluir teste que passa apesar de catálogo duplicado. Contabilizar falsos alertas, omissões e indisponibilidade em separado. Respostas fixas validam o transporte. A avaliação do modelo exige decisões independentes sobre dados permitidos, versão, autorização e custo. Manter o CI padrão sem chamadas externas ao Jev.

No Ubuntu x64 com Node 22.23.5, as duas comparações sobre `4b1e8d03d2f12bc221034a43050693c0b1e58bfe` resultaram em equivalência para 287 referências e 234 pares por rodada. O reúso evitou 53 subprocessos Node, de 277 para 224, e reduziu a duração de 129.273 para 89.582 ms na primeira comparação e de 112.086 para 76.243 ms na segunda. O comparador conferiu a mesma árvore em cada execução e não detectou alternância de resultados. A rotina de CI segue com a rodada isolada. [Primeiro job](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50108906941/job/154500266937) e [segundo job](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631/job/154504144680).
