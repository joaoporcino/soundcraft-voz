---
nome: "Roteiro do dia do teste na mesa real"
resumo: "Passo a passo para quem opera: preparação, testes na Ui24R do mais seguro ao mais arriscado, regras de parada, o que ainda está bloqueado e o que trazer de volta."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["especificacoes/aplicacao/piloto-voz-retorno.md", "especificacoes/interfaces/cli/especificacao.md", "avaliacoes.md", "suas-pendencias.md", "../AGENTS.md"]
---
# Roteiro do dia do teste na mesa real

**Este roteiro não autoriza nada.** Cada execução que toque a mesa, use microfone de verdade ou chame um serviço pago (o Jev) precisa de autorização explícita na hora, com o alvo e os valores combinados ([regras do projeto](../AGENTS.md#segurança-e-ações-externas)).

## O que dá para fazer hoje

| Etapa | O que é | Muda a mesa? | Hoje |
| --- | --- | --- | --- |
| [1](#etapa-1-conexão-e-só-leitura) | Conexão e leitura | Não | Pode |
| [2](#etapa-2-qualidade-do-áudio) | Teste dos microfones | Não | Pode |
| [3](#etapa-3-escuta-com-comandos-sem-efeito) | Escuta com comandos | Não | Pode; a mesa é só leitura |
| [4](#etapa-4-eco-e-confirmação) | Eco e confirmação | Sim: um envio, 0 → 0,01 → 0 | Pode |
| [5](#etapa-5-um-ajuste-de-nível-com-restauração) | Ajuste de nível | Sim: um envio, 0 → 1 → 0 | Pode, só pela prova pontual |
| [6](#etapa-6-equalização-num-canal-sem-uso) | Equalização | Sim | **Bloqueada pelo programa** |

Os demais limites estão em [O que ainda não é possível](#o-que-ainda-não-é-possível).

## Regras de parada

- **Nunca repita automaticamente um teste físico que falhou** ou ficou sem resposta. Pare, confira a mesa, anote.
- **Nada em público nem durante o culto.**
- **Confirme o valor inicial antes de escrever.** Se não souber o valor, ou se for diferente do combinado, não escreva.
- Só canal e retorno sem uso, combinados com o técnico.
- Toda escrita termina com a restauração conferida em outro aparelho (aplicativo da mesa).
- Pare também se o som mudar onde não devia, se alguém passar a usar o canal ou se a conexão cair.
- Senha e chave do Jev nunca vão para o chat, para arquivos do projeto ou para prints.

## 1. Levar e preparar na véspera

### Levar

- Computador que vai ser usado, com carregador, cabo USB para a mesa e cabo ou Wi-Fi da rede da mesa.
- Microfones do teste e o microfone interno do computador (para comparar).
- Celular ou outro computador com o aplicativo da mesa, para conferir e restaurar.
- Este roteiro e a [tabela de valores](#3-tabela-de-valores) impressos.
- Respostas já combinadas: canal e AUX sem uso, quem fala em qual microfone, técnico presente.

### Instalar e conferir

Use no ensaio e no dia **a mesma versão do programa**. Os comandos são para o PowerShell, na pasta do projeto.

```powershell
git rev-parse HEAD
npm run soundcraft -- --help
```

Precisam estar prontos:

- Python de captura e o modelo de transcrição (Parakeet), conforme [Captura T2](avaliacoes.md#captura-t2).
- Cadastro da instalação (`dados/instalacao.local.json`, ou o arquivo indicado em `SOUNDCRAFT_BANCO`) com a mesa, as pessoas e o [vínculo de cada uma com a entrada de áudio](especificacoes/dominio/voz/vinculo-entrada-computador.md). Cada cópia do projeto tem o seu `dados/`; confira se é o cadastro certo.
- Configuração da voz: `instalacao servico-voz consultar` e, se faltar algo, `instalacao servico-voz definir` (`--python`, `--modelo`, `--confianca-minima`, `--passo`, `--revisao`).
- Palavra de aviso: `instalacao palavra-aviso consultar`.
- [Chave do Jev no cofre do Windows](especificacoes/aplicacao/casos/instalacao/credencial-jev.md), para as etapas 3 e 5 (voz).

### Ensaiar no simulador (sem mesa, sem microfone, sem custo)

**a) Leitura, eco e ajuste de nível.** Troque o canal e o AUX pelos combinados. Os dois comandos devem terminar com `roteiro_conferido`; sem eco, é esperado o aviso de restauração manual ([detalhes](avaliacoes.md#ensaio-antes-da-visita)).

```powershell
$ensaio = 'logs/m1-ensaio-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
node scripts/ensaiar-visita-m1.js --saida "$ensaio-eco" --canal 20 --aux 10
node scripts/ensaiar-visita-m1.js --saida "$ensaio-sem-eco" --canal 20 --aux 10 --sem-eco
```

**b) Equalização.** Na mesa real está bloqueada; aqui é o único lugar para praticar. Numa janela do PowerShell, ligue o simulador:

```powershell
npm run mesa-simulada -- --porta 8080
```

Em outra, use um cadastro separado, para o endereço simulado não entrar no cadastro de verdade:

```powershell
$env:SOUNDCRAFT_BANCO = "$PWD\logs\ensaio-banco.json"
Set-Content -Encoding ascii $env:SOUNDCRAFT_BANCO '{"formato":"soundcraft.cadastro_instalacao.v1","estado":"levantamento","mesa":{"id":"mesa-ensaio","tipo":"mesa_digital","marca":"Ficticia","modelo":"Mesa de ensaio","portas":[{"id":"entrada-1","tipo":"entrada"}],"saidasLogicas":[]},"equipamentos":[],"conexoesPortas":[],"fontesNoMixer":[],"retornosDeOuvido":[]}'
npm run soundcraft -- instalacao conexao salvar --mesa mesa-ensaio --endereco 127.0.0.1:8080 --adapter fork-fixado --revisao 0
npm run soundcraft -- mesa canal processamentos --mesa mesa-ensaio --canal canal-1
npm run soundcraft -- mesa canal eq --mesa mesa-ensaio --canal canal-1 --banda2-ganho-db -3
```

Para restaurar, rode o último comando com o valor que a consulta mostrou antes. `mesa desfazer` não serve aqui: cada comando é um programa novo. Ao terminar, feche o simulador (`sair`) e limpe a variável:

```powershell
Remove-Item Env:SOUNDCRAFT_BANCO
```

**c) Voz.** Com o simulador ligado, `voz escutar --ensaio true` usa o microfone de verdade e muda só o simulador. Há também a [simulação com arquivos de áudio](especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#simulação-na-cli) (`voz residente simular`), que dispensa o microfone. As duas chamam o Jev de verdade: precisam de autorização e têm custo.

## 2. Testes, na ordem

Só passe à etapa seguinte se a anterior terminou bem. No começo do dia:

```powershell
$rodada = 'logs/dia-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Force $rodada | Out-Null
$mesaAlvo = 'IP_DA_MESA'
$firmwareAlvo = 'VERSAO_DA_TELA_ABOUT'
$idMesa = 'ID_DA_MESA_NO_CADASTRO'
$canal = 20   # trocar pelo canal sem uso combinado
$aux = 10     # trocar pelo AUX sem uso combinado
```

A pasta `logs/` fica só no computador.

### Etapa 1: conexão e só leitura

- **Objetivo:** provar que o programa fala com a mesa e percebe quando ela some.
- **Antes:** autorização para conectar; computador na rede da mesa; modelo e firmware anotados.
- **Comandos:** cadastre a conexão (uma vez; `--revisao 0` cria, depois use a revisão que a consulta mostrar) e leia.

```powershell
npm run soundcraft -- instalacao conexao consultar --mesa $idMesa
npm run soundcraft -- instalacao conexao salvar --mesa $idMesa --endereco $mesaAlvo --adapter fork-fixado --revisao 0
npm run soundcraft -- observar --mesa $idMesa --canal $canal --aux $aux --prazo-ms 5000
```

Depois, as três leituras do aceite: conectada, com a conexão indisponível (combine como: por exemplo, computador fora da rede) e restabelecida.

```powershell
$alvo = @('--mesa', 'Ui24R', '--firmware', $firmwareAlvo, '--endereco', $mesaAlvo, '--canal', "$canal", '--aux', "$aux")
node scripts/coletar-leitura-m1.js @alvo --fase inicial --salvar "$rodada/leitura-inicial.json"
# desconecte como combinado
node scripts/coletar-leitura-m1.js @alvo --fase indisponivel --salvar "$rodada/leitura-indisponivel.json"
# reconecte
node scripts/coletar-leitura-m1.js @alvo --fase restabelecida --salvar "$rodada/leitura-restabelecida.json"
node scripts/validar-leitura-m1.js "$rodada/leitura-inicial.json" "$rodada/leitura-indisponivel.json" "$rodada/leitura-restabelecida.json"
```

- **Observar:** nível e mute iguais aos do aplicativo da mesa; na fase indisponível, nenhum valor atual; no fim, `validada`.
- **Anotar:** resultado de cada fase e qualquer diferença com o aplicativo.
- **Parar:** leitura diferente da mesa, mesa errada ou encerramento `incerto`.
- **Restaurar:** nada a restaurar; só reconectar a rede.

### Etapa 2: qualidade do áudio

- **Objetivo:** ver se o limiar automático com o perfil adaptativo entende melhor que o padrão.
- **Antes:** autorização para usar o microfone; lista fixa de frases; pessoas avisadas. Nada é gravado nem enviado, e a mesa não é alterada.
- **Comandos:** as mesmas frases, na mesma ordem, nas duas rodadas. Ctrl+C encerra cada uma.

```powershell
# A: padrão
npm run soundcraft -- voz testar --limiar-dbfs -45 --perfil-audio original --filtro-detector nenhum
# B: ajustado
npm run soundcraft -- voz testar --limiar-automatico true --perfil-audio adaptativo --filtro-detector nenhum
```

Faça A e B pela entrada USB da mesa (ASIO) e repita com o microfone interno, trocando o vínculo da pessoa (`audio entrada-computador listar` e `definir`). Se sobrar tempo, repita com música ambiente.

- **Observar:** se a palavra de aviso foi reconhecida, se o texto bate com o dito, `dBFS` da voz e do ruído, descartes, avisos de saturação ou de voz perto do ruído.
- **Anotar:** por rodada e microfone: frases ditas, entendidas certo, perdidas, faixa de voz e ruído, condição (silêncio ou música). Só números.
- **Parar:** microfone errado, pessoa não avisada ou nenhuma fala detectada nas duas configurações.
- **Restaurar:** volte o vínculo de entrada ao original. Para melhorar o sinal, aproxime o microfone; **não mude ganho, gate, compressor ou EQ da mesa** ([por quê](especificacoes/integracoes/adapters/parakeet.md#condicionamento-do-trecho-para-transcrição)).

Se as entradas usadas ainda não têm o canal USB confirmado, faça antes o [diagnóstico T2](avaliacoes.md#captura-t2).

### Etapa 3: escuta com comandos sem efeito

- **Objetivo:** ver o caminho completo, da fala à resposta, sem a mesa mudar. Na mesa real a escuta é **somente leitura**.
- **Antes:** etapa 2 aceitável; autorização para microfone, mesa **e Jev (pago)** com o gasto combinado; conexão da etapa 1; quem fala com [vínculo e permissão](especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#escuta-na-cli).
- **Comandos:** ligue o histórico **antes**, senão não há resumo depois.

```powershell
$env:SOUNDCRAFT_REGISTRO = "$PWD\$rodada\registro.jsonl"
npm run soundcraft -- voz escutar --mesa $idMesa --limiar-automatico true --perfil-audio adaptativo
```

Use a configuração que se saiu melhor na etapa 2. **Não use `--cadastro true`**: ele grava de verdade no cadastro.

Diga poucas frases combinadas de volume e mute no próprio retorno. Ctrl+C encerra.

- **Observar:** o pedido entendido aparece correto e termina **recusado** (o esperado é `capacidade_nao_confirmada`); no aplicativo da mesa, nada muda. Perguntas ("como está o canal 5?", "como está o compressor do canal 5?") são [respondidas na tela](especificacoes/aplicacao/leitura-mesa-voz.md#mesa-física), sem usar o Jev; compare cada resposta com o aplicativo da mesa. Compressor, gate, ganho e outros controles só são respondidos ao administrador. Pedidos para mudar filtro, gate, compressor e outros controles não são atendidos.
- **Anotar:** quantas frases, quantas entendidas certo, quantas em dúvida, demora percebida; em cada pergunta, o valor dito e o do aplicativo.
- **Parar:** qualquer mudança na mesa, resposta de ajuste aplicado ou gasto acima do combinado.
- **Restaurar:** se algo mudou, volte pelo aplicativo da mesa e encerre o dia de testes de escrita.

### Etapa 4: eco e confirmação

- **Objetivo:** saber se a mesa devolve a escrita a quem a enviou. Disso depende a etapa 5.
- **Antes:** canal e AUX sem uso; autorização para escrever 0,01 e restaurar; **envio em 0 (fechado) conferido no aplicativo**; a etapa 1 mostrou o mesmo valor.
- **Comando** (uma vez):

```powershell
node scripts/capturar-mesa-ui.js --endereco $mesaAlvo --duracao-s 10 --escrever "SETD^i.$($canal - 1).aux.$($aux - 1).value^0.01" --autorizado --saida "$rodada/verificacao-eco.jsonl"
```

- **Observar:** `ecoAoEmissor`, `repasseAoObservador`, `restauracaoObservada`.
- **Anotar:** os três resultados.
- **Parar:** restauração não observada (o comando termina com código 2 e diz o valor). Sem `ecoAoEmissor`, **não faça a etapa 5**; aguarde a decisão PU-27.
- **Restaurar:** o comando restaura sozinho. Confira no aplicativo que o envio está em 0; se não, coloque em 0 à mão.

O arquivo `.jsonl` tem o estado inteiro da mesa: não envie nem versione.

### Etapa 5: um ajuste de nível com restauração

- **Objetivo:** um ajuste de 0 para 1 ponto e a volta a 0, conferidos por duas conexões ([contrato](especificacoes/aplicacao/piloto-voz-retorno.md#comissionamento-de-nível-de-envio-no-t5)).
- **Antes:** etapa 4 com `ecoAoEmissor: true` e restauração observada; envio ainda em 0; nova autorização para este alvo; revisão da conexão conferida.
- **Comando** (uma vez):

```powershell
npm run soundcraft -- instalacao conexao consultar --mesa $idMesa --json
npm run soundcraft -- retorno comissionar-envio --mesa $idMesa --revisao-conexao REVISAO --canal $canal --aux $aux --firmware $firmwareAlvo --autorizar-teste true --json > "$rodada/t5-comissionamento.json"
```

- **Observar:** `comprovado`.
- **Anotar:** resultado, motivo se houver, valor no aplicativo antes e depois.
- **Parar:** `recusado`, `inconclusivo` ou `recuperacao: "verificar_e_restaurar_manualmente"`. Não rode de novo.
- **Restaurar:** confira o envio no aplicativo e coloque em 0 à mão se preciso.

**Opcional, a mesma prova por voz** (só com T5 `comprovado`, Jev autorizado, [arquivo do piloto](especificacoes/aplicacao/piloto-voz-retorno.md#comissionamento-de-voz-de-um-envio) e via USB confirmada): siga [Prova de voz supervisionada](avaliacoes.md#prova-de-voz-supervisionada). Mesmas regras de parada e restauração.

### Etapa 6: equalização num canal sem uso

**Bloqueada hoje.** Fora das perguntas por voz da etapa 3, o programa só abre a equalização (inclusive para ler) numa mesa simulada no próprio computador; com o IP da mesa responde `mesa_fora_da_simulacao`.

Antes de acontecer, é preciso: liberar essa escrita no programa, com a revisão que o projeto exige; provar no simulador; e autorizar o canal, o campo e os valores. Depois, a ordem será: consultar e anotar, mudar um único campo, conferir, voltar ao valor anterior.

No dia, **não improvise** por outro caminho (como `capturar-mesa --escrever`). No máximo, anote a EQ que o aplicativo mostra, para a próxima rodada.

## 3. Tabela de valores

| Etapa | Canal / saída | Valor inicial | Valor combinado | Valor observado | Restaurado (quem conferiu) |
| --- | --- | --- | --- | --- | --- |
| 1 | | | (não muda) | | (não se aplica) |
| 4 | | | 0,01 | | |
| 5 | | | 1 ponto | | |
| 5 (voz) | | | 1 ponto | | |
| 6 | | | (bloqueada) | | |

## O que ainda não é possível

| O que | Por quê hoje | O que precisa antes |
| --- | --- | --- |
| Ajustar nível e mute pelos comandos `mesa canal` e `mesa envio` | Só abrem mesa simulada | Liberar no programa e autorizar |
| Equalizador, filtros, gate, compressor e demais controles: mudar, ou ler pelos comandos `mesa` | Só abrem mesa simulada; por voz, a leitura já funciona | Liberar, conferir escalas na mesa e autorizar |
| Ajustar de fato por voz na escuta | Na mesa real a escuta é só leitura | Capacidade de escrita comprovada e liberada |
| `controlar-retorno` escrever (testes T6 e T10, queda de rede e travas) | Só consulta; não há comprovação de capacidade aprovada | Resultado do T5 revisado e fonte de capacidade integrada (PU-19) |
| Ensaio com músico e medição de acerto (T8, T12) | Depende do ajuste por voz e do protocolo | PU-20 |

A comprovação da etapa 5 **não libera** essas escritas sozinha.

## O que trazer de volta

```powershell
$env:SOUNDCRAFT_REGISTRO = "$PWD\$rodada\registro.jsonl"
npm run soundcraft -- registro comandos resumir --json > "$rodada/resumo-comandos.json"
```

O [resumo](especificacoes/aplicacao/avaliacao-comandos-voz.md#registro-de-comandos) traz totais, motivos, tempos e custo, sem o que foi dito. Ele é do evento atual; se houve troca de evento, rode também com `--evento ID`. "Atendido" não quer dizer que era o que a pessoa queria.

Traga:

- o resumo;
- modelo, firmware, versão do programa e os resultados de cada etapa;
- a contagem de acertos da etapa 2 e a tabela de valores;
- o que travou, confundiu ou demorou.

**Não traga** frases, nomes de pessoas, áudio, o `registro.jsonl`, o `verificacao-eco.jsonl`, o IP da mesa nem a chave. Os JSONs de leitura têm o endereço: guarde-os no computador.

Ao fim, limpe a variável: `Remove-Item Env:SOUNDCRAFT_REGISTRO`.

## Decisões que dependem do responsável

Detalhes em [suas pendências](suas-pendencias.md#abertas).

- **PU-01** e **PU-19:** disponibilizar mesa e computador e combinar os testes de controle, com alvos e valores.
- **PU-27:** o que fazer se a mesa não devolver o eco (etapa 4).
- **PU-04:** Jev para uso real; falta confirmar a recarga automática desligada.
- **PU-21:** quem usa qual microfone, entrada, via USB e retorno.
- **PU-12:** escala do volume (0 a 100 é provisória).
- **PU-20:** protocolo da avaliação de voz no ensaio.
- **PU-51**, **PU-54** e **PU-55:** como entender pedidos de equalização por voz.
