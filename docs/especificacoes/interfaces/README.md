---
nome: "Interfaces de operação e terminal administrativo"
resumo: "Fronteiras comuns de operação, evolução da CLI, telas em Ink e interface web futura."
status: "em_construcao"
ultima_alteracao: "2026-12-03"
links_referencia: ["../../arquitetura.md", "../aplicacao/executor-operacoes.md", "../aplicacao/piloto-voz-retorno.md", "../aplicacao/casos-uso-pessoas-eventos.md", "../aplicacao/casos-uso-equipamentos.md", "../aplicacao/casos-uso-mesa.md", "../dominio/acesso/gestao-acesso.md", "https://github.com/vadimdemedes/ink", "https://modelcontextprotocol.io/specification/2025-11-25/server/tools"]
---
## Situação atual

- Entregas: INTERFACE-DISPATCH, INTERFACE-CLI, INTERFACE-WEB

# Interfaces de operação e terminal administrativo

## Fronteiras e decisões

O terminal administrativo usa JavaScript/React com [Ink](https://github.com/vadimdemedes/ink), que renderiza componentes no terminal, sem HTML ou navegador. Ink foi escolhido para a TUI; versão, compilação de JSX, componentes adicionais, empacotamento e compatibilidade com terminais serão decididos e testados na implementação. O projeto atual utiliza Node.js, mas o novo código e sua organização física ainda não estão definidos.

```mermaid
flowchart LR
    CLI["Linha de comando"] --> Porta
    TUI["Terminal: telas Ink"] --> Porta["Fronteira comum de operações"]
    WEB["Interface web futura"] --> Porta
    API["API HTTP futura"] --> Porta
    MCP["Servidor MCP futuro"] --> Porta
    Porta --> Executor["Executor e ACL"]
    Executor --> UC["Casos de uso e domínio"]
    UC --> Adaptadores["Persistência e adapters"]
```

As setas representam responsabilidades, não processos ou protocolo de implantação. A escolha entre chamada em processo e comunicação local entre processos permanece aberta; TUI não precisa depender de HTTP. O catálogo define quais operações cada interface expõe, com contrato tipado e verificação no executor. Não há chamada direta de tela a banco, websocket ou adapter de LLM; os casos de uso coordenam essas dependências. Catálogo de permissões, operações executáveis e identificação dos atores ainda estão incompletos.

## Evolução da interface de linha de comando

A CLI traduz argumentos em uma operação conhecida, com alvo e parâmetros tipados, e apresenta o resultado no terminal. A composição da aplicação fornece o contexto confiável do operador e as dependências. Consultas e escritas protegidas passam pela fronteira comum de operações. O executor aplica a autorização. Os casos de uso coordenam regras de negócio e observações, e o adapter comunica com a mesa. CLI e Ink usam essa fronteira com suas próprias formas de entrada e apresentação.

### M1 — Leitura e ajuste supervisionados no piloto

O comando [observar](../aplicacao/piloto-voz-retorno.md#cli-de-leitura-supervisionada) tem argumentos e JSON próprios e chama a composição de leitura via processo filho. A supervisão e os prazos desse processo pertencem ao diagnóstico de leitura. Ao acrescentar o primeiro comando de ajuste, separar a seleção do comando da validação de seus argumentos e da apresentação. O ajuste chama a operação de aplicação que verifica a configuração do piloto, os alvos, a observação e as travas. O contrato do piloto define a saída atual de observar.

### M2 — Comandos tipados e ACL persistida

Ligar os comandos de mute e fader à fronteira comum usando IDs de operações registrados e parâmetros definidos nos casos de uso. Resolver o ator via contexto confiável, fora dos argumentos do comando. O executor verifica ACL, operação, revisão e escopo de alvos afetados antes de cada efeito, conforme o [contrato de execução](../aplicacao/executor-operacoes.md). Acesso a SQLite e transporte da mesa entram pela composição. A forma de identidade e a escolha do transporte entre interface e aplicação continuam abertas nos respectivos contratos.

### M3 e M4 — Texto e voz

Se a CLI aceitar texto livre no M3, encaminhar a entrada ao harness para interpretação. As propostas passam pelas validações e pelo mesmo executor do comando tipado. No M4, a origem de voz e a etapa pertencem ao fluxo de voz. A CLI e o Ink podem reaproveitar os casos de uso que esse fluxo aciona. A exposição de cada operação em uma interface exige registro explícito.

### Contrato de um novo comando

Especificar somente o necessário para o comando em desenvolvimento. Registrar exemplos de invocação, operação e parâmetros aceitos, origem do contexto do ator, formato de saída, significado dos códigos de saída e comportamento em falha. Para operações da mesa, distinguir leitura atual, dado indisponível, envio, efeito observado e resultado desconhecido conforme aplicável. Testar pelo ponto de entrada, com dependências simuladas, o pedido construído, a saída e a recusa de entradas inválidas ou operações protegidas sem autorização. Para comandos de escrita, verificar que esses casos deixam o adapter sem chamada de efeito.

Se o formato publicado mudar, registrar a alteração e verificar os consumidores conhecidos do comando. Definir empacotamento, formato geral de saída ou novos comandos na entrega que precisar deles.

## Interface web futura

A interface web apresenta operações no navegador. Uma camada no servidor resolve o ator a partir de contexto confiável e encaminha consultas e alterações tipadas à mesma fronteira de operações que a CLI e o Ink. O executor aplica as permissões antes do acesso aos dados ou do efeito na mesa. A interface apresenta os dados e resultados autorizados pelo servidor.

Escopo de telas, tecnologia, autenticação, integração com a API e implantação serão definidos na especificação da entrega quando ela for priorizada.

## Protótipo local: dispatch fechado

O despachante captura uma cópia estruturada dos parâmetros antes de autorizar; autorizador e handler recebem cópias independentes desse retrato. Dados que não possam ser copiados são recusados antes da autorização. Mutações concorrentes da interface ou alterações pelo autorizador não modificam o que será executado. O ator continua fornecido pelo contexto confiável; a cópia não valida identidade, ACL, revisão ou efeitos externos.

O ator também é capturado e copiado separadamente para autorizador e handler, evitando que mutações durante a espera alterem a identidade entregue ao handler. A API experimental ainda recebe o ator na solicitação: somente uma camada confiável pode chamá-la, após resolver identidade; não é uma interface externa autenticada e não deve ser exposta diretamente. Valores que não possam ser copiados falham antes da autorização.

`src/interfaces/dispatch-operacoes.js` exporta `DespachanteOperacoes` como experimento em processo, sem TUI, API HTTP ou MCP. Sua construção recebe uma lista fechada de registros `{id, autorizar, executar}`; IDs devem ser não vazios e únicos e ambas as dependências devem ser funções. Não há registro dinâmico após construir o despachante.

`despachar({ator, operacao, parametros})` seleciona somente um ID presente no catálogo. O ator é argumento separado, fornecido pela camada chamadora; este protótipo não o autentica nem comprova sua origem confiável. `autorizar` recebe `{ator, operacao, parametros}` e deve retornar exatamente `true` para permitir; qualquer outro resultado nega sem chamar `executar`. A autorização é chamada em cada despacho imediatamente antes do handler, e o protótipo não concede permissões nem interpreta papéis. Operação desconhecida, ator ausente e forma inválida falham sem execução. Após autorização positiva, apenas o handler registrado recebe a solicitação; validação específica de parâmetros continua responsabilidade do contrato/handler de cada operação.

O formato de retorno local é `{estado: "negado"}` para recusa ou `{estado: "executado", resultado}` para handler executado. Erros lançados pela autorização ou pelo handler são propagados. Os testes injetam uma ACL falsa e funções inofensivas para verificar o limite de despacho; isso não valida nenhuma política de acesso real. O protótipo não expõe por si só qualquer operação, rota, tela ou controle de mesa e não resolve identidade, autorização por campo/escopo, revisão, concorrência, auditoria ou transporte.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.interface_operacao_terminal",
  "estado": "proposto",
  "fonte": "docs/especificacoes/interfaces/README.md",
  "campos": [
    {"nome": "tecnologia", "tipo": "texto", "restricoes": "obrigatoria; Ink escolhido para terminal; versao e empacotamento pendentes"},
    {"nome": "telaAtual", "tipo": "identificador de tela", "restricoes": "obrigatorio durante interacao; estado transitorio local; nao e autorizacao"},
    {"nome": "contextoOperador", "tipo": "contexto confiavel ou desconhecido", "restricoes": "resolvido fora da entrada da tela; mecanismo de identidade ainda pendente; desconhecido nao concede acesso"},
    {"nome": "estadoApresentacao", "tipo": "objeto", "restricoes": "estado temporario de navegacao, edicao e carregamento; nao e fonte de verdade para ACL ou mesa"},
    {"nome": "fronteiraOperacoes", "tipo": "dependencia de executor de operacoes autorizadas", "restricoes": "obrigatoria para operacoes protegidas; consultas e mutacoes passam pela mesma fronteira; transporte ainda nao escolhido"}
  ],
  "referencias_entidades": ["modelo.executor_operacoes_autorizadas"],
  "operacoes": [
    {"nome": "apresentarTela", "estado": "proposto_incompleto", "entrada": "identificador de tela e contexto autorizado", "saida": "visualizacao e acoes disponiveis", "regras": "apresentar somente dados recebidos autorizados; disponibilidade visual nao substitui ACL"},
    {"nome": "solicitarOperacao", "estado": "proposto_incompleto", "entrada": "operacao tipada, alvo e parametros coletados", "saida": "resultado ou erro autorizado", "regras": "encaminhar ao executor com contexto confiavel; nao executar operacao arbitraria nem inventar revisoes; sem confirmacao adicional"}
  ],
  "limitacoes": "Proposta nao implementada; identidade do terminal, catalogo executavel, operacoes por tela, formatacao e transporte pendentes. API e MCP nao estao especificados por completo."
}
```

## Padrão para documentação

Manter este documento como fonte da arquitetura de apresentação e do índice de telas. Especificações de domínio e casos de uso continuam fontes para regras, campos, operações, ACL e efeitos; a tela referencia esses contratos e não mantém outra cópia normativa. Ao detalhar uma tela, usar uma seção aqui; separar em arquivo próprio somente quando o tamanho ou a frequência de alteração justificarem e deixar link no índice. Não criar um arquivo por tela automaticamente.

Cada especificação detalhada de tela deve conter: identificador estável, estado e finalidade; navegação de entrada/saída; dados consultados e campos apresentados com referência à fonte; ações e identificadores das operações e parâmetros; autorização de operação e campos com referência à ACL; estados vazio, carregando, indisponível, negado e erro quando aplicáveis; alterações concorrentes, acessibilidade e testes; dependências e lacunas. Campo, operação ou permissão ainda não definidos devem ser marcados pendentes, não inventados. Uma tela pode combinar vários casos de uso; o catálogo de casos de uso não implica que todos estejam liberados na TUI.

Os blocos estruturados seguem o [formato único do projeto](../dominio/formato.md); o JSON é documentação e não valida automaticamente código nem cria rotas. Contratos futuros para API podem usar OpenAPI como representação HTTP, sem substituir regras compartilhadas; [OpenAPI](https://spec.openapis.org/oas/v3.1/) é uma especificação de interfaces HTTP. MCP tem ferramentas e schemas próprios; só expor ferramentas explicitamente autorizadas. Os contratos concretos, versões de protocolo, autenticação e transporte ficam para especificações próprias quando necessários.

## Padrões de interação da TUI

- Um menu inicial leva a áreas; listas permitem navegar, pesquisar e abrir detalhes. Formulários mostram rótulo, valor editável e erros; campos não autorizados são omitidos pelo resultado da aplicação, não apenas escondidos visualmente. Pesquisa, ordenação e indicação de omissões em campos restritos aguardam decisão de ACL.
- Setas, Tab, Enter e Esc são a proposta inicial para foco, seleção, ação e retorno. O atalho exato e conflitos com entrada de texto serão testados; tornar atalhos visíveis e não depender apenas de cores. Para alterações, o comando de salvar é a própria solicitação explícita; não criar etapa adicional de aprovação. Descartar edição local ainda não enviada não altera dados.
- Mostrar carregamento e resultado, com texto legível; lista vazia é diferente de falha ou ausência de acesso. Erros de validação apontam o campo quando permitido. Não preencher dado desconhecido com zero, vazio ou valor inventado. Sem ator resolvido, não disponibilizar operações protegidas.
- Quando aplicável, diferenciar dados persistidos de estado observado da mesa, observado anteriormente/desatualizado, desconhecido e desconectado. Diferenciar solicitação enviada, efeito observado e efeito desconhecido. Mudanças concorrentes devem retornar conflito quando o contrato exigir revisão; a tela não fabrica revisão, não reenvia alterações automaticamente e oferece atualização dos dados.
- A UI não decide autorização por visibilidade de botões e não recebe permissões de parâmetros fornecidos pelo usuário. Ao mudar o ator ou permissões, pedidos em andamento devem ser reavaliados pelo executor; mecanismo de identidade e de recuperação administrativa para terminal ainda não está definido. Sem isso, o uso protegido da TUI não está pronto para liberação.
- Preservar dados sensíveis e segredos: não exibi-los em mensagens ou logs; campos e operações de credenciais dependem de contrato próprio. Com terminal pequeno ou sem suporte interativo, apresentar erro legível ou comportamento alternativo definido antes de implementar; verificar encerramento e restauração do terminal. O Ink documenta suporte básico a leitor de tela, o que não dispensa testes da aplicação.

## Índice das telas propostas

Os nomes e a organização abaixo descrevem navegação proposta, não contratos executáveis completos nem funcionalidades já disponíveis. A ordem de implementação ainda não foi definida.

| Tela | Finalidade e ações propostas | Fontes e limites |
| --- | --- | --- |
| TUI-01 Início e diagnóstico | Navegar entre áreas e observar disponibilidade conhecida dos serviços e da mesa. | Estado desconhecido não é conexão; fontes e atualização pendentes. |
| TUI-02 Pessoas | Listar, consultar, cadastrar, alterar e remover pessoas; gerenciar opções permitidas de papéis e equipamentos. | [Pessoas e eventos](../aplicacao/casos-uso-pessoas-eventos.md); campos, operações e ACL individuais pendentes. |
| TUI-03 Equipamentos e conexões | Consultar e gerir equipamentos, portas pertencentes ao equipamento e conexões; visualizar caminho quando autorizado. | [Equipamentos EQ-01 a EQ-07](../aplicacao/casos-uso-equipamentos.md); vínculo registrado não prova conexão física. |
| TUI-04 Equipes e eventos | Gerir equipes, participantes, perfis e equipamentos atribuídos; consultar e trocar etapa explicitamente. | [Pessoas e eventos](../aplicacao/casos-uso-pessoas-eventos.md) e [equipamentos EQ-08](../aplicacao/casos-uso-equipamentos.md); efeitos de etapa e falhas dependem de contrato. |
| TUI-05 Perfis e acessos | Consultar e ajustar perfis e concessões por operação, campo e escopo, quando autorizados. | [Gestão de acesso](../dominio/acesso/gestao-acesso.md); identidade, hierarquia e recuperação pendentes. |
| TUI-06 Mesa | Consultar canais, saídas e controles e solicitar operações disponíveis para a mesa. | [Casos de uso da mesa](../aplicacao/casos-uso-mesa.md); capacidade e efeitos dependem de adapter e estado observado. |
| TUI-07 Áudio e voz | Consultar disponibilidade e configurar origem de voz e vínculos, sem inferir identidade do falante. | [Captura](../integracoes/capturador-audio.md) e [origem](../dominio/voz/origem-voz.md); mapeamento USB e identidade dependem de verificação. |
| TUI-08 Configuração e recuperação | Consultar e corrigir configurações e acessos administrativos; outras funções administrativas somente com contrato. | Identidade, segurança, recuperação, backup e restauração ainda dependem de contratos próprios. |

Exemplo de detalhamento: em TUI-03, a consulta de equipamentos referencia `EQ-02`; o resultado é filtrado pela ACL e falha não vira lista vazia. Abrir um item leva ao detalhe; criação e alteração referenciam `EQ-01` e `EQ-03`, com tipos, campos, permissões e revisões definidos nos respectivos contratos antes de liberar. O acionamento explícito de salvar solicita a operação, sem confirmação adicional. `EQ-04` remove o equipamento e desvincula referências conforme seu contrato; remoção de porta ou conexão tem regras próprias. Nenhuma dessas operações está implementada por esta especificação.

## Testes e limites

Na implementação, testar navegação, foco, formulários, erros, redimensionamento e encerramento com fronteira de operações simulada; comparar os pedidos com os contratos, sem acessar dados ou mesa reais. Testar consulta filtrada, ausência de ator, negação, revisão conflitante, mudanças de permissão, desconexão e resposta tardia; telas não devem contornar o executor. Avaliar a [biblioteca de testes do Ink](https://github.com/vadimdemedes/ink-testing-library) com o padrão `node:test` do projeto. Verificação no Windows Terminal e leitor de tela reais permanece posterior; não presumir acessibilidade ou compatibilidade a partir de teste simulado.

A [especificação MCP consultada](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) recomenda confirmação humana para invocações de ferramentas, mas a decisão atual do usuário é executar pedidos completos e autorizados sem confirmação adicional. Esta diferença deve ser avaliada ao integrar um cliente MCP: ele pode ter seu próprio fluxo; não foi decidido alterá-lo nem afirmar conformidade integral com essa recomendação. A versão efetivamente adotada, a identidade e o modelo de autorização do cliente ainda estão pendentes.
