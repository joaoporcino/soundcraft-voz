---
nome: "Interfaces de operação e terminal administrativo"
resumo: "Fronteiras comuns de operação, evolução da CLI, telas em Ink e interface web futura."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["cli/especificacao.md", "tui/especificacao.md", "api-local/especificacao.md", "../../arquitetura.md", "../aplicacao/executor-operacoes.md", "../aplicacao/piloto-voz-retorno.md", "../aplicacao/casos-uso-pessoas-eventos.md", "../aplicacao/casos-uso-equipamentos.md", "../aplicacao/casos-uso-mesa.md", "../dominio/acesso/gestao-acesso.md", "https://github.com/vadimdemedes/ink", "https://modelcontextprotocol.io/specification/2025-11-25/server/tools"]
---
## Situação atual

- Entregas: INTERFACE-DISPATCH, INTERFACE-CLI, INTERFACE-WEB, INTERFACE-TUI

# Interfaces de operação e terminal administrativo

## Fronteiras e decisões

O terminal administrativo usa JavaScript/React com [Ink](https://github.com/vadimdemedes/ink), que renderiza componentes no terminal, sem HTML ou navegador. Ink foi escolhido para a TUI. Versão, módulos, entrada, organização do código e terminal sem TTY estão nas [decisões técnicas da TUI](tui/especificacao.md#decisões-técnicas). Empacotamento e compatibilidade com terminais reais continuam pendentes.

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

## Especificações por interface

- [Linha de comando (CLI)](cli/especificacao.md) descreve a descoberta de comandos, a execução, a saída e a evolução por marco.
- [Terminal administrativo (TUI)](tui/especificacao.md) descreve as decisões técnicas, as telas detalhadas e os testes.
- [API local para programas externos](api-local/especificacao.md) propõe a API HTTP local e o módulo do Holyrics. Não está implementada.
- Cada interface tem um diretório próprio com `especificacao.md` como ponto de entrada. Este índice concentra as decisões compartilhadas.

## Catálogo comum e exposição por interface

A aplicação mantém um catálogo fechado de operações registradas com ID estável, contrato de entrada e resultado e implementação executável. Cada operação declara as interfaces nas quais pode aparecer. A composição carrega registros da aplicação e entrega a cada interface uma projeção do mesmo catálogo. Apenas operações explicitamente expostas entram na projeção. O contrato da operação é a fonte de tipos e restrições.

A CLI monta comandos e ajuda dessa projeção. O Ink pode montar listas de ações e formulários simples quando os parâmetros forem representáveis. API e MCP podem derivar descrições e ligações com operações a partir dos contratos próprios de rotas e ferramentas. Telas específicas e fluxos de navegação têm desenho próprio. A interface web fica fora da geração de telas por catálogo.

Novos registros são incorporados ao compor a aplicação. Argumentos, conteúdo de configuração não confiável e propostas de LLM não registram código ou operações. A exposição é checada no despacho e a ACL é reavaliada pelo executor conforme o ator, alvo, campo e efeito. A projeção divulga somente operações e dados autorizados segundo o contrato da interface.

### Critério de aceite da integração com o catálogo

- A primeira operação de cada interface nova é definida uma vez na composição da aplicação. A interface deriva sua apresentação desse registro. Se a operação já existe em outra interface, publicar o mesmo ID e reaproveitar seu contrato e caso de uso.
- Testar pela entrada normal de cada interface, simulando as integrações externas. Quando duas interfaces publicarem a mesma operação, verificar que ambas passam pela fronteira autorizada e despacham o mesmo ID e os mesmos parâmetros tipados ao mesmo caso de uso. Uma operação adicional com parâmetros já suportados deve aparecer e executar a partir do registro no catálogo, sem uma lista de operações mantida pela interface.
- Verificar que uma operação sem exposição para a interface fica fora da projeção e é recusada por chamada direta do ID. Se a concessão mudar após a descoberta, o executor deve recusar o pedido antes do efeito.

Um ensaio com catálogo próprio registra essa limitação e a demonstração exigida para integrar ao catálogo comum. O teste isolado comprova o comportamento ensaiado. A integração com uma interface é comprovada pelos critérios acima.

A composição local do piloto usa a fachada em processo para projetar os registros por interface e encaminhar pedidos tipados ao despachante. Um ID ausente da projeção é recusado na fachada. Identidade e dependências da sessão são fornecidas pela composição, separadas dos parâmetros. A [operação de nível no retorno](../aplicacao/retorno-texto-acl.md#operação-compartilhada) usa essa fronteira nas entradas direta e interpretada.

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
  "fonte": "docs/especificacoes/interfaces/indice.md",
  "campos": [
    {"nome": "tecnologia", "tipo": "texto", "restricoes": "obrigatoria; Ink 8.0.0 com React 19.3.1 no terminal; empacotamento pendente"},
    {"nome": "telaAtual", "tipo": "identificador de tela", "restricoes": "obrigatorio durante interacao; estado transitorio local; nao e autorizacao"},
    {"nome": "contextoOperador", "tipo": "contexto confiavel ou desconhecido", "restricoes": "resolvido fora da entrada da tela; no terminal, a identidade de terminal local da CLI, sem autenticacao; desconhecido nao concede acesso"},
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

Os nomes e a organização abaixo descrevem navegação proposta, não contratos executáveis completos nem funcionalidades já disponíveis. TUI-01 a TUI-05 e o vínculo de entrada do computador de TUI-07 têm [contrato detalhado](tui/especificacao.md). A [ficha de configurações da instalação](tui/especificacao.md#configurações-da-instalação) está disponível no terminal administrativo.

| Tela | Finalidade e ações propostas | Fontes e limites |
| --- | --- | --- |
| [TUI-01 Início e diagnóstico](tui/especificacao.md#tui-01-início-e-diagnóstico) (especificada) | Navegar entre áreas e observar disponibilidade conhecida dos serviços e da mesa. | Estado desconhecido não é conexão; fontes e atualização pendentes. |
| [TUI-02 Pessoas](tui/especificacao.md#tui-02-pessoas) (especificada) | Listar, consultar, cadastrar, alterar e remover pessoas; gerenciar opções permitidas de papéis e equipamentos. | [Pessoas e eventos](../aplicacao/casos-uso-pessoas-eventos.md); campos, operações e ACL individuais pendentes. |
| [TUI-03 Equipamentos e conexões](tui/especificacao.md#tui-03-equipamentos-e-conexões) (especificada) | Consultar e gerir equipamentos, alterar suas portas e a conexão de rede da mesa. Exclusão, inclusão e remoção de portas, conexões entre portas e caminho aparecem como indisponíveis. | [Equipamentos EQ-01 a EQ-07](../aplicacao/casos-uso-equipamentos.md); vínculo registrado não prova conexão física. |
| [TUI-04 Equipes e eventos](tui/especificacao.md#tui-04-equipes-e-eventos) (especificada) | Gerir equipes, participantes, papéis no evento, equipamentos atribuídos e etapas; consultar o evento atual e selecioná-lo. A troca de etapa aparece como indisponível. | [Pessoas e eventos](../aplicacao/casos-uso-pessoas-eventos.md) e [equipamentos EQ-08](../aplicacao/casos-uso-equipamentos.md); a troca de etapa não tem operação no catálogo comum, e seus efeitos e falhas dependem de contrato. |
| [TUI-05 Perfis e acessos](tui/especificacao.md#tui-05-perfis-e-acessos) (especificada) | Consultar e ajustar perfis, perfis das pessoas e concessões operacionais por operação e escopo, quando autorizados. Concessões por campo e catálogo de permissões aparecem como indisponíveis. | [Gestão de acesso](../dominio/acesso/gestao-acesso.md); identidade, hierarquia e recuperação pendentes. |
| TUI-06 Mesa | Consultar canais, saídas e controles e solicitar operações disponíveis para a mesa. | [Casos de uso da mesa](../aplicacao/casos-uso-mesa.md); capacidade e efeitos dependem de adapter e estado observado. |
| [TUI-07 Áudio e voz](tui/especificacao.md#tui-07-áudio-e-voz) (especificada em parte) | Ver, definir, trocar e remover de qual entrada do computador vem a voz de cada pessoa. Origem de voz por evento e disponibilidade do serviço continuam propostas; a tela não infere a identidade do falante. | [Captura](../integracoes/capturador-audio.md) e [origem](../dominio/voz/origem-voz.md); mapeamento USB e identidade dependem de verificação. |
| TUI-08 Configurações da instalação | Consultar e alterar rede da mesa, palavra de aviso, limite sem pedido e serviço de voz. | Identidade, segurança, recuperação, backup e restauração ainda dependem de contratos próprios. |

Exemplo de detalhamento: em TUI-03, a consulta de equipamentos referencia `EQ-02`; o resultado é filtrado pela ACL e falha não vira lista vazia. Abrir um item leva ao detalhe; criação e alteração referenciam `EQ-01` e `EQ-03`, com tipos, campos, permissões e revisões definidos nos respectivos contratos antes de liberar. O acionamento explícito de salvar solicita a operação, sem confirmação adicional. `EQ-04` remove o equipamento e desvincula referências conforme seu contrato; remoção de porta ou conexão tem regras próprias. As operações disponíveis no terminal são as da [TUI-03](tui/especificacao.md#tui-03-equipamentos-e-conexões); este índice não implementa nenhuma.

## Testes e limites

Na implementação, testar navegação, foco, formulários, erros, redimensionamento e encerramento com fronteira de operações simulada; comparar os pedidos com os contratos, sem acessar dados ou mesa reais. Testar consulta filtrada, ausência de ator, negação, revisão conflitante, mudanças de permissão, desconexão e resposta tardia; telas não devem contornar o executor. Avaliar a [biblioteca de testes do Ink](https://github.com/vadimdemedes/ink-testing-library) com o padrão `node:test` do projeto. Verificação no Windows Terminal e leitor de tela reais permanece posterior; não presumir acessibilidade ou compatibilidade a partir de teste simulado.

A [especificação MCP consultada](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) recomenda confirmação humana para invocações de ferramentas, mas a decisão atual do usuário é executar pedidos completos e autorizados sem confirmação adicional. Esta diferença deve ser avaliada ao integrar um cliente MCP: ele pode ter seu próprio fluxo; não foi decidido alterá-lo nem afirmar conformidade integral com essa recomendação. A versão efetivamente adotada, a identidade e o modelo de autorização do cliente ainda estão pendentes.
