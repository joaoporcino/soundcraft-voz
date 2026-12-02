---
nome: "Observação parcial do estado da mesa"
resumo: "**Leitura física pontual em 22/11/2026:** com autorização do operador, uma conexão WebSocket direta ao endereço informado permaneceu aberta por aproximadamente oito segundos, sem enviar comandos de co"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["../../../plano-de-execucao.md", "escala-fader.md"]
---
## Situação atual

- Estado: Observação parcial de mute e fader implementada.
- Integração: Serviço reporta apenas valores recebidos na conexão atual.
- Validação: Testes com biblioteca e servidor simulados; leitura inicial passiva em mesa física observada em 22/11/2026, sem validar sincronização contínua ou execução de comandos.

# Observação parcial do estado da mesa

## Objetivo e vínculo

**Leitura física pontual em 22/11/2026:** com autorização do operador, uma conexão WebSocket direta ao endereço informado permaneceu aberta por aproximadamente oito segundos, sem enviar comandos de controle. Foram recebidos 344 quadros, incluindo 48 mensagens iniciais reconhecidas pelo observador existente como mute e fader linear para os 24 canais de entrada. A experiência não passou pela classe de conexão do produto nem pelo serviço completo; não valida mudanças posteriores, desconexão/reconexão, todos os controles, firmware, envio de comandos ou efeito no áudio. Não foram persistidos valores ou nomes dos canais nesta evidência.

Em nova leitura passiva autorizada no mesmo dia, o fluxo bruto inicial do canal 17 incluiu campos identificados no protocolo como fader, envios AUX e FX, EQ, gate e dinâmica. Esses campos brutos não são suportados integralmente pelo observador do produto; a observação não comprova interpretação correta dos valores, correspondência de índices, mudanças em tempo real ou controle desses recursos. Os testes com alteração dependem de combinação prévia dos valores e de autorização do operador.

Em teste posterior autorizado do fader do canal 17 por WebSocket direto, leitura inicial indicou aproximadamente −16,2 dB; foi enviada tentativa de ajuste para −18 dB, sem observação correspondente em três segundos. Nenhuma restauração foi enviada, pois o resultado não foi observado; naquele momento o estado ficou desconhecido. Essa experiência não percorreu o serviço ou despacho do produto e não comprovou confirmação física; a conferência posterior está abaixo.

A conferência posterior solicitada pelo operador abriu `/mixer.html` com Playwright/Edge e mostrou o canal 17 em −17,9 dB. O valor na interface é próximo do solicitado e diferente do valor inicial, mas não prova que a conexão do teste tenha recebido confirmação. A verificação não alterou controles nem restaurou o fader; o arredondamento e a falta de eco precisam de investigação separada.

Na continuação autorizada, `soundcraft-ui-connection` 7.0.3 enviou pelo método `setFaderLevelDB(-20)` do canal 17; a interface exibiu −19,9 dB, mas a conexão emissora não observou atualização do fader. Após rechecagem do valor observado em conexão separada, o método `setFaderLevel` enviou a posição linear inicial e a interface exibiu −16,1 dB (a biblioteca converteu a posição inicial para −16,2 dB). Não houve teste do serviço completo ou confirmação acústica. Ausência de eco e diferença de arredondamento não foram resolvidas.

Fases 0 e 2 do [plano](../../../plano-de-execucao.md): apresentar os valores de mute e fader que chegaram pela conexão atual, sem presumir confirmação, atualização completa ou capacidade do firmware físico.

## Contrato

Assinar `inbound$` da conexão antes de iniciar cada socket. Aceitar apenas `SETD` de `i.0` a `i.23`, propriedade `mute` com valor 0 ou 1 e `mix` com número finito entre 0 e 1. Não usar o estado combinado da biblioteca, que inclui valores de saída. Cada campo conhecido registra valor e horário de recepção. Expor cópia independente em status com canais parciais; fader usa valor linear recebido, sem declarar percepção de volume.

Cada abertura, queda ou substituição da conexão invalida valores anteriores. A ausência de mensagem é expressa pela ausência de campo, sem valores presumidos. `connected` não significa que os campos foram recebidos. Qualquer mensagem recebida, inclusive eco, é observação da conexão, não confirmação de execução física. O ajuste relativo limitado utiliza somente observação recente da conexão, revalida revisão e idade na confirmação e invalida o valor antes de enviar, conforme [escala de fader](escala-fader.md); alterações externas que não foram recebidas continuam desconhecidas. Permanecem pendentes sincronização completa, confirmação de comandos, controles adicionais e validação do fluxo completo com equipamento físico.

## Critérios de aceite

### Inspeção assistida por Playwright

Ferramenta separada do serviço abre a interface somente mediante execução explícita e deixa o operador conduzir as ações. Ela observa eventos WebSocket do navegador e apresenta direção e caminhos numéricos previamente permitidos; valores numéricos são omitidos por padrão e podem ser mostrados somente com opção explícita. Não expõe mensagens textuais, nomes, senhas, IPs nas mensagens, autenticação, URLs ou conteúdo bruto, não clica em controles e não reaplica comandos. Critérios: teste sintético para filtragem e credenciais, navegação local simulada e nenhuma mesa física no pipeline padrão. Esta inspeção é exploratória: mudança de interface não prova semântica do parâmetro, autorização, eco ou efeito físico; chamadas HTTP de configuração não são identificadas automaticamente.

Após instalar as dependências com `npm install` e disponibilizar Microsoft Edge ou Google Chrome, executar em terminal interativo apenas quando o operador decidir observar a mesa:

```powershell
node scripts/inspecionar-mesa-playwright.js --ip 192.168.0.105 --canal 17 --aceito-mesa-fisica
```

O endereço e canal são exemplos fornecidos para a sessão de teste; informar os valores aplicáveis. O programa abre a interface em navegador visível. Depois do carregamento, pressionar Enter no terminal inicia a observação; o operador realiza manualmente uma ação por vez e pressiona Enter novamente para listar caminhos e contagens. A opção `--incluir-valores-numericos` acrescenta o último valor numérico dos caminhos permitidos, para comparação com a interface; o padrão é omiti-los. `--navegador chrome` escolhe o Chrome em vez do Edge padrão. Encerrar o navegador ou interromper o terminal não restaura alterações feitas pelo operador.

A lista permitida cobre fader/mute de canal, EQ, gate, dinâmica, envios AUX/FX e alguns controles de master; caminhos desconhecidos, configurações arbitrárias, mensagens `SETS` e outros tipos são descartados. O contador de quadros sem caminhos permitidos não identifica seus conteúdos. Não são gravados arquivos de relatório. Mensagens sem eco, atraso ou enviadas por outra sessão podem impedir a observação; a ferramenta não confirma resultado físico. Senhas são digitadas apenas na interface quando necessário, não no terminal nem em argumentos. A inspeção real deve ser acionada explicitamente e respeitar autorização e valores combinados.

**Evidência local:** testes de filtragem com quadros fictícios passaram; uma página e WebSocket em loopback foram observados por Playwright/Edge em modo headless, sem mesa. A ferramenta interativa ainda não foi executada na mesa física.

- Inicialmente, valores são desconhecidos; estado parcial e horários refletem apenas mensagens de entrada válidas da conexão vigente.
- Valores próprios enviados sem eco não aparecem como observados; alterações externas e eco recebido são marcados somente como recebidos.
- Mensagens inválidas, de outros controles ou fora de faixa são ignoradas; retorno é cópia independente.
- Queda limpa valores e reconexão não recupera dados anteriores; subscrições antigas são encerradas.
- Teste com biblioteca real e servidor WebSocket simulado cobre estado inicial, mudanças, ausência de eco, dados inválidos e reconexão parcial; não prova comportamento do firmware físico.
