---
nome: "Simulação e captura Soundcraft Ui"
resumo: "Comandos locais para simular a mesa Ui por WebSocket e capturar tráfego de diagnóstico."
status: "implementado"
ultima_alteracao: "2026-12-10"
links_referencia: ["soundcraft-ui.md", "../../../../AGENTS.md"]
---
## Situação atual

- Entregas: MESA-UI-WS-SIMULADA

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

## Validação

Os [testes do simulador](../../../../test/integracoes/mesa-ui-simulada.test.js) exercitam estado inicial, repasse, eco, queda, persistência e registro. Os [testes do capturador](../../../../test/scripts/capturar-mesa-ui.test.js) usam o simulador para verificar captura, mascaramento, recusa de entrada inválida e restauração em condições controladas.
