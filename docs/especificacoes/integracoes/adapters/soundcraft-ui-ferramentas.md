---
nome: "Simulação e captura Soundcraft Ui"
resumo: "Comandos locais para simular a mesa Ui por WebSocket e capturar tráfego de diagnóstico."
status: "implementado"
ultima_alteracao: "2026-12-23"
links_referencia: ["soundcraft-ui.md", "../../../../AGENTS.md"]
---
## Situação atual

- Entregas: MESA-UI-WS-SIMULADA, EQ-RTA-MESA

# Simulação e captura Soundcraft Ui

## Simulador WebSocket

`npm run mesa-simulada` executa [mesa-ui-simulada.js](../../../../scripts/mesa-ui-simulada.js). Por padrão, escuta em `127.0.0.1:8080` e carrega a [fixture de estado](../../../../test/fixtures/mesa-ui-estado-base.json). `--host` e `--porta` alteram a escuta. Para carregar o estado inicial, o comando procura as fontes na ordem abaixo.

1. O JSON fornecido em `--estado`.
2. O JSON de `--persistir`, caso exista.
3. A fixture padrão.

O [simulador](../../../../test/fixtures/mesa-ui-simulada.js) envia o estado ao conectar. Comandos `SETD` e `SETS` aceitos atualizam o estado e são repassados aos outros clientes. `--eco` também repassa ao emissor. `--atraso-ms` adia os envios e `--derrubar-apos` desconecta o emissor uma vez, ao atingir a contagem de comandos aceitos. A fixture também permite sobrescrever chaves antes da escuta.

`--registro` acrescenta o tráfego ao arquivo JSONL indicado. `--persistir` grava o estado em JSON a cada alteração. Pela entrada padrão, `get CAMINHO` lê uma chave, `set CAMINHO VALOR` altera uma chave e repassa a mudança a todos os clientes, e `derrubar` encerra as conexões. `salvar` usa o destino de persistência ou `mesa-ui-simulada.json`. `sair` e SIGINT salvam quando há destino configurado e encerram o servidor.

## Capturador de tráfego

`npm run capturar-mesa -- --endereco HOST[:PORTA]` executa [capturar-mesa-ui.js](../../../../scripts/capturar-mesa-ui.js). Abre WebSocket, registra entradas, saídas e eventos de conexão em JSONL e envia `ALIVE` a cada segundo enquanto estiver conectado. `--duracao-s` define a duração de captura solicitada, de 60 segundos por padrão. `--saida` escolhe o arquivo, que é sobrescrito. Na ausência da opção, o script usa um nome com horário UTC em `dados/capturas/`.

Na entrada, o script substitui os valores de `.name` e `.prname` em quadros de dados por rótulos consistentes na mesma captura. `--bruto` preserva esses valores. Outros campos textuais conservam seu conteúdo. Quadros binários são registrados pelo tamanho.

O modo padrão observa tráfego. O modo de escrita exige `--escrever` e `--autorizado`. Em equipamento físico, a execução requer a autorização explícita prevista nas [regras do projeto](../../../../AGENTS.md#segurança-e-ações-externas). Nesse modo, um segundo cliente observa o tráfego. O script só envia a alteração após obter o valor inicial da chave, tenta restaurá-lo após a janela de observação e relata separadamente eco ao emissor e repasse ao observador. Para a restauração, aceita observação em qualquer um dos dois clientes. Em execução normal, a falta de observação da restauração gera instrução manual e saída 2. Erros de argumentos ou de execução capturados pela entrada do script usam saída 1.

## Captura sanitizada e reprodução

`npm run capturar-mesa -- --sanitizada --endereco HOST[:PORTA] --canal 20 --aux 10 --duracao-s 20 --saida dados/capturas/ui24r-m1.jsonl` abre uma conexão de leitura. Um alvo fora do loopback exige também `--autorizado` e a autorização explícita para esta execução. A janela começa antes da tentativa de abertura. Por padrão dura 20 segundos e aceita de 1 a 60 segundos. O fim da janela solicita o fechamento. O cliente envia somente `3:::ALIVE` a cada segundo enquanto conectado. O modo recusa `--bruto` e `--escrever`. O destino é criado exclusivamente, sem substituir arquivos existentes.

O JSONL começa com `formato: "soundcraft.mesa-ui-traco.v1"`, `origem` (`simulada` para loopback ou `conexao_observada` para a conexão externa), `canal` (1 a 24) e `aux` (1 a 10). Os registros seguintes usam `ms` monotônico desde a tentativa. O evento `abertura` indica que o upgrade WebSocket terminou. Os eventos `fechamento` e `fim` registram o código de fechamento e o motivo de término da coleta, respectivamente. A coleta guarda até 20.000 mensagens e 16 MiB. Se atingir um limite, termina com motivo `limite`.

Cada mensagem de aplicação tem uma linha JSONL com `direcao`, `tipo`, `bytes` originais e, para texto, `contagens` de linhas nas famílias `setd`, `sets`, `alive`, `vu2` e `outras`. `linhasRetidas` guarda em ordem, dentro da mesma mensagem com prefixo `3:::`, o literal `ALIVE` e apenas `SETD` válidos do recorte: `mix`, `mute` e `stereoIndex` da entrada, `value` e `mute` do envio, `stereoIndex` e `matrix` do AUX. Os níveis são posições 0..1, mute e matrix usam 0 ou 1, e vínculo estéreo usa −1, 0 ou 1. O filtro precede a escrita em disco. Caso as linhas permitidas ultrapassem o limite de 65.535 bytes por mensagem do simulador, o registro conserva os metadados e indica `retencaoExcedida`. Binários, medidores, strings de configuração, nomes, credenciais, endereço e cabeçalhos de transporte ficam fora do conteúdo persistido.

Compare o primeiro evento de abertura com os tempos das mensagens seguintes. Sequências densas de `SETD`/`SETS` são candidatas a rajadas de estado, e a completude do dump depende de evidência adicional. Os tempos são de entrega de mensagens ao cliente WebSocket. Fragmentação no fio, ping/pong, cabeçalhos e pacotes TCP ficam fora da medição. Mudanças vindas de outras atividades só aparecem se forem entregues a esta conexão dentro da janela.

`npm run mesa-simulada -- --traco dados/capturas/ui24r-m1.jsonl --porta 8080` carrega um traço v1 e serve apenas em `127.0.0.1`. A cada conexão envia uma mensagem por entrada com `linhasRetidas`, na ordem registrada e no tempo relativo ao `abertura`, sujeito ao agendamento local. Entradas apenas com metadados e saídas do cliente ficam disponíveis para análise no JSONL. O script valida versão, ordem temporal, formato e a lista permitida antes de escutar. O traço substitui o dump por estado e não é combinável com as opções de simulação de alterações, persistência, eco ou falha. O registro bruto do simulador por `--registro` é incompatível com o traço. Comandos `SETD` e `SETS` recebidos durante a reprodução são ignorados. O cliente controla seu fechamento. Use o modo por estado para gerar cenários sintéticos e testar a aplicação de escritas em loopback.

## Validação

Os [testes do simulador](../../../../test/integracoes/mesa-ui-simulada.test.js) exercitam estado inicial, repasse, eco, queda, persistência e registro. Os [testes do capturador](../../../../test/scripts/capturar-mesa-ui.test.js) usam o simulador para verificar captura, mascaramento, recusa de entrada inválida e restauração em condições controladas.
