---
nome: "Arquitetura e visão do projeto"
resumo: "Fronteiras e decisões arquiteturais para o sistema atual e sua reconstrução orientada por especificações."
status: "em_construcao"
ultima_alteracao: "2026-11-25"
links_referencia: ["plano-de-execucao.md", "especificacoes/dominio/indice.md", "sistema-atual/dominio/README.md", "historico/arquitetura-anterior.md"]
---
# Arquitetura e visão do projeto

## Objetivo e estado

O sistema auxilia a equipe e o operador na organização e operação de áudio, por texto e voz, com interfaces e integrações independentes da mesa e do provedor de linguagem. A Ui24R é a mesa de referência disponível para estudo; o modelo proposto deve admitir outras mesas sem presumir que ofereçam os mesmos recursos.

O usuário pretende reconstruir o projeto a partir das especificações, mas o escopo e o procedimento do recomeço ainda não foram definidos. O código e o banco existentes permanecem como fonte de evidências; esta decisão não autoriza removê-los. As propostas a seguir não comprovam implementação. O [plano](plano-de-execucao.md) registra tarefas e evidências; o [guia](README.md) separa especificações desejadas, sistema atual, histórico e referências. A [arquitetura anterior](historico/arquitetura-anterior.md) preserva decisões e detalhes históricos, que devem ser lidos conforme sua data.

## Fronteiras propostas

```mermaid
flowchart LR
    interfaces["CMD / API / interface gráfica / MCP / voz"] --> app["Aplicação: operações autorizadas e casos de uso"]
    app --> dominio["Entidades e regras de domínio"]
    app --> persistencia["Porta de persistência"]
    app --> mesa["Porta de controle da mesa"]
    app --> harness["Harness comum de interpretação"]
    audio["Fontes de áudio"] --> captura["Porta de captura"] --> transcricao["Transcrição"] --> harness
    harness --> app
    harness --> llm["Adapter do provedor de LLM"]
    mesa --> adaptermesa["Adapter específico da mesa"]
```

O diagrama representa responsabilidades pretendidas, não componentes completos existentes. As setas representam dependência ou fluxo conceitual, sem definir protocolos ou implantação. CMD, API, MCP e interface gráfica são formas possíveis de acessar operações comuns; a existência de uma operação numa interface não a torna automaticamente disponível em todas. Áudio e transcrição são entradas para interpretação, não formas de autenticação.

Entidades expressam estado, invariantes e comportamentos próprios; casos de uso coordenam processos, persistência e integrações. Operações de consulta e alteração devem ser definidas conforme cada recurso: não é obrigatório oferecer CRUD completo onde uma ação não faz sentido ou depende de proteção especial. As pastas das especificações agrupam assuntos e não definem ainda módulos ou diretórios definitivos do código. O [índice de domínio](especificacoes/dominio/indice.md) e o [mapa gerado](especificacoes/dominio/mapa-gerado.md) reúnem os contratos existentes; seus campos e pendências prevalecem sobre este resumo.

### Organização das operações e métodos de domínio

A direção proposta combina arquitetura em camadas, princípios de Domain-Driven Design (DDD) e portas e adapters, também chamada arquitetura hexagonal. Essas referências orientam a divisão de responsabilidades; não exigem framework, organização física específica nem implementação integral de DDD. Separar consultas e alterações segundo CQRS é uma possibilidade futura, não uma decisão de adoção.

Prevê-se uma **fachada comum de operações**, chamada provisoriamente de `DataServer`: ela recebe solicitações das interfaces e as encaminha para operações explicitamente registradas. O nome, os tipos, o catálogo e a divisão concreta entre fachada e despachante ainda serão definidos. Ela não autoriza por conta própria, não executa SQL de escrita genérico e não substitui casos de uso, entidades, repositórios ou adapters. O executor de operações autorizadas já proposto é a fronteira de autorização e despacho; a fachada deve utilizá-lo ou integrar suas responsabilidades sem duplicar ou permitir contornar essa proteção.

| Responsabilidade | Papel proposto |
| --- | --- |
| Interface | Receber pedidos por CMD, API, interface gráfica, MCP ou voz e apresentá-los em um contrato de operação conhecido. |
| Fachada e executor | Identificar operação, encaminhar autorização de identidade, contexto, instância e campos, tratar confirmação e despachar somente operações registradas. A autorização também abrange consultas e resultados. |
| Serviço de aplicação ou caso de uso | Coordenar processo, transação, entidades e integrações; manter confirmação e revisão quando exigidas. |
| Entidade de domínio | Expor comportamentos próprios e proteger suas invariantes, independente de HTTP, banco ou protocolo da mesa. |
| Repositório | Carregar e persistir dados conforme seu contrato, sem substituir autorização ou regras de negócio. |
| Adapter | Traduzir a porta de integração para a implementação específica, preservando erros e limites conhecidos. |

O padrão comum de operações contempla criar, consultar, listar, alterar e excluir quando fizerem sentido. Cada especificação deve declarar quais operações são suportadas, seus parâmetros, resultados, permissões, efeitos e restrições; a existência de uma entidade, campo ou tabela não libera automaticamente uma operação ou rota. Alteração parcial (`PATCH`) não permite atribuição arbitrária: campos e operação devem ser conhecidos e autorizados, e os métodos e invariantes pertinentes devem ser aplicados. Entidades embutidas, como portas, podem exigir alterações por meio de seu objeto proprietário; recursos controlados pela mesa podem não permitir criação ou exclusão. Uma operação da mesa também depende de capacidade e adapter correspondentes.

O [catálogo de casos de uso da mesa](especificacoes/aplicacao/casos-uso-mesa.md) propõe objetivos e dependências sem declarar operações implementadas ou suportadas. Cada variante precisa de contrato executável e avaliação de capacidade antes da implementação.

Os métodos próprios devem constar dos contratos de cada domínio, com parâmetros, retorno, invariantes e efeitos suficientemente definidos para implementação e validação. Uma operação simples pode invocar um método de uma entidade; um caso de uso pode coordenar várias entidades e serviços sem concentrar nelas persistência ou comunicação externa. Como exemplo ilustrativo, alterar o nome de uma pessoa envolve autorizar operação e campo, carregar e revisar o registro, invocar o comportamento de alteração definido pela entidade e persistir conforme a regra transacional. A assinatura desse método ainda não está definida. Não se presume que o banco e a mesa componham uma única transação, nem que envio confirme efeito físico.

Essa organização é proposta e não afirma que o sistema atual já tenha `DataServer`, repositórios comuns ou métodos de domínio completos. Os detalhes e as operações por entidade precisam ser especificados antes de implementar.

## Modelo de domínio em construção

- **Equipamentos e instalação:** equipamento tem portas próprias; especializações propostas incluem entrada, saída, conexão e mesa. Conexões entre portas e vias internas descrevem relações físicas distintas; percorrer a topologia nos dois sentidos não implica que o sinal seja bidirecional. Veja [equipamento](especificacoes/dominio/equipamentos/equipamento.md) e [conexões](especificacoes/dominio/instalacao/conexao-portas.md).
- **Mesa e áudio:** `EquipamentoMesa` implementa o contrato proposto de equipamento e reúne referências a canais, entradas, saídas e roteamento. Um [envio](especificacoes/dominio/mesa/envio.md) representa a contribuição de um canal para uma mixagem; as visões por canal e por saída consultam o mesmo estado. O fader geral da saída é distinto. O equilíbrio geral de uma saída estéreo, quando disponível, também é distinto do posicionamento de cada contribuição. O pan do canal para a mixagem principal e um eventual pan próprio de envio têm escopos distintos; suporte e relação entre controles dependem da mesa e do adapter. Se a contribuição principal for modelada como envio, suas visões não duplicam o mesmo controle. Vínculos estéreo preservam a identidade dos membros e não substituem o patching. O mapeamento do fader principal como envio precisa de confirmação no adapter. Processamentos e grupos são contratos separados, sujeitos às capacidades da mesa.
- **Pessoas e eventos:** pessoa, papel e equipe são cadastros reutilizáveis. Um evento pode ajustar participantes, papéis e uso de equipamentos; uma pessoa pode usar mais de um equipamento. Etapas são propostas para divisões do evento; transições, acesso e aplicação de configurações permanecem a definir. O cadastro antigo de sessão não é automaticamente equivalente ao novo evento. Veja [evento](especificacoes/dominio/eventos/evento.md) e [etapa](especificacoes/dominio/eventos/etapa.md).
- **Voz:** entrada de áudio e canal de captura representam dados; uma origem de captura é configurada para um evento. Um equipamento pode constar no evento sem participante individual, como um microfone de coral, sem habilitar comandos. A habilitação é separada: para microfone no escopo inicial, requer uso atribuído a um único participante e caminho verificável; ausência ou ambiguidade impede processar comandos por essa origem. A atribuição pode mudar, mas não comprova identidade de quem fala nem concede autorização. O tratamento de identidade e confirmação permanece pendente. A relação entre `viaCaptura` e `canalCaptura` ainda precisa ser resolvida. Veja [origem de voz](especificacoes/dominio/voz/origem-voz.md).
- **Acesso:** regras de ACL propostas abrangem operações e campos, considerando identidade, papéis, contexto e alvo. Identificação, composição de permissões, conflitos, negação e escopo ainda exigem especificação. Veja [gestão de acesso](especificacoes/dominio/acesso/gestao-acesso.md).

## Aplicação e autorização

O [executor de operações autorizadas](especificacoes/aplicacao/executor-operacoes.md) é um componente proposto para envolver operações expostas pelas interfaces, inclusive consultas e ferramentas de LLM. Deve avaliar identidade, permissão, alvo e campos, exigir confirmação quando aplicável, revalidar antes do efeito e despachar operações tipadas conhecidas. Regras e invariantes continuam no domínio e nos casos de uso; a proteção não pode depender apenas de uma tela ou de uma LLM. A cobertura de todos os caminhos e sua implementação ainda não foram demonstradas.

Revisões transacionais protegem dados locais conforme os contratos aplicáveis. Uma transação no banco não desfaz automaticamente um comando enviado à mesa; resultados devem distinguir persistência, envio, confirmação observada e efeito desconhecido. Backup, restauração e configurações sensíveis exigem contratos e proteções próprios.

## Integrações

### Mesa

Uma porta de controle e adapters específicos devem traduzir operações tipadas para o protocolo e as capacidades de cada mesa. Não presumir que um recurso existente no equipamento também esteja disponível no adapter ou no firmware. A [capacidade da mesa](especificacoes/integracoes/capacidade-mesa.md) distingue suporte conhecido, desconhecido e limitações; seu contrato ainda não está implementado. A biblioteca comunitária `soundcraft-ui-connection` é dependência do código atual, não uma escolha obrigatória para o novo adapter. Operações sobre equipamento real exigem testes próprios e autorização explícita.

**Faixas e escalas de controles:** não fixar como universal uma faixa de fader ou de processamento de um modelo específico. A validação deve considerar capacidades confiáveis da mesa, versão e adapter: limites, unidade, escala, resolução, suporte a silêncio representado por −∞ e disponibilidade de operação, quando aplicáveis. A representação e a origem dessas capacidades ainda precisam de contrato; valor ou suporte desconhecido não deve ser inventado nem tratado como ilimitado. O adapter faz a tradução para a escala específica; não se presume conversão universal. Dados do manual fundamentam apenas o modelo e versão documentados e não comprovam suporte executável ou efeito observado.

**Escala normalizada proposta para faders:** oferecer posição de `0` a `100` como representação comum da posição entre os extremos disponíveis, quando o adapter dispuser de mapeamento confiável. Não é uma porcentagem de decibéis, amplitude ou volume percebido; a curva e a resolução dependem do controle e do adapter. `0` não implica silêncio ou −∞ e `100` não implica um valor específico em dB sem evidência da mesa. Conversão, arredondamento, leitura inversa, limites aplicáveis, representação de −∞ e resultado sem mapeamento conhecido ainda precisam de contrato e testes. Pedidos em dB exigem capacidade e conversão específicas; não presumir que aumentar cinco pontos corresponda a aumentar 5 dB. Um resultado normalizado não comprova efeito físico.

### Captura e transcrição

A [interface proposta de captura](especificacoes/integracoes/capturador-audio.md) separa o modelo da fonte das implementações de captura local ou remota. Driver, API de áudio, canais simultâneos e disponibilidade dependem do dispositivo e precisam de validação. Para celular ou tablet ainda faltam definir transporte, autenticação, autorização e segurança. Captura pela USB de áudio e controle da mesa são integrações distintas. Transcrição, incluindo Whisper, não deve presumir quem falou a partir do canal.

### Interpretação por LLM

O [harness comum](especificacoes/harness-interpretacao.md) é a direção proposta: catálogo de operações, montagem de contexto, propostas tipadas e coordenação pertencem ao sistema; cada provedor adapta sua API. Jev e os demais provedores não devem ser selecionados automaticamente. Consentimento, limites, falhas, confirmação e autorização permanecem sob controle local; nenhuma resposta vira comando arbitrário de shell.

Para uma mensagem transcrita, pretende-se permitir uma lista ordenada de ações em uma chamada quando o provedor e os testes sustentarem isso; ambiguidade pode exigir esclarecimento ou etapas adicionais. Contexto, privacidade, limites e tratamento de IP ainda precisam de definição. Os fluxos existentes têm contratos e coberturas parciais e não comprovam o harness futuro; a [integração Jev atual](sistema-atual/especificacoes/integracao-jev.md) e sua [matriz](historico/jev/matriz.md) registram o escopo e as limitações.

## Sistema existente e transição

O protótipo possui terminal, painel web local limitado, serviço local, persistência SQLite, conexão com a mesa e fluxos de voz e LLM com escopos distintos. A base Node.js usa `node:sqlite` e a biblioteca de conexão mencionada; Python é usado na captura e transcrição. Essas escolhas descrevem o sistema existente, sem obrigar a nova arquitetura a reproduzir suas tabelas ou organização. O [inventário atual](sistema-atual/dominio/README.md), as especificações do sistema atual e o plano devem ser consultados antes de afirmar que um recurso está disponível.

O canal administrativo local existente tem limites próprios de autenticação e não representa isolamento entre usuários nem acesso seguro pela rede. O modelo de ACL e o executor central acima ainda não protegem automaticamente os caminhos existentes. O painel atual não é uma API geral para todas as operações. Migração, compatibilidade, preservação ou substituição de dados serão decididas antes de qualquer reconstrução.

## Documentação e validação

As especificações usam o [formato documentado](especificacoes/dominio/formato.md), estado explícito e contratos versionados. O mapa gerado mostra referências declaradas; não valida cardinalidade, comportamento ou aderência ao código. A conferência automática entre especificações, implementação e banco permanece pendente. Mantenha os documentos coerentes e execute as verificações exigidas em `AGENTS.md`.

Testes devem verificar regras, autorização, parâmetros, concorrência, cancelamento e falhas com banco temporário, transporte e mesa simulados quando aplicável. O projeto utiliza `node:test` e ESLint para Node.js, pytest e Ruff para Python e GitHub Actions para verificações compartilhadas, conforme configuração efetiva. Avaliações de voz e LLM devem usar cenários repetíveis e verificar ações e parâmetros deterministicamente; a LLM não é a única validação. Playwright é ferramenta para a futura interface web e para inspeção específica quando autorizada.

Teste simulado não comprova funcionamento de hardware, driver ou provedor real; envio não comprova efeito físico. Chamadas pagas, testes com mesa e alterações externas exigem execução explícita e registro separado. Consultar o [plano](plano-de-execucao.md) para resultados datados, pendências e limites.

## Questões abertas

Ainda precisam ser definidos, entre outros: módulos e contratos executáveis; identidade e conflitos da ACL; relação de etapa com estados e permissões; contrato de captura e mapeamento de canais; capacidades por modelo, adapter e firmware; contexto e formato final de propostas da LLM; e procedimento de reconstrução e dados. As pendências específicas estão nos contratos e no plano; não presumir que um exemplo ou o mapa gerado as resolva.
