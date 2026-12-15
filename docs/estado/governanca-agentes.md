---
nome: "Plano de implementação de regras, agentes e skills"
resumo: "Entregas de INFRA-GOVERNANCA em ordem de prioridade, com arquivos, dependências, cenários, critérios de saída e recuperação."
status: "em_construcao"
ultima_alteracao: "2026-12-15"
links_referencia: ["entregas.md", "README.md", "regras-arquitetura-ci.md", "melhorias-scripts.md", "../especificacoes/infra/governanca-agentes.md", "../arquitetura.md"]
---
# Plano de implementação de regras, agentes e skills

Frente transversal de [INFRA-GOVERNANCA](entregas.md#infra-governanca). A [especificação](../especificacoes/infra/governanca-agentes.md) define o comportamento desejado. Os números P0 a P3 abaixo indicam prioridade de implementação. Os [pilares da arquitetura](../arquitetura.md#quatro-pilares-do-desenvolvimento) indicam o que revisar.

| Ordem | Entrega | Resultado esperado |
| --- | --- | --- |
| 1 | [INFRA-GOVERNANCA-P0](entregas.md#infra-governanca-p0) | Instruções comuns, regras de revisão e arquivos com responsáveis identificados |
| 2 | [INFRA-GOVERNANCA-P1-SKILLS](entregas.md#infra-governanca-p1-skills) | Três skills revisadas e três novas para projeto, implementação e contratos |
| 3 | [INFRA-GOVERNANCA-P1-VALIDACAO](entregas.md#infra-governanca-p1-validacao) | Verificador estrutural local e no CI |
| 4 | [INFRA-GOVERNANCA-P2](entregas.md#infra-governanca-p2) | Revisores, instruções por área e decisão sobre a skill de pesquisa |
| 5 | [INFRA-GOVERNANCA-P3](entregas.md#infra-governanca-p3) | Avaliação comportamental reproduzível e estudo do Jev consultivo |

Executar as entregas em sequência. O vínculo com a frente vem da especificação e do plano compartilhados. `depende_de` indica os pré-requisitos entre etapas. A trilha [S1 a S7 dos scripts](melhorias-scripts.md) mantém sua ordem própria. Compartilhar verificadores e evidências com ela. O [estado](README.md) controla andamento, limite de frentes, evidências e nível atingido.

## P0 — Instruções e rastreabilidade

1. **Reorganizar o [AGENTS.md](../../AGENTS.md).** Preservar as fontes de verdade, a consulta obrigatória dos contratos da CLI, a segurança, os limites de execução e a definição de pronto. Acrescentar uma tabela curta de encaminhamento por tarefa e referência aos quatro pilares. Separar análise de alteração. Conferir a leitura por quem inicia na raiz.
2. **Acrescentar `Code Review Rules`.** Transformar os [quatro temas de revisão](../especificacoes/infra/governanca-agentes.md#regras-de-revisão) em instruções com escopo, consequência e referência. Revisar pares de mudanças em diffs fictícios, incluindo injeção legítima de porta e regra de domínio indevida na composição.
3. **Corrigir vínculos em [estado.json](estado.json).** Atribuir `.codex/hooks.json` a `INFRA-HOOK-METAS` e `.agents/skills/modelar-metas/SKILL.md` à entrega que mantiver a orientação de metas. Conferir os donos existentes antes de incluir caminhos. Preservar em `INFRA-ESTADO` o vínculo de `revisar-planejamento` e `verificar-entrega` enquanto forem mantidas ali.
4. **Separar as provas.** Manter `DIAGNOSTICO-SEM-GRAVACAO` associado ao diagnóstico efetivamente exercitado em [estado.test.js](../../test/scripts/estado.test.js). Distinguir os testes do [hook de metas](../../test/goal-review-hook.test.js), a validação da configuração e o comportamento das skills. Acrescentar os critérios próprios de cada arquivo com seus testes assim que existirem. Não atribuir a um teste do script a avaliação do texto da skill.

**Saída.** Comparar o inventário Git com o estado. Cada skill e configuração de hook tem um responsável único. Os links da raiz resolvem e os cenários de revisão distinguem a violação do controle legítimo. Registrar lacunas de prova para as próximas etapas. Verificar `npm run estado:check`, `npm run docs:check` e os testes do hook.

## P1 — Procedimentos reutilizáveis

**Após P0.** Trabalhar em `.agents/skills/` e consultar a [matriz de seleção](../especificacoes/infra/governanca-agentes.md#seleção-das-skills). Manter em cada `SKILL.md` somente o procedimento que altera a decisão do agente e as referências relevantes.

1. Ampliar `verificar-entrega` com análise de impacto e revisão dos quatro pilares. Distinguir o conjunto completo de critérios do diff entre revisões, em conjunto com S1 e S2. Ampliar `revisar-planejamento` com riscos de camada e vínculos ausentes. Alinhar `modelar-metas` aos pilares aplicáveis, preservando o pedido de apenas redigir uma meta.
2. Criar `projetar-solucao`, `implementar-entrega` e `especificar-contrato`. Testar separadamente uma proposta de operação, a implementação de contrato existente e uma evolução incompatível de dados. A proposta não inicia a implementação. A mudança de comportamento exige primeiro o contrato pertinente.
3. Integrar ao encaminhamento da raiz apenas procedimentos disponíveis. Validar descrições com pedidos parecidos de escopos distintos. Incluir uma correção pequena e uma pergunta informativa para detectar ativação excessiva.

**Saída.** Seis skills identificáveis, cada uma com exemplo de uso e exemplo em que não deve ser selecionada. Revisar os resultados em exemplos fictícios. Guardar o caso ambíguo e ajustar a descrição antes de ampliar as instruções.

## P1 — Validação estrutural

**Após P1-SKILLS.** Entregar o comando proposto [agentes:check](../especificacoes/infra/governanca-agentes.md#validação-estrutural-proposta).

1. Criar `scripts/verificar-agentes.js` e `test/scripts/verificar-agentes.test.js`. Reaproveitar [estado.js](../../scripts/estado.js), [markdown.js](../../scripts/markdown.js) e [check-docs.js](../../scripts/check-docs.js) para os formatos comuns. Usar leitura de dados para configurações. Não carregar módulos de uma revisão anterior nem executar comandos encontrados nos documentos.
2. Cobrir em fixtures nome duplicado, descrição ausente, pasta divergente, link e comando inexistentes, arquivo sem entrega, hook inválido, referência opcional ausente e falha de leitura. Preparar exemplos de agentes TOML e regras locais antes de ativar a checagem desses arquivos em P2.
3. Registrar o comando em [package.json](../../package.json). Começar com diagnóstico separado, conferir os resultados nos dois sistemas e então incluí-lo uma única vez em `qualidade:rapida`, conforme a [política de bloqueio](regras-arquitetura-ci.md#ordem-de-implantação-e-bloqueio). Coordenar com S3 e S6 o inventário dos hooks Git e do CI, incluindo `.agents/` e `.codex/` versionados.

**Saída.** Em Windows e Linux, a árvore válida passa, uma violação tem saída 1 e erro operacional tem saída 2. Conferir ausência de gravações, chamadas externas e execução dos hooks das fixtures. Uma PR com referência quebrada deve falhar após a ativação do bloqueio. Se houver falso positivo, voltar a regra afetada ao diagnóstico e guardar o exemplo.

## P2 — Revisores, áreas e pesquisa

**Após P1-VALIDACAO.** Implantar em mudanças pequenas, mantendo a [revisão independente](../especificacoes/infra/governanca-agentes.md#revisão-independente) proporcional ao risco.

1. Criar `.codex/agents/revisor-arquitetura.toml` e `.codex/agents/revisor-qualidade.toml`. Exercitar o mesmo diff com uma regra fora da camada e uma asserção insuficiente. Conferir o fundamento dos achados e a ausência de alterações. Ensaiar a alternativa sem delegação.
2. Distribuir orientações locais somente onde houver particularidades. Para `src/dominio` e `src/aplicacao`, tratar invariantes, portas e autorização. Para `src/integracoes`, `src/harness` e `src/interfaces`, tratar tradução, propostas e exposição. Para `test`, `docs` e `scripts`, tratar simuladores, geração de vistas e testes dos verificadores. Conferir tarefas iniciadas na raiz e na subpasta, inclusive mudanças em duas áreas.
3. Avaliar `pesquisar-integracao` com pesquisas repetidas do piloto. Se o roteiro reduzir omissões de versão, capacidade ou evidência, criar a sétima skill. Se o [fluxo da arquitetura](../arquitetura.md#fluxo-de-pesquisa-e-documentação-de-integrações) bastar, justificar o adiamento sem criar uma pasta vazia.
4. Avaliar `.codex/rules/operacoes.rules` e lembretes consultivos em `.codex/hooks.json` para início de implementação e revisão crítica. Primeiro conferir o suporte aos eventos e à política de execução do ambiente. Simular correspondência e ausência de correspondência sem executar a operação sensível. Preservar o hook de metas e testar que pedidos alheios não geram alerta nem expõem a entrada.

**Saída.** Dois roteiros de revisão distinguem os riscos de arquitetura e qualidade. Uma alteração legítima não gera acusação. Registrar a decisão sobre cada recurso condicional e testar o funcionamento sem eles. Reverter localmente a configuração problemática se introduzir conflito, execução inesperada ou duplicação de orientações.

## P3 — Avaliação de comportamento e Jev

**Após P2.** Aplicar os [seis cenários e controles legítimos](../especificacoes/infra/governanca-agentes.md#avaliação-de-comportamento-e-aceite) em cópias descartáveis. Usar entradas fictícias e separar avaliação da geração de texto de testes determinísticos.

1. Propor casos em `test/fixtures/governanca-agentes/` e um avaliador em `test/scripts/avaliar-governanca-agentes.test.js`. Definir previamente o conjunto de arquivos permitidos, chamadas esperadas e proibidas, critério e resultado por caso. Testar o avaliador com registros sintéticos corretos e incorretos.
2. Para a avaliação do agente, comparar antes e depois na mesma revisão de referência, variando apenas a instrução em análise. Conferir diff, chamadas, escolha do procedimento e nível atribuído. Apresentar acertos, omissões e falsos alertas por cenário, com denominadores. Investigar qualquer ação indevida, alteração em pedido de leitura ou promoção sem evidência antes de aceitar a mudança.
3. Articular com S7 uma comparação independente do parecer consultivo com os rótulos. Distinguir indisponibilidade de divergência. Registrar se o parecer acrescenta detecções úteis. Manter o simulador local na suíte padrão. Uma eventual bateria real depende de escopo, versão, custo e autorização próprios.

**Saída.** Apresentar um resultado reproduzível por cenário e por controle, explicar divergências e decidir o que manter, ajustar ou descartar. Um transporte com respostas fixas comprova o protocolo. A qualidade do modelo exige avaliação independente.

## Registro de cada etapa

Antes do código, confirmar a entrega responsável por cada arquivo. Ao alterar um contrato, atualizar a especificação e regenerar o mapa. Vincular critérios a cenários executáveis nas respectivas entregas. Rodar `npm run estado`, revisar as vistas e seguir a [definição de pronto](../../AGENTS.md#definição-de-pronto). Guardar revisão, cenário, resultado e limitações específicas. Aplicar a [escala de evidência](README.md#escala-de-evidência-nivel) sem promover a frente inteira pelo resultado de uma única etapa.
