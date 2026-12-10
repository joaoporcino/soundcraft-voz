---
nome: "Regras do projeto"
resumo: "Regras operacionais para agentes e pessoas: fontes de verdade, fluxo de cada mudança, estado estruturado, definição de pronto e limites de segurança."
status: "em_construcao"
ultima_alteracao: "2026-12-10"
links_referencia: ["docs/estado/README.md", "docs/plano-de-execucao.md", "docs/arquitetura.md", "docs/especificacoes/dominio/formato.md", "docs/especificacoes/interfaces/cli/especificacao.md"]
---
# Regras do projeto

Estas regras se aplicam às sessões de trabalho e aos subagentes do projeto. Instruções explícitas do usuário prevalecem.

## Fontes de verdade

| Assunto | Fonte única | Observação |
| --- | --- | --- |
| Estado de entregas, marcos, evidências e pendências do usuário | [`docs/estado/estado.json`](docs/estado/estado.json) | Formato em [`docs/estado/README.md`](docs/estado/README.md). |
| Visão do estado para leitura | [`docs/plano-de-execucao.md`](docs/plano-de-execucao.md), [`docs/estado/entregas.md`](docs/estado/entregas.md) e [`docs/suas-pendencias.md`](docs/suas-pendencias.md) | **Gerados** por `npm run estado`. Nunca editar à mão. |
| Decisões e fronteiras de arquitetura | [`docs/arquitetura.md`](docs/arquitetura.md) | Mudança de arquitetura é registrada aqui antes do código. |
| Contratos e comportamento | `docs/especificacoes/` | Não repetem estado nem evidências; apontam para o ID da entrega. |
| Comportamento existente | Código, configuração e resultados de testes | Descrevem o comportamento observado. Se divergir do contrato aprovado, registre a diferença antes de decidir a correção. |
| Histórico | Mensagens de commit e `docs/historico/` | Não é lista de tarefas. |

O sistema anterior foi retirado da árvore em 30/11/2026: o código está na tag `sistema-anterior-final` (`git show sistema-anterior-final:sistema-anterior/<caminho>`) e sua documentação em `docs/historico/sistema-anterior/`. Evidências ainda úteis foram extraídas para `docs/referencias/`. **Não busque em `docs/historico/` nem na tag** sem uma pergunta delimitada; resultados de lá descrevem outra época e não são requisito nem estado atual.

## Fluxo de cada mudança

1. **Localize a entrega** em `estado.json` (ou crie-a como `proposto`). Toda mudança de código pertence a uma entrega. **Prioridade:** o primeiro marco não concluído (menor número); dentro dele, a ordem da lista `entregas` do marco e as fases da especificação indicada nos critérios de saída. Trabalho fora do marco atual só com pedido do usuário ou para destravar o marco.
2. **Confira o contrato** na especificação da entrega e as decisões da arquitetura. Se faltar decisão indispensável, registre uma pendência (`PU-xx`) e pergunte ao usuário; não invente comportamento. Se houver conflito, avise o usuário, resolva na fonte do contrato antes de implementar o comportamento afetado e siga com o trabalho independente.

   **CLI.** Em toda rodada de trabalho que afete a CLI, é obrigatório abrir e ler a [especificação da CLI](docs/especificacoes/interfaces/cli/especificacao.md) antes de planejar a implementação ou alterar o código. Para comandos do M1, leia também a seção aplicável da [especificação do piloto](docs/especificacoes/aplicacao/piloto-voz-retorno.md).

3. **Implemente e teste** na branch da frente (uma branch por entrega ou frente; não misture frentes no mesmo working tree).
4. **Atualize `estado.json`**: `nivel`, `andamento`, `codigo`, `testes`, `evidencias`, `limitacoes`, `criterio_promocao`, `proximo_passo`. Rode `npm run estado`.
5. **Atualize especificação ou arquitetura somente se o contrato ou uma decisão mudou.** Não edite documentos só para registrar progresso.
6. **Rode a definição de pronto** e faça commit com mensagem que descreva o que mudou e a evidência (o commit é o registro da rodada).

## Definição de pronto

- [ ] Rode `npm run qualidade` sem outra suíte concorrente. O comando reúne segredos, estado, documentação, mapa, lint, aderência completa e testes Node. Para alterações no Python ou em sua validação, rode também `npm run qualidade:python`. [Ambiente e CI](README.md#qualidade).
- [ ] Mudanças que cruzam camadas ou módulos têm imports, contratos das portas e responsabilidades conferidos contra a [arquitetura](docs/arquitetura.md#verificação-executável-das-fronteiras). Rastreie um fluxo da entrada ao efeito e execute `npm run aderencia:check` para os critérios vinculados. O lint executa as regras de dependência incluídas em `npm run arquitetura:check`.
- [ ] `estado.json` reflete o nível **comprovado**; vistas geradas atualizadas.
- [ ] Contratos alterados: `npm run docs:map` executado e mapa incluído.
- [ ] Nível `ci` só depois do CI verde no GitHub Actions, com o link da execução como evidência.

## Estado e evidência

- Antes de usar uma afirmação para orientar trabalho, confira a fonte. Registre a origem das decisões que afetam o comportamento. Mantenha hipóteses, exemplos e sugestões de LLM como propostas até existir decisão que os torne requisitos.
- Ao citar evidência, confira a versão, o cenário e o resultado verificado. Diferencie checagem estrutural, teste simulado e validação com equipamento ou serviço real.
- A escala `proposto → contrato → simulado → ci → fisico → liberado` está em [`docs/estado/README.md`](docs/estado/README.md). Registre o nível mais alto comprovado; nunca o pretendido.
- O nível já informa o que não foi validado. **Não repita avisos genéricos** ("não comprova efeito físico", "sem ACL real") em código, commits, especificações ou estado. Em `limitacoes`, registre só limitações específicas e acionáveis.
- Componente experimental precisa de `criterio_promocao` verificável: o que o leva ao próximo nível ou ao descarte. Código sem consumidor nem critério não deve ser criado.
- No máximo `limite_em_andamento` entregas em `em_andamento`. Termine ou pause antes de abrir outra.
- Ao replanejar, rode `npm run planejamento`. Vincule as PU citadas nos próximos passos, bloqueios e critérios de promoção. Justifique uma frente ativa fora do marco. Para encerrar um marco, confira o aceite de cada saída com evidências do cenário previsto.
- Ao mudar fluxos críticos de escrita, acesso, interpretação ou recuperação, vincule o comportamento alterado a um critério em `rastreabilidade` e verifique o caso de recusa ou falha. Registre instabilidades mesmo quando uma repetição passar.
- Mesma causa, duas abordagens sem sucesso: pare, marque `bloqueado` com a causa e o que foi tentado, e siga para outra entrega.
- Pendência do usuário só é `resolvida` com confirmação ou evidência dele.

## Especificações

- Use o cabeçalho YAML de [`formato.md`](docs/especificacoes/dominio/formato.md) nos documentos do projeto. Arquivos `SKILL.md` seguem o formato próprio das skills.
- Contratos de dados seguem o padrão versionado `soundcraft.entidade.v1` de `formato.md`: campos, tipos, obrigatoriedade, valores, relações e regras explícitos; identificadores estáveis; decisões provisórias marcadas como tais. Exemplos JSON ilustram, não substituem o contrato.
- Especificação de funcionalidade relevante é criada ou atualizada **antes** do código, com o [modelo](docs/especificacoes/modelo.md). Mudança pequena dispensa documento próprio: basta a entrada no estado.
- A seção `## Situação atual` de especificações da reconstrução contém apenas `- Entregas: ID, ID` (IDs existentes em `estado.json`). Ao tocar uma especificação que ainda usa os campos antigos (`Estado`, `Integração`, `Validação`), migre-a para esse formato.
- Contratos criados, alterados, movidos ou removidos em `docs/especificacoes/`: rode `npm run docs:map` e confira com `npm run docs:map:check`.

## Qualidade e testes

- Node.js: `node:test` e ESLint (`npm run lint`). Python: pytest e Ruff. Playwright fica para a futura interface web. CI no GitHub Actions é a referência; hooks locais são opcionais.
- Teste regras e fluxos com integrações simuladas; priorize testes significativos sobre metas de cobertura.
- Mesa Soundcraft em testes e2e (CLI, adapters): use `criarMesaUiSimulada` (`test/fixtures/mesa-ui-simulada.js`, estado base completo, `eco`, `sobrescritas`, queda e atraso injetáveis; `npm run mesa-simulada` para uso manual). Servidor WebSocket próprio só quando o cenário exige mensagens que o simulador não produz.
- Voz e LLM: cenários repetíveis com ambiguidades, permissões, falhas e ações indevidas; verifique ferramenta, alvo e parâmetros deterministicamente. Uma LLM nunca é a única validação.
- Reutilize utilitários existentes antes de criar outro helper de validação ou transação.
- Não acrescente itens a `EXCECOES` ou `NAO_CLASSIFICADOS` (`scripts/regras-fronteiras.js`) para o lint passar: corrija a dependência com porta ou composição, ou pergunte ao usuário. Adapter de escrita na mesa novo entra em `ESCRITA_MESA` e é importado só pela composição. Ao alterar um módulo de `NAO_CLASSIFICADOS`, organize-o e retire-o da lista quando couber na entrega.

## Segurança e ações externas

- Testes com mesa física, áudio real, Holyrics ou provedor pago exigem autorização explícita do usuário para aquela execução, alvo e valores combinados, leitura do estado inicial e restauração observada. Nunca no pipeline padrão.
- Não repita automaticamente um teste físico malsucedido.
- Credenciais nunca em repositório, logs, fixtures, contexto de LLM ou chat.

## Organização do trabalho

- Skills devem respeitar os contratos, as decisões e as fontes deste repositório. Use-as dentro do escopo solicitado.
- Use [revisar-planejamento](.agents/skills/revisar-planejamento/SKILL.md) para priorizar ou fechar marcos e [verificar-entrega](.agents/skills/verificar-entrega/SKILL.md) para revisar promoção, aderência ou falhas intermitentes.
- Metas (`goal`): use a skill [modelar-metas](.agents/skills/modelar-metas/SKILL.md). Toda meta cita os IDs de entrega ou marco que pretende avançar e o nível que pretende atingir.
- Delegação: tarefas simples e independentes podem ir para subagentes (preferir Luna quando disponível), com escopo, arquivos e critério verificáveis; o agente principal integra e revisa. Não delegue dados sensíveis sem necessidade.
- Pesquisa de integração: siga o fluxo de [arquitetura](docs/arquitetura.md#documentação-rastreabilidade-e-investigação-de-integrações); o resultado vai para a especificação do adapter e para `evidencias` da entrega.
- Escreva pouco: frases curtas, sem repetir o que outra fonte já registra. Um fato vive em um lugar.
