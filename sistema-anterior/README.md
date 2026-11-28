---
nome: "Soundcraft por voz"
resumo: "Assistente local experimental para a Soundcraft Ui24R, com terminal, serviço local, painel local, cadastros e captura manual de voz em português. O serviço pede revisão e confirmação para comandos de"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["docs/arquitetura.md", "docs/plano-de-execucao.md", "docs/sistema-atual/especificacoes/evolucao-interface-cadastros.md"]
---
# Soundcraft por voz

Assistente local experimental para a Soundcraft Ui24R, com terminal, serviço local, painel local, cadastros e captura manual de voz em português. O serviço pede revisão e confirmação para comandos de mesa; o protótipo independente `--live` envia comandos reconhecidos imediatamente. A biblioteca comunitária [soundcraft-ui-connection](https://github.com/fmalcher/soundcraft-ui) controla a mesa; não é uma biblioteca oficial da Soundcraft.

A visão futura, a arquitetura proposta e os diagramas das entidades estão em [docs/arquitetura.md](docs/arquitetura.md). O documento distingue as funcionalidades planejadas das já disponíveis neste protótipo.

O andamento, as próximas etapas e os critérios de validação estão em [docs/plano-de-execucao.md](docs/plano-de-execucao.md).

A [evolução da interface e dos cadastros](docs/sistema-atual/especificacoes/evolucao-interface-cadastros.md) descreve a direção planejada para telas modulares e seletores, preservando os contratos existentes; o catálogo e seletores existem parcialmente, conforme o plano.

A documentação está organizada em [especificações desejadas](docs/especificacoes/), [sistema atual](docs/sistema-atual/), [histórico](docs/historico/) e [referências](docs/referencias/). O [guia de documentação](docs/README.md) explica o conteúdo e os limites de cada área.

O [mapa de dados](docs/sistema-atual/mapa-dados-sqlite.md) apresenta as relações do cadastro existente e aponta para especificações por entidade; o modelo futuro de áudio e as classes de domínio ainda não estão completos.

Esta primeira versão controla **mute e fader dos canais de entrada 1 a 24 no mix principal**. Não altera ganho, phantom power, equalização, auxiliares ou master. Para reduzir mudanças inesperadas, o ajuste absoluto do fader está limitado a -60 até 0 dB. Confira a transcrição e teste inicialmente em um canal sem sinal.

## Requisitos

- Windows, Node.js 22.13 ou superior, Python 3.10 a 3.12, microfone e rede conectada à mesa. Python 3.14 pode não ter pacotes compatíveis; instale Python 3.12 se necessário.
- Internet para instalar dependências e baixar o modelo Whisper na primeira execução. Depois do download, a transcrição e a comunicação com a mesa são locais.

Se ainda não tiver o projeto, clone-o e entre na pasta no PowerShell (requer Git):

```powershell
git clone https://github.com/joaoporcino/soundcraft-voz.git
cd soundcraft-voz
```

No PowerShell, na pasta do projeto:

```powershell
npm install
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## Sequência de instalação e configuração no Windows

Execute os comandos no PowerShell, na pasta do projeto. `ID`, `REVISAO`, nomes de modelo e endereços nos exemplos são valores a substituir, não comandos literais. Use aspas para nomes e caminhos com espaços.

1. **Verifique os programas e instale as dependências.** Confira `node --version`, `npm --version` e `py -3.12 --version`. Instale Node.js 22.13 ou superior e Python 3.12 caso necessário. Execute os três comandos da seção Requisitos; Python e pacotes de áudio não são necessários para experimentar apenas texto ou cadastros. A primeira utilização do modelo de voz pode exigir internet e demorar para baixar.
2. **Experimente sem equipamento.** Execute `npm start -- --texto`, digite `mute o canal três` e depois `sair`. Para uma mesa simulada separada, consulte a seção Mesa simulada no terminal. O simulador não gera áudio.
3. **Configure a rede da mesa.** Conecte o computador à rede da Ui24R, obtenha o IPv4 da mesa e execute `npm start -- --configurar-ip 192.168.1.100`, trocando pelo endereço correto; confirme com `npm start -- --mostrar-ip`. Se o serviço já estiver ativo, reinicie-o. Não use o endereço de exemplo sem conferir.
4. **Prepare o cadastro.** Abra `npm start -- --menu` e entre em Cadastros. Crie pessoas, equipamentos e uma sessão; configure a quantidade de AUX realmente disponível. Quando aplicável, cadastre equipes, formação, fontes, retornos e caminhos físicos, nesta ordem de dependências: crie os registros básicos, depois as relações e propostas, revise e confirme. Os IDs são exibidos nas listagens. As seções Cadastro local e Referência trazem comandos equivalentes e detalhes; o registro não detecta o cabeamento.
5. **Configure a voz, se for usá-la.** Liste os dispositivos com `npm start -- --listar-dispositivos`. Copie o caminho absoluto do Python do ambiente virtual e configure-o junto ao modelo e ao microfone, como no exemplo abaixo. Confira o resultado com `show`. `padrao` usa o dispositivo padrão; para outro, informe o nome apresentado pela listagem. O canal é numerado a partir de 1.

   ```powershell
   $pythonVoz = (Resolve-Path .\.venv\Scripts\python.exe).Path
   node src/voice-config-cli.js set --python "$pythonVoz" --modelo small --dispositivo padrao --canal 1
   node src/voice-config-cli.js show
   ```

6. **Inicie e confira o serviço.** Execute `node src/local-service-cli.js start` e depois `node src/local-service-cli.js status`. O serviço começa em pausa. No menu ou por `node src/local-service-cli.js sessao ID`, selecione a sessão quando desejar aplicar suas associações. Configure as entradas e o modo para a operação pretendida, conforme Serviço local. Para operar sem sessão vinculada, use `sessao nenhuma`.
7. **Revise uma solicitação.** Com a mesa conectada e o modo adequado, use `node src/local-service-cli.js modo passagem` e `node src/local-service-cli.js texto "mesa, mute canal 3"`. Confira a proposta e use `node src/local-service-cli.js confirmar ID_DA_PROPOSTA` ou `cancelar ID_DA_PROPOSTA`. Para captura manual, inicie o worker com `voz-iniciar` e solicite `voz-capturar`; revise a proposta da mesma forma. Use um canal apropriado para testes. O envio não comprova que a mesa aplicou a alteração.
8. **Opcional:** obtenha o link do painel com `node src/local-service-cli.js painel`; configure LLM apenas se desejar, conforme Serviço local; faça backup antes de alterações maiores. A inicialização automática é separada e experimental. Ao terminar, use `modo pausa` e `stop`, ambos com o prefixo `node src/local-service-cli.js`.

O serviço usa a configuração salva no início: após mudar IP, Python, modelo ou dispositivo, pare e reinicie o serviço. Para o primeiro ensaio com dados fictícios e sem equipamento, siga o [roteiro isolado](docs/sistema-atual/roteiro-piloto-local.md). O protótipo original foi testado pelo usuário com voz e mesa; as integrações mais novas, a configuração completa e a operação no computador da igreja ainda exigem validação física, conforme o [plano](docs/plano-de-execucao.md) e [suas pendências](docs/suas-pendencias.md).

## Experimentar

Para abrir o painel de terminal no CMD ou PowerShell, após instalar as dependências:

```powershell
npm start -- --menu
```

Use os números para navegar pela barra lateral de texto: **Comandos** reúne conexão, serviço, modos e pedidos; **Cadastros** oferece listas e detalhes de pessoas, equipamentos, sessões, grupos, papéis, dispositivos e pontos físicos e configuração de AUX. Nas listas de pessoas, equipamentos, sessões, grupos, papéis e dispositivos físicos, digite `N` para criar um registro, preencha os campos e confirme com `SIM`; `/cancelar` abandona o formulário. Ao abrir uma sessão, consulte sua formação, vínculos, entradas, retornos, ligações físicas e propostas de voz; em um grupo, consulte seus integrantes. Listas têm páginas e os dados são declarações registradas, não confirmação física. Edição, pontos e relações continuam disponíveis pelos comandos de cadastro; a primeira consulta pode criar ou migrar o banco local.

O serviço começa pausado; selecione passagem ou culto antes de pedir comandos. Na primeira utilização, configure o IP e inicie o serviço. Para voz, configure previamente o Python e o microfone conforme a seção de serviço local e inicie o reconhecimento pelo menu. O painel mostra a proposta e só envia após digitar `SIM`; envio não comprova aplicação na mesa. A interface usa a entrada principal, não cobre todos os comandos administrativos e ainda precisa ser avaliada no computador da igreja. Ao sair do painel, o serviço continua funcionando até ser parado.

```powershell
npm start
```

Por padrão o programa simula os comandos e não acessa a mesa. Aperte Enter, fale após aparecer “Gravando agora” e o comando é executado imediatamente. Use `sair` para terminar. Para experimentar sem microfone nem modelo:

```powershell
npm start -- --texto
```

Exemplos de frases exatas:

- `mute o canal três`
- `desmutar canal 3`
- `ajustar canal 3 para menos 6 dB`
- `ajustar canal vinte e quatro para zero dB`

São aceitos números em algarismos ou por extenso de zero a vinte e quatro. Para outros níveis, use algarismos. O parser rejeita frases fora desses padrões, inclusive comandos múltiplos; corrija manualmente ou tente novamente se a transcrição vier diferente.

## Conectar à mesa

Conecte o computador à mesma rede da mesa e descubra o IP na configuração de rede da Ui24R. Para salvá-lo no computador, substitua o endereço abaixo:

```powershell
npm start -- --configurar-ip 192.168.1.100
npm start -- --mostrar-ip
```

O endereço fica na configuração local do usuário, fora do repositório. Depois, inicie o modo real usando o endereço salvo:

```powershell
npm start -- --live
```

Também é possível informar outro endereço apenas para a execução atual, sem alterar o salvo:

```powershell
npm start -- --live --ip 192.168.1.100
```

O terminal continua disponível quando a mesa está desligada e mostra as tentativas de conexão. Comandos solicitados enquanto ela estiver desconectada não são enviados nem repetidos após a reconexão. A conexão de rede e o comportamento físico ainda precisam ser validados com a mesa real.

É possível acrescentar `--texto` para testar a conexão sem voz, `--descrever` para mostrar no terminal detalhes da gravação e da transcrição, `--modelo base` para escolher outro modelo do faster-whisper, `--listar-dispositivos` para ver os microfones disponíveis, `--dispositivo <ID>` para escolher um microfone específico e `--canal-audio <1 ou 2>` para selecionar o canal de uma interface estéreo/multicanal. Os comandos válidos são aplicados diretamente na mesa. O processamento de voz acontece somente após apertar Enter, sem escuta contínua. O modelo é carregado uma vez ao iniciar o modo de voz e reutilizado nas gravações seguintes; a gravação ainda dura cinco segundos e a latência depende do computador.

Com `--descrever`, o terminal também exibe o tempo de inicialização e o tempo total de cada gravação e transcrição. Para experimentar o encerramento por silêncio, acrescente `--fim-por-silencio`: após apertar Enter, o programa encerra a gravação ao detectar uma pausa. Esse modo é experimental; música e ruído podem ser confundidos com fala, e pausas naturais podem cortar a frase. Sem a opção, a gravação continua fixa em cinco segundos. Os tempos e o comportamento ainda precisam ser medidos com microfone e modelo reais.

## Cadastro local pelo terminal

No menu interativo, abra Cadastros, selecione uma sessão e seus vínculos de fontes; `V` inicia uma proposta com seleção de pessoa e equipamento, busca e paginação. `N` no seletor abre o cadastro correspondente. Revise os dados e digite `SIM` para propor: a confirmação do vínculo é posterior e separada. A operação verifica os dados selecionados na transação; uma alteração revertida aos mesmos valores não é detectada. O cadastro não comprova a ligação física.

Nas listas de cadastro, `U` recarrega explicitamente os dados; não há atualização instantânea entre processos. Pessoa, equipamento, sessão, grupo, papel e dispositivo físico passam por verificação de catálogo e esquema de teste, que não substitui auditoria do banco real.

No detalhe da fonte proposta, `E` corrige pessoa, equipamento e canal, mantendo o estado proposto; `C` confirma separadamente. As ações usam revisões transacionais; a correção pelo menu também verifica as referências selecionadas.

No detalhe de uma pessoa ou equipamento, `E` permite corrigir o cadastro global por uma sessão de passagem. A tela avisa que outras sessões podem ser afetadas; a operação verifica a revisão e registra o histórico. Para campos opcionais de equipamento, Enter indica valor desconhecido; a palavra `desconhecido` é reservada pelo comando.

No detalhe de fonte confirmada, `S` permite substituí-la após mostrar as entradas que serão desvinculadas. A operação verifica a revisão do vínculo e dessas entradas, retira a fonte anterior e cria uma nova proposta pendente. Depois de confirmá-la, associe novamente as entradas necessárias; o menu verifica também as revisões das referências selecionadas.

Para incluir uma pessoa em um grupo, abra o grupo, seus integrantes e escolha `I`. A inclusão exige revisão e `SIM`; não atribui função nem escala a pessoa em uma sessão. No detalhe de um integrante, `R` permite removê-lo com confirmação; funções ou formação vinculadas bloqueiam a remoção e precisam ser tratadas explicitamente. O menu verifica a revisão do contexto na transação.

No mesmo detalhe, `F` adiciona e `D` remove uma função habitual com seleção e confirmação. Isso não altera os papéis efetivos em sessões nem concede permissões. O menu verifica o contexto selecionado na transação.

Na formação da sessão, `G` associa um grupo existente e `R` no detalhe desassocia o grupo, após confirmação. A remoção é bloqueada enquanto houver participações; a tela não escala nem remove pessoas automaticamente. O menu verifica o contexto selecionado na transação.

No detalhe do grupo na formação, `I` inclui e `D` remove participantes com seleção e confirmação. A inclusão é restrita aos integrantes do grupo e não atribui papel; papéis efetivos bloqueiam a remoção. O menu verifica o contexto selecionado na transação.

No mesmo detalhe, `P` atribui e `E` remove papel efetivo de participante. Essas ações não alteram a função habitual nem concedem permissões e verificam o contexto selecionado na transação.

Os cadastros ficam em SQLite no diretório local do usuário, fora do repositório (no Windows, normalmente `%APPDATA%\soundcraft-voz`; `SOUNDCRAFT_CONFIG_DIR` permite outro diretório). A API SQLite incorporada ao Node ainda é experimental e pode exibir um aviso. Consulte os comandos disponíveis com `npm start -- --cadastro ajuda`. Exemplo, em processos separados:

```powershell
npm start -- --cadastro pessoa adicionar "Ana"
npm start -- --cadastro equipamento adicionar "Voz" microfone amarelo --sem-fio
npm start -- --cadastro sessao criar "Ensaio"
npm start -- --cadastro vinculo propor 1 1 1 3
npm start -- --cadastro vinculo listar 1
npm start -- --cadastro vinculo confirmar 1
```

Os números do exemplo são IDs devolvidos pelos comandos anteriores; use os IDs mostrados na sua instalação. Um vínculo inicia proposto e exige confirmação explícita, canal declarado e ausência de conflito. A cor pode identificar mais de um equipamento. O canal registrado é informado pela pessoa e não comprova o patch ou ligação real da mesa. O cadastro de dispositivos, pontos e ligações permite declarar caminhos pela medusa, conforme abaixo; sua confirmação física continua necessária.

Antes de cadastrar retornos, configure a quantidade de AUX para a instalação. Por exemplo, para uma mesa com oito AUX disponíveis:

```powershell
npm start -- --cadastro aux-config definir 8
npm start -- --cadastro aux-config mostrar
```

No menu interativo, a tela Configuração de AUX também oferece `C` para revisar e confirmar a quantidade. O menu verifica a revisão da configuração na gravação.

Essa quantidade é informada pelo operador e não detectada na mesa. Bancos antigos migram com oito como valor legado não confirmado; confirme ou altere a configuração conforme a instalação. Reduzir a quantidade é recusado se já houver AUX cadastrado acima do novo limite. Ainda não há instalador que solicite esse valor automaticamente.

Para registrar um AUX usado como retorno e associá-lo a uma pessoa da sessão, use os IDs retornados pelos comandos de cadastro:

```powershell
npm start -- --cadastro retorno adicionar SESSAO_ID 3
npm start -- --cadastro retorno listar SESSAO_ID
npm start -- --cadastro retorno-vinculo propor SESSAO_ID PESSOA_ID RETORNO_ID
npm start -- --cadastro retorno-vinculo listar SESSAO_ID
npm start -- --cadastro retorno-vinculo confirmar VINCULO_ID
```

No menu, abra os retornos da sessão e use `N` para cadastrar um AUX após revisar a quantidade configurada. Na lista de vínculos de retorno, `V` propõe a associação a uma pessoa; no detalhe, `C` confirma, `R` rejeita uma proposta e `V` revoga vínculo confirmado. Essas ações verificam a revisão do vínculo na transação, sem cobrir dados relacionados. A proposta pelo menu verifica as referências apresentadas na transação.

Uma proposta também pode ser rejeitada; para trocar um vínculo confirmado, use `retorno-vinculo revogar VINCULO_ID` e proponha outro. Várias pessoas podem compartilhar um AUX. A contagem de pessoas confirmadas não comprova exclusividade física, patch, disponibilidade de fone ou audição; esses pontos ainda precisam ser conferidos com a mesa.

Para mapear o caminho de entrada ou de retorno, cadastre dispositivos e pontos e depois proponha ligações direcionadas. Consulte os comandos e IDs com `npm start -- --cadastro ajuda`; o tipo de dispositivo é `mesa`, `medusa` ou `outro`. Os tipos de ponto são `equipment`, `person`, `monitor_return`, `channel`, `port`, `snake_way`, `mix` e `other`; suas direções são `input`, `output`, `bidirectional` ou `unknown`. Por exemplo, após cadastrar uma sessão, uma mesa e um equipamento:

No menu, a lista de pontos permite criar canal, porta, via de medusa, equipamento, pessoa, mix, retorno ou outro com `N`; para opções avançadas use os comandos. O cadastro é declarado e não verifica fisicamente o caminho.

Na lista de ligações da sessão, `V` propõe uma ligação entre pontos ou com destino desconhecido. No detalhe, `C` confirma com revisão e origem declarada, `R` rejeita proposta e `V` revoga ligação confirmada. As ações de revisão verificam o vínculo na transação; a proposta pelo menu verifica também as referências selecionadas. Pontos de retorno são limitados à sessão escolhida, e confirmação de cadastro não comprova ligação física.

```powershell
npm start -- --cadastro fisico-ponto adicionar equipment "Saída do microfone" --equipamento EQUIPAMENTO_ID --direcao output
npm start -- --cadastro fisico-ponto adicionar port "Entrada da mesa" --dispositivo MESA_ID --direcao input
npm start -- --cadastro fisico-ponto adicionar channel "Canal 7" --canal 7 --direcao input
npm start -- --cadastro fisico-ligacao propor SESSAO_ID PONTO_MIC_ID PONTO_ENTRADA_ID physical
npm start -- --cadastro fisico-ligacao confirmar LIGACAO_ID operador
npm start -- --cadastro fisico-ligacao propor SESSAO_ID PONTO_ENTRADA_ID PONTO_CANAL_ID patch
npm start -- --cadastro fisico-ligacao confirmar PATCH_ID operador
npm start -- --cadastro fisico-caminho consultar SESSAO_ID PONTO_MIC_ID
```

Substitua os identificadores pelos valores retornados pelos comandos. `desconhecido` pode ser usado como destino de uma ligação proposta; ligações sem extremidade ou direção conhecida não podem ser confirmadas. Para corrigir um vínculo confirmado, revogue-o e proponha outro. O cadastro não lê nem altera a mesa; a origem `operador` é uma declaração, não uma confirmação física automática.

Uma transcrição de teste como `npm start -- --cadastro voz-vinculo propor SESSAO_ID mic-principal "microfone amarelo sem fio está com a Ana"` cria proposta revisável. `voz-vinculo listar`, `corrigir`, `confirmar` e `rejeitar` fazem a revisão; confirmação requer vínculo e patch confirmados sem ambiguidade. O interpretador aceita frases restritas como `microfone amarelo para Ana` e `Ana está com o microfone amarelo`; não usa LLM.

No menu da sessão, o detalhe de proposta de voz oferece `C` para confirmar, `R` para rejeitar ou `E` para corrigir campos, inclusive desconhecidos. As ações verificam a revisão da proposta na transação, sem cobrir dados relacionados. A tela mostra frase e origem, não inicia captura nem comprova patch físico.

Para capturar uma frase no serviço, selecione uma sessão ativa com `node src/local-service-cli.js sessao SESSAO_ID`, associe a entrada a uma fonte confirmada e habilite-a no modo passagem ou como master no culto. Após `voz-iniciar ENTRADA`, execute `node src/local-service-cli.js voz-cadastro ENTRADA`; revise a proposta com `npm start -- --cadastro passagem mostrar SESSAO_ID`. A operação não executa comandos na mesa. Uma frase ambígua ou dados ausentes geram proposta incompleta para revisão. Dizer `cancelar`, pausar, mudar a sessão ou perder a conexão durante a captura descarta o resultado. Essa integração foi testada com transcrições e worker simulados; captura real continua pendente.

Para orientar a passagem, use `npm start -- --cadastro passagem mostrar SESSAO_ID`. O resultado reúne cadastros, retornos, ligações e propostas da sessão com instruções de revisão. Por exemplo, `npm start -- --cadastro passagem corrigir SESSAO_ID vinculo VINCULO_ID PESSOA_ID EQUIPAMENTO_ID 7` corrige uma proposta; depois, consulte novamente e use `npm start -- --cadastro passagem confirmar SESSAO_ID vinculo VINCULO_ID REVISAO`, com a revisão apresentada no resultado. A confirmação é recusada se a proposta mudar após a revisão. Os tipos disponíveis são `vinculo`, `retorno`, `ligacao` e `voz`; consulte `--cadastro ajuda`. Para corrigir um retorno ou ligação propostos, rejeite e proponha outro. A conferência do cadastro não verifica automaticamente as ligações ou o áudio reais.

Na mesma revisão, use `passagem corrigir SESSAO_ID pessoa PESSOA_ID REVISAO "Nome corrigido"` para corrigir uma pessoa. `passagem corrigir SESSAO_ID equipamento` aceita os dados completos do equipamento; a ajuda mostra todos os campos. Pessoas e equipamentos são cadastros globais: alterações podem afetar outras sessões. Para substituir uma fonte já confirmada, confira `entradasAssociadas` e use `passagem substituir SESSAO_ID vinculo VINCULO_ID REVISAO_SUBSTITUICAO PESSOA_ID EQUIPAMENTO_ID CANAL`, com `revisaoSubstituicao` obtida em `passagem mostrar`. Complete os comandos com o prefixo `npm start -- --cadastro`. A substituição retira o vínculo anterior, desvincula as entradas apresentadas e cria uma proposta ainda pendente; se a lista de entradas mudar desde a revisão, a operação será recusada. Depois de revisá-la e confirmá-la, associe novamente as entradas necessárias. O histórico fica visível na passagem e incluído no backup.

Os [diagramas de entidades e casos de uso](docs/sistema-atual/diagramas.md) separam o que existe no código das funcionalidades planejadas.

O [roteiro de ensaio local isolado](docs/sistema-atual/roteiro-piloto-local.md) reúne cadastro com dados fictícios, revisão e recuperação em diretório separado, além dos limites da simulação.

Para fazer uma cópia dos cadastros, do IP e das configurações de voz, entradas e modos, ou recuperar essa cópia em um diretório novo ou vazio:

```powershell
npm start -- --exportar-backup "C:\caminho\backup-som.json"
npm start -- --restaurar-backup "C:\caminho\backup-som.json" --destino "C:\caminho\recuperado"
```

O arquivo de backup não é sobrescrito se já existir. A recuperação não altera a instalação ativa; os arquivos recuperados precisam ser conferidos antes de uso. Ela não inclui modelos de voz, credenciais, shows ou snapshots da mesa. Mantenha a cópia protegida, pois pode conter nomes de pessoas.

## Serviço local experimental

O serviço abaixo exige proposta e confirmação para comandos suportados. O protótipo interativo `npm start -- --live` é independente e envia comandos reconhecidos diretamente, sem essa confirmação; somente use `--live` quando esse comportamento for desejado e o destino estiver correto. Em ambos os casos, o envio não comprova aplicação na mesa.

O serviço pode ser iniciado e consultado pelo terminal:

```powershell
npm start -- --servico start
npm start -- --servico status
npm start -- --servico stop
```

No menu de comandos, é possível selecionar sessão ativa e configurar entradas de passagem e master. O estado apresenta diagnóstico de voz e, quando informado, dispositivo candidato e sua revisão. Alterar sessão ou entradas invalida propostas pendentes; a consulta não inicia captura.

O menu também permite consultar e alterar um parâmetro da voz principal por vez. A configuração não verifica o dispositivo físico; reinicie o serviço para aplicá-la.

Em “Configurar voz adicional”, é possível listar, definir ou remover uma configuração por entrada com confirmação. A alteração exige reiniciar o serviço e não possui revisão transacional contra edição concorrente do arquivo.

Em “Operar entrada identificada”, escolha texto, iniciar voz, captura de comando ou captura de cadastro e informe a entrada. A proposta de comando exige confirmação; a captura de cadastro deve ser revista na sessão. “Aceitar dispositivo candidato” mostra as descrições anterior e candidata e pede confirmação da revisão; não inicia captura automaticamente.

Com o serviço iniciado, execute `node src/local-service-cli.js painel` e abra no mesmo computador o link apresentado. Ele contém a capacidade de acesso do serviço; não o compartilhe. O painel consulta conexão, sessões, cadastros e propostas e permite revisar propostas de voz. A capacidade fica apenas na memória da página; depois de recarregar, obtenha novo link. O painel aceita apenas loopback, não isola processos locais que consigam ler o manifesto e ainda não foi inspecionado em navegador real nesta rodada.

A fila de respostas **simulada** é acessada por `node src/local-service-cli.js resposta-simulada listar`; use `configurar JSON`, `enfileirar DESTINATARIO TEXTO`, `concluir ID`, `falhar ID` ou `cancelar ID` para testar os fluxos. A configuração de destinos e disponibilidade é fictícia: não reproduz voz nem altera a mesa. A fila é temporária e seus itens são cancelados ao mudar modo ou sessão, perder conexão ou encerrar o serviço.

O serviço acompanha a conexão em segundo plano e começa com a escuta pausada. Com a mesa conectada, o terminal pode habilitar a entrada, solicitar um comando e confirmar a proposta apresentada:

```powershell
node src/local-service-cli.js modo passagem
node src/local-service-cli.js texto "mesa, mute canal 3"
node src/local-service-cli.js confirmar ID_DA_PROPOSTA
node src/local-service-cli.js modo pausa
```

Substitua o identificador pelo retornado pelo comando anterior. A confirmação solicita a alteração à biblioteca da mesa: o resultado não comprova entrega ou aplicação. Pausa, desconexão e novos pedidos invalidam propostas pendentes. A comunicação usa loopback e token local; processos que possam ler o manifesto podem operar o serviço. Não há isolamento multiusuário comprovado. A alteração do IP bloqueia comandos e exige reiniciar o serviço; edições externas concorrentes do arquivo não têm garantia atômica.

O serviço também aceita, por exemplo, `texto "mesa, coloca canal 3 em 50 pontos"` e `texto "mesa, abaixa canal 3 dez pontos"`. A escala provisória do fader de entrada mapeia 0 a 100 para −60 a 0 dB, sem indicar volume percebido; sua curva ainda precisa ser conferida na mesa. Ajustes relativos exigem observação recente, que é revalidada antes do envio. Zero sem unidade exige esclarecimento; informe `0 pontos` ou `0 dB`.

Para usar mais de uma origem, configure entradas e master com `entradas principal,outra principal`, cadastre dispositivo e canal com `voz-entrada definir ENTRADA DISPOSITIVO|- CANAL` e reinicie o serviço para aplicar a configuração de captura. Use `texto-entrada ENTRADA "mesa, pedido"` ou `voz-iniciar ENTRADA` e `voz-capturar ENTRADA`. A associação de uma entrada a um vínculo confirmado da sessão é feita com `--cadastro entrada-fonte vincular SESSAO_ID ENTRADA VINCULO_ID`; selecione `sessao SESSAO_ID` no serviço para exigir esses vínculos, ou `sessao nenhuma` para operar sem sessão ativa. A associação não comprova a ligação física nem a identidade da pessoa. Testes HTTP passaram com dependências simuladas; testes com múltiplos dispositivos reais permanecem pendentes.

No menu da sessão, a lista de entradas associadas oferece `V` para associar uma entrada a uma fonte confirmada e `R` no detalhe para removê-la mediante revisão. A remoção é recusada se a associação tiver sido trocada; a criação não substitui outra existente automaticamente.

O worker verifica nome exato, API, índice e canais disponíveis antes e depois de capturar. Após falha, se um novo worker apresentar descrição diferente, `voz-iniciar ENTRADA` recusa e mostra os dados anterior e candidato e `candidateRevision`; confira-os e, se correto, use `voz-aceitar-dispositivo REVISAO ENTRADA`, com a revisão exibida. Uma candidata alterada depois da revisão é recusada. Esse comando não grava áudio. A referência dura apenas enquanto o serviço estiver ativo; dispositivos fisicamente distintos com metadados idênticos não são diferenciados, portanto confira a seleção após reiniciar ou reconectar. Os testes são simulados e o comportamento dos drivers reais permanece pendente.

A avaliação isolada de Jev tem comandos e limites em [PoC Jev](docs/sistema-atual/especificacoes/poc-jev.md); a PoC não controla a mesa. O adaptador de produto tem integração separada ao serviço, descrita na [especificação](docs/sistema-atual/especificacoes/integracao-jev.md).

A interpretação por LLM é opcional e inicia desativada em instalação nova. Para usar Gemini, defina `GEMINI_API_KEY` no ambiente **antes de iniciar o serviço**, escolha explicitamente um modelo e limite diário de tentativas, e autorize cada pedido textual:

```powershell
node src/local-service-cli.js llm gemini MODELO 20
node src/local-service-cli.js texto-llm --consinto "mesa, pedido para interpretar"
node src/local-service-cli.js confirmar ID_DA_PROPOSTA
node src/local-service-cli.js llm none
```

Também é possível selecionar `llm openai MODELO 20` ou `llm anthropic MODELO 20`, com `OPENAI_API_KEY` ou `ANTHROPIC_API_KEY` no ambiente do serviço. A seleção, modelo e limite persistem após reinício; consentimento não persiste e é exigido a cada pedido. O limite conta tentativas por dia UTC, inclusive falhas, e é global aos provedores desta instalação. **Não limita gastos financeiros nem uso por outros aplicativos.** Após restaurar qualquer backup, confira o uso no provedor e execute `llm reconhecer-restauracao` antes de permitir chamadas, pois a contagem pode ter retrocedido. Pedidos reconhecidos localmente não chamam provedor. Transporte e modelos foram testados apenas com respostas simuladas; confira privacidade, modelo e custo antes de uso real.

Para uma entrada identificada, use `texto-entrada-llm ENTRADA --consinto "mesa, pedido"`; para captura manual com possível envio da transcrição, use `voz-capturar-llm --consinto ENTRADA` após iniciar o worker. O consentimento vale para cada solicitação e não confirma uma proposta.

Para configurar e solicitar captura manual de voz:

```powershell
node src/voice-config-cli.js show
node src/voice-config-cli.js set --python "C:\caminho\python.exe" --modelo small --dispositivo padrao --canal 1
node src/local-service-cli.js voz-iniciar
node src/local-service-cli.js voz-capturar
```

Após alterar a configuração de voz, reinicie o serviço antes de iniciar o worker. A captura não é contínua e o modelo pode precisar ser baixado na primeira utilização. Voz, inicialização automática e operação na mesa real ainda precisam de validação.

Há comandos experimentais para registrar, consultar ou remover uma tarefa de inicialização após o login (`node scripts/windows/startup.js install`, `status` ou `uninstall`). Eles alteram o Agendador quando executados no Windows; os testes até agora apenas simularam essas operações. A inicialização após reinício e a ausência de janela ainda não foram verificadas no computador real.

O `status` da tarefa apresenta o código bruto da última execução, horários e execuções perdidas quando o Agendador disponibiliza essas informações. Consulte também `node src/local-service-cli.js status`: a tarefa apenas inicia o serviço em segundo plano e seu estado ou código não comprovam que o serviço continua funcionando nem que o áudio ou a mesa estão disponíveis.

## Referência de comandos

Os comandos abaixo usam PowerShell na pasta do projeto. Execute `npm start -- --help`, `npm start -- --cadastro ajuda` ou `node src/local-service-cli.js` para consultar a ajuda atual do código. No serviço, os exemplos usam o prefixo `node src/local-service-cli.js`; `[ENTRADA]` é opcional e usa `principal` quando omitida.

### Aplicativo e configuração

| Comando | Finalidade |
| --- | --- |
| `npm start -- --menu` | Abre o menu interativo. |
| `npm start -- --texto` | Simula comandos digitados; `npm start` usa voz simulando a mesa. |
| `npm start -- --live [--ip IP]` | Protótipo independente: envia comandos reconhecidos diretamente. `--ip` só vale nessa execução. |
| `npm start -- --configurar-ip IP` / `--mostrar-ip` | Salva / consulta o IPv4, com porta opcional. |
| `npm start -- --listar-dispositivos` | Lista dispositivos de áudio; aceita `--python CAMINHO`. |
| `npm start -- --servico start` / `status` / `stop` | Atalhos para administração do serviço. |
| `npm start -- --exportar-backup ARQUIVO` | Cria backup sem sobrescrever arquivo existente. |
| `npm start -- --restaurar-backup ARQUIVO --destino DIRETORIO` | Recupera em diretório novo ou vazio, sem ativar a instalação recuperada. |
| `npm run simulador` | Inicia mesa simulada local. |

No protótipo independente, `--texto`, `--descrever`, `--fim-por-silencio`, `--python CAMINHO`, `--modelo MODELO`, `--dispositivo ID` e `--canal-audio N` ajustam entrada e diagnóstico; `--fim-por-silencio` é experimental. `sair` encerra a interação. O serviço usa configuração própria de voz.

### Serviço local

Acrescente cada linha ao prefixo `node src/local-service-cli.js`:

```text
start | status | stop | painel
modo pausa | modo passagem | modo culto
entradas principal,outra principal
sessao ID | sessao nenhuma
texto "mesa, mute canal 3"
texto-entrada ENTRADA "mesa, pedido"
confirmar ID | cancelar ID
voz-entrada listar | voz-entrada definir ENTRADA DISPOSITIVO|- CANAL | voz-entrada remover ENTRADA
voz-iniciar [ENTRADA] | voz-capturar [ENTRADA] | voz-cadastro [ENTRADA]
voz-aceitar-dispositivo REVISAO [ENTRADA]
llm none | llm reconhecer-restauracao | llm gemini|openai|anthropic|jev MODELO LIMITE_DIARIO
texto-llm --consinto "mesa, pedido"
texto-entrada-llm ENTRADA --consinto "mesa, pedido"
voz-capturar-llm --consinto [ENTRADA]
consulta-llm --consinto "listar pessoas"
cadastro-llm --consinto FRASE | cadastro-confirmar ID | cadastro-cancelar [ID]
resposta-simulada listar | configurar JSON | enfileirar DESTINATARIO TEXTO | concluir ID | falhar ID | cancelar ID
```

Na última linha repita `resposta-simulada` antes de cada ação. `entradas` recebe lista de entradas da passagem separada por vírgulas e a entrada master; `-` representa lista vazia ou master ausente. `voz-entrada` usa `-` para o dispositivo padrão. `voz-cadastro` cria proposta de cadastro para revisão, não envia comando à mesa. Consulte a seção Serviço local quanto a sessão, permissões, consentimento, reinício e limites. `consulta-llm` e `cadastro-llm` têm cobertura limitada aos contratos implementados, detalhados na [integração Jev](docs/sistema-atual/especificacoes/integracao-jev.md).

### Cadastros

Acrescente cada linha ao prefixo `npm start -- --cadastro`. Os parâmetros de revisão são obtidos na consulta correspondente; a ajuda abaixo reflete o CLI. Os fluxos do menu verificam revisões adicionais em algumas operações.

```text
Cadastro local — comandos:
  pessoa adicionar NOME
  pessoa listar
  equipamento adicionar NOME TIPO [COR] [--sem-fio|--com-fio] [--capsula TIPO] [--modelo MODELO]
  equipamento listar [COR]
  sessao criar NOME
  sessao listar
  grupo adicionar NOME | listar
  papel adicionar NOME | listar
  grupo-integrante adicionar|remover GRUPO PESSOA | listar GRUPO
  grupo-funcao adicionar|remover GRUPO PESSOA PAPEL
  sessao-grupo adicionar|remover SESSAO GRUPO
  sessao-integrante adicionar|remover SESSAO GRUPO PESSOA
  sessao-papel adicionar|remover SESSAO GRUPO PESSOA PAPEL
  Para relações de equipe, adicionar-revisado|remover-revisado recebe os mesmos IDs e REVISAO ao final.
  formacao mostrar SESSAO
  vinculo propor SESSAO_ID PESSOA_ID EQUIPAMENTO_ID [CANAL]
  vinculo propor-revisado SESSAO_ID PESSOA_ID EQUIPAMENTO_ID CANAL|desconhecido REV_SESSAO REV_PESSOA REV_EQUIPAMENTO
  vinculo confirmar ID
  vinculo listar SESSAO_ID
  entrada-fonte vincular SESSAO_ID ENTRADA VINCULO_ID
  entrada-fonte listar SESSAO_ID | remover SESSAO_ID ENTRADA
  entrada-fonte remover-revisado SESSAO_ID ENTRADA IDENTIDADE
  aux-config mostrar
  aux-config definir QUANTIDADE
  retorno adicionar SESSAO_ID AUX
  retorno adicionar-revisado SESSAO_ID AUX REV_SESSAO REV_CONFIG
  retorno listar SESSAO_ID
  retorno-vinculo propor SESSAO_ID PESSOA_ID RETORNO_ID
  retorno-vinculo propor-revisado SESSAO_ID PESSOA_ID RETORNO_ID REV_SESSAO REV_PESSOA REV_RETORNO
  retorno-vinculo listar SESSAO_ID
  retorno-vinculo confirmar ID
  retorno-vinculo rejeitar ID
  retorno-vinculo revogar ID
  fisico-dispositivo adicionar NOME TIPO | listar
  fisico-ponto adicionar TIPO ETIQUETA [--direcao input|output|bidirectional|unknown] [--dispositivo ID] [--equipamento ID] [--pessoa ID] [--retorno ID] [--canal N] | listar
  fisico-ponto adicionar-revisado TIPO ETIQUETA [OPÇÕES] --revisao-dispositivo|--revisao-equipamento|--revisao-pessoa REVISAO
    Para retorno: --sessao-revisada SESSAO --revisao-sessao REVISAO --revisao-retorno REVISAO
  fisico-ligacao propor SESSAO ORIGEM DESTINO|desconhecido TIPO
  fisico-ligacao propor-revisado SESSAO ORIGEM DESTINO|desconhecido TIPO REV_SESSAO REV_ORIGEM REV_DESTINO|desconhecido REV_RETORNO_ORIGEM|desconhecido REV_RETORNO_DESTINO|desconhecido
  fisico-ligacao listar SESSAO | confirmar ID ORIGEM | rejeitar ID | revogar ID
  fisico-caminho consultar SESSAO PONTO
  voz-vinculo propor SESSAO ORIGEM "FRASE" | listar SESSAO
  voz-vinculo corrigir ID PESSOA|desconhecido EQUIPAMENTO|desconhecido CANAL|desconhecido
  voz-vinculo confirmar ID | rejeitar ID
  passagem mostrar SESSAO | confirmar SESSAO TIPO ID REVISAO [ORIGEM]
  passagem rejeitar SESSAO TIPO ID | corrigir SESSAO vinculo|voz ID PESSOA EQUIPAMENTO CANAL
  passagem rejeitar-revisado|revogar-revisado SESSAO TIPO ID REVISAO
  passagem corrigir-revisado SESSAO vinculo|voz ID REVISAO PESSOA EQUIPAMENTO CANAL
  passagem corrigir SESSAO pessoa ID REVISAO NOME
  passagem corrigir SESSAO equipamento ID REVISAO NOME TIPO COR|desconhecido sim|nao|desconhecido CAPSULA|desconhecido MODELO|desconhecido
  passagem substituir SESSAO vinculo ID REVISAO_SUBSTITUICAO PESSOA EQUIPAMENTO CANAL|desconhecido
  ajuda

Use aspas do shell para nomes com espaços. IDs são números inteiros positivos.
```

### Voz, inicialização e desenvolvimento

```powershell
node src/voice-config-cli.js show
node src/voice-config-cli.js set --python "C:\caminho\python.exe" --modelo small --dispositivo padrao --canal 1
node scripts/windows/startup.js install
node scripts/windows/startup.js status
node scripts/windows/startup.js uninstall
npm run docs:check
npm run lint
npm test
```

`set` aceita os parâmetros individualmente; após mudança reinicie o serviço. Os comandos `install` e `uninstall` alteram o Agendador do Windows. Para Ruff e pytest e para os limites dos testes, consulte a seção Testes. Os scripts de pesquisa Jev e seus parâmetros estão na [PoC Jev](docs/sistema-atual/especificacoes/poc-jev.md) e na [integração Jev](docs/sistema-atual/especificacoes/integracao-jev.md); são experimentos separados e chamadas reais podem gerar custo.

## Testes

Execute `npm run docs:check` para conferir a seção inicial e os campos das especificações e destinos locais de links Markdown inline. A verificação não cobre links por referência ou HTML, não confere âncoras nem garante que as descrições reflitam o código; revise o plano e as especificações ao alterar comportamento.

```powershell
npm test
```

Para as verificações de desenvolvimento, instale as dependências Node com `npm install` e, no ambiente virtual Python, instale as ferramentas separadamente das dependências de áudio:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
npm run lint
npm test
.\.venv\Scripts\python.exe -m ruff check src tests scripts
.\.venv\Scripts\python.exe -m ruff format --check src tests scripts
.\.venv\Scripts\python.exe -m pytest
```

Os testes automatizados cobrem o interpretador e um fluxo de transcrição com áudio e modelo simulados, sem baixar o Whisper ou conectar equipamentos. Para usar áudio real, também instale `requirements.txt`; o uso com microfone e mesa física precisa ser validado no ambiente real. O GitHub Actions está configurado para executar lint e testes em alterações. Referências: [operações de canal](https://fmalcher.github.io/soundcraft-ui/buses/channel) e [faster-whisper](https://github.com/SYSTRAN/faster-whisper).

Os testes Node também usam uma mesa em memória de 24 canais e um servidor WebSocket local de teste. Este último exercita a biblioteca real com mute e fader em um canal configurado, além de comandos inválidos e desconexão. A conexão é restrita ao loopback e pode precisar de permissão no ambiente de execução. O simulador não produz áudio e não comprova compatibilidade com todas as funções ou versões da mesa física; o modo `--texto` continua usando o fluxo simulado original do aplicativo.

## Mesa simulada no terminal

Após `npm install`, inicie no CMD ou PowerShell:

```powershell
npm run simulador
```

Use `lista` para ver os 24 canais, `canal 3` para consultar, `mute 3`, `desmute 3` ou `fader 3 -6` para alterar o estado. `ajuda` mostra os comandos e `sair` encerra. Os valores são simulados, limitados a -60 até 0 dB, e não há áudio nem conexão com a mesa física.

Para conectar o aplicativo ao simulador, mantenha esse terminal aberto e copie o comando mostrado por ele para outro terminal. Por exemplo, se o endereço exibido for `127.0.0.1:56935`:

```powershell
npm start -- --texto --live --ip 127.0.0.1:56935
```

A porta muda a cada execução. Embora o aplicativo mostre “MODO REAL” ao usar `--live`, nesse exemplo ele se conecta apenas ao simulador local; confira o endereço antes de executar. Encerre primeiro o aplicativo com `sair` e depois o simulador. O código HTML da [demonstração oficial da Soundcraft](https://www.soundcraft.com/ui24-software-demo/mixer.html) não está incluído nem conectado ao simulador.

O adaptador Jev também é selecionável com `llm jev MODELO LIMITE_DIARIO` e `TYPESAFE_API_KEY` no ambiente do serviço. As propostas de mesa aceitam gramática explícita de mute, unmute, pontos absolutos, dB absolutos e variação em pontos com canal em algarismos e exigem concordância da decisão e confirmação no serviço. Ajustes relativos exigem observação recente e estável. Consultas e mutações de cadastro usam contratos independentes do provedor; exemplos e limitações estão em [integração Jev](docs/sistema-atual/especificacoes/integracao-jev.md) e [matriz provisória](./docs/historico/jev/matriz.md). O limite diário não limita custo financeiro.

Também é possível propor criações de pessoa, equipamento, sessão, grupo, papel ou dispositivo físico pelo contrato genérico. Por exemplo, no PowerShell, `node src/local-service-cli.js cadastro-llm --consinto 'cadastrar pessoa "Ana"'` apresenta os dados e homônimos; `cadastro-confirmar ID` executa somente após revisão. Veja os campos exigidos e limites na especificação. Uma confirmação de cadastro não opera a mesa.

O mesmo fluxo aceita propostas de relações de equipe, como `cadastro-llm --consinto 'adicionar integrante "Ana" ao grupo "Louvor"'`, com nomes ou IDs explícitos, revisão local e confirmação. As regras de integridade e as revisões transacionais do cadastro continuam em vigor.

Uma única captura de voz também pode gerar uma proposta de 2–4 comandos explícitos de canal, como “mesa, aumenta canal 3 em 5 pontos e diminui canal 5 em 3 pontos”. Com Jev selecionado e consentimento, a transcrição gera uma chamada ao provedor; revise a lista e confirme o ID para enviar em sequência. `cancelar ID` interrompe o que ainda não foi enviado. Este fluxo foi testado com captura e mesa simuladas; não foi validado em equipamento real. Frases ambíguas, ações fora da gramática ou unidades omitidas exigem esclarecimento.

O lote também aceita combinação restrita entre canal, criação simples e consulta de cadastro, por exemplo `mesa, muta canal 3 e listar pessoas` ou `mesa, muta canal 3 e cadastrar pessoa "Ana"`. Revise todos os efeitos antes de confirmar; a fila para na primeira falha e mostra quais itens foram consultados, gravados, enviados sem confirmação física, ficaram incertos ou não foram tentados. Não há rollback entre mesa e cadastro. A gramática de cadastro e referências ainda exige nomes entre aspas, e o reconhecimento real dessa pontuação pelo Whisper não foi validado; outras famílias permanecem pendentes. O fluxo de captura ainda exige conexão de mesa mesmo para lote sem ação de mesa. Veja [integração Jev](docs/sistema-atual/especificacoes/integracao-jev.md).
