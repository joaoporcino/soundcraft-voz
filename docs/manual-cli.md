---
nome: "Manual da linha de comando (CLI)"
resumo: "Como chamar os comandos, receitas do dia a dia, variáveis de ambiente e a lista de todos os comandos."
status: "em_construcao"
ultima_alteracao: "2026-12-31"
links_referencia: ["../README.md", "manual-tui.md", "especificacoes/interfaces/cli/especificacao.md"]
---
# Manual da linha de comando (CLI)

Para o uso do dia a dia, o [terminal (TUI)](manual-tui.md) é mais simples. A CLI serve para comandos avulsos e scripts.

## Como chamar

```powershell
npm run soundcraft -- pessoa listar
```

O `--` separa o comando das opções do npm. Se o instalador criou o `soundcraft.cmd`, use `.\soundcraft pessoa listar` na pasta do projeto.

Toda opção tem ajuda, que não conecta à mesa nem executa nada:

```powershell
npm run soundcraft -- voz escutar --help
```

## Regras gerais

- **Sim ou não:** escreva o valor, como `--cadastro true`.
- **Listas:** separe por vírgula, como `--modos texto,pedidos`.
- **Textos com espaço:** use aspas, como `--nome "Culto de domingo"`.
- **Identificadores:** a CLI usa o ID, não o nome. Descubra com `pessoa listar`, `equipamento listar`, `evento listar`.
- **Canais e saídas:** `canal-1` a `canal-24`; `aux-1` a `aux-10`; `principal`.
- **Revisão:** alguns comandos pedem `--revisao`. Use o número mostrado pela consulta correspondente. Se alguém mudou o dado antes, o comando recusa e você consulta de novo.
- **Datas:** nos eventos, hora local `2026-12-31T19:00`. Nos registros e gravações, UTC `2026-12-31T22:00:00Z`.
- **Scripts:** `--json` devolve o resultado em JSON.
- **Código de saída:** 0 deu certo, 1 foi recusado ou falhou, 2 o comando foi escrito errado.

**Mesa real:** os comandos `mesa ...` que ajustam só escrevem na mesa simulada, e `voz escutar` apenas consulta a mesa real. A exceção são os [testes supervisionados do piloto](#piloto-e-testes-técnicos).

## Receitas

### Testar o microfone e escutar

```powershell
npm run soundcraft -- voz testar
```

```powershell
npm run soundcraft -- voz escutar
```

`voz testar` não envia nada. `voz escutar` envia os pedidos ao Jev, que é pago. Ctrl+C encerra. Acrescente `--cadastro true` para aceitar pedidos de cadastro, que são gravados de verdade.

### Ensaiar a voz com a mesa simulada

Cadastre `127.0.0.1:8080` como endereço da mesa e ligue o simulador em outro terminal:

```powershell
npm run mesa-simulada
```

```powershell
npm run soundcraft -- voz escutar --ensaio true
```

Os pedidos mudam só o simulador. O microfone é o de verdade, e o pedido vai ao Jev, que é pago. Não aceita `--cadastro true`.

### Ligar um microfone a uma pessoa

```powershell
npm run soundcraft -- audio entrada-computador listar
```

```powershell
npm run soundcraft -- audio entrada-computador consultar
```

```powershell
npm run soundcraft -- audio entrada-computador definir --pessoa ana --dispositivo "Nome do microfone" --api WASAPI --via 1 --canal-mesa 3 --revisao 0
```

Copie o dispositivo e a API da listagem e a revisão da consulta.

### Criar um evento com data

```powershell
npm run soundcraft -- evento criar --nome "Culto de domingo"
```

```powershell
npm run soundcraft -- evento ocorrencia criar --evento culto-de-domingo --id domingo-03 --inicio 2027-01-03T18:00 --fim 2027-01-03T21:00
```

### Ver como foram os pedidos

```powershell
npm run soundcraft -- registro comandos resumir
```

```powershell
npm run soundcraft -- registro comandos consultar --grupo nao_entendido
```

Sem `--evento`, vale o evento atual.

### Escolher o que a voz guarda

```powershell
npm run soundcraft -- registro escolhas consultar
```

```powershell
npm run soundcraft -- registro escolhas definir --frase true --revisao 0
```

A frase, o contexto e o áudio só são guardados de quem concordou:

```powershell
npm run soundcraft -- voz gravacoes consentir --pessoa ana --modos texto,pedidos --maior-de-idade true
```

```powershell
npm run soundcraft -- voz escutar --gravar pedidos
```

Para gravar tudo por um tempo, use `--gravar sessao --gravar-minutos 20`. Os detalhes estão em [Dados da voz](manual-tui.md#dados-da-voz).

### Limpar dados antigos

O primeiro comando só mostra o que sairia e devolve um código:

```powershell
npm run soundcraft -- registro limpar --tipo audio --ate 2026-12-01T00:00:00Z
```

Para apagar, repita o mesmo comando com `--confirmar` e o código. Não há como desfazer.

## Variáveis de ambiente

Todas são opcionais.

| Variável | Para que serve |
| --- | --- |
| `SOUNDCRAFT_BANCO` | arquivo de cadastro a usar |
| `SOUNDCRAFT_REGISTRO` | arquivo do histórico de pedidos |
| `SOUNDCRAFT_GRAVACOES` | pasta das frases, contextos e áudios; o padrão é `%LOCALAPPDATA%\soundcraft-voz\gravacoes` |

A chave do Jev fica no cofre do Windows e é guardada pela [TUI](manual-tui.md). Não a escreva em comandos nem arquivos.

## Todos os comandos

Opções entre colchetes são opcionais. Os valores aceitos por cada uma aparecem com `--help`.

### Voz

| Comando | O que faz | Opções |
| --- | --- | --- |
| `voz escutar` | Autoriza a escuta e o envio do pedido ao intérprete. A mesa cadastrada é somente leitura; ajustes físicos exigem capacidade verificada. | [`--mesa`] [`--cadastro`] [`--ensaio`] [`--encerramento`] [`--limiar-dbfs`] [`--limiar-automatico`] [`--perfil-audio`] [`--filtro-detector`] [`--gravar`] [`--gravar-minutos`] |
| `voz testar` | Testa os microfones e mostra o que foi entendido, sem enviar nada; só grava com --gravar. Ctrl+C encerra. | [`--encerramento`] [`--limiar-dbfs`] [`--limiar-automatico`] [`--perfil-audio`] [`--filtro-detector`] [`--gravar`] [`--gravar-minutos`] |
| `voz residente simular` | Simula a escuta com palavra de aviso sobre arquivos WAV e a mesa simulada; não abre dispositivo. | [`--config`] [`--mesa`] `--audios` `--prazo-ms` [`--passo`] [`--maximo-na-fila`] [`--espera-maxima-ms`] [`--encerramento`] [`--cadastro`] `--autorizar-local` `--autorizar-jev` |
| `voz gravacoes consentir` | Registra que a pessoa concordou. Os arquivos ficam sem criptografia própria: quem entra nesta conta do computador consegue ouvi-los. | `--pessoa` `--modos` `--maior-de-idade` |
| `voz gravacoes revogar` | Retira o consentimento e apaga as gravações da pessoa. | `--pessoa` |
| `voz gravacoes consentimentos` | Lista quem concordou e com o quê. | nenhuma |
| `voz gravacoes listar` | Lista as gravações, da mais nova para a mais antiga. | [`--de`] [`--ate`] [`--pessoa`] [`--sem-revisao`] |
| `voz gravacoes mostrar` | Mostra a pasta da gravação, o que ela contém e o desfecho dos pedidos. | `--gravacao` |
| `voz gravacoes parar` | Encerra o áudio em curso; a escuta continua. | nenhuma |
| `voz gravacoes revisar` | Marca se o pedido foi ouvido e entendido. | `--gravacao` [`--pedido`] `--marcacao` [`--complemento`] [`--posicao-ms`] |
| `voz gravacoes avaliar` | Refaz detecção, transcrição e conferência das gravações revisadas, neste computador. | [`--perfis-audio`] [`--limiar-dbfs`] [`--filtro-detector`] |
| `voz gravacoes promover` | Prepara um caso de teste só de texto; sem arquivo, apenas mostra. | `--gravacao` [`--pedido`] [`--arquivo`] |

### Registro dos pedidos

| Comando | O que faz | Opções |
| --- | --- | --- |
| `registro comandos consultar` | Lista os comandos de voz identificados e o desfecho de cada um, sem o que foi dito. | [`--evento`] [`--de`] [`--ate`] [`--pedido`] [`--grupo`] |
| `registro comandos resumir` | Resume os comandos de voz do evento: desfechos, motivos, tempos e chamadas. | [`--evento`] [`--de`] [`--ate`] |
| `registro consultar` | Consulta o histórico local autorizado do piloto. | [`--evento`] [`--pedido`] [`--resultado`] [`--de`] [`--ate`] [`--somente-leitura`] |
| `registro escolhas consultar` | Mostra o que a voz guarda e o espaço usado. | nenhuma |
| `registro escolhas definir` | Liga ou desliga o que a voz guarda; vale para a próxima escuta. | `--revisao` [`--resultado`] [`--frase`] [`--contexto`] [`--acompanhar`] |
| `registro limpar` | Mostra o que sairia e, com o código da prévia, apaga. | `--tipo` [`--de`] [`--ate`] [`--pessoa`] [`--gravacao`] [`--confirmar`] |

### Áudio do computador

| Comando | O que faz | Opções |
| --- | --- | --- |
| `audio entrada-administrativa consultar` | Consulta as entradas administrativas de voz e seu perfil ACL. | nenhuma |
| `audio entrada-administrativa definir` | Seleciona uma entrada administrativa e seu perfil ACL para qualquer evento. | `--dispositivo` `--api` `--via` `--papel` `--revisao` |
| `audio entrada-administrativa remover` | Remove uma entrada administrativa de voz. | `--dispositivo` `--api` `--via` `--revisao` |
| `audio entrada-computador consultar` | Consulta de qual entrada do computador vem a voz de cada pessoa. | nenhuma |
| `audio entrada-computador definir` | Define o dispositivo, a API e a via do computador de uma pessoa; substitui o vínculo anterior. | `--pessoa` `--dispositivo` `--api` `--via` [`--canal-mesa`] `--revisao` |
| `audio entrada-computador listar` | Lista os dispositivos de entrada de áudio do computador, sem abrir nenhum. | nenhuma |
| `audio entrada-computador remover` | Remove o vínculo de uma pessoa com a entrada do computador. | `--pessoa` `--revisao` |
| `audio entrada-usb-mesa consultar` | Consulta o USB da mesa e as origens de voz do evento atual. | nenhuma |
| `audio entrada-usb-mesa definir` | Define o dispositivo USB da mesa. | `--mesa` `--dispositivo` `--api` `--revisao` |
| `audio entrada-usb-mesa remover` | Remove o dispositivo USB da mesa. | `--mesa` `--revisao` |
| `audio transcrever` | Transcreve um trecho WAV com Whisper local. | `--arquivo` `--autorizar-local` [`--modelo`] [`--prazo-ms`] |

### Pessoas

| Comando | O que faz | Opções |
| --- | --- | --- |
| `pessoa associar-equipamento` | Acrescenta um equipamento às opções da pessoa. | `--id` `--equipamento` |
| `pessoa associar-papel` | Acrescenta um papel às opções da pessoa. | `--id` `--papel` [`--evento`] |
| `pessoa atualizar` | Altera o nome de uma pessoa. | `--id` `--nome` |
| `pessoa cadastrar` | Cadastra uma pessoa. | [`--id`] `--nome` |
| `pessoa consultar` | Consulta uma pessoa, seus papéis e equipamentos. | `--id` |
| `pessoa inativar` | Inativa a pessoa: deixa de ser oferecida em novos eventos, equipes e cadastros; eventos existentes não mudam. | `--id` |
| `pessoa listar` | Lista as pessoas ativas; com --inativas inclui as inativas. | [`--inativas`] |
| `pessoa reativar` | Reativa uma pessoa inativa. | `--id` |
| `pessoa remover-equipamento` | Remove um equipamento das opções da pessoa. | `--id` `--equipamento` |
| `pessoa remover-papel` | Remove um papel das opções da pessoa. | `--id` `--papel` [`--evento`] |
| `pessoa vincular-equipamentos` | Vincula e desvincula equipamentos no cadastro de pessoa. | `--id` [`--adicionar`] [`--remover`] |
| `pessoa vincular-equipes` | Vincula e desvincula equipes no cadastro de pessoa. | `--id` [`--adicionar`] [`--remover`] |
| `pessoa vincular-eventos` | Vincula e desvincula eventos no cadastro de pessoa. | `--id` [`--adicionar`] [`--remover`] [`--papel-habitual`] |
| `pessoa vincular-papeis` | Vincula e desvincula papeis no cadastro de pessoa. | `--id` [`--adicionar`] [`--remover`] |
| `pessoa vinculos` | Consulta a ficha de pessoa com os vínculos nos dois sentidos. | `--id` |

### Papéis

| Comando | O que faz | Opções |
| --- | --- | --- |
| `papel atualizar` | Altera o código e/ou o nome de um papel. | `--id` [`--codigo`] [`--nome`] |
| `papel cadastrar` | Cadastra um papel. | [`--id`] [`--codigo`] `--nome` |
| `papel consultar` | Consulta um papel. | `--id` |
| `papel excluir` | Exclui o papel e o remove de opções, equipes e eventos, sem excluir pessoas. | `--id` |
| `papel listar` | Lista os papéis cadastrados. | nenhuma |
| `papel vincular-pessoas` | Vincula e desvincula pessoas no cadastro de papel. | `--id` [`--adicionar`] [`--remover`] |
| `papel vinculos` | Consulta a ficha de papel com os vínculos nos dois sentidos. | `--id` |

### Permissões

| Comando | O que faz | Opções |
| --- | --- | --- |
| `acl conceder` | Concede uma permissão ao perfil. | `--papel` `--permissao` `--alcance` [`--evento`] [`--mesa`] [`--canal`] [`--saida`] [`--destino`] [`--efeito`] [`--grupo`] [`--fonte`] `--revisao` |
| `acl consultar` | Consulta as concessões do papel em todos os eventos. | `--papel` |
| `acl permissoes` | Lista as permissões e seus alcances. | nenhuma |
| `acl revogar` | Revoga uma concessão exata do perfil. | `--papel` `--permissao` `--alcance` [`--evento`] [`--mesa`] [`--canal`] [`--saida`] [`--destino`] [`--efeito`] [`--grupo`] [`--fonte`] `--revisao` |

### Equipes

| Comando | O que faz | Opções |
| --- | --- | --- |
| `equipe adicionar-integrante` | Adiciona uma pessoa à equipe, com um papel habitual opcional. | `--id` `--pessoa` [`--papel`] |
| `equipe atualizar` | Altera o código e/ou o nome de uma equipe. | `--id` [`--codigo`] [`--nome`] |
| `equipe consultar` | Consulta uma equipe e seus integrantes. | `--id` |
| `equipe criar` | Cria uma equipe sem integrantes. | [`--id`] [`--codigo`] `--nome` |
| `equipe excluir` | Exclui a equipe e seus vínculos de integrantes, sem excluir pessoas. | `--id` |
| `equipe listar` | Lista as equipes cadastradas. | nenhuma |
| `equipe remover-integrante` | Remove um integrante da equipe, sem excluir a pessoa. | `--id` `--pessoa` |
| `equipe vincular-pessoas` | Vincula e desvincula pessoas no cadastro de equipe. | `--id` [`--adicionar`] [`--remover`] |
| `equipe vinculos` | Consulta a ficha de equipe com os vínculos nos dois sentidos. | `--id` |

### Eventos

| Comando | O que faz | Opções |
| --- | --- | --- |
| `evento adicionar-equipamento` | Registra o uso de um equipamento no evento. | `--id` `--equipamento` [`--pessoa`] [`--canal`] |
| `evento adicionar-participante` | Adiciona um participante à escala do evento. | `--id` `--pessoa` [`--papel`] [`--retorno-digital`] |
| `evento atual` | Consulta o evento atual e sua origem, com participantes e usos. | nenhuma |
| `evento atualizar` | Define ou altera o nome de um evento. | `--id` `--nome` |
| `evento consultar` | Consulta um evento, participantes e usos de equipamento. | `--id` |
| `evento criar` | Cria um evento, com um participante opcional. | [`--id`] `--nome` [`--pessoa`] [`--papel`] |
| `evento definir-papeis` | Substitui os papéis de um participante. | `--evento` `--pessoa` [`--papeis`] |
| `evento encerrar` | Encerra o evento atual e a ocorrência em andamento. | [`--evento`] |
| `evento etapa atual` | Consulta a etapa atual do evento atual e o que ela permite. | [`--evento`] |
| `evento etapa consultar` | Consulta uma etapa do evento. | `--evento` `--id` |
| `evento etapa criar` | Cadastra uma etapa no evento. | `--evento` [`--id`] `--nome` `--encarnacao` `--revisao` |
| `evento etapa definir-perfil` | Na etapa, o papel ou a pessoa passa a valer pelo perfil. | `--evento` `--id` [`--papel`] [`--pessoa`] `--perfil` `--encarnacao` `--revisao` |
| `evento etapa desvincular-configuracao` | Retira da etapa a configuração de uma posição. | `--evento` `--id` `--posicao` `--encarnacao` `--revisao` |
| `evento etapa excluir` | Exclui uma etapa sem vínculos ou uso. | `--evento` `--id` `--encarnacao` `--revisao` |
| `evento etapa listar` | Lista as etapas do evento e indica a atual. | `--evento` |
| `evento etapa remover-perfil` | Retira da etapa o perfil indicado para um papel ou uma pessoa. | `--evento` `--id` [`--papel`] [`--pessoa`] `--encarnacao` `--revisao` |
| `evento etapa renomear` | Altera o nome da etapa. | `--evento` `--id` `--nome` `--encarnacao` `--revisao` |
| `evento etapa simular-troca` | Exercita a troca de etapa com configurações fictícias. | `--evento` `--id` [`--anterior`] `--arquivo` |
| `evento etapa trocar` | Troca a etapa atual do evento atual, escolhida pelo nome. | [`--evento`] `--id` |
| `evento etapa vincular-configuracao` | Vincula uma cue ou snapshot da mesa à etapa; não carrega nada. | `--evento` `--id` `--posicao` `--mesa` `--tipo` `--show` `--nome` `--encarnacao` `--revisao` |
| `evento excluir` | Exclui o evento com seus participantes e usos. | `--id` |
| `evento listar` | Lista os eventos, com identificador e nome. | nenhuma |
| `evento ocorrencia alterar` | Altera o início e/ou o fim de uma ocorrência. | `--id` `--revisao` [`--inicio`] [`--fim`] |
| `evento ocorrencia criar` | Marca uma data em que o evento vale. | `--evento` `--id` `--inicio` `--fim` |
| `evento ocorrencia listar` | Lista as ocorrências que cruzam o período. | `--de` `--ate` [`--evento`] |
| `evento ocorrencia remover` | Remove uma ocorrência que não está em andamento. | `--id` `--revisao` |
| `evento remover-equipamento` | Remove o uso de um equipamento do evento. | `--id` `--equipamento` [`--canal`] [`--uso`] |
| `evento remover-participante` | Remove um participante da escala; os usos que o citavam ficam sem participante. | `--id` `--pessoa` |
| `evento selecionar` | Define o evento atual, usado como contexto da ACL. | `--id` |
| `evento vincular-pessoas` | Vincula e desvincula pessoas no cadastro de evento. | `--id` [`--adicionar`] [`--remover`] [`--papel-habitual`] |
| `evento vinculos` | Consulta a ficha de evento com os vínculos nos dois sentidos. | `--id` |

### Equipamentos

| Comando | O que faz | Opções |
| --- | --- | --- |
| `equipamento atualizar` | Altera o nome, o tipo e os atributos descritivos de um equipamento. | `--id` [`--nome`] [`--tipo`] [`--cor`] [`--conexao`] [`--modelo`] [`--fabricante`] |
| `equipamento atualizar-porta` | Altera o nome e/ou a função de áudio de uma porta. | `--id` `--porta` [`--nome`] [`--funcao-audio`] |
| `equipamento cadastrar` | Cadastra um equipamento com uma porta embutida. | [`--id`] `--tipo` `--nome` `--porta` `--funcao-audio` [`--cor`] [`--conexao`] [`--modelo`] [`--fabricante`] |
| `equipamento consultar` | Consulta um equipamento e suas portas. | `--id` |
| `equipamento inativar` | Inativa o equipamento: deixa de ser oferecido em novos eventos e associações; eventos existentes não mudam. | `--id` |
| `equipamento listar` | Lista os equipamentos ativos; com --inativos inclui os inativos. | [`--inativos`] |
| `equipamento reativar` | Reativa um equipamento inativo. | `--id` |
| `equipamento vincular-pessoas` | Vincula e desvincula pessoas no cadastro de equipamento. | `--id` [`--adicionar`] [`--remover`] |
| `equipamento vinculos` | Consulta a ficha de equipamento com os vínculos nos dois sentidos. | `--id` |

### Instalação

| Comando | O que faz | Opções |
| --- | --- | --- |
| `instalacao conexao consultar` | Consulta a conexão de rede cadastrada para a mesa. | `--mesa` |
| `instalacao conexao salvar` | Salva a configuração de rede da mesa. | `--mesa` `--endereco` `--adapter` `--revisao` |
| `instalacao configuracoes consultar` | Consulta as configurações da instalação. | nenhuma |
| `instalacao fonte atualizar-canais` | Substitui os canais informados de uma fonte existente. | [`--repositorio`] `--equipamento` `--canais` |
| `instalacao ler` | Consulta o cadastro da instalação no repositório local. | [`--repositorio`] |
| `instalacao limite-evento consultar` | Consulta as horas sem pedido que encerram um evento sem data. | nenhuma |
| `instalacao limite-evento definir` | Define as horas sem pedido que encerram um evento sem data. | `--horas` `--revisao` |
| `instalacao opcoes-retorno` | Lista equipamentos, fontes e retornos cadastrados. | [`--repositorio`] |
| `instalacao palavra-aviso consultar` | Consulta a palavra que antecede um comando de voz. | nenhuma |
| `instalacao palavra-aviso definir` | Define o início ou o fim do comando, de uma a cinco palavras. | [`--palavra`] [`--fim`] `--revisao` |
| `instalacao patch consultar` | Consulta o patch persistido da mesa. | `--mesa` |
| `instalacao porta atualizar` | Altera os dados descritivos de uma porta cadastrada. | [`--repositorio`] `--equipamento` `--porta` [`--nome`] [`--tipo`] |
| `instalacao portas conectar` | Registra a conexão entre duas portas; não comanda a mesa. | `--equipamento-a` `--porta-a` `--equipamento-b` `--porta-b` [`--sentido`] |
| `instalacao portas consultar` | Consulta as conexões entre portas, de um equipamento ou de todos. | [`--equipamento`] |
| `instalacao portas desconectar` | Remove o registro da conexão entre duas portas. | `--equipamento-a` `--porta-a` `--equipamento-b` `--porta-b` |
| `instalacao registrar` | Registra o cadastro da instalação em um arquivo novo. | `--arquivo` [`--repositorio`] |
| `instalacao retorno atualizar` | Atualiza o mapeamento de um retorno cadastrado. | [`--repositorio`] `--medusa` `--via` [`--saida-logica`] [`--porta-fisica`] [`--limpar-saida-logica`] [`--limpar-porta-fisica`] |
| `instalacao retorno consultar` | Consulta os auxiliares da mesa que alimentam cada equipamento de retorno. | `--mesa` |
| `instalacao retorno definir` | Declara o auxiliar da mesa que alimenta o fone, transmissor ou caixa de retorno; substitui o anterior. | `--mesa` `--equipamento` `--auxiliar` [`--auxiliar-direito`] `--revisao` |
| `instalacao retorno remover` | Remove o vínculo de retorno de um equipamento. | `--mesa` `--equipamento` `--revisao` |
| `instalacao servico-voz consultar` | Consulta os caminhos e limites do serviço de voz. | nenhuma |
| `instalacao servico-voz definir` | Altera os campos informados do serviço de voz. | `--revisao` [`--python`] [`--modelo`] [`--confianca-minima`] [`--maximo-acoes`] [`--limiar-sim`] [`--limiar-nao`] [`--passo`] [`--nivel-master`] [`--passo-master`] [`--nivel-auxiliares`] [`--passo-auxiliares`] [`--excecoes-auxiliares`] [`--atraso-maximo-s`] [`--duracao-maxima-s`] [`--silencio-maximo-s`] [`--limpar`] |
| `instalacao vinculo consultar` | Consulta os vínculos com a entrada da mesa e a relação com o patch observado. | `--mesa` |
| `instalacao vinculo definir` | Declara a entrada física e/ou o canal da porta de um equipamento; substitui o vínculo anterior. | `--mesa` `--equipamento` `--porta` [`--entrada`] [`--canal`] `--revisao` |
| `instalacao vinculo remover` | Remove o vínculo da porta de um equipamento. | `--mesa` `--equipamento` `--porta` `--revisao` |

### Mesa

| Comando | O que faz | Opções |
| --- | --- | --- |
| `mesa acompanhar` | Observa a mesa e recebe comandos JSONL de consulta e cadastro do patch. | `--mesa` |
| `mesa mute` | Silencia ou reativa um canal nas mixagens selecionadas. | `--mesa` `--canal` `--saidas` `--mute` |
| `mesa ajustar-nivel` | Aumenta, diminui ou define o nível de um canal num destino permitido. | `--mesa` `--destino` `--canal` [`--variacao`] [`--valor`] |
| `mesa definir-mute` | Silencia ou libera um canal num destino permitido. | `--mesa` `--destino` `--canal` `--mute` |
| `mesa nivel consultar` | Consulta o nível e o mute de um canal na principal ou num AUX. | `--mesa` `--canal` `--destino` |
| `mesa desfazer` | Desfaz o último ajuste genérico observado do operador. | nenhuma |
| `mesa envio mute` | Silencia ou libera o envio de um canal. | `--mesa` `--canal` `--saida` `--mute` |
| `mesa envio nivel` | Ajusta o nível absoluto do envio de um canal. | `--mesa` `--canal` `--saida` `--nivel` `--unidade` |
| `mesa canal mute` | Silencia ou reativa a contribuição na mixagem principal. | `--mesa` `--canal` `--mute` |
| `mesa canal nivel` | Ajusta o nível absoluto de um canal. | `--mesa` `--canal` `--nivel` `--unidade` |
| `mesa canal processamentos` | Consulta gate, compressor, de-esser e equalizador de um canal de entrada. | `--mesa` `--canal` |
| `mesa canal gate` | Ajusta o gate de um canal de entrada. | `--mesa` `--canal` [`--bypass`] [`--limiar-db`] [`--ataque-ms`] [`--retencao-ms`] [`--liberacao-ms`] [`--atenuacao-db`] |
| `mesa canal compressor` | Ajusta o compressor de um canal de entrada. | `--mesa` `--canal` [`--bypass`] [`--joelho-suave`] [`--limiar-db`] [`--razao`] [`--ataque-ms`] [`--liberacao-ms`] [`--ganho-db`] |
| `mesa canal de-esser` | Ajusta o de-esser de um canal de entrada. | `--mesa` `--canal` [`--ativo`] [`--frequencia-hz`] [`--limiar-db`] [`--razao`] |
| `mesa canal eq` | Ajusta o equalizador, o corte de graves e o corte de agudos de um canal de entrada. | `--mesa` `--canal` [`--bypass`] [`--hpf-frequencia-hz`] [`--hpf-inclinacao-db`] [`--lpf-frequencia-hz`] e outras, em `--help` |
| `mesa canal controles` | Consulta os controles de um canal de entrada. | `--mesa` `--canal` |
| `mesa envio controles` | Consulta os controles do envio AUX de um canal. | `--mesa` `--canal` `--saida` |
| `mesa envio-fx controles` | Consulta o envio de um canal para um efeito. | `--mesa` `--canal` `--efeito` |
| `mesa efeito controles` | Consulta algoritmo, parâmetros, BPM e retorno de um efeito. | `--mesa` `--efeito` |
| `mesa grupo-mute controles` | Consulta quais grupos de mute estão ligados. | `--mesa` |
| `mesa geral controles` | Consulta os controles gerais da mesa, como o automix. | `--mesa` |
| `mesa saida controles` | Consulta os controles de um AUX ou da principal. | `--mesa` `--destino` |
| `mesa matriz controles` | Consulta se uma saída está em modo matriz. | `--mesa` `--saida` |
| `mesa matriz-envio controles` | Consulta o que uma fonte manda para uma matriz. | `--mesa` `--saida` `--fonte` |
| `mesa shows controles` | Lista os shows, snapshots e cues e consulta o atual. | `--mesa` |
| `mesa player controles` | Consulta o player e lista as playlists e faixas. | `--mesa` |
| `mesa gravacao controles` | Consulta os gravadores de 2 pistas e multipista e o soundcheck. | `--mesa` |
| `mesa canal pan` | Ajusta o pan do canal na mixagem principal. | `--mesa` `--canal` `--posicao` |
| `mesa envio pan` | Ajusta o pan do canal num AUX em par estéreo, nos dois lados do par. | `--mesa` `--canal` `--saida` `--posicao` |
| `mesa envio pre-pos` | Define se o envio AUX do canal sai antes ou depois do fader. | `--mesa` `--canal` `--saida` `--pos` |
| `mesa canal ganho` | Ajusta o ganho da entrada física do canal; vale para todos os canais ligados a essa entrada. | `--mesa` `--canal` `--ganho-db` |
| `mesa canal phantom` | Liga ou desliga o phantom (48 V) da entrada física do canal; vale para todos os canais ligados a essa entrada, pode produzir estalo e danificar equipamento não preparado. | `--mesa` `--canal` `--ligado` |
| `mesa canal solo` | Liga ou desliga o solo do canal, na escuta do operador. | `--mesa` `--canal` `--solo` |
| `mesa canal delay` | Ajusta o atraso de um canal de entrada. | `--mesa` `--canal` `--atraso-ms` |
| `mesa canal inversao` | Inverte ou restaura a polaridade do canal. | `--mesa` `--canal` `--invertido` |
| `mesa envio-fx nivel` | Ajusta o nível do envio de um canal para um efeito. | `--mesa` `--canal` `--efeito` `--nivel-db` |
| `mesa envio-fx mute` | Silencia ou libera o envio de um canal para um efeito. | `--mesa` `--canal` `--efeito` `--mute` |
| `mesa envio-fx pre-pos` | Define se o envio do canal para o efeito sai antes ou depois do fader. | `--mesa` `--canal` `--efeito` `--pos` |
| `mesa efeito nivel` | Ajusta o nível do retorno de um efeito na mixagem principal. | `--mesa` `--efeito` `--nivel-db` |
| `mesa efeito mute` | Silencia ou libera o retorno de um efeito na mixagem principal. | `--mesa` `--efeito` `--mute` |
| `mesa efeito parametro` | Ajusta parâmetros do processador de um efeito; vale para todos os canais que o usam. | `--mesa` `--efeito` `--algoritmo` [`--parametro1`] [`--parametro2`] [`--parametro3`] [`--parametro4`] [`--parametro5`] [`--parametro6`] |
| `mesa efeito bpm` | Ajusta o BPM de um efeito de delay; vale para todos os canais que o usam. | `--mesa` `--efeito` `--bpm` |
| `mesa grupo-mute definir` | Liga ou desliga um grupo de mute; todos silencia a mesa inteira e efeitos, todos os efeitos. | `--mesa` `--grupo` `--mute` |
| `mesa canal automix` | Define o grupo de automix e o peso de um canal de entrada. | `--mesa` `--canal` [`--grupo-automix`] [`--peso-db`] |
| `mesa automix definir` | Liga ou desliga os grupos de automix e ajusta o tempo de resposta. | `--mesa` [`--grupo-a-ligado`] [`--grupo-b-ligado`] [`--tempo-resposta-ms`] |
| `mesa saida eq-grafico` | Ajusta o EQ gráfico de um AUX ou da principal. | `--mesa` `--destino` [`--bypass`] [`--banda1-ganho-db`] [`--banda2-ganho-db`] [`--banda3-ganho-db`] e outras, em `--help` |
| `mesa canal nome` | Define o nome de um canal de entrada, como a mesa o mostra. | `--mesa` `--canal` `--nome` |
| `mesa dim definir` | Liga ou desliga o dim da principal. | `--mesa` `--ligado` |
| `mesa matriz modo` | Transforma um AUX em matriz ou o devolve a AUX; muda o que sai nele e não há desfazer. Vale para o bus de matriz e o seu par estéreo. | `--mesa` `--saida` `--matriz` |
| `mesa matriz-envio definir` | Ajusta o que uma fonte manda para uma matriz. | `--mesa` `--saida` `--fonte` [`--nivel-db`] [`--mute`] [`--pos-processamento`] |
| `mesa matriz-envio pan` | Ajusta o pan de uma fonte numa matriz em par estéreo. | `--mesa` `--saida` `--fonte` `--posicao` |
| `mesa shows snapshot` | Carrega um snapshot. Atenção: troca o estado da mesa inteira e não há desfazer. | `--mesa` `--show` `--snapshot` |
| `mesa shows cue` | Carrega um cue. Atenção: troca o estado da mesa inteira e não há desfazer. | `--mesa` `--show` `--cue` |
| `mesa player estado` | Toca, pausa ou para o player. | `--mesa` `--estado` |
| `mesa player playlist` | Troca a playlist do player. | `--mesa` `--playlist` |
| `mesa player faixa` | Carrega uma faixa de uma playlist no player. | `--mesa` `--playlist` `--faixa` |
| `mesa player aleatorio` | Liga ou desliga a ordem aleatória do player. | `--mesa` `--ligado` |
| `mesa player modo` | Define se o player para no fim da faixa ou segue sozinho. | `--mesa` `--modo` |
| `mesa gravacao estereo` | Inicia ou para a gravação em 2 pistas. | `--mesa` `--gravando` |
| `mesa gravacao multipista` | Toca, pausa ou para a sessão do gravador multipista. | `--mesa` `--estado` |
| `mesa gravacao multipista-gravar` | Inicia ou para a gravação multipista. | `--mesa` `--gravando` |
| `mesa gravacao soundcheck` | Liga ou desliga o soundcheck. Atenção: troca a fonte dos canais e não há desfazer. | `--mesa` `--ligado` |
| `mesa canal multipista` | Inclui ou retira um canal da gravação multipista. | `--mesa` `--canal` `--selecionado` |
| `mesa canal digitech` | Ajusta o DigiTech (simulador de amplificador) das entradas 1 e 2. | `--mesa` `--canal` [`--ligado`] [`--ganho`] [`--nivel`] [`--graves`] [`--medios`] [`--agudos`] |

### Piloto e testes técnicos

São da fase de piloto e não fazem parte do uso comum. **`retorno comissionar-envio` e `retorno comissionar-voz` mudam a mesa real.** Use-os só conforme o [roteiro do teste](roteiro-dia-do-teste.md).

| Comando | O que faz | Opções |
| --- | --- | --- |
| `observar` | Consulta mute e nível de um canal e do seu envio AUX. | [`--endereco`] [`--mesa`] `--canal` `--aux` `--prazo-ms` |
| `validar-config` | Confere o arquivo local para a sessão de controle, sem rede. | `--config` |
| `simular-ajuste` | Simula um ajuste de nível do retorno. | `--config` `--pessoa` `--fonte` `--nivel` `--nivel-simulado` |
| `simular-sessao` | Simula uma sessão de retorno com comandos JSONL. | `--config` `--nivel-simulado` |
| `retorno testar-voz` | Captura uma frase da entrada de áudio e testa o ajuste em mesa simulada. | `--config` `--pessoa` [`--dispositivo`] [`--api`] [`--taxa`] `--duracao-ms` `--nivel-simulado` [`--prazo-ms`] `--autorizar-local` `--autorizar-jev` [`--cadastro`] [`--laco`] |
| `retorno comissionar-envio` | Executa uma prova supervisionada de nível 0, 1 e restauração a 0. | `--mesa` `--revisao-conexao` `--canal` `--aux` `--firmware` `--autorizar-teste` [`--prazo-ms`] |
| `retorno comissionar-voz` | Testa uma frase com o Jev, ajusta um envio de 0 para 1 e restaura a 0. | `--config` `--pessoa` [`--dispositivo`] [`--api`] [`--taxa`] `--duracao-ms` e outras, em `--help` |
| `controlar-retorno` | Abre a sessão de controle supervisionado do retorno. | `--config` `--prazo-ms` |
| `ensaio registrar-musico` | Cadastra um músico na instalação local. | `--id` `--nome` [`--repositorio`] |
| `retorno escolher` | Salva o equipamento e a via de retorno escolhidos para o músico. | `--musico` `--equipamento` `--medusa` `--via` [`--repositorio`] |
| `retorno consultar` | Consulta a escolha do músico e a situação do retorno. | `--musico` [`--repositorio`] |
| `retorno ajustar` | Ajustar o nível absoluto de uma fonte no próprio retorno. | `--fonte` `--nivel` |
| `retorno interpretar` | Interpreta um pedido de nível no retorno da sessão local supervisionada. Use SOUNDCRAFT_JEV_PORTA_LOCAL para o ensaio de dois ajustes. | `--texto-pedido` `--autorizar-jev` [`--prazo-ms`] |

As regras completas estão na [especificação da CLI](especificacoes/interfaces/cli/especificacao.md).
