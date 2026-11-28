---
nome: "Regras do projeto"
resumo: "Documento do projeto: Regras do projeto."
status: "nao_avaliado"
ultima_alteracao: "2026-11-27"
links_referencia: ["docs/plano-de-execucao.md", "docs/arquitetura.md"]
---
# Regras do projeto

## Fonte de verdade

- [docs/plano-de-execucao.md](docs/plano-de-execucao.md) é a fonte principal para acompanhar o estado das entregas, tarefas, evidências e validações pendentes. [docs/arquitetura.md](docs/arquitetura.md) registra as decisões e o comportamento pretendido; `docs/suas-pendencias.md` acompanha ações e decisões que dependem do usuário.
- O código, a configuração efetiva e os resultados observados dos testes são evidências do comportamento existente. Se divergirem do plano, não presumir que a documentação comprove implementação ou validação: investigar e atualizar o plano conforme as evidências, preservando limitações e histórico; avaliar e registrar também eventuais divergências em relação à arquitetura.
- Ao atualizar uma entrega, reconciliar o resumo de estado, as tarefas, os critérios e as tabelas relacionados no plano, além das especificações e pendências pertinentes. Distinguir implementação parcial, teste automatizado ou simulado e validação em equipamento ou serviço real; registros históricos descrevem a situação da data em que foram feitos.

## Planejamento e execução

- Ao criar ou propor um loop de meta (`goal`), formular uma instrução concreta com objetivo e resultado esperado, escopo e exclusões, fontes e evidências, etapas e dependências, entregáveis, validações e critérios de aceite verificáveis, critérios de parada, tratamento de bloqueios e formato do relato final. Adequar o detalhe ao trabalho e explicitar limites de custo e ações externas quando aplicáveis; não concluir a meta com critérios pendentes nem confundir plano com implementação validada.
- Ao formular ou revisar metas neste projeto, use a [skill modelar-metas](.agents/skills/modelar-metas/SKILL.md) para revisar semanticamente os critérios antes de criar a meta. O hook local de apoio é consultivo e não garante interceptação de todos os caminhos do Codex.
- Para atividades simples, independentes e adequadas à delegação dentro de uma meta, preferir subagentes Luna quando disponíveis e autorizados pelas instruções vigentes; atribuir escopo e resultado verificáveis, coordenar alterações concorrentes e revisar suas conclusões. A indisponibilidade do modelo não impede o trabalho; não delegar dados sensíveis sem necessidade nem substituir a responsabilidade de integração e validação do agente principal.
- Antes de qualquer implementação, consulte [docs/arquitetura.md](docs/arquitetura.md) e [docs/plano-de-execucao.md](docs/plano-de-execucao.md). Siga as decisões de arquitetura aplicáveis e identifique a fase, as tarefas, as dependências e os critérios de validação relacionados ao trabalho.
- Antes de cada implementação, analise também as especificações e os demais documentos relacionados para identificar possíveis conflitos com o comportamento solicitado, decisões existentes ou evidências. Se encontrar conflito, avise o usuário, explique os impactos e registre a resolução nos documentos pertinentes; peça esclarecimento apenas quando a decisão necessária não puder ser tomada com as instruções e o contexto disponíveis.
- Ao final de cada implementação, mesmo quando não houver conflito, revise e atualize sempre a documentação afetada, incluindo o plano e as especificações aplicáveis, para refletir o comportamento entregue, as evidências e as limitações. Quando algum documento revisado não precisar de alteração, não faça uma edição artificial apenas para cumprir a regra.
- Toda implementação deve passar pelo plano de execução: se o trabalho ainda não estiver contemplado ou exigir mudança de escopo, registre ou atualize no plano as tarefas e os critérios pertinentes antes de implementar. Não é necessário pedir aprovação apenas para manter o plano atualizado.
- Se uma solicitação exigir mudança de arquitetura, registre a decisão e suas implicações em `docs/arquitetura.md` e ajuste o plano antes de implementar. Instruções explícitas do usuário prevalecem sobre estas regras.
- Ao concluir o trabalho, atualize o plano com o estado e as evidências relevantes. Marque uma tarefa como concluída somente quando os critérios aplicáveis tiverem sido validados; diferencie testes simulados, automatizados e com a mesa física, e registre o que não pôde ser verificado.
- Mantenha `docs/suas-pendencias.md` atualizado quando houver decisões, ações ou testes que dependam do usuário. Marque esses itens como concluídos somente com confirmação ou evidência correspondente, mantendo-os coerentes com o plano de execução.
- Mantenha claras as distinções entre funcionalidades implementadas, decisões adotadas e possibilidades ainda não validadas.

## Especificações e automações

- Para pesquisas de integração e evolução da documentação, siga os princípios e o fluxo em [docs/arquitetura.md](docs/arquitetura.md#documentação-rastreabilidade-e-investigação-de-integrações): delimite escopo e critérios antes da pesquisa, mantenha uma fonte responsável por informação e registre evidências, pendências e limites sem repetir conteúdo. A matriz estruturada e a skill mencionadas ali são propostas futuras, não ferramentas já existentes.
- Todo documento Markdown do projeto deve manter o cabeçalho YAML definido em `docs/especificacoes/dominio/formato.md`, incluindo data da alteração, status fundamentado, nome, resumo e links de referência. Não classifique como implementado ou validado sem evidência.
- Documente estruturas de dados e contratos com campos, tipos, obrigatoriedade, valores permitidos, relações e regras suficientemente explícitos para implementação e validação, seguindo sempre o padrão único e versionado de contrato estruturado em `docs/especificacoes/dominio/formato.md`. Preserve identificadores e nomes de campos estáveis, registre fontes verificáveis e mantenha os dados estruturados coerentes com o texto, pensando na futura conferência automática com o código. Exemplos JSON ilustram o contrato, mas não o substituem. Identifique decisões provisórias como tais e registre questões ainda indefinidas com seu impacto, sem inventar comportamento nem apresentar propostas como código implementado. Ao encontrar lacunas relevantes durante a implementação, investigue as fontes e peça a decisão indispensável quando não houver base para resolvê-la.
- Ao criar, alterar, mover ou remover contratos em `docs/especificacoes/` ou `docs/sistema-atual/dominio/`, execute `npm run docs:map` para atualizar `docs/especificacoes/dominio/mapa-gerado.md` e confira o resultado com `npm run docs:map:check`. Inclua o mapa atualizado na entrega. A geração apresenta referências declaradas, não comprova cardinalidade, implementação ou aderência ao código; revise as referências não resolvidas sem inventar entidades.
- Para funcionalidades relevantes, integrações ou mudanças de comportamento com impacto, crie ou atualize uma especificação em `docs/especificacoes/` antes de implementar, usando o modelo como guia. Relacione-a ao plano e mantenha seus critérios e estado coerentes com os resultados. Para alterações pequenas e de baixo impacto, registre objetivo e validação no plano sem exigir documento próprio.
- Cada especificação, exceto o próprio modelo, começa com `## Situação atual` e campos `Estado`, `Integração` e `Validação`, mantendo entregas anteriores identificadas como histórico. Na revisão da entrega, confira o texto contra código e evidências; verificações automáticas estruturais não substituem essa conferência.
- Use o CI como referência para verificações compartilhadas; hooks locais são opcionais e não substituem o CI. Crie skills apenas para procedimentos recorrentes que precisem de instruções próprias, sem duplicar as regras ou a arquitetura.

## Qualidade e validação

- Siga a estratégia de testes e avaliação de IA em `docs/arquitetura.md`. Implemente e execute verificações proporcionais ao comportamento e ao risco da mudança; priorize testes significativos sobre metas arbitrárias de cobertura.
- Use o padrão previsto: `node:test` e ESLint para Node.js; pytest e Ruff para Python; GitHub Actions para verificações automatizadas. Playwright fica para a futura interface web. Ferramentas ainda não configuradas devem ser adicionadas conforme o plano, sem presumir que já existem.
- Teste regras e fluxos com integrações simuladas; distinga esses resultados de testes com mesa, áudio, Holyrics e provedores reais. Testes que atuem em equipamento físico ou gerem custo devem ter execução explícita, não no pipeline padrão.
- Avalie voz e LLM com cenários repetíveis, incluindo ambiguidades, permissões, falhas e ações indevidas. Verifique deterministicamente ferramenta, alvo, parâmetros e regras de execução; não use uma LLM como única validação de operações.
- Antes de concluir, execute os testes e verificações aplicáveis disponíveis e registre resultados e limitações no plano. Nunca indique como validado um teste não executado.
