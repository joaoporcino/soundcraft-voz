---
nome: "Registro de comandos e gravação para avaliar a voz"
resumo: "Registro sem conteúdo do que cada pedido de voz identificou e em que terminou, e gravação opcional de áudio, desligada por padrão, para melhorar a escuta."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["../dominio/analise/registro-operacional.md", "casos/voz/escutar-palavra-de-aviso.md", "../harness-interpretacao.md", "../integracoes/capturador-audio.md", "../dominio/acesso/gestao-acesso.md"]
---
## Situação atual

- Entregas: VOZ-REGISTRO-COMANDOS, VOZ-GRAVACAO-AVALIACAO

# Registro de comandos e gravação para avaliar a voz

Pedido do usuário em 30/12/2026: guardar o áudio, com opção de habilitar, e registrar os comandos identificados e o que falhou ou deu certo. O registro de comandos está implementado; a gravação e a revisão são proposta, sem código.

São duas partes independentes:

| Parte | Guarda | Quando |
| --- | --- | --- |
| [Registro de comandos](#registro-de-comandos) | operações, alvos, valores, tempos e desfecho, sem o que foi dito | sempre que o histórico estiver ligado |
| [Gravação](#gravação-de-áudio) | áudio, transcrição e plano | só na execução em que for pedida e para quem concordou |

O histórico continua sem áudio e sem texto. O conteúdo gravado fica em pasta própria, com outro prazo, outro acesso e outra forma de apagar.

## Fora de escopo

- Enviar gravação ou transcrição guardada ao Jev ou a qualquer serviço externo.
- Treinar ou ajustar modelos com as vozes.
- Gravar a mixagem ou o culto. As faixas são dos microfones escutados.
- Reproduzir áudio pela aplicação, que poderia sair na mesa. Ela mostra o arquivo, e a pessoa o abre onde quiser.
- Ligar a gravação por voz ou por variável de ambiente.

## Registro de comandos

Uma linha por pedido fechado na escuta contínua ou na simulação dela, no mesmo JSONL do [registro operacional](../dominio/analise/registro-operacional.md), além da linha atual do desfecho e com o mesmo `pedido_id`. Vale também para o pedido recusado antes do intérprete. O pedido cuja origem mudou antes de ser atendido só entra nos contadores da escuta.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.registro_comando_voz",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/avaliacao-comandos-voz.md",
  "campos": [
    {"nome": "pedido_id", "tipo": "identificador", "restricoes": "obrigatório; o mesmo do desfecho do pedido"},
    {"nome": "iniciado_em", "tipo": "texto", "restricoes": "obrigatório; UTC ISO 8601"},
    {"nome": "evento_id", "tipo": "referencia", "restricoes": "evento atual ou o contexto reservado evento-padrao", "referencia": "modelo.evento"},
    {"nome": "pessoa_id", "tipo": "referencia", "restricoes": "opcional; ator do pedido", "referencia": "modelo.pessoa"},
    {"nome": "canal_origem", "tipo": "inteiro", "restricoes": "opcional; canal do microfone quando não há pessoa"},
    {"nome": "tipo_pedido", "tipo": "texto", "restricoes": "obrigatório; som, leitura, cadastro ou indefinido"},
    {"nome": "etapa_final", "tipo": "texto", "restricoes": "obrigatório; escuta, tipo, analise_local, interpretacao, conferencia, autorizacao ou execucao; onde o pedido terminou"},
    {"nome": "resultado", "tipo": "texto", "restricoes": "obrigatório; o estado publicado pelo pedido"},
    {"nome": "motivo", "tipo": "texto", "restricoes": "código estruturado; obrigatório quando não concluído, se conhecido"},
    {"nome": "acoes", "tipo": "lista", "restricoes": "obrigatória, pode estar vazia; ações identificadas, na ordem, descritas abaixo"},
    {"nome": "tempos_ms", "tipo": "objeto", "restricoes": "obrigatório; fala, fila, transcricao, espera_continuacao, interpretacao, execucao e total; etapa não alcançada fica ausente"},
    {"nome": "chamadas", "tipo": "lista", "restricoes": "obrigatória, pode estar vazia; por chamada: provedor, modelo, duração, resultado, tokens e custo quando conhecidos"},
    {"nome": "sinal", "tipo": "objeto", "restricoes": "obrigatório; nivel_dbfs, ruido_dbfs quando conhecido, saturado, perfil_audio, limiar e filtro_detector"},
    {"nome": "gravacao_id", "tipo": "identificador", "restricoes": "opcional; gravação que contém o pedido"}
  ]
}
```

A linha usa `soundcraft.registro_operacional.v3` e `tipo: "comando_voz"`. As linhas `v1` e `v2` não mudam. Um programa anterior recusa o arquivo com linha `v3` e o preserva, como já ocorre com a `v2`: voltar de versão exige separar o histórico antes. `registro consultar` e a lista da TUI não trazem as linhas novas, que têm consulta própria.

Tempos: `fala` soma as partes ditas; `fila`, a espera de cada parte pela transcrição; `espera_continuacao` vai do fim da última transcrição ao início do atendimento; `total` conta desde a chegada da última parte. Motivo fora do formato de código é omitido, porque um texto de erro pode trazer conteúdo. O modelo informado na chamada é o que respondeu ou, sem essa informação, o configurado; nome que não seja um identificador técnico é omitido.

### Ações identificadas

Cada item de `acoes` traz `posicao`, `operacao` (ID do catálogo ou da ação do laço), `origem`, `resultado` e `motivo`.

- **`origem`:** `local` quando a análise do computador reconheceu a ação; `interprete` quando veio do Jev.
- **`resultado`:** `concluida`, `recusada`, `duvida`, `falha`, `desconhecida` ou `nao_tentada`. Quando a execução para sem retorno, a ação em curso fica `desconhecida`. A ação que não mudou a mesa fica `concluida` com motivo `sem_alteracao`.
- **Som e leitura:** o alvo por número ou ID (`canal`, `destino`) e os parâmetros numéricos, booleanos ou de lista fechada. Alvo que não seja um ID, nome de canal, show, playlist e faixa são descartados. O valor lido da mesa não entra na leitura, como no [histórico atual](leitura-mesa-voz.md#resposta).
- **Cadastro:** só a operação e o resultado. Referências e textos ficam de fora, como já decidido no [registro de cadastro](../dominio/analise/registro-operacional.md#desfechos-do-cadastro-por-voz).
- **Plano recusado pela [conferência](../harness-interpretacao.md#nível-e-mute-por-voz):** as ações propostas entram com `duvida`. É o que permite contar quantas vezes o Jev errou e quantas o sistema recusou à toa.

Nome, apelido, transcrição, trecho de frase e resposta do provedor não entram, nem em `motivo`.

### Deu certo, falhou ou não se sabe

O resumo agrupa os desfechos sem mudar o significado deles:

| Grupo | Conteúdo |
| --- | --- |
| `atendido` | todas as ações concluídas, mesmo com cancelamento posterior |
| `parcial` | alguma concluída e outra não |
| `nao_entendido` | dúvida, pedido incompleto ou pergunta não reconhecida |
| `recusado` | permissão, evento, origem, capacidade, cancelamento ou nada a desfazer |
| `falhou` | erro de transcrição, de provedor ou de execução |
| `desconhecido` | envio sem confirmação, inclusive troca de etapa |

`atendido` quer dizer que a mesa recebeu o que o sistema entendeu, **não** que era o que a pessoa queria. Para apontar suspeitas, a consulta calcula, sem gravar:

- `desfeito`: a mesma pessoa desfez em até 60 s o último pedido que mudou a mesa;
- `repetido`: a mesma pessoa fez, em até 30 s, outro pedido depois de um não atendido.

Pedido sem pessoa nem canal conhecido não recebe indício. São indícios, não erros confirmados. Só a [revisão](#revisão) de uma gravação confirma.

### Fala que não virou pedido

A fala sem a palavra de aviso não gera linha de comando. Ao encerrar a escuta, uma linha `tipo: "sessao_voz"` guarda início, fim, vias por número, opções do detector e os [contadores de descarte](casos/voz/escutar-palavra-de-aviso.md#resultado-e-falhas) que já existem. A linha entra no evento em uso ao encerrar. Encerramento abrupto fica sem ela.

### Falha ao registrar

As regras do histórico continuam: sem ele disponível o pedido é recusado antes do intérprete. Falha só nas linhas novas, depois da execução, mantém o resultado, acrescenta `registro: falha_registro` e nunca repete a ação. Abrir o histórico e gravar cada linha têm prazo de 5 s, inclusive no desfecho e no cadastro: disco preso não esconde o resultado nem impede o encerramento. Se a abertura passar do prazo, o pedido é recusado com `registro_indisponivel`, sem executar. A gravação que passou do prazo não é cancelada: nesse caso `falha_registro` quer dizer gravação não confirmada, e a linha pode aparecer depois.

## Gravação de áudio

### Modos

| Modo | O que vai para o disco |
| --- | --- |
| `desligada` | nada. É o padrão |
| `pedidos` | as falas que formam um pedido, a partir da palavra de aviso, inclusive o pedido descartado depois dela |
| `sessao` | tudo o que as vias autorizadas captam, por tempo limitado |

- No modo `pedidos`, a fala sem a palavra é descartada da memória sem tocar o disco. Esse modo não mostra os pedidos em que a palavra não foi reconhecida; para isso existe o modo `sessao`.
- A escolha vale para uma execução: `voz escutar --gravar pedidos`, `voz testar --gravar sessao --gravar-minutos 20` ou a opção do painel de escuta. Não é guardada para a próxima.
- `sessao` exige `--gravar-minutos`, de 1 a 60. Ao fim do tempo a gravação para e a escuta continua.
- `voz testar` com gravação troca o aviso “Nada é gravado nem enviado” por “Gravando neste computador. Nada é enviado.”.

### Quem pode ser gravado

Voz identifica a pessoa, e o microfone aberto pode captar conversa, oração ou aconselhamento.

- Só é gravada a via cuja pessoa tem consentimento vigente para aquele modo. O de `pedidos` não vale para `sessao`.
- O consentimento é registrado no terminal local: pessoa, modo, data e quem registrou. Ausente, revogado ou ilegível significa não gravar.
- Via sem pessoa vinculada não é gravada.
- Troca de pessoa na via, no meio da execução, fecha o arquivo. A nova pessoa só é gravada se também tiver consentimento.
- Revogar para a gravação dela e apaga o que já existe. Se algo não puder ser apagado, a resposta diz o que restou.
- Sem nenhuma via autorizada, pedir gravação recusa com `nenhuma_via_gravavel`, antes de abrir a captura.

O consentimento de quem usa o microfone não cobre quem está perto. O modo `sessao` é para ensaio ou teste combinado com os presentes, e o aviso de abertura diz isso. Quem deve autorizar a gravação de menores e a forma do consentimento dependem da PU-69.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.consentimento_gravacao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/avaliacao-comandos-voz.md",
  "campos": [
    {"nome": "pessoa_id", "tipo": "referencia", "restricoes": "obrigatório; único por pessoa", "referencia": "modelo.pessoa"},
    {"nome": "modos", "tipo": "lista", "restricoes": "obrigatória; pedidos, sessao ou ambos; vazia equivale a revogado"},
    {"nome": "registrado_em", "tipo": "texto", "restricoes": "obrigatório; UTC ISO 8601"},
    {"nome": "registrado_por", "tipo": "texto", "restricoes": "obrigatório; terminal local"},
    {"nome": "revogado_em", "tipo": "texto", "restricoes": "opcional; UTC ISO 8601"}
  ]
}
```

### Aviso

Enquanto grava, a tela mostra `GRAVANDO`, o modo, as vias e o tempo restante. Na CLI, a linha aparece ao abrir, a cada mudança e a cada minuto. `voz gravacoes parar`, ou a tecla do painel, encerra a gravação sem encerrar a escuta.

### O que é guardado

O áudio é o PCM original da via, em WAV mono de 16 bits, na taxa aberta, antes do perfil de tratamento e do filtro do detector. Assim a mesma gravação serve para comparar perfis e detectores. Um arquivo contém uma só via e uma só pessoa.

| Taxa | Por minuto, por microfone |
| --- | --- |
| 16 kHz | cerca de 1,9 MB |
| 48 kHz | cerca de 5,8 MB |

Junto do áudio, por pedido: `pedido_id`, posição no arquivo, transcrição, palavra de aviso, texto do pedido, plano proposto, nomes e IDs dos alvos oferecidos naquele momento e o desfecho. Sem os alvos oferecidos não dá para refazer a conferência depois. Resposta bruta do provedor, credenciais, endereço da mesa e cadastro completo ficam de fora.

### Onde fica

- Pasta `%LOCALAPPDATA%\soundcraft-voz\gravacoes`, fora do repositório e das pastas que costumam ser sincronizadas. `SOUNDCRAFT_GRAVACOES` indica outra.
- Pasta dentro do repositório, de rede ou de uma sincronização reconhecida, como o OneDrive, é recusada com `pasta_gravacao_nao_local`.
- Os arquivos não têm criptografia própria. Quem entra na conta do Windows consegue ouvi-los, e a tela informa isso ao registrar o consentimento.
- Gravações não entram em exportação, diagnóstico, captura de mesa nem fixture.

### Prazo e limite

- Cada gravação é apagada 30 dias depois de feita, revisada ou não. O expurgo roda ao abrir a aplicação e ao listar.
- O total é limitado a 2 GB. Perto do limite a gravação para. Nada é apagado antes do prazo para abrir espaço.
- Não começa, ou para, se restarem menos de 2 GB livres no disco.

Os valores de prazo e espaço são recomendações, pendentes na PU-70.

### Não atrapalhar a escuta

A escrita usa fila própria e limitada, fora do caminho da captura. Disco lento, cheio ou com erro encerra a gravação com o motivo, marca-a como `incompleta` e não descarta áudio da escuta, não atrasa o pedido nem muda o resultado dele. Uma queda do programa deixa um arquivo recuperável até a última escrita; na próxima abertura ele é fechado como `incompleta`.

## Revisão

Sem dizer o que era certo, a gravação ajuda pouco. `voz gravacoes revisar` percorre os pedidos e pede uma marcação:

| Marcação | Significado | Complemento |
| --- | --- | --- |
| `certo` | fez o que foi pedido | |
| `ouviu_errado` | a transcrição saiu diferente do que foi dito | o que foi dito |
| `entendeu_errado` | a transcrição está certa e o plano não | o que devia fazer |
| `recusou_certo` | não atender era o correto | |
| `nao_era_pedido` | não era um comando | |
| `nao_ouviu` | na `sessao`, pedido que o sistema perdeu | posição e o que foi dito |

A marcação não altera o histórico nem a gravação e pode ser refeita. Ela expira com a gravação.

## Uso nas melhorias

`voz gravacoes avaliar` refaz, neste computador, a detecção, a transcrição e a conferência local, e compara com a revisão. Não chama o Jev, não abre microfone e não conecta à mesa: o plano usado é o guardado. O relatório mostra, por configuração:

- pedidos perdidos e trechos abertos sem fala;
- transcrições diferentes do que foi dito;
- planos errados aceitos, que devem ser zero, e planos certos recusados;
- tempo de cada etapa.

É a base para comparar o [Silero](casos/voz/escutar-palavra-de-aviso.md#opção-registrada-detector-silero), os perfis de áudio e o Parakeet completo.

Para virar teste permanente, `voz gravacoes promover` gera um caso só de texto: frase corrigida, alvos e plano esperado, com os nomes trocados por fictícios. A pessoa confere o caso antes de salvar. O áudio nunca entra no repositório.

## Operações

Todas são do [terminal local](../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador), sem acesso por voz.

| Comando | Efeito |
| --- | --- |
| `registro comandos consultar` | linhas de comando do evento, com os filtros do histórico e por grupo |
| `registro comandos resumir` | totais por grupo, operação, motivo e etapa, com tempos e custo |
| `voz gravacoes consentir`, `revogar`, `consentimentos` | registra, revoga e lista |
| `voz gravacoes listar`, `mostrar` | lista e indica a pasta do arquivo |
| `voz gravacoes parar` | encerra a gravação em curso |
| `voz gravacoes revisar`, `avaliar`, `promover` | conforme as seções acima |
| `voz gravacoes apagar` | por gravação, pessoa, período ou tudo; mostra o que será apagado e pede confirmação |

As duas operações de `registro comandos` leem sem criar, expurgar nem travar o arquivo e informam as linhas ilegíveis. Na TUI, a tecla `s` da tela de pedidos de voz abre o resumo; o painel de escuta terá a opção de gravar. Saídas com `--json` não trazem transcrição.

## Critérios de aceite

- `COMANDO-VOZ-REGISTRO`: pedido atendido, parcial, em dúvida, recusado e com falha gera uma linha com ações, etapa final, tempos e chamadas corretos.
- `COMANDO-VOZ-SEM-CONTEUDO`: nome, frase e resposta do provedor não aparecem na linha, inclusive quando o motivo vem de erro.
- `COMANDO-VOZ-PLANO-RECUSADO`: o plano errado do intérprete aparece como proposto em dúvida, com zero escritas na mesa simulada.
- `COMANDO-VOZ-INDICIOS`: desfazer e repetir marcam só o pedido da mesma pessoa e dentro do prazo.
- `COMANDO-VOZ-SEM-CONFIRMACAO`: execução que para sem retorno, ou troca de etapa não confirmada, fica como desconhecida.
- `COMANDO-VOZ-ETAPA`: recusa de acesso termina na autorização, e etapa não alcançada fica sem tempo.
- `COMANDO-VOZ-GRUPO`: cancelamento posterior à última ação é atendido, e desfazer sem ajuste é recusa.
- `COMANDO-VOZ-CONSULTA-NEGADA`: consulta não divulgada à pessoa fica como recusada.
- `COMANDO-VOZ-FALHA`: linha que não grava, ou demora além do prazo, avisa, mantém o resultado e não repete a execução.
- `COMANDO-VOZ-RESUMO`: o resumo soma os totais e a TUI o mostra em palavras, sem gravar.
- `COMANDO-VOZ-COMPATIVEL`: linhas `v1` e `v2` continuam legíveis e consultáveis.
- `GRAVACAO-DESLIGADA`: sem a opção, nenhum arquivo de áudio ou texto é criado.
- `GRAVACAO-PEDIDOS`: a fala sem a palavra não toca o disco; o pedido em partes guarda todas elas.
- `GRAVACAO-CONSENTIMENTO`: com duas vias abertas, só a autorizada gera arquivo; troca de pessoa fecha o arquivo; revogar para e apaga.
- `GRAVACAO-NAO-ATRAPALHA`: disco lento, cheio e com erro não muda destino, parâmetros nem resultado do pedido.
- `GRAVACAO-LIMITES`: tempo, espaço e prazo param ou apagam só o que devem.
- `GRAVACAO-LOCAL`: nenhuma chamada de rede leva áudio ou texto guardado; pasta sincronizada é recusada.
- `AVALIACAO-OFFLINE`: a avaliação roda sem Jev, microfone ou mesa e acusa um plano errado aceito de propósito.

## Validação

Testes automatizados com áudio sintético, relógio, disco e intérprete simulados e a mesa em loopback. Gravar vozes reais depende de autorização explícita do usuário para a data, as pessoas e os microfones, e fica fora da suíte padrão.

## Código

- [comandos-voz.js](../../../src/dominio/analise/comandos-voz.js): formato das linhas, grupos, indícios e resumo.
- [medicao-do-pedido.js](../../../src/aplicacao/casos-de-uso/voz/apoio/medicao-do-pedido.js): coleta durante o pedido, usada pela [escuta](casos/voz/escutar-palavra-de-aviso.md).
- [historico-piloto-local.js](../../../src/aplicacao/operacoes/historico-piloto-local.js): gravação e leitura pelo terminal local.

## Ordem

1. Registro de comandos e resumo, sem depender das pendências.
2. Consentimento, gravação dos dois modos, prazo e apagar.
3. Revisão, avaliação e promoção de casos.

A primeira gravação real espera a PU-69 e a PU-70.
