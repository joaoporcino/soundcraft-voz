---
nome: "Terminal administrativo em Ink"
resumo: "Decisões técnicas, telas TUI-01 (início e diagnóstico), TUI-02 (pessoas), TUI-03 (equipamentos e conexões), TUI-04 (equipes e eventos), TUI-05 (perfis e acessos), TUI-06 (mesa), TUI-07 (áudio e voz) e a tela Instalação e testes do terminal administrativo."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["../indice.md", "../cli/especificacao.md", "../../aplicacao/executor-operacoes.md", "../../aplicacao/casos-uso-pessoas-eventos.md", "../../aplicacao/casos-uso-equipamentos.md", "../../dominio/instalacao/conexao-mesa.md", "../../dominio/eventos/evento.md", "../../dominio/eventos/etapa.md", "../../dominio/eventos/calendario.md", "../../dominio/eventos/participante-evento.md", "../../dominio/eventos/uso-equipamento-evento.md", "../../dominio/acesso/gestao-acesso.md", "../../dominio/pessoas/papel.md", "../../../arquitetura.md", "https://github.com/vadimdemedes/ink", "https://github.com/vadimdemedes/ink-testing-library", "https://react.dev/learn/synchronizing-with-effects", "https://react.dev/learn/extracting-state-logic-into-a-reducer"]
---

## Situação atual

- Entregas: INSTALADOR, VOZ-PALAVRA-DE-AVISO, INTERFACE-TUI, DOMINIO-CALENDARIO, INSTALACAO-CONEXAO-PORTAS, ACL-UNICA

# Terminal administrativo em Ink

## Objetivo e escopo

Operar os cadastros por um terminal interativo, pela mesma [fronteira e catálogo comum](../indice.md#catálogo-comum-e-exposição-por-interface) que a CLI usa. Este documento detalha TUI-01 a TUI-06, a parte de [TUI-07](#tui-07-áudio-e-voz) que vincula a entrada do computador a cada pessoa e a consulta do [levantamento da instalação](#instalação-levantamento-cadastrado). TUI-06 opera só a mesa simulada. A [ficha de configurações](#configurações-da-instalação) reúne a edição dos valores comuns à instalação. A mesa física e a recuperação seguem indisponíveis.

## Decisões técnicas

### Versões e módulos

| Decisão | Motivo |
| --- | --- |
| `ink` 8.0.0 e `react` 19.3.1, em versão exata | Ink 8 é a versão vigente e exige Node 22 ou superior e React 19.3 ou superior. O projeto exige Node 22.13 ou superior. |
| `ink-testing-library` 4.0.0 como dependência de desenvolvimento | Exercita teclado e quadros sem terminal real. Não recebe publicação desde 2024, e os testes também servem de prova de compatibilidade com o Ink adotado. |
| Sem adaptação para CommonJS | O `package.json` declara `"type": "module"`. O Ink, publicado só como ESM, é importado diretamente. |
| Arquivos `.js` com `createElement`, sem JSX e sem etapa de build | O Node não transforma JSX. Arquivos `.jsx` ficariam fora do lint, da verificação de fronteiras e do padrão de testes. |
| Campo e lista próprios, sem `ink-text-input`, `ink-select-input` ou `@inkjs/ui` | Estas telas precisam só de acrescentar e apagar texto e de um índice controlado, com janela de rolagem. Os pacotes estão sem publicação há mais de um ano e não declaram suporte específico ao Ink 8. O campo fica atrás de `FormularioOperacao`, o que permite adotar `ink-text-input` quando houver cursor, máscara ou edição no meio do texto. |
| Sem biblioteca de estado ou de cache | Repetição e cache automáticos conflitam com a regra de não reenviar. A pilha de telas não tem estados concorrentes que peçam uma máquina de estados. |

### Achados de laboratório sobre a apresentação

Verificados em 23/12/2026 com `ink` 8.0.0, fora do repositório, salvo quando a fonte é uma lista publicada. Nada foi conferido em console ou leitor de tela reais.

| Achado | Consequência no projeto | Fonte |
| --- | --- | --- |
| O Ink 8 ignora `NO_COLOR`: o `chalk` 6.0.1 que ele usa não lê a variável. | A entrada lê `NO_COLOR` e passa `cor: false` às telas. | Laboratório: com `NO_COLOR=1` a saída manteve o código de cor. [Convenção NO_COLOR](https://no-color.org/). |
| `FORCE_COLOR=0` apaga também o negrito e o inverso. | Não serve de modo sem cor, porque o foco perderia o negrito. | Laboratório: saída em texto puro. |
| `ink-table` 3.1.0 não carrega com o Ink 8 (`ERR_REQUIRE_ASYNC_MODULE`). | As colunas são montadas com `Box` de largura fixa. | Laboratório. |
| Glifos fora do WGL4, como `╭`, `❯` e `✔`, podem não aparecer no console clássico do Windows. | A saída própria usa só o conjunto WGL4. | [Windows Glyph List 4](https://en.wikipedia.org/wiki/Windows_Glyph_List_4). A falta no console clássico é inferência, não testada. |
| No modo de leitor de tela do Ink, papéis e estados saem em inglês (`list: listitem: (selected)`). | O foco é anunciado por texto próprio, `selecionado`, sem papéis ARIA. | Laboratório e [README do Ink](https://github.com/vadimdemedes/ink#screen-reader-support). |
| `@inkjs/ui` 2.0.0 renderiza, mas está sem publicação desde 05/2024, e o `Select` não anuncia o item selecionado ao leitor de tela. | Não adotado: mudaria a regra de fronteiras e traria quatro dependências. Os componentes são próprios. | Laboratório e [ink-ui](https://github.com/vadimdemedes/ink-ui). |

### Decisões do usuário em 23/12/2026

- **Busca:** o usuário decidiu que as listas têm busca pela tecla `/`.
- **Confirmação:** o usuário decidiu manter a ação como a própria solicitação, sem confirmação adicional, também em exclusões, revogações e remoções.
- **Cores:** o usuário decidiu usar as cores ANSI do terminal, sem cores fixas em hexadecimal.

### Referências de design

As páginas foram lidas como texto em 23/12/2026; nenhuma captura de tela foi vista.

| Referência | O que inspirou |
| --- | --- |
| [Shopify CLI, componentes Ink](https://github.com/Shopify/cli/tree/main/packages/cli-kit/src/private/node/ui/components) | Grupos com título, `>` e cor no item em foco, estados de lista, contagem de itens e erro junto do campo. |
| [Claude Code, modo de leitor de tela](https://code.claude.com/docs/en/accessibility.md) | Texto linear sem caixas, sem tela alternativa e rótulos de erro e aviso em texto. |
| [GitHub Copilot CLI](https://blog.github.com/engineering/from-pixels-to-characters-the-engineering-behind-github-copilot-clis-animated-ascii-banner/) | Cores por função em ANSI e adaptação a tela estreita. |
| [GitHub CLI acessível](https://blog.github.com/engineering/user-experience/building-a-more-accessible-github-cli/) | Progresso em texto estático, sem spinner, e cores ANSI que respeitam o tema do terminal. |
| [Huh](https://github.com/charmbracelet/huh) | Validação por campo e alternativa acessível ao formulário. |
| [k9s](https://k9scli.io/topics/commands/) | `/` para filtrar e Esc para sair do filtro. |
| [Textual, Footer](https://textual.textualize.io/widgets/footer/) | Rodapé com as teclas da tela atual. |
| [btop](https://github.com/aristocratos/btop) | Apresentação compatível com console antigo, sem cantos arredondados. |

### Entrada e terminal

- O ponto de entrada é `soundcraft tui` (`npm run soundcraft -- tui`). É um nome reservado do executável, fora do catálogo de operações: abrir o terminal não é uma operação. A ajuda da raiz do `soundcraft` o menciona. `soundcraft tui --help` mostra o uso.
- React e Ink são importados por `import()` somente depois de conferir o terminal. Os demais comandos da CLI não os carregam. A carga do Ink mediu cerca de 3,5 s na máquina de desenvolvimento, e a entrada escreve um aviso de carregamento antes dela.
- Entrada ou saída sem TTY: mensagem legível em `stderr`, indicação da CLI, código 1, sem abrir o banco nem esperar entrada. Argumento depois de `tui` é erro de uso, código 2. Encerramento pelo operador, código 0.
- O terminal usa a tela alternativa e restaura o modo de entrada ao sair. `Ctrl+C` encerra em qualquer tela. O modo interativo é declarado ao Ink depois de conferir o TTY, para que um ambiente identificado como CI não adie a escrita.
- Abaixo de 40 colunas ou 12 linhas, a tela mostra o aviso de terminal pequeno, ignora ações e aceita `q` ou `Ctrl+C`. A tela atual continua montada, com o que foi digitado, e volta ao redimensionar.

### Identidade no terminal

**Decisão do usuário (23/12/2026):** "por tui deve sempre ser acessado como adm, não faz distincao de quem esta acessando". A identidade é a mesma da [CLI](../cli/especificacao.md#acesso-administrativo-inicial): o [terminal local](../../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador), criado pela composição e separado dos parâmetros. Nenhuma tela lê ou altera a identidade, e não há autenticação: a proteção é o acesso ao computador. O banco vem de `SOUNDCRAFT_BANCO`, com o mesmo padrão da CLI. `SOUNDCRAFT_OPERADOR` não é lida.

### Composição e fronteiras

| Nível | Módulo | Conhece |
| --- | --- | --- |
| Composição | [composicao/terminal.js](../../../../src/composicao/terminal.js) | banco, identidade do terminal e registros do catálogo |
| Entrada | [tui-entrada.js](../../../../src/interfaces/tui-entrada.js) | composição, fachada, Ink e fluxos do processo |
| Telas | [src/interfaces/tui](../../../../src/interfaces/tui/aplicativo.js) | a porta `{listar, despachar}`, Ink e React |

- A interface não escolhe adapter nem armazenamento; a composição escolhe. `criarComposicaoTerminal` recebe o ambiente e é a mesma da CLI, de modo que trocar o banco altera somente a composição.
- `criarOperacoesComuns()` devolve os registros de mesa e de gestão. A CLI e o terminal partem dessa lista. Os comandos do piloto continuam presos aos handlers da CLI e ficam fora do terminal.
- Uma operação aparece no terminal somente com `exposicao.tui`. Hoje: `vinculo_retorno_consultar`, `vinculo_retorno_definir`, `vinculo_retorno_remover`, `pessoa_listar`, `pessoa_consultar`, `pessoa_cadastrar`, `pessoa_atualizar`, `pessoa_inativar`, `pessoa_reativar`, `equipamento_listar`, `equipamento_consultar`, `equipamento_cadastrar`, `equipamento_atualizar`, `equipamento_atualizar_porta`, `equipamento_inativar`, `equipamento_reativar`, `conexao_mesa_consultar`, `conexao_mesa_salvar`, `equipe_criar`, `equipe_consultar`, `equipe_listar`, `equipe_atualizar`, `equipe_adicionar_integrante`, `equipe_remover_integrante`, `equipe_excluir`, `evento_criar`, `evento_atualizar`, `evento_consultar`, `evento_listar`, `evento_adicionar_participante`, `evento_remover_participante`, `evento_adicionar_equipamento`, `evento_remover_equipamento`, `evento_selecionar`, `evento_atual`, `evento_encerrar`, `evento_ocorrencia_criar`, `evento_ocorrencia_alterar`, `evento_ocorrencia_remover`, `evento_ocorrencia_listar`, `instalacao_limite_evento_consultar`, `instalacao_limite_evento_definir`, `evento_excluir`, `evento_etapa_listar`, `evento_etapa_consultar`, `evento_etapa_criar`, `evento_etapa_renomear`, `evento_etapa_excluir`, `evento_etapa_definir_perfil`, `evento_etapa_remover_perfil`, `evento_etapa_vincular_configuracao`, `evento_etapa_desvincular_configuracao`, `evento_etapa_atual`, `evento_etapa_trocar`, `papel_cadastrar`, `papel_consultar`, `papel_listar`, `papel_atualizar`, `papel_excluir`, `pessoa_associar_papel`, `pessoa_remover_papel`, `acl_permissoes`, `acl_consultar`, `acl_conceder`, `acl_revogar`, `vinculo_entrada_consultar`, `vinculo_entrada_definir`, `vinculo_entrada_remover`, `entrada_computador_listar`, `entrada_computador_consultar`, `entrada_computador_definir`, `entrada_computador_remover`, `instalacao_palavra_aviso_consultar`, `instalacao_palavra_aviso_definir`, `instalacao_configuracoes_consultar`, `instalacao_servico_voz_consultar`, `instalacao_servico_voz_definir` e `historico_consultar_piloto`, além das [operações de mesa](#tui-06-mesa), com os mesmos IDs, contratos e execução da CLI. A tela Instalação acrescenta `instalacao_topologia_consultar`, consulta do catálogo comum exposta só no terminal (na CLI, o documento completo sai em `instalacao ler`).
- [fronteira.js](../../../../src/interfaces/tui/fronteira.js) cria um contexto por pedido e devolve o resultado publicado pela operação. A porta chega às telas por um único contexto React.
- A [regra de fronteiras](../../infra/aderencia.md#dependências-entre-camadas) permite em `src/interfaces/tui/` somente módulos do próprio diretório, `ink` e `react`, e recusa `process`, `fetch` e `WebSocket`.

### Estado, pedidos e desfechos

- A navegação é uma pilha de telas com um redutor puro. Só o topo é montado. A lista lembra o filtro e o item selecionado. Cada tela recebe a chave da sua entrada na pilha, que descarta o estado de outra tela. Como a identidade do terminal é fixa por processo, não há geração de ator: ela entra junto com uma identidade que possa mudar.
- Consultas rodam ao entrar na tela ou a pedido, com sinal de cancelamento e descarte de resposta substituída. As operações de gestão são síncronas e ignoram o sinal.
- Alterações saem somente de um evento do operador. Há um envio por vez, a tela ignora teclas até a resposta, e não há reenvio nem cancelamento. Salvar é a própria solicitação, sem confirmação adicional.
- Os desfechos são classificados em um módulo puro: `dados`, `vazio`, `persistido`, `invalido`, `recusado`, `conflito`, `ausente`, `indisponivel`, `falha` e `efeito_desconhecido`. Uma exceção ou um estado não reconhecido em uma alteração é `efeito_desconhecido`. Vazio exige resposta de sucesso.
- A mensagem de recusa repete códigos e mensagens conhecidas do domínio. Outro texto de exceção é substituído por uma mensagem genérica. Caracteres de controle são removidos dos dados antes de escrever no terminal.

### Carregamento de tela

São carregamento de tela todas as consultas que a TUI faz para montar uma vista, ao entrar, ao voltar ou ao recarregar com `r` e `i`: `pessoa_listar`, `pessoa_consultar`, `equipamento_listar`, `equipamento_consultar`, `conexao_mesa_consultar`, `vinculo_entrada_consultar`, `vinculo_retorno_consultar`, `equipe_listar`, `equipe_consultar`, `evento_listar`, `evento_consultar`, `evento_atual`, `evento_etapa_listar`, `evento_etapa_consultar`, `evento_ocorrencia_listar`, `instalacao_limite_evento_consultar`, `instalacao_palavra_aviso_consultar`, `papel_listar`, `papel_consultar`, `acl_permissoes`, `acl_consultar`, `instalacao_topologia_consultar`, `entrada_computador_listar`, `entrada_computador_consultar`, `historico_consultar_piloto` e `processamentos_canal_mesa` (o valor atual na tela Mesa). O pedido à porta leva `carregamentoDeTela: true`, separado dos parâmetros, e não [conta como pedido](../../dominio/eventos/calendario.md#limite-de-inatividade-pu-40) para o limite de inatividade (confirmado pelo usuário em 23/12/2026, "Não renovar"). As alterações disparadas pelo operador não levam a declaração e contam.

### Arquivo de cadastro ausente ou ilegível

Quando o arquivo de cadastro não é encontrado (`cadastro_ausente`), não pode ser lido (`arquivo_ilegivel`) ou não contém JSON (`json_invalido`), o início e as consultas de lista e detalhe dizem o que houve, mostram o caminho usado e orientam a conferir `SOUNDCRAFT_BANCO`. A composição produz o texto, com o local que ela escolheu; a interface não lê a variável nem abre o arquivo. A fronteira do terminal acrescenta o texto à resposta como `explicacao`, também quando a operação responde só uma falha genérica de leitura. A CLI escreve o mesmo texto em `stderr`, quando o resultado é um desses três códigos e o arquivo de cadastro o confirma, e mantém o JSON de `stdout`. Nenhum arquivo é criado.

### Validação e erros por campo

A fachada valida os parâmetros quando a exposição declara `validarParametros`, como as do terminal. A regra fica em [validacao-parametros.js](../../../../src/aplicacao/operacoes/validacao-parametros.js), a mesma do parser da CLI. O pedido inválido retorna `{estado: "invalido", erros: [{campo, codigo}]}`, com `obrigatorio`, `invalido` ou `desconhecido`, sem autorizar nem executar. A tela só mostra esses erros no campo. Recusas do domínio chegam como texto, sem campo, e aparecem no rodapé do formulário, preservando o que foi digitado. Uma tela pode ligar o motivo a um campo e explicá-lo junto dele. O comportamento da CLI é o mesmo.

No formulário, Enter ou Tab que passam por um campo obrigatório vazio deixam nele o aviso de preenchimento, sem impedir o avanço. Texto digitado ou colado num campo de escolha não é guardado: o formulário diz para usar ←/→ (ou Enter, no campo que abre uma lista) e, se houver um campo de texto vazio antes, qual é ele. Espaço continua trocando a opção. A escolha obrigatória com um único valor no catálogo vem preenchida.

## Interação comum

| Tecla | Efeito |
| --- | --- |
| Setas, Tab e Shift+Tab | movem o foco |
| 1 a 9 | abrem o item numerado, só nos menus de navegação (início e menus de área) |
| / | inicia a busca, só nas listas |
| Enter | abre, executa, avança o campo ou salva no item `[Salvar]` |
| Esc | limpa a busca, quando houver; senão volta; em formulário, descarta a edição local; no início, sai |
| q | sai, no início e no aviso de terminal pequeno |
| a | abre o evento atual, só no início |
| Ctrl+C | sai |

O foco é marcado por `>` e negrito, sem depender de cor. Cada tela mostra seus atalhos. Os atalhos numéricos não executam ações de um detalhe, para que um toque não altere nem exclua um registro.

## Apresentação

Vale para TUI-01 a TUI-07. Não muda operações, parâmetros, desfechos nem a regra de que a ação é a própria solicitação.

### Faixas

Toda tela tem três faixas:

1. **Cabeçalho:** o caminho desde o início, derivado da pilha de navegação (`Início > Pessoas > João`). Abaixo de 60 colunas, encurta para `.. > João`. No início, o título e `Terminal local: acesso administrativo`.
2. **Corpo:** no máximo uma moldura, com o título da tela em CAIXA ALTA e negrito. A única moldura interna é a caixa de recusa do formulário.
3. **Rodapé:** a mensagem do último resultado e, sempre, as teclas válidas na tela.

### Funções visuais

As cores são as do terminal, pelos nomes ANSI, sem valores hexadecimais nem cor de fundo. Nenhuma informação depende só de cor.

| Função | Com cor | Equivalente sem cor, sempre presente |
| --- | --- | --- |
| Foco | ciano | `> ` e negrito |
| Sucesso | verde | `OK:` |
| Erro | vermelho | `ERRO:` |
| Aviso, conflito ou efeito desconhecido | amarelo | `AVISO:` |
| Inativo ou indisponível | esmaecido | `[inativa]`, `[inativo]`, `(indisponível)` |
| Título e moldura | azul | CAIXA ALTA e negrito |

A moldura usa o estilo `single`. A saída própria usa só caracteres do conjunto WGL4, presente no console clássico do Windows: sem cantos arredondados, `❯` ou `✔`, e sem emoji.

### Listas, menus, detalhes e formulários

- **Menus:** itens em grupos com título, uma linha que descreve o item em foco e o número de atalho.
- **Listas:** colunas de largura fixa, com o excesso truncado, e a contagem `itens X-Y de N` dos registros. Os itens de criação e os indisponíveis não entram na contagem.
- **Detalhes:** rótulos alinhados, ações separadas dos dados, ação destrutiva por último entre as disponíveis e indisponíveis em grupo próprio.
- **Formulários:** `*` marca o campo obrigatório no catálogo; a descrição do campo em foco aparece abaixo dele; o erro aparece junto do campo; a recusa do domínio aparece em uma caixa `ERRO:` ou `AVISO:` acima de `[Salvar]`, preservando o que foi digitado.

### Busca

Nas listas, `/` abre a busca. O filtro se aplica enquanto se digita, sem distinguir maiúsculas nem acentos (`normalize("NFD")` sem as marcas), sobre os textos das colunas dos registros já consultados, sem novo pedido. Com texto, a lista mostra só os registros encontrados, sem os itens de criação e indisponíveis. Durante a busca, letras como `r`, `i` e `q` são texto; setas e Tab movem, Enter abre o item em foco, Backspace apaga e Esc limpa e encerra a busca. A busca é lembrada ao voltar do detalhe.

### Estados

| Estado | Apresentação |
| --- | --- |
| Carregando | `Carregando…`, texto estático, sem animação |
| Vazio | a mensagem da lista e, quando houver criação, o convite para cadastrar |
| Erro de consulta | `ERRO:`, o motivo e `r: tentar de novo`, sem itens nem ações de escrita |
| Busca sem resultado | `Nada encontrado para "texto". Esc limpa a busca.` |

### Altura e largura

Abaixo de 60 colunas ou de 18 linhas, a tela omite molduras, grupos e descrições para caber no terminal. Listas e menus mostram uma janela em torno do foco.

### Sem cor e leitor de tela

- **Sem cor:** com `NO_COLOR` não vazio, a entrada passa `cor: false` às telas, porque o Ink 8 não lê a variável. Nenhuma cor é emitida; negrito e os equivalentes em texto permanecem.
- **Leitor de tela:** com `INK_SCREEN_READER=true`, a entrada liga o modo de leitor de tela do Ink, não usa a tela alternativa e pede texto linear às telas, sem molduras nem descrições. O item em foco é anunciado como `selecionado`. Não foi verificado com um leitor de tela real.

## Fichas, tabelas e seletores

Vale para pessoa, equipamento, evento, etapa, equipe e perfil. A [tabela de relações](../../aplicacao/vinculos-cadastro.md) é a fonte dos vínculos: a ficha desenha as `secoes` da consulta, com os rótulos de identidade que ela traz, sem código por relação. Uma coleção embutida sem tela própria aparece como tabela, e uma referência nova, como lista.

- **Ficha:** título, dados, seções com os itens à vista e, no fim, `AÇÕES`. Setas movem, Tab e Shift+Tab saltam de bloco, Enter altera o dado, abre o item ou o seletor do título da seção. O foco é lembrado ao voltar. Falha da consulta de vínculos aparece como `ERRO:`, nunca como seção vazia. A janela acompanha o foco com `… n acima` e `… n abaixo`. Toda linha é alcançável: quando uma linha só de leitura não aparece em nenhuma janela em volta das linhas com ação, as setas param nela também; Tab continua indo aos blocos com ação. Os textos corridos são quebrados na largura da tela.
- **Referência:** é um link com o rótulo de identidade; Enter abre a ficha do outro cadastro, e Esc volta ao item de origem.
- **Instância embutida múltipla** (participantes, equipamentos em uso, etapas, ocorrências, portas e integrantes): tabela com cabeçalho na ficha do pai. Enter na linha abre o formulário do item, que volta à tabela; a última linha é `+ Adicionar ...`. O lado inverso mostra o pai em lista, com os dados do vínculo.
- **Instância embutida única** (conexão de rede da mesa): campos na própria ficha.
- **Seletor múltiplo:** `[x]` e `[ ]`, marcados primeiro na abertura, ordem estável, inativo só quando já vinculado (`[inativo]`). Espaço marca; `/` busca, e na busca o espaço é texto e o Tab marca; Enter encerra a busca ou grava tudo em uma operação; Esc limpa a busca ou descarta. A recusa mantém as marcas, aponta o registro e não reenvia. `+ Cadastrar ...` abre o cadastro e volta com o item marcado. Nos eventos, `h` liga `papel-habitual`, desligado por padrão. O aviso de lista salva conta os IDs devolvidos pela operação (`adicionados` e `removidos`), não as marcas. No seletor de papéis do evento, o administrador já atribuído aparece como `[protegido]` e não é desmarcado.\n- **Marca vencida:** se, ao recarregar (`r` ou voltar de um cadastro), um registro marcado ou a desmarcar sumiu ou mudou de identidade (nome, código, cor ou modelo) sob o mesmo ID, a tela diz quantas marcas são, e o Enter só as revê, sem gravar: a do excluído sai, sem nenhum pedido sobre ele; a que mudou volta ao que a ficha mostrava, exceto na lista completa (papéis do evento), em que fica desmarcada. O Enter seguinte grava o que a tela mostra. Um registro recriado com a mesma identidade não é distinguível.
- **Campo de referência:** nos formulários, pessoa, equipamento, papel, evento e mesa são escolhidos pelo nome, com busca; o identificador é o que se envia. Nada é digitado.
- **Identidade:** o mesmo rótulo na ficha, no seletor e no campo; o identificador só entra quando os campos de identidade não distinguem os homônimos. No equipamento, o rótulo (com cor e modelo) vem pronto de `equipamento_listar`.
- **Cadastro:** pede só o que o catálogo exige (no equipamento, também tipo e porta) e abre a ficha, onde o resto é preenchido. O identificador é [derivado do nome](../../aplicacao/vinculos-cadastro.md#identificador-derivado-do-nome); o campo só aparece quando a resposta o aponta, como na recusa `id_duplicado`.
- **Tela estreita:** a tabela perde colunas da direita para a esquerda, nunca a de identidade. Nas tabelas de etapas, perfis e configurações, os valores que não cabem continuam abaixo da linha com o nome da coluna.

Fontes indicadas no contrato (não relidas nesta revisão): [DWP, Add another thing](https://design-system.dwp.gov.uk/patterns/add-another-thing/how-it-works), [Monospace Design, padrões de TUI](https://coreyt.github.io/monospace-design-tui/patterns/), [Primer, SelectPanel](https://primer.style/product/components/select-panel/), [Smashing, combobox e listbox](https://smashingmagazine.com/2026/02/combobox-vs-multiselect-vs-listbox/) e [Microsoft, muitos para muitos](https://learn.microsoft.com/en-us/training/modules/reduce-complexity-dataverse-table/3-many-to-many-relationships). O DWP confirma remoções; o usuário decidiu manter sem confirmação.

## TUI-01 Início e diagnóstico

- **Estado do contrato:** especificado.
- **Finalidade:** escolher a área e ver a disponibilidade conhecida.
- **Navegação:** é a tela de entrada. Enter em Pessoas abre TUI-02, em Equipamentos e conexões, TUI-03, em Equipes e eventos, TUI-04, em Perfis e acessos, TUI-05, em Mesa, [TUI-06](#tui-06-mesa), em Áudio e voz, [TUI-07](#tui-07-áudio-e-voz) e, em Instalação, o [levantamento cadastrado](#instalação-levantamento-cadastrado). `a` abre o [evento atual](#tui-04-equipes-e-eventos), onde se encerra o evento; a volta mostra o aviso e consulta de novo. `Sair`, Esc ou `q` encerram. As áreas de cadastro ficam juntas sob `CADASTROS`, com Configurações da instalação em 7 e Mesa, no grupo próprio, em 8.
- **Dados:** situação dos cadastros, pela consulta `pessoa_listar` feita ao entrar. Áudio e voz mostra a [escuta desta sessão](#painel-da-escuta). Evento atual e [origem](../../dominio/eventos/calendario.md#resolução-do-evento-atual), pela consulta `evento_atual` feita ao entrar: `ocorrência:` ou `seleção manual:` seguido do nome (ou do identificador) do evento, ou `nenhum (padrão)`. A origem vem antes para não ser cortada em tela estreita. Negação, falha e referência inválida têm texto próprio e não aparecem como padrão.
- **Mesa:** o que o cadastro diz, por `instalacao_configuracoes_consultar`, sem abrir conexão: `endereço ADDR (não testado)`; `AVISO: simulada, neste computador (ADDR)`; `AVISO: falta o endereço`; `AVISO: N mesas com endereço`; `AVISO: nenhuma mesa cadastrada`; `consultando…`; `desconhecido`, quando a consulta falta, é negada ou falha.
- **Patch da mesa:** linha com o resultado da [conferência do patch salvo](../../dominio/mesa/roteamento-mesa.md#conferência-do-patch-salvo), atualizada enquanto a tela está aberta: `conferindo…`; `OK: conferido`; `AVISO: diferente da mesa (N rotas)`; `AVISO: conferido em parte (N destinos)`; `AVISO: nenhum patch salvo`; `AVISO: não conferido` com o motivo. Em `divergente` e `sem_patch_salvo`, `p` abre a revisão, com a mesma lista e as mesmas teclas do [passo de patch do instalador](../instalador.md). A voz não depende desse resultado.
- **Estados dos cadastros:** `consultando…`; `OK: disponível`, quando a consulta respondeu; `ERRO: indisponível` com o motivo; `AVISO: desconhecido` quando a consulta é negada ou falha. Nada aparece como conectado.
- **Áreas:** Pessoas, Equipamentos e conexões, Equipes e eventos, Perfis e acessos, Instalação, Áudio e voz, Mesa, Configurações da instalação. A área Mesa exige ao menos uma operação de mesa no catálogo. As que não têm tela aparecem como `(indisponível)`, e Enter explica o motivo sem sair do início.
- **Primeiro uso:** item do menu, junto de `Sair`, que abre o [passo a passo](#primeiro-uso). Quando as consultas do início já mostram que falta pessoa, endereço da mesa ou campo do serviço de voz, o rótulo é `Primeiro uso: há passos por fazer`.
- **Autorização:** a tela não concede acesso; a fachada e a operação decidem.
- **Fora:** atualização periódica, estado da mesa além da conferência do patch, estado dos serviços, login. A tela não se atualiza sozinha na troca de evento pelo relógio: a origem é a do momento da consulta.

### Primeiro uso

Lista, na ordem, o que a voz precisa, com a situação de cada passo. Enter abre a tela que resolve o passo; ao voltar, a lista consulta de novo. A tela só lê cadastros e a lista de dispositivos: não grava, não conecta à mesa nem abre microfone.

| Passo | `pronto` quando | Enter abre |
| --- | --- | --- |
| Mesa e endereço | há uma só mesa com endereço; a deste computador diz que serve ao ensaio | Equipamentos, sem mesa cadastrada; Configurações, nos outros casos |
| Pessoas | há pessoa ativa | Pessoas |
| Microfones | a [conferência da escuta](#painel-da-escuta) acha um microfone disponível | Áudio e voz |
| Permissões | alguém com microfone (ou, sem microfone definido, alguma pessoa ativa) tem perfil habitual com regra, ou há entrada administrativa; o texto diz quantas pessoas | Perfis das pessoas; Perfis e acessos, quando o perfil existe e não tem regra |
| Serviço de voz | não falta nem está inválido nenhum campo para escutar | Serviço de voz |
| Chave do Jev | a chave está guardada | Chave do Jev; com ela guardada, Configurações |
| Evento | nunca é obrigatório: `opcional` no evento padrão | Evento atual |
| Experimentar | não tem situação própria: fica por último | Painel de escuta |

- **Situações:** `pronto`, `falta`, `opcional`, `consultando…` e `não verificado`, quando a consulta falta, é negada, falha ou não conseguiu listar os dispositivos. O que não foi lido não aparece como pronto nem como falta.
- **Contagem:** o topo diz quantos dos seis passos obrigatórios estão prontos. Com os seis, diz que já dá para experimentar.
- **Foco:** terminada a consulta, vai ao primeiro passo que falta, se a pessoa ainda não moveu. Na volta, fica no passo aberto.
- **Limite:** `pronto` é o cadastro preenchido, não a prova de que o pedido de cada pessoa será aceito. Num evento escolhido vale o perfil da participação, que este passo não confere.

## TUI-02 Pessoas

- **Estado do contrato:** especificado.
- **Finalidade:** listar, consultar, cadastrar, alterar e remover pessoas.
- **Fonte:** [casos de uso de pessoas](../../aplicacao/casos-uso-pessoas-eventos.md) e [catálogo de gestão](../../../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js).
- **Navegação:** início → lista → [ficha](#fichas-tabelas-e-seletores) → alteração, seletor ou ficha de outro cadastro; lista → cadastro → ficha. Esc volta um nível.

| Vista | Campos | Ação e operação | Parâmetros |
| --- | --- | --- | --- |
| Lista | nome, identificador e marca `[inativa]` | abrir: `pessoa_listar` | nenhum, ou `inativas: true` após `i` |
| Lista | | `r` recarrega: `pessoa_listar` | os mesmos |
| Ficha | nome, identificador, situação, papéis habituais, equipamentos que pode usar, equipes, eventos com os papéis e entrada de áudio | abrir: `pessoa_consultar` e `pessoa_vinculos_consultar` | `id` |
| Ficha | | listas de marcar: `pessoa_vincular_papeis`, `pessoa_vincular_equipamentos`, `pessoa_vincular_equipes`, `pessoa_vincular_eventos` | `id`, `adicionar`, `remover`, `papel-habitual` |
| Detalhe | | Remover (inativar): `pessoa_inativar` | `id` |
| Detalhe de inativa | | Reativar: `pessoa_reativar` | `id` |
| Cadastro | nome | Salvar: `pessoa_cadastrar` | `nome` |
| Alteração | identificador fixo e nome | Salvar: `pessoa_atualizar` | `id`, `nome` |

- **Remover é inativar**, conforme o contrato de pessoas: não há exclusão no catálogo. A situação vem da consulta de vínculos.
- **Estados:** `Carregando…`; lista vazia (`Nenhuma pessoa cadastrada nesta lista.`), com a opção de cadastrar; falha ou recusa da lista (`Não foi possível listar.` e o motivo), sem itens; registro ausente; `Salvando…` e `Enviando…`.
- **Erros:** por campo quando a fachada devolve `invalido`; recusa do domínio, como ID repetido ou `ultimo_administrador`, na própria tela, sem perder o digitado.
- **Concorrência:** o contrato de pessoas não tem revisão; a última alteração prevalece. A tela não fabrica revisão.
- **Autorização:** terminal local, como na CLI. Não há ACL por campo na gestão, e todos os campos devolvidos são mostrados.
- **Fora:** ordenação escolhida, cursor dentro do texto e exclusão definitiva.

## TUI-03 Equipamentos e conexões

- **Estado do contrato:** especificado para as operações do catálogo comum; EQ-04, as vias internas de EQ-06, EQ-07 e a inclusão e remoção de portas de EQ-05 não têm operação e aparecem como indisponíveis.
- **Finalidade:** listar, consultar, cadastrar, alterar, inativar e reativar equipamentos, alterar suas portas consultar, conectar e desconectar as portas entre equipamentos e consultar e salvar a conexão de rede cadastrada para a mesa.
- **Fonte:** [casos de uso de equipamentos](../../aplicacao/casos-uso-equipamentos.md), [conexão da mesa](../../dominio/instalacao/conexao-mesa.md) e [catálogo de gestão](../../../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js).
- **Navegação:** início → lista → [ficha](#fichas-tabelas-e-seletores) → alteração, porta, conexões, entrada na mesa ou ficha de outro cadastro; lista → cadastro → ficha. Esc volta um nível. Após salvar, volta ao nível anterior com o aviso e consulta de novo.

| Vista | Campos | Ação e operação | Parâmetros |
| --- | --- | --- | --- |
| Lista | nome, identificador, tipo e marca `[inativo]` | abrir: `equipamento_listar` | nenhum, ou `inativos: true` após `i` |
| Lista | | `r` recarrega: `equipamento_listar` | os mesmos |
| Ficha | nome, tipo, atributos descritivos, identificador, situação, pessoas que podem usar, eventos em que é usado, tabela de portas, entrada na mesa, retorno na mesa, conexões e conexão de rede da mesa | abrir: `equipamento_consultar` e `equipamento_vinculos_consultar` | `id` |
| Ficha | | lista de marcar: `equipamento_vincular_pessoas` | `id`, `adicionar`, `remover` |
| Detalhe | | Inativar: `equipamento_inativar` | `id` |
| Detalhe de inativo | | Reativar: `equipamento_reativar` | `id` |
| Cadastro | tipo, nome, código da porta e função de áudio | Salvar: `equipamento_cadastrar` | `tipo`, `nome`, `porta`, `funcao-audio` |
| Alteração | identificador fixo, nome, tipo, cor, conexão, modelo e fabricante | Salvar: `equipamento_atualizar` | `id`, `nome`, `tipo`, `cor`, `conexao`, `modelo`, `fabricante` |
| Porta | identificador e código fixos, nome e função de áudio | Salvar: `equipamento_atualizar_porta` | `id`, `porta`, `nome`, `funcao-audio` |
| Conexão da mesa (na ficha) | endereço e adapter | abrir ou `r`: `equipamento_vinculos_consultar` | `id` |
| Formulário da conexão | mesa fixa, endereço, adapter e revisão consultada | abrir: `conexao_mesa_consultar`; Salvar: `conexao_mesa_salvar` | `mesa`, `endereco`, `adapter`, `revisao` |

- **Teclas:** as da [interação comum](#interação-comum); na lista, `i` inclui inativos e `r` recarrega; na conexão, `r` consulta de novo; em campo de opções (função de áudio, conexão e adapter), ←, → ou espaço escolhem o valor, e a digitação não é guardada, com o [aviso do formulário](#validação-e-erros-por-campo).
- **Entrada na mesa:** o detalhe do equipamento abre a vista (`Entrada na mesa`), que mostra por porta o [vínculo](../../dominio/instalacao/vinculo-entrada.md): entrada física, canais informados, canais do patch e situação, por `vinculo_entrada_consultar` (`mesa`). A mesa é o equipamento ativo do tipo `mesa` ou `mesa_digital` de `equipamento_listar`; com mais de um, o operador escolhe, e a aplicação recusa a que não for a da instalação. Definir ou alterar abre o formulário (entrada e canal, opcionais, com os valores já declarados) e envia `vinculo_entrada_definir` (`mesa`, `equipamento`, `porta`, `entrada` e `canal` quando informados, `revisao`). Remover envia `vinculo_entrada_remover` (`mesa`, `equipamento`, `porta`, `revisao`), sem confirmação adicional, e volta ao detalhe. `entrada_ocupada`, `porta_invalida` e `conflito_revisao` preservam o formulário, sem reenvio, e `vinculo_em_uso` mantém a vista; as recusas são explicadas em texto. A tela não repete as regras de porta ou de mesa. Não é a conexão entre portas de EQ-06.
- **Retorno na mesa:** o detalhe de equipamento que não é a mesa abre a vista (`Retorno na mesa`), com os auxiliares do [vínculo de retorno](../../dominio/instalacao/vinculo-retorno.md) por `vinculo_retorno_consultar` (`mesa`), com a mesa escolhida como na entrada. Definir ou alterar abre o formulário (`auxiliar` e, no estéreo, `auxiliar-direito`) e envia `vinculo_retorno_definir`; Remover envia `vinculo_retorno_remover` (`mesa`, `equipamento`, `revisao`), sem confirmação adicional. `equipamento_invalido`, `alteracao_invalida` e `conflito_revisao` preservam o formulário, sem reenvio. Na ficha da mesa, os equipamentos com retorno aparecem em `Retornos alimentados pela mesa`.
- **Conexões entre portas:** o detalhe do equipamento abre a vista, que mostra por porta a [conexão](../../dominio/instalacao/conexao-portas.md) por `conexao_portas_consultar` (`equipamento`). Porta livre oferece Conectar; porta ligada oferece Desconectar (`conexao_portas_desconectar`), sem confirmação adicional, e volta ao detalhe. Conectar escolhe por lista o equipamento ativo de destino (`equipamento_listar`) e a porta dele (`equipamento_consultar`), e o formulário envia `conexao_portas_conectar` (`equipamento-a`, `porta-a`, `equipamento-b`, `porta-b` e `sentido` quando escolhido). Esc volta um passo. As recusas são explicadas em texto, com a outra extremidade em `porta_ja_conectada`, sem reenvio. A tela não repete as regras.
- **Indisponível:** Adicionar porta e Remover porta (EQ-05), Excluir equipamento (EQ-04), Vias internas (EQ-06) e Caminho de instalação (EQ-07). Enter explica que não há operação no catálogo comum, sem fazer pedido. A lista mostra as duas últimas, e o detalhe mostra todas. Inativar não é a remoção de EQ-04.
- **Endereço da mesa:** IP ou nome de rede, com porta opcional, como `127.0.0.1:8080`. A recusa `endereco_invalido` é explicada junto do campo, com o exemplo. O adapter, que só tem um valor, vem preenchido.
- **Conexão da mesa:** é o cadastro da configuração de rede, não uma ligação entre portas, e não comprova presença ou acesso à mesa. O detalhe oferece a vista para qualquer equipamento; a aplicação só aceita equipamento ativo do tipo `mesa` ou `mesa_digital` e a tela não repete essa regra. Sem cadastro, a consulta responde `nao_encontrado` e o formulário envia `revisao: 0`; com cadastro, envia a revisão consultada.
- **Estados:** `Carregando…`; lista vazia (`Nenhum equipamento cadastrado nesta lista.`), com a opção de cadastrar; falha ou recusa da consulta (`Não foi possível listar.` ou `Não foi possível consultar.` e o motivo), sem itens nem ações de escrita; conexão ausente, distinta de falha; `Salvando…` e `Enviando…`.
- **Erros:** por campo quando a fachada devolve `invalido`; recusa do domínio, como ID repetido ou `mesa_nao_encontrada_ou_inativa`, na própria tela, sem perder o digitado. Campo opcional apagado na alteração é omitido e permanece como estava.
- **Concorrência:** `conexao_mesa_salvar` compara a revisão; `conflito_revisao` mostra o conflito, preserva o formulário e não reenvia. Ao voltar, a vista consulta de novo. As operações de equipamento não têm revisão: a última alteração prevalece.
- **Autorização:** terminal local, como na CLI. Não há ACL por campo na gestão.
- **Fora:** mais de uma porta no cadastro, especializações de equipamento, patch da mesa (`patch_mesa_consultar`, ligado à TUI-06), uso de equipamento no evento (EQ-08, TUI-04), opções de equipamento da pessoa e ordenação escolhida.

## TUI-04 Equipes e eventos

- **Estado do contrato:** especificado para as operações do catálogo comum. As partes sem operação aparecem como indisponíveis.
- **Finalidade:** gerir equipes e integrantes, eventos, participantes com seus papéis, equipamentos atribuídos e etapas, consultar o evento atual, selecioná-lo explicitamente e encerrá-lo, gerir as ocorrências de cada evento e o limite de horas sem pedido da instalação.
- **Fonte:** [casos de uso de pessoas, equipes e eventos](../../aplicacao/casos-uso-pessoas-eventos.md), [equipamentos EQ-08](../../aplicacao/casos-uso-equipamentos.md), [evento](../../dominio/eventos/evento.md), [etapa](../../dominio/eventos/etapa.md), [participante](../../dominio/eventos/participante-evento.md), [calendário](../../dominio/eventos/calendario.md), [uso de equipamento](../../dominio/eventos/uso-equipamento-evento.md) e [catálogo de gestão](../../../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js).
- **Navegação:** início → Equipes e eventos → Equipes, Eventos, Evento atual ou Limite sem pedido; `a` no início também abre Evento atual. Evento → ocorrências → ocorrência → alteração. Equipe → integrante. Evento → participante, atribuição, etapa ou ocorrência, pelas tabelas da [ficha](#fichas-tabelas-e-seletores). Cadastro de evento ou equipe → ficha. Esc volta um nível. Após salvar, remover ou excluir, volta ao nível anterior com o aviso e consulta de novo.

| Vista | Campos | Ação e operação | Parâmetros |
| --- | --- | --- | --- |
| Equipes | nome, identificador e código | abrir ou `r`: `equipe_listar` | nenhum |
| Equipe | nome, código, identificador e tabela de integrantes com o papel habitual | abrir: `equipe_consultar` e `equipe_vinculos_consultar` | `id` |
| Equipe | | lista de marcar: `equipe_vincular_pessoas` | `id`, `adicionar`, `remover` |
| Equipe | | Excluir: `equipe_excluir` | `id` |
| Cadastro de equipe | nome | Salvar: `equipe_criar` | `nome` |
| Alteração de equipe | identificador fixo, código e nome | Salvar: `equipe_atualizar` | `id`, `codigo`, `nome` |
| Integrante | pessoa (link) e papéis habituais | abrir: `equipe_vinculos_consultar` | `id` |
| Inclusão de integrante | pessoa e papel opcional | Salvar: `equipe_adicionar_integrante` | `id`, `pessoa`, `papel` |
| Integrante | | Remover: `equipe_remover_integrante` | `id`, `pessoa` |
| Eventos | [nome](../../dominio/eventos/evento.md#nome-do-evento) e identificador; só o identificador no evento sem nome | abrir ou `r`: `evento_listar` | nenhum |
| Cadastro de evento | nome | Salvar: `evento_criar` | `nome` |
| Alteração de evento | identificador fixo e nome | Salvar: `evento_atualizar` | `id`, `nome` |
| Evento | nome, identificador e as tabelas de participantes, equipamentos, etapas (com `padrão do evento`, Perfis e Mesa) e ocorrências | abrir: `evento_vinculos_consultar` e `evento_ocorrencia_listar` | `id` |
| Evento | | listas de marcar: `evento_vincular_pessoas`; `p` na linha: `evento_definir_papeis` | `id`, `adicionar`, `remover`, `papel-habitual`; `evento`, `pessoa`, `papeis` |
| Evento | | Selecionar como evento atual: `evento_selecionar` | `id` |
| Evento | | Excluir: `evento_excluir` | `id` |
| Evento atual | origem, identificador, nome e os mesmos números; na origem `ocorrencia`, a ocorrência com início e fim; na `manual`, quando foi selecionado e quando expira | abrir ou `r`: `evento_atual` | nenhum |
| Evento atual, fora do padrão | | Encerrar: `evento_encerrar` | `evento` consultado |
| Ocorrências do evento | início, fim, identificador e situação | abrir ou `r`: `evento_ocorrencia_listar` | `de: 1000-01-01`, `ate: 9999-12-31`, `evento` |
| Ocorrência | evento, identificador, início, fim e situação | abrir ou `r`: `evento_ocorrencia_listar` | os mesmos |
| Cadastro de ocorrência | evento fixo, identificador, início e fim | Salvar: `evento_ocorrencia_criar` | `evento`, `id`, `inicio`, `fim` |
| Alteração de ocorrência | identificador e revisão fixos, início e fim | Salvar: `evento_ocorrencia_alterar` | `id`, `revisao`, `inicio`, `fim` |
| Ocorrência | | Remover: `evento_ocorrencia_remover` | `id`, `revisao` |
| Limite sem pedido | horas, origem (padrão ou configurado) e revisão | abrir ou `r`: `instalacao_limite_evento_consultar` | nenhum |
| Alteração do limite | revisão fixa e horas | Salvar: `instalacao_limite_evento_definir` | `horas`, `revisao` |
| Participante | pessoa (link), papéis no evento, retorno digital e equipamentos | abrir: `evento_vinculos_consultar` | `id` |
| Inclusão de participante | pessoa, papel e retorno digital opcionais | Salvar: `evento_adicionar_participante` | `id`, `pessoa`, `papel`, `retorno-digital` |
| Participante | | Remover: `evento_remover_participante` | `id`, `pessoa` |
| Atribuição | equipamento e participante (links) ou uso coletivo, e canal | abrir: `evento_vinculos_consultar` | `id` |
| Atribuição de equipamento | equipamento, pessoa e canal opcionais | Salvar: `evento_adicionar_equipamento` | `id`, `equipamento`, `pessoa`, `canal` |
| Atribuição | | Remover: `evento_remover_equipamento` | `id`, `equipamento`, `canal` quando houver, `uso` da linha aberta |
| Etapas | nome, identificador e a marca da atual | abrir ou `r`: `evento_etapa_listar` | `evento` |
| Etapa atual (de Evento atual) | evento, etapa e efeito | abrir ou `r`: `evento_etapa_atual` | nenhum |
| Etapa | | Tornar etapa atual: `evento_etapa_trocar` | `evento`, `id` |
| Etapa | evento, identificador, nome, se é a atual e o efeito | abrir ou `r`: `evento_etapa_consultar` | `evento`, `id` |
| Cadastro de etapa | nome, identificador só após `id_duplicado` | Salvar: `evento_etapa_criar` | `evento`, `id` opcional, `nome`, `encarnacao`, `revisao` |
| Renomeação de etapa | nome | Salvar: `evento_etapa_renomear` | `evento`, `id`, `nome`, `encarnacao`, `revisao` |
| Perfil de cada papel | Papel, Vale como | Enter ou + Definir perfil: `evento_etapa_definir_perfil` | `evento`, `id`, `papel`, `perfil`, `encarnacao`, `revisao` |
| Perfil de cada papel | | x: `evento_etapa_remover_perfil` | `evento`, `id`, `papel`, `encarnacao`, `revisao` |
| Quem pode o quê nesta etapa | pessoa, papéis, perfil que vale e origem (da pessoa, do papel ou da participação), alcance | `p` na linha, com o perfil escolhido por nome: `evento_etapa_definir_perfil` | `evento`, `id`, `pessoa`, `perfil`, `encarnacao`, `revisao` |
| Quem pode o quê nesta etapa | | `x` na linha com perfil próprio, para voltar ao da participação: `evento_etapa_remover_perfil` | `evento`, `id`, `pessoa`, `encarnacao`, `revisao` |
| Configuração da mesa | Posição, Tipo, Show, Nome, Mesa | + Vincular cue ou snapshot: `evento_etapa_vincular_configuracao` | `evento`, `id`, `posicao`, `mesa`, `tipo`, `show`, `nome`, `encarnacao`, `revisao` |
| Configuração da mesa | | x: `evento_etapa_desvincular_configuracao` | `evento`, `id`, `posicao`, `encarnacao`, `revisao` |
| Etapa | | Excluir: `evento_etapa_excluir` | `evento`, `id`, `encarnacao`, `revisao` |

- **Referências:** pessoas, papéis e equipamentos são escolhidos e exibidos pelo nome.
- **Listas próprias:** o título `OCORRÊNCIAS` abre a lista de ocorrências, que tem busca; `Etapa atual` e a troca de etapa usam a lista de etapas. O papel do participante é o perfil usado pela ACL. Cadastrar e alterar papéis e conceder acessos ficam para a TUI-05. Campo inteiro (`canal` e `retorno-digital`) segue como número; outro texto recebe `invalido` da fachada.
- **Seleção do evento:** é uma ação explícita, separada da abertura do evento, e é a própria solicitação, sem confirmação adicional. A tela permanece no evento com o aviso ou a recusa. A seleção define o contexto da ACL e não aplica nada à mesa. Quando o evento já é o da ocorrência em andamento, a resposta é `inalterado` e o aviso diz que nada mudou.
- **Encerrar:** é a própria solicitação, sem confirmação adicional, e envia o evento que a tela mostrou; se o atual mudou, `evento_divergente` mantém a tela. Encerra a seleção manual e a ocorrência em andamento. Depois, volta ao nível anterior com o aviso.
- **Ocorrências:** `inicio` e `fim` são digitados no formato `AAAA-MM-DDTHH:MM`, no horário local da instalação, e exibidos com espaço no lugar do `T`. O fim pode cair em outro dia. A lista pede o período inteiro, traz as futuras, a em andamento e as encerradas e usa a busca `/`. As regras são da aplicação: a tela não calcula situação, sobreposição ou relógio. Cada [recusa do calendário](../../dominio/eventos/calendario.md#operações-de-catálogo) é explicada em texto e preserva o digitado; `ocorrencia_sobreposta` diz que o horário cruza o de outra ocorrência, deste ou de outro evento. Remover é a própria solicitação, sem confirmação adicional.
- **Limite:** vale para a instalação inteira e encerra o evento selecionado sem pedido depois das horas informadas; sem valor gravado, a consulta devolve o padrão, com revisão 0.
- **Etapa atual:** trocar a etapa atual é um pedido explícito, sem confirmação adicional. Quando a operação é concluída, a tela volta à ficha do evento ou à lista de etapas com o aviso. A passagem de som não oferece renomear nem excluir. A [etapa](../../dominio/eventos/etapa.md#etapa-inicial-e-acesso) não limita o terminal. `evento etapa simular-troca` continua exclusivo da CLI.
- **Indisponível:** Associar equipe e Estado do evento (EVT-01 a EVT-03); Substituir participante (EVT-02); Alterar papéis habituais do integrante (PES-05). Não há operação para alterar o retorno digital de quem já participa.
- **Etapa:** a ficha mostra `Perfil de cada papel`, `Quem pode o quê nesta etapa` e `Configuração da mesa` quando a consulta trouxer as listas. Papel, perfil e mesa são escolhidos por nome. Enter no perfil conserva o papel e permite substituir o perfil. Na tabela de pessoas, Enter abre a ficha, `p` dá à pessoa um perfil próprio só nesta etapa e `x` o retira. A tecla `x` remove a indicação ou o vínculo da linha, sem confirmação. A encarnação e a revisão da consulta seguem ocultas nos formulários. Vincular só cadastra. A carga ocorre na troca, em ordem de posição.
- **Evento:** as colunas Perfis e Mesa resumem os vínculos por etapa. A ficha omite `perfisEtapa`, `papeisEtapa`, `perfisDasPessoas` e `configuracoesEtapa`. A ficha da pessoa mostra `Perfis próprios por etapa`. Nas fichas do papel e da mesa, as seções inversas mostram cada etapa com seus próprios dados. Quando um link de leitura se repete, cada vínculo ocupa uma linha. A recusa `papel_em_uso_na_etapa` lista os eventos e etapas na ficha do papel.
- **Troca:** a tela descreve as tentativas na ordem recebida, com as cargas observadas, as falhas e os itens sem confirmação. A aplicação [confirma só com tudo observado](../../aplicacao/casos/eventos/trocar-etapa-com-configuracoes.md). Se a resposta indicar troca com falhas, a tela destaca as falhas em aviso. Em `nao_confirmada`, mostra a etapa anterior e informa que nada foi reenviado. A carga é restrita ao simulador em loopback.
- **Estados:** `Carregando…`; lista ou coleção vazia, com a opção de incluir; falha ou recusa da consulta (`Não foi possível listar.` ou `Não foi possível consultar.` e o motivo), sem itens nem ações de escrita; origem `padrao` (sem ações sobre evento) e seleção apontando para evento não encontrado, distintas de falha de leitura; `Nenhuma ocorrência cadastrada neste evento.`; `Salvando…` e `Enviando…`.
- **Exclusões e remoções:** são a própria solicitação, sem confirmação adicional. A aplicação recusa excluir evento com etapas, excluir etapa com perfis ou configurações e remover o último administrador, e a tela mantém o detalhe.
- **Erros:** por campo quando a fachada devolve `invalido`; recusa do domínio na própria tela, sem perder o digitado.
- **Concorrência:** as etapas enviam a encarnação e o contador da consulta; `conflito_revisao` mostra o conflito, preserva o formulário e não reenvia, e voltar ou `r` consultam de novo. A alteração e a remoção de ocorrência enviam a revisão consultada, e a definição do limite, a revisão dele; `conflito_revisao` segue a mesma regra. Equipes, eventos, participantes e usos não recebem revisão nas operações: a última alteração prevalece.
- **Autorização:** terminal local, como na CLI. Não há ACL por campo na gestão.
- **Fora:** perfis e concessões (TUI-05), patch e controles da mesa (TUI-06), origem de voz (TUI-07), escolha do período da lista de ocorrências, lista de ocorrências de todos os eventos e ordenação escolhida.

## TUI-05 Perfis e acessos

- **Finalidade:** consultar e ajustar os perfis (papéis), as regras da ACL e os perfis habituais das pessoas.
- **Fonte:** [gestão de acesso](../../dominio/acesso/gestao-acesso.md#administração-local-de-concessões), [papel](../../dominio/pessoas/papel.md), [casos de uso de pessoas, equipes e eventos](../../aplicacao/casos-uso-pessoas-eventos.md) (PES-03 e AC-01) e [catálogo de gestão](../../../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js).
- **Navegação:** início → Perfis e acessos → Perfis, Concessões do perfil ou Perfis das pessoas. A ficha do perfil e a entrada de concessões mostram as mesmas regras. Esc volta um nível. Após salvar, a tela consulta de novo.

| Vista | Campos | Ação e operação | Parâmetros |
| --- | --- | --- | --- |
| Perfis | nome, identificador e código | abrir ou `r`: `papel_listar` | nenhum |
| Perfil | nome, código, identificador, pessoas com o papel habitual e quem exerce em cada evento | abrir ou `r`: `papel_consultar` e `papel_vinculos_consultar` | `id` |
| Perfil | | lista de marcar: `papel_vincular_pessoas` | `id`, `adicionar`, `remover` |
| Perfil | | Excluir: `papel_excluir` | `id` |
| Cadastro e alteração de perfil | identificador (fixo na alteração), código e nome | Salvar: `papel_cadastrar` ou `papel_atualizar` | `id`, `codigo`, `nome` |
| Regras do perfil | O que pode, Onde e, em Só em um evento, o evento | abrir ou `r`: `acl_consultar` e `acl_permissoes` | `papel` na consulta das regras |
| Acrescentar | operações por assunto, marcadas uma a uma, por grupo ou todas; alcance comum, evento opcional e campos do alvo específico | Salvar: `acl_conceder` por regra | `papel`, `permissao`, `alcance`, `revisao`, evento e alvo quando informados |
| Retirar | regras da tabela, marcadas uma a uma, por grupo ou todas | Enter: `acl_revogar` por regra | os mesmos campos da regra exibida e a revisão |
| Criar perfil copiando este | dados do novo perfil e regras gerais e por evento da origem | `papel_cadastrar`, depois `acl_conceder` por regra | ID do papel criado, regra original e revisão |
| Perfis das pessoas | nome e identificador | abrir ou `r`: `pessoa_listar` | nenhum |
| Perfis da pessoa e perfil da pessoa | identificador, nome e perfis habituais | abrir ou `r`: `pessoa_consultar` | `id` |
| Associação de perfil | pessoa fixa, perfil e evento opcional | Salvar: `pessoa_associar_papel` | `id`, `papel`, `evento` quando informado |
| Perfil da pessoa | | Remover: `pessoa_remover_papel` | `id`, `papel` |
| Retirar perfil de um evento | pessoa fixa, perfil e evento | Salvar: `pessoa_remover_papel` | `id`, `papel`, `evento` |

- **TUI-PERFIL-ALCANCE:** a ficha separa as regras gerais das restritas a um evento. Espaço marca operações, Enter apresenta a interseção dos alcances do catálogo (Próprio retorno, Próprio microfone, Qualquer, Alvo específico). O formulário pede só os campos de alvo das operações escolhidas. Sem evento, a regra vale em todos. Para retirar, Enter na linha abre a seleção com aquela regra marcada. A ação Retirar regras começa sem marcas.
- **TUI-ACESSO-LOTE:** nas duas listas, os primeiros itens são `Marcar todas` e, no começo de cada assunto com mais de um item, `Marcar o grupo`, com a quantidade. Espaço marca o que falta e, com tudo marcado, desmarca; o item mostra `[x]` quando tudo está marcado, `[-]` quando só uma parte e `[ ]` quando nada. Os assuntos são os da [tela Mesa](#tui-06-mesa) e os dos cadastros. O foco começa na primeira operação. Enter sem marca explica como marcar.
  - `todas` e `atribuir_perfil_administrador` ficam em `PERMISSÕES ESPECIAIS`, não entram em nenhuma marca de lote e só valem marcadas uma a uma, para acrescentar ou retirar. Na retirada, a regra de permissão que saiu do catálogo também fica fora do lote.
  - Com todas as outras operações marcadas, o alcance oferece por último `Acesso total`, que grava só a permissão `todas`: ela também vale para operações futuras. `Qualquer` grava uma regra por operação.
  - A regra que o perfil já tem não é gravada de novo. Acima de oito operações, o formulário resume por assunto, e a gravação mostra quantas já foram feitas.
  - Retirar todas as regras, ou a única, pede confirmação, porque o perfil fica sem nenhuma permissão. Voltar preserva as marcas.
  - O [seletor múltiplo](#fichas-tabelas-e-seletores) traz o mesmo `Marcar todos`, fora da busca. O papel de administrador não entra nele, e a lista de pessoas desse papel não o oferece.
- **Escritas:** a primeira alteração usa a revisão consultada. Cada resposta de sucesso fornece a revisão seguinte, inclusive em `inalterada`. A primeira falha interrompe a sequência. A tela informa o que ficou pendente e preserva o que foi gravado, inclusive o perfil criado. A aplicação valida o alcance, o alvo e o acesso. A gestão é local e independe de evento selecionado.
- **Estados:** carregando, vazio, falha de consulta, salvando e recusa. Falha na consulta impede a edição das regras. Uma recusa antes da primeira gravação preserva o formulário. Em conflito, volte e consulte de novo. Concessões por campo permanecem indisponíveis.

## TUI-06 Mesa

- **Estado do contrato:** especificado para as operações de mesa do catálogo comum, somente na mesa simulada. Patch, roteamento e mesa física ficam fora.
- **Finalidade:** ajustar a mesa pelo terminal: nível e mute, processamentos de canal, [controles de canal, envio, efeito e grupo de mute](../../aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute) e as demais operações de mesa que o catálogo declarar.
- **Fonte:** [catálogo de operações de mesa](../../../../src/aplicacao/operacoes/catalogo-operacoes-mesa.js) e [executor](../../aplicacao/executor-operacoes.md).
- **Navegação:** início → Mesa (assuntos) → operações do assunto → formulário da operação → lista de escolha. Esc volta um nível. A busca `/` na lista de assuntos procura em todas as operações, pelo nome mostrado e pelo caminho da CLI.

### Declaração do catálogo

A tela não tem uma vista por operação. Ela mostra todo registro com `exposicao.tui.mesa` e monta o formulário com `parametros` (nome, tipo, descrição, obrigatório, valores e limites). Uma operação nova aparece sem mudar a tela.

| Campo de `exposicao.tui.mesa` | Uso na tela |
| --- | --- |
| `caminho` | o mesmo caminho da CLI, sem o `mesa` inicial. A tela mostra o nome comum da operação; a que ainda não tem um aparece pelo caminho |
| `grupo` | `processamentos`, `canal`, `envios` (Envios AUX), `efeitos`, `grupos-mute`, `saidas` (Saídas), `matriz` (Matriz), `mesa` (Mesa inteira), `shows` (Shows e snapshots), `reproducao` (Player) ou `gravacao` (Gravação e soundcheck) agrupam; sem ele, caminho com `mute`, `nivel` ou `desfazer` vai para Nível e mute e o resto para Demais |
| `listados` | campos cujo valor vem da lista que a consulta trouxe da mesa; nunca são digitados, e trocar o campo de que dependem limpa a escolha |
| `consulta` | valor atual, faixa e passo de cada campo antes do pedido. `operacao` é a consulta, feita quando todos os parâmetros dela estão escolhidos; o valor vem de `resposta[em][secao]` (`em` ausente é `processamentos`) e os limites, de `resposta.limites[secao]`. `secaoDe` toma a seção do valor de um parâmetro (o grupo de mute); `contexto` lista campos lidos do próprio resultado (o `algoritmo` do efeito). Quando a consulta diz a seção em `indisponiveis`, o formulário mostra o motivo |
| `atalho` | tecla que envia a operação sem parâmetros (desfazer: `d`) |
| `ajuda` | regra entre parâmetros, em texto |

### Escolha do alvo

Os parâmetros são reconhecidos pelo nome e escolhidos em lista, com busca `/`. Os demais são digitados conforme o tipo: número com sinal e decimal (ponto ou vírgula), inteiro, texto, ou escolha com ←, → ou espaço (booleano e enum; em campo opcional, `manter` não envia).

| Parâmetro | Opções | Nome mostrado, quando houver vínculo |
| --- | --- | --- |
| `mesa` | equipamentos ativos `mesa` ou `mesa_digital`; a única vem preenchida; sem cadastro, o ID é digitado | nome do equipamento |
| `canal` | `canal-1` a `canal-24`, com o número sempre visível | equipamento ([vínculo com a entrada](../../dominio/instalacao/vinculo-entrada.md) ou uso no evento atual) e pessoa (uso no evento ou [entrada do computador](../../dominio/voz/vinculo-entrada-computador.md)) |
| `destino` | `principal` e `aux-1` a `aux-10` | retorno de ouvido do levantamento |
| `saida` | `aux-1` a `aux-10` | o mesmo |
| `saidas` | `principal` e `aux-1` a `aux-10`, várias, na ordem em que forem marcadas | o mesmo |
| `efeito` | `fx-1` a `fx-4` | nenhum |

A falta de um nome não impede a escolha. As consultas de nomes são carregamento de tela; a das entradas do computador só ocorre com a lista de canais aberta, porque consulta os dispositivos. Mesa, canal, destino, saída e efeito escolhidos são lembrados ao voltar para as listas de operações e de assuntos. O grupo de mute é escolha do próprio catálogo (`enum`).

### Envio e resultado

O envio é a própria solicitação, um por vez, sem confirmação e sem reenvio. A tela permanece no formulário, mostra o resultado e consulta o valor atual de novo.

| Resultado | Apresentação |
| --- | --- |
| `aplicado_simulado` | `OK:` aplicado na mesa simulada, com os canais do par quando houver e, quando a resposta traz `afetados`, os alvos que mudaram |
| `sem_alteracao` | sem alteração: a mesa já estava assim |
| `consultado` | os valores lidos, com unidade; o que estiver indisponível, com o motivo |
| `invalido`, `negado`, `escopo_negado`, `indisponivel`, `conflito` e `mesa_indisponivel` | `Recusado:` com o motivo em português; nada foi escrito. Erro de campo aparece no campo |
| `sem_ajuste_para_desfazer` | não há ajuste desta sessão para desfazer |
| `resultado_desconhecido`, exceção ou estado não reconhecido | `AVISO:` resultado desconhecido: conferir na mesa antes de repetir. Nada é reenviado |

- **Mesa simulada:** a [composição](../../aplicacao/executor-operacoes.md#processamentos-de-canal) só abre mesa em loopback. Com outro endereço, o motivo `mesa_fora_da_simulacao` é dito na tela.
- **Nível e mute:** usam a [porta de nível e mute](../../integracoes/adapters/soundcraft-ui.md#porta-das-operações-de-nível-e-mute), também só em loopback. Par estéreo, AUX em modo matriz e topologia não informada são recusados com o motivo, sem escrita. Fora do loopback ou sem conexão cadastrada, a recusa diz que a mesa não informou o estado.
- **Desfazer:** `d` nas listas de assuntos e de operações, ou no formulário com o foco fora de um campo digitado, envia `desfazer_ajuste`. Vale para o último ajuste desta sessão do terminal.
- **Avisos antes do envio:** a `ajuda` é mostrada em qualquer tamanho de tela. O phantom (48 V) e o grupo de mute `todos` têm o efeito amplo dito ali, sem confirmação adicional.
- **Autorização:** terminal local, como na CLI.
- **Fora:** mesa física, atualização automática do valor atual, medidores, patch e origem de voz.

## TUI-07 Áudio e voz

- **Estado do contrato:** especificado para o [vínculo de pessoa com a entrada de áudio do computador](../../dominio/voz/vinculo-entrada-computador.md). Origem de voz por evento, captura e identidade de quem fala ficam fora.
- **Finalidade:** ver de qual entrada do computador vem a voz de cada pessoa, definir, trocar e remover o vínculo.
- **Fonte:** as [operações do vínculo](../../dominio/voz/vinculo-entrada-computador.md#operações) e `pessoa_listar`.
- **Navegação:** início → lista → entrada da pessoa → escolha do dispositivo → via e canal. Esc volta um nível; no formulário, volta à escolha do dispositivo. Após salvar, volta à entrada da pessoa; após remover, à lista; nos dois casos com o aviso e nova consulta.

| Vista | Campos | Ação e operação | Parâmetros |
| --- | --- | --- | --- |
| Lista | nome, entrada (dispositivo, API e via), situação, canal da mesa e marca `[inativa]` | abrir ou `r`: `pessoa_listar` e `entrada_computador_consultar` | `inativas: true`; nenhum |
| Entrada da pessoa | pessoa, dispositivo, API, via, canal da mesa e situação | abrir ou `r`: `entrada_computador_consultar` | nenhum |
| Entrada da pessoa | | Remover vínculo: `entrada_computador_remover` | `pessoa`, `revisao` |
| Escolha do dispositivo | nome, API, número de vias e marcas `[padrão do Windows]`, `[nome repetido]` e `[indisponível: taxa não aceita]` | abrir ou `r`: `entrada_computador_listar` | nenhum |
| Via e canal | pessoa, dispositivo, API e revisão fixos; via e canal da mesa opcional | Salvar: `entrada_computador_definir` | `pessoa`, `dispositivo`, `api`, `via`, `canal-mesa`, `revisao` |
| Serviço de voz | caminhos, limites, passo, presença da credencial e campos faltantes | abrir ou `r`: `instalacao_servico_voz_consultar` | nenhum |
| Palavra de aviso e de fim | palavra, origem (padrão ou configurada) | abrir ou `r`: `instalacao_palavra_aviso_consultar` | nenhum |
| Alteração da palavra | revisão fixa e palavra | Salvar: `instalacao_palavra_aviso_definir` | `palavra`, `revisao` |

- **Ordem:** primeiro o grupo `VOZ`, com Painel de escuta, Pedidos de voz, Dados da voz, Palavra de aviso, USB da mesa e Serviço de voz; depois `MICROFONE DE CADA PESSOA`. A busca vale só para as pessoas.
- **Serviço de voz:** cada campo que falta ocupa uma linha, com o que ele impede: `escutar e cadastrar`, `só escutar` ou `só cadastrar`.
- **Lista:** as pessoas ativas, com ou sem vínculo (`sem vínculo`), e as inativas que ainda têm vínculo. Vínculo sem canal aparece como `não passa pela mesa`. Abaixo de 70 colunas, ficam o nome e a situação. A busca `/` vale sobre as colunas mostradas.
- **Situação:** `disponível`, `dispositivo ausente` (`ausente`), `nome repetido` (`ambiguo`), `via indisponível` (`via_indisponivel`) e `não verificado` (`nao_verificado`). Nenhuma comprova microfone ligado ou sinal.
- **Espera:** a descoberta leva segundos. A lista mostra as pessoas assim que as recebe, com `procurando dispositivos…` no lugar da entrada; as vistas que dependem da descoberta mostram o mesmo texto. Setas, Enter e Esc continuam valendo, e a resposta que chega depois de a pessoa sair da vista é descartada.
- **Descoberta com falha:** a lista e a entrada da pessoa mostram `não verificado`, o motivo e a `orientacao` devolvida pela operação, linha a linha, e a remoção continua disponível. A escolha do dispositivo mostra o motivo, a orientação e `r: tentar de novo`, sem campo para digitar nome de dispositivo.
- **Escolha:** o dispositivo vem só da descoberta. A entrada padrão do Windows vem primeiro. Nome repetido aparece e não pode ser escolhido. O mesmo vale para dispositivo sem vias de entrada e para o que recusou as taxas da escuta, com o motivo ao abrir. A via é escolhida com ←, → ou espaço entre 1 e o número de vias do dispositivo (até 64); quando a descoberta não informa a quantidade, é digitada. O canal da mesa é opcional; o formulário parte da via e do canal já declarados, e apagar o canal o retira.
- **Recusas:** `via_ocupada` diz o nome de quem ocupa e não desloca ninguém. `conflito_revisao`, `pessoa_nao_encontrada_ou_inativa`, `alteracao_invalida`, `repositorio_ocupado` e `falha_gravacao` mantêm a vista, sem reenvio. Pessoa inativa não oferece definir.
- **Exclusões:** remover é a própria solicitação, sem confirmação adicional.
- **Autorização:** terminal local, como na CLI.
- **Fora:** uso do vínculo pela voz, teste de sinal, escolha de dispositivo por índice e cadastro por voz.

### Pedidos de voz

- **Estado do contrato:** especificado, somente leitura.
- **Finalidade:** ver os pedidos já feitos, lidos do [registro operacional](../../dominio/analise/registro-operacional.md): o que foi pedido, em que ordem as ações rodaram e como cada uma terminou.
- **Fonte:** `historico_consultar_piloto`, a mesma operação de `registro consultar` na CLI, sempre com `somente-leitura`. Os nomes vêm de `pessoa_listar`, `equipamento_listar`, `evento_listar`, `equipe_listar` e `papel_listar`.
- **Navegação:** início → Áudio e voz → `Pedidos de voz` (no grupo `VOZ`, ou a tecla `p`) → lista → pedido. `e` escolhe o evento e `s` abre o resumo dos comandos. Esc volta um nível.

| Vista | Campos | Ação e operação | Parâmetros |
| --- | --- | --- | --- |
| Lista | hora local, pessoa, tipo e resultado | abrir ou `r`: `historico_consultar_piloto` | `somente-leitura: true` e o `evento` escolhido; sem escolha, o evento atual |
| Escolha do evento | nome e identificador | Enter volta à lista com o evento | nenhum |
| Resumo dos comandos | totais por desfecho, motivos, etapa em que pararam, comandos, tempos, chamadas ao Jev e escutas | `s` ou `r`: `comandos_voz_resumir` | o evento mostrado na lista |
| Pedido | dados do pedido e, no cadastro por voz, as ações em ordem, com alvo, resultado e motivo | nenhuma; mostra o que a lista trouxe | nenhum |

- **Lista:** do mais recente para o mais antigo, no máximo 200; havendo mais, a tela diz quantos ficaram de fora. A busca `/` vale sobre os mostrados. O tipo é texto: `Cadastro por voz`, `Ajuste de som` (linha sem `tipo` com intenção ou alvo), `Pedido de voz` (linha sem `tipo` sem os dois) ou `Troca de evento`. A linha sem `tipo` com o mesmo `pedido_id` de um cadastro é o mesmo pedido e não se repete.
- **Nomes:** o ID que não está mais no cadastro aparece como `ID (não está mais no cadastro)`. Ocorrência, uso e etapa aparecem pelo ID.
- **Ações:** o histórico guarda só as tentadas. Quando o pedido não conclui, a tela diz em que ação parou e que as seguintes, se havia, não foram tentadas e não ficam no histórico. Códigos conhecidos de resultado e motivo saem em palavras; os demais, com os sublinhados trocados por espaços.
- **Origem:** sem `SOUNDCRAFT_REGISTRO`, lê o arquivo do banco com o sufixo `.registro.jsonl`, onde a escuta grava. Com o resultado desligado em [Dados da voz](#dados-da-voz), a lista avisa que pedidos novos não são guardados.
- **Sem evento:** sem evento atual, a lista mostra o [evento padrão](../../dominio/analise/registro-operacional.md#cadastro-sem-evento-atual), e a escolha de evento o oferece como `Sem evento (evento padrão)`. O pedido feito nele mostra o canal do microfone. Evento excluído não aparece na escolha.
- **Linhas ilegíveis:** linha inválida, incompleta ou de versão desconhecida não impede a lista; a tela informa quantas há no arquivo, de qualquer evento.
- **Somente leitura:** a consulta não cria, não expurga nem trava o arquivo e não mostra linhas com mais de 30 dias. O despacho comum ainda entrega [trocas de evento pendentes](../../dominio/analise/registro-operacional.md#entrega-sem-duplicata), como em qualquer tela.
- **Privacidade:** só o que o registro guarda; não há transcrição nem áudio.

### Dados da voz

- **Estado do contrato:** especificado em [o que é guardado](../../aplicacao/avaliacao-comandos-voz.md#o-que-é-guardado-e-quem-escolhe).
- **Finalidade:** escolher o que a voz guarda, ver quanto ocupa, registrar consentimento, revisar gravações e limpar dados antigos.
- **Navegação:** início → Áudio e voz → `Dados da voz`, ou o mesmo item no painel da escuta parado → item. Esc volta um nível.

| Vista | Campos | Ação e operação |
| --- | --- | --- |
| Dados da voz | cada tipo ligado ou desligado, espaço por tipo, espaço livre e acompanhamento | Enter alterna: `registro_voz_definir`; `r`: `registro_voz_consultar` |
| Consentimentos | pessoa, modos e data | consentir ou revogar: `gravacao_voz_consentir`, `gravacao_voz_revogar` |
| Gravações | hora, pessoa, modo, situação e se foi revisada | Enter abre; `gravacao_voz_listar` |
| Gravação | desfecho por pedido, pasta e marcação | revisar: `gravacao_voz_revisar` |
| Limpar | tipo, período em dias e pessoa | prévia e depois confirmação: `registro_voz_limpar` |

- **Áudio:** não aparece como chave salva. A linha diz que se liga no painel, a cada início.
- **Limpeza:** a prévia mostra quantos registros, gravações e bytes sairão e só então oferece `Apagar`. Mudança entre a prévia e a confirmação volta à prévia, sem apagar.
- **Revogar:** a tela diz antes que as gravações da pessoa serão apagadas.
- **Privacidade:** a frase só aparece na tela da gravação, e só se foi guardada. O contexto não é mostrado: a tela informa a pasta.

## Configurações da instalação

A ficha do início usa [instalacao_configuracoes_consultar](../../dominio/instalacao/configuracoes-instalacao.md) para mostrar a rede de cada mesa ativa, palavra de aviso, limite sem pedido e serviço de voz. Enter abre a edição correspondente, também acessível pelos caminhos originais. A ficha também mostra a origem da credencial Jev e oferece `Guardar chave do Jev` ou `Substituir chave do Jev`, com [gravação oculta no cofre](../instalador.md#credencial-do-jev). Recuperação segue indisponível.

Os `Limites da voz` têm formulário próprio, aberto pela ficha do início e pelo Serviço de voz. Sem nada gravado, ele parte das sugestões e avisa; cancelar não grava.

Em Áudio e voz, Serviço de voz mostra os campos salvos e o que falta para escutar e cadastrar. O formulário comum envia a revisão e limpa os campos apagados. A aplicação grava os únicos adapters disponíveis.

### Painel da escuta

A TUI inicia e interrompe o residente da própria sessão e consulta pedidos já registrados. O painel e as recusas foram verificados com dependências simuladas; o uso com captura física, mesa real e provedor requer autorização e validação separados.

O painel permite iniciar pelo registro comum `voz_escutar`, escolher som ou som e cadastros e o modo de encerramento, acompanhar eventos e interromper. O início é uma ação explícita de um terminal local; o cancelamento aguarda a liberação dos recursos e sair da TUI encerra a escuta. Um único início pode ficar em curso por vez, e a exclusividade entre processos continua sendo conferida pelo residente. O estado só passa a escutando quando o residente confirma a abertura. O painel não controla nem acompanha um residente iniciado por outro processo.

**Menu:** o painel é comandado por um menu com setas e Enter, sem letras próprias. Parado, traz `Iniciar escuta`, `O que ouvir`, `Fim do pedido`, `Gravar áudio`, `Mostrar etapas`, `Ajustes de captação` e `Dados da voz`. Em curso, traz `Mostrar etapas`, `Parar gravação`, quando há áudio em curso, e `Parar escuta`. Enter em uma opção troca o valor na própria linha, e a frase abaixo do menu explica o item em foco. Só `Iniciar escuta` abre a captura; a frase dele diz que o microfone é captado e o pedido vai ao intérprete. As frases aparecem também no terminal pequeno e no leitor de tela. Quando o menu muda porque a escuta começou, parou ou falhou, ou porque uma pergunta ou confirmação apareceu, nenhum item herda o foco: Enter não faz nada até a pessoa usar uma seta. `Ajustes de captação` abre limiar, tratamento e filtro em uma tela própria, em que Enter ou a seta à direita avança o valor e a seta à esquerda volta.

**Pelo início:** o item `Iniciar escuta` abre o painel sem começar a captar; com a escuta em curso, o item passa a `Acompanhar ou parar a escuta`. A linha `Áudio e voz` da situação mostra `parada`, `iniciando`, `escutando`, `parando` ou `encerrada`, e `gravando` quando há áudio em curso.

**Acompanhamento:** com `acompanhar` ligado, o painel mostra uma linha por [etapa do pedido](../../aplicacao/avaliacao-comandos-voz.md#do-reconhecimento-ao-desfecho), com tempo, contagens e a regra que recusou, sem nome de cadastro. `Mostrar etapas` alterna e salva a escolha. Desligado, o painel mostra só o pedido e o desfecho, como antes.

**Leitura:** cada pedido aparece com o nome da pessoa, o que foi entendido e o desfecho em palavras; cada ação ocupa uma linha com a descrição da operação, o resultado e o motivo. A pergunta à mesa mostra a resposta lida. Código sem tradução aparece com espaços no lugar dos traços, nunca some. Descartes iguais em sequência ocupam uma linha com a contagem. A linha que não cabe na largura quebra, em vez de ser cortada.

**Rolagem:** PgUp e PgDn percorrem os eventos da sessão, porque as setas são do menu; `End` volta aos mais recentes. Fora do fim, evento novo não move a leitura, e o painel diz quantas linhas há acima e abaixo. As opções da próxima escuta só aparecem com a escuta parada, e o menu encolhe antes de tirar da tela a última linha dos eventos; em curso, o espaço é dos eventos.

**Conferência antes de escutar:** com a escuta parada, o painel confere mesa, serviço de voz, chave do Jev e microfones, por `instalacao_configuracoes_consultar`, `entrada_computador_consultar` e `entrada_administrativa_consultar`. Nada é aberto: nem mesa, nem microfone, nem intérprete.
- Cada item que impede a escuta ocupa uma linha, no lugar dos eventos ou depois deles: endereço da mesa ausente, mais de uma mesa com endereço, campos do serviço de voz que faltam ou são inválidos, chave ausente, cofre sem resposta, nenhum microfone definido e microfone que não está disponível. Com `som e cadastros` escolhido, entram os campos que só o cadastro exige.
- Sem impedimento conhecido e sem eventos, a linha é `Tudo pronto para escutar.`, com a ressalva de que a mesa só é testada ao iniciar. O microfone que chega pelo USB da mesa e a entrada administrativa contam como definidos, sem prova de sinal.
- A conferência não bloqueia `Iniciar escuta`: quem decide é a aplicação. Consulta que falta, é negada ou falha não vira impedimento, nem `Tudo pronto`; sem poder listar os dispositivos, o painel diz que os microfones não foram verificados. Vínculo de pessoa inativa não conta; a dos microfones, que leva segundos, mostra `Conferindo os microfones…`.
- O menu ganha `Abrir as configurações` ou `Escolher o microfone`, conforme o que falta.

**Ensaio:** quando a única mesa com endereço é a deste computador, `Iniciar escuta` passa a `Iniciar ensaio`, que abre o [modo de ensaio](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#modo-de-ensaio).
- Antes de iniciar, o painel diz que a mesa é a simulada, que nenhum som real muda, o comando que liga o simulador, com a porta cadastrada, e onde trocar para a mesa real. O menu mantém `Abrir as configurações`. Endereço local fora de `127.0.0.1` com porta é impedimento.
- Durante o ensaio, a linha do estado traz `ENSAIO, mesa simulada`, e a situação na tela inicial diz `ensaio`.
- `O que ouvir` não aparece: o ensaio só aceita pedidos de som.

**Início recusado:** a linha do estado diz `não começou`, para não parecer que a escuta abriu e fechou. O painel diz o que impediu a escuta, o que falta preencher e onde. Quando a correção é feita nas configurações da instalação, o menu ganha `Abrir as configurações`. Simulador desligado mostra como ligá-lo.

**Confirmação falada:** depois do desfecho do pedido que pediu a confirmação, ou da parada da escuta, o painel volta aos eventos. Tirar o desafio da tela antes disso continua negando a ação.

**Áudio:** `Gravar áudio` escolhe, para o próximo início, sem áudio, pedidos ou sessão de 20 minutos. Esta e as outras escolhas do painel, menos a de mostrar etapas, valem para uma escuta só. Durante a gravação, a primeira linha mostra `GRAVANDO`, o modo, as vias e o tempo restante, e `Parar gravação` encerra só o áudio.

Os eventos da sessão devem ficar apenas em memória, em uma janela limitada; transcrições não devem ser gravadas no histórico. Um desafio de confirmação administrativa só pode ser aceito para apresentação enquanto o painel de escuta estiver visível e ativo; caso não possa ser apresentado, a ação deve ser recusada. A confirmação continua sendo falada na mesma via e não identifica o locutor. Ao sair da tela, o serviço pode permanecer ativo, mas confirmações administrativas devem ficar recusadas até o painel ser reaberto. Terminal pequeno, erro de exibição ou encerramento da interface também devem negar o desafio. Nenhum texto pode introduzir controles de terminal. O desenho e os testes ainda precisam confirmar que essas condições são observáveis e efetivas antes de integrar o recurso.

O painel de escuta permite selecionar, antes da próxima inicialização, um limiar de detecção, um perfil de tratamento e o filtro opcional do detector, com o mesmo efeito dos parâmetros da CLI, entre as opções do [contrato da escuta](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#ajuste-por-sessão). As opções ambiente/padrão não sobrescrevem a configuração do processo; as escolhas explícitas valem apenas para a próxima sessão. A tela informa que reduzir o limiar também pode captar ruído, que o filtro é experimental e pode atenuar fala, e que nenhum dos ajustes altera o sinal da mesa.

O painel também faz a [pergunta do canal](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#pergunta-do-canal): mostra o que foi dito, a pessoa, a via e uma opção por linha, no lugar dos ajustes e dos eventos. Um dígito responde; número fora das opções desiste. O menu sai da tela durante a pergunta e volta sem item em foco. Painel fechado, inativo ou sem espaço para todas as opções não pergunta, e sair da tela ou reduzi-la encerra a pergunta sem efeito. As opções não entram na lista de eventos da sessão.

A porta de apresentação assíncrona confirma a renderização completa e fornece uma verificação de vigência do painel. O residente verifica essa vigência de novo ao receber a resposta falada; sair da tela, trocá-la ou reduzir o terminal antes da resposta invalida a confirmação. A porta da CLI mantém a apresentação síncrona anterior. Falha de apresentação, renderização ou verificação nega sem efeito.

O painel ao vivo deve distinguir o registro operacional da sessão corrente da consulta de pedidos anteriores. Deve indicar início, vias ativas ou recusadas, pedido e desfecho das ações e posições pendentes, além de motivo e orientação nas falhas. O áudio bruto, as credenciais e os dados não autorizados não aparecem nos eventos. A transcrição exibida na tela não se torna, por isso, um registro persistente; os contratos de autorização e histórico continuam em vigor.

Critérios propostos para a entrega, a comprovar com dependências simuladas:

- Iniciar, receber a confirmação de abertura e parar pelo terminal, aguardando a liberação; impedir início simultâneo e garantir limpeza ao sair, sem controlar uma sessão de outro processo.
- Mostrar uma solicitação administrativa com operação, alvo, parâmetros e via; negar sem efeito se estiver ausente, incompleta, invisível ou não puder ser exibida. A resposta continua exigindo confirmação na via de origem e revalidação de ACL.
- Exibir ações tentadas e pendentes com a posição e o resultado, sem ocultar uma recusa anterior nem representar entrega desconhecida como sucesso. Escapar controles de terminal e não revelar credenciais, áudio nem campos recusados pela ACL.
- Verificar modos automático e explícito e seus termos de início e fim configurados. Fazer os testes com captura, intérprete e mesa simulados; o projeto não autoriza teste real apenas pela existência desta proposta.

## Instalação: levantamento cadastrado

- **Estado do contrato:** especificado, somente leitura.
- **Finalidade:** ver o que o arquivo de instalação já guarda além dos equipamentos.
- **Fonte:** [cadastro da instalação](../../aplicacao/cadastro-instalacao.md#consulta-da-topologia).
- **Navegação:** início → Instalação (resumo da mesa e seções) → seção (lista) → item. Esc volta um nível.

| Vista | Campos |
| --- | --- |
| Instalação | marca e modelo da mesa, quantidade de portas e de saídas lógicas e as quatro seções com suas contagens |
| Conexões entre portas | origem, sentido e destino, cada ponta como `equipamento · porta` |
| Fontes no mixer | equipamento, porta quando informada, canais informados e entrada física |
| Retornos de ouvido | medusa, via, saída da mesa e porta física da mesa |
| Pendências | assunto e o que confirmar |

- **Operação:** todas as vistas usam `instalacao_topologia_consultar`, sem parâmetros. O item mostra o que a lista trouxe, sem novo pedido.
- **Nomes:** equipamento pelo nome e a mesa por `Mesa` e modelo; porta e saída pelo nome ou, sem nome, pelo identificador e tipo. O que não está no cadastro aparece como `não informado` ou `não informada`. Equipamento inativo leva `[inativo]`.
- **Listas:** usam a busca `/`, a janela e a contagem das outras telas. Em tela estreita as colunas são truncadas e o Enter mostra o texto inteiro.
- **Seção vazia:** cada uma tem texto próprio (`Nenhuma conexão entre portas cadastrada.`, `Nenhuma fonte no mixer cadastrada.`, `Nenhum retorno de ouvido cadastrado.`, `Nenhuma pendência registrada.`).
- **Endereço de rede:** não aparece. A conexão de rede da mesa fica fora da consulta e um endereço IP escrito em texto livre é ocultado.
- **Autorização:** a mesma da consulta `instalacao ler` da CLI (execução local). A área, como as outras, não exige pessoa nem variável de ambiente.
- **Fora:** editar a topologia, criar porta ou conexão, vias e caminho do sinal.

## Testes

Os testes usam `node:test` e uma porta simulada com os contratos reais do catálogo, sem mesa, rede ou credenciais.

- [tui.test.js](../../../../test/interfaces/tui.test.js): navegação por setas, Tab, Enter e Esc; foco; formulário com erro por campo; recusa; envio único; lista vazia, falha e negação; resposta tardia; terminal pequeno; caracteres de controle; caminho, busca, atalhos numéricos, estados, modo sem cor, texto linear e caracteres do conjunto WGL4; fronteiras de importação; pilha; desfechos; encerramento; equivalência com a CLI sobre banco temporário; equipamentos, portas, indisponíveis e conexão da mesa, com recusa e conflito de revisão; entrada na mesa, com os parâmetros da CLI, recusas que preservam o formulário, remoção sem confirmação e escolha da mesa; equipes, eventos, participantes, usos, etapas, seleção do evento em um único pedido e troca de etapa indisponível; evento atual e origem no início, encerramento, ocorrências e limite, com as recusas do calendário; perfis, perfis das pessoas e concessões, com revogação, recusa, conflito de revisão e permissões sem operação.
- [tui-fichas.test.js](../../../../test/interfaces/tui-fichas.test.js): fichas, tabelas embutidas, seletor múltiplo, campo de referência, homônimos, recusa de lote, 50 colunas e janela de rolagem, com as consultas de ficha reais sobre um retrato fictício.
- [tui-mesa.test.js](../../../../test/interfaces/tui-mesa.test.js): quadros da tela Mesa, ajuste na mesa simulada com conferência do quadro enviado, recusa sem escrita, resultado desconhecido sem reenvio, desfazer e operação fictícia montada pela declaração.
- [tui-pedidos-voz.test.js](../../../../test/interfaces/tui-pedidos-voz.test.js): lista e detalhe dos três tipos pela composição real, histórico desligado, vazio, evento padrão, linha ilegível, ID fora do cadastro, limite de itens e arquivos idênticos depois da navegação.
- [tui-instalacao.test.js](../../../../test/interfaces/tui-instalacao.test.js): o levantamento pela fronteira real, seções vazias, arquivo ausente, ilegível ou sem JSON, área sem operador no ambiente, arquivo idêntico depois da navegação e terminal estreito.
- [tui-executavel-e2e.test.js](../../../../test/interfaces/tui-executavel-e2e.test.js): o executável sem TTY, a ajuda e o erro de uso.

Não foram verificados `cmd`, PowerShell e Windows Terminal reais, acentos e bordas no console clássico, colagem, leitor de tela nem Linux interativo. Ficam como verificação manual: abrir, navegar, digitar acentos, colar, redimensionar, sair com Ctrl+C e conferir cursor e eco. O teste simulado não comprova acessibilidade.

## Limitações e decisões abertas

- As operações de gestão devolvem o código de saída da CLI e publicam o resultado pelo contexto. A porta captura o publicado. Separar o resultado do código muda o contrato de todas as operações e fica para quando uma tela precisar.
- O domínio não informa o campo de uma recusa.
- Fechar a janela encerra o processo sem a limpeza do terminal. Nenhum dado depende dela: cada alteração é gravada pela operação.
- A carga de alguns segundos e um possível crescimento de memória do React em modo de desenvolvimento em sessões longas não foram medidos em uso.
- A gestão de cadastros não aplica ACL por operação ou campo, fora a administração de concessões; o terminal herda o limite da CLI.
- Quem usa o terminal é administrador, sem autenticação. Liberar o terminal para uso protegido depende de identidade, ainda sem contrato.
