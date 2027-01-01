---
nome: "Regras do projeto"
resumo: "Fontes, encaminhamento e salvaguardas do desenvolvimento no Soundcraft."
status: "em_construcao"
ultima_alteracao: "2026-12-20"
links_referencia: ["docs/arquitetura.md", "docs/estado/README.md", "docs/especificacoes/infra/governanca-agentes.md"]
---
# Regras do projeto

Instruções explícitas do usuário prevalecem. Análise, parecer ou proposta sem pedido de alteração termina com achados ou recomendação, sem editar arquivos, criar metas ou fazer commits. Ao partir da raiz, consulte os `AGENTS.md` das áreas afetadas quando existirem.

## Fontes de verdade

- [Arquitetura](docs/arquitetura.md#quatro-pilares-do-desenvolvimento) para decisões e fronteiras. [Especificações](docs/especificacoes/) para contratos. Código e testes registram o comportamento observado. Resolva divergências no contrato antes de alterar o comportamento afetado.
- [Estado estruturado](docs/estado/estado.json) para entregas, evidências e pendências. O arquivo passa de 1 MB: leia uma entrega com `npm run --silent estado -- --entrega ID` e acrescente `--completo` para ver evidências e cenários. [Formato e níveis](docs/estado/README.md) para uso do estado. `npm run estado` gera o plano, as entregas, as pendências e a EAP.
- Histórico em Git e em `docs/historico/`. Consulte o histórico ou a tag `sistema-anterior-final` apenas para perguntas delimitadas. Use [referências extraídas](docs/referencias/) quando pertinentes.

## Por tipo de tarefa

| Pedido | Roteiro |
| --- | --- |
| Criar ou redigir meta | [modelar-metas](.agents/skills/modelar-metas/SKILL.md). Informe IDs e nível pretendido. |
| Priorizar ou fechar marco | [revisar-planejamento](.agents/skills/revisar-planejamento/SKILL.md). |
| Auditar entrega, promoção ou teste intermitente | [verificar-entrega](.agents/skills/verificar-entrega/SKILL.md). |
| Projetar mudança relevante | [projetar-solucao](.agents/skills/projetar-solucao/SKILL.md). |
| Criar ou mudar contrato | [especificar-contrato](.agents/skills/especificar-contrato/SKILL.md). |
| Implementar uma alteração solicitada | [implementar-entrega](.agents/skills/implementar-entrega/SKILL.md). |
| Trabalhar na CLI | Leia a [especificação da CLI](docs/especificacoes/interfaces/cli/especificacao.md) antes de planejar ou editar. Para M1, leia também a seção pertinente do [piloto](docs/especificacoes/aplicacao/piloto-voz-retorno.md). |
| Revisão independente | Use [revisor-arquitetura](.codex/agents/revisor-arquitetura.toml) para responsabilidades e [revisor-qualidade](.codex/agents/revisor-qualidade.toml) para provas. O Claude Code oferece os mesmos perfis em `.claude/agents/`. Sem os perfis, entregue o roteiro a um subagente genérico. Revise você mesmo só quando não houver delegação, e registre a revisão como própria. [Contrato de revisão](docs/especificacoes/infra/governanca-agentes.md#revisão-independente). |
| Investigar integração | Siga o [fluxo de pesquisa](docs/arquitetura.md#fluxo-de-pesquisa-e-documentação-de-integrações). Registre o contrato no adapter e a evidência na entrega. |

## Tamanho da tarefa

- **Ajuste simples.** Correção de texto, teste ou código que não muda comportamento, contrato, autorização, voz, escrita na mesa nem verificação: faça a mudança, rode os testes afetados e `npm run qualidade:rapida` e conclua com o commit. Dispensa registro no estado e suíte local completa, que o CI roda. Se aparecer uma decisão ou um efeito novo, passe ao fluxo completo.
- **Tarefa longa.** Divida em etapas que passam nos testes e faça um commit na branch ao fim de cada uma. Na mensagem, registre `Feito`, `Falta` e, quando houver, `Tentado sem sucesso`, com a causa. Esse é o ponto de retomada depois de compactação ou troca de sessão; não crie arquivo de progresso. Siga sem consultar o usuário enquanto o escopo estiver autorizado, e pare apenas a parte que depende de decisão dele.

## Fluxo de alteração

Para economizar contexto, localize arquivos e trechos pertinentes antes de ler documentos extensos. Em comandos de saída volumosa, como suítes de testes e builds, grave a saída em arquivo local ignorado pelo Git e examine primeiro o resultado, o primeiro diagnóstico útil e seu entorno; amplie a leitura quando necessário. Preserve o comando e o código de saída. Não grave credenciais nem dados sensíveis. Comandos curtos podem retornar diretamente. Hooks consultivos ajudam a identificar leituras amplas, mas não substituem o julgamento nem garantem cobertura de todas as ferramentas.

1. Identifique a entrega ou registre uma proposta. Priorize o primeiro marco aberto na ordem de suas entregas e fases. Trabalhe fora dele por pedido explícito ou para destravá-lo. Respeite `limite_em_andamento` e use uma branch por entrega ou frente.
2. Confira fontes, contratos e decisões. Registre arquitetura e contratos antes do código quando mudarem. Se faltar decisão indispensável, registre PU, consulte o usuário e prossiga no escopo independente. Uma PU só se resolve com confirmação ou evidência do usuário.
3. Reuse os mecanismos existentes. Ao mudar escrita, acesso, interpretação ou recuperação, vincule o critério em `rastreabilidade` e verifique a recusa ou falha. Em voz, verifique deterministicamente ferramenta, destino e parâmetros. Arquivo novo de `src/aplicacao` nasce no módulo declarado ou em `src/composicao/`, com o documento do caso de uso; a migração gradual vale só para o que já está na `main`. O plano da entrega diz o destino de cada arquivo novo antes do código ([organização](docs/arquitetura.md#organização-da-camada-de-aplicação)).
4. Preserve a primeira falha intermitente. Após duas abordagens sem sucesso para a mesma causa, registre o bloqueio e siga no trabalho independente. Experimentos precisam de consumidor e critério verificável de promoção ou descarte.
5. Delegue tarefas simples e independentes quando aplicável, com escopo e evidência verificáveis. Prefira o modelo mais barato que dê conta da tarefa. Minimize dados compartilhados. O agente principal confere os resultados.

## Definição de pronto

- Durante a edição, use `npm run qualidade -- --impacto --base REV` para avaliar o recorte experimental. Antes de integrar mudanças no seletor, na autorização, na voz ou na escrita na mesa, aplique a [revisão independente](docs/especificacoes/infra/governanca-agentes.md#revisão-independente).

- Atualize o estado com código, testes, nível comprovado, evidências e próximo passo. Registre limites específicos. Rode `npm run estado` e, se replanejou, `npm run planejamento`. Confira os tipos, a versão e o cenário das provas; `ci` exige a execução verde correspondente.
- Rode `npm run docs:map` se um contrato mudou. Para mudanças entre camadas, siga a entrada até o efeito, confira as [fronteiras](docs/arquitetura.md#verificação-executável-das-fronteiras) e rode `npm run aderencia:check`. Corrija a dependência sem ampliar `EXCECOES` ou `NAO_CLASSIFICADOS`. Classifique adapters de escrita em `ESCRITA_MESA` conforme a arquitetura. Se criou, moveu ou removeu arquivo em `src/`, rode `npm run organizacao:check`.
- Rode `npm run qualidade` sem outra suíte concorrente. Rode também `npm run qualidade:python` se afetar Python ou sua validação. Faça um commit da entrega, com a mudança e o resultado verificado. [Ambiente e CI](README.md#qualidade).

## Code Review Rules

Relate o trecho, a regra, a consequência e a reprodução. Trate dúvida sem evidência como questão de revisão. Consulte o [contrato de revisão](docs/especificacoes/infra/governanca-agentes.md#regras-de-revisão).

- [Fronteiras](docs/arquitetura.md#verificação-executável-das-fronteiras). Aponte regra de negócio na composição ou driver concreto em caso de uso. Aceite montagem do adapter e injeção da porta.
- [Catálogo e autorização](docs/especificacoes/aplicacao/executor-operacoes.md). Aponte registro paralelo, identidade controlada por argumento ou efeito sem revalidação exigida. Aceite exposição explícita do mesmo registro por duas interfaces.
- [Voz e efeitos](docs/arquitetura.md#interpretação-por-llm). Aponte alvo livre do modelo ou reenvio após perda de confirmação. Aceite resolução local do ID e resultado desconhecido sem nova emissão.
- [Evidência](docs/estado/README.md#planejamento-e-aceite-de-marcos). Aponte teste que passa com efeito errado ou evidência de outra revisão. Confira destino, parâmetros e ausência de chamadas na recusa.

## Mesa offline

Para validar a integração sem a mesa física, use o [simulador WebSocket em loopback](docs/especificacoes/integracoes/adapters/soundcraft-ui-ferramentas.md#simulador-websocket). Use `criarMesaUiSimulada` nos testes e2e da mesa, salvo para mensagens que ela não reproduz.

Para [reproduzir uma sessão observada](docs/especificacoes/integracoes/adapters/soundcraft-ui-ferramentas.md#captura-sanitizada-e-reprodução), procure o JSONL sanitizado local em `dados/capturas/` no checkout principal. Execute `npm run mesa-simulada -- --traco CAMINHO` e aponte o cliente de teste para `127.0.0.1` e a porta do simulador.

## Segurança e ações externas

Mesa física, áudio real, Holyrics e provedores pagos exigem autorização explícita para a execução, alvo e valores combinados, leitura do estado inicial e restauração observada conforme o cenário. Ficam fora da suíte padrão. Nunca repita automaticamente um teste físico malsucedido. Credenciais ficam fora do repositório, dos logs, das fixtures, do contexto de LLM e do chat.
