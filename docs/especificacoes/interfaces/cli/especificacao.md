---
nome: "Interface de linha de comando"
resumo: "Especificação proposta da CLI por catálogo de operações, com descoberta, execução e saída para automação."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["../indice.md", "../../aplicacao/piloto-voz-retorno.md", "../../aplicacao/executor-operacoes.md", "../../../arquitetura.md", "https://clig.dev/", "https://azure.github.io/aaz-dev-tools/pages/usage/cli-generator/", "https://github.com/tj/commander.js/blob/master/docs/help-in-depth.md"]
---

## Situação atual

- Entregas: VOZ-PALAVRA-DE-AVISO, INTERFACE-CLI, INTERFACE-DISPATCH, PILOTO-VOZ-CLI, INSTALACAO-VINCULO-ENTRADA, SOUNDCRAFT-PROCESSAMENTOS, VOZ-CADASTROS, SOUNDCRAFT-CONTROLES-MESA, INSTALACAO-CONEXAO-PORTAS, CADASTRO-VINCULOS

# Interface de linha de comando

## Objetivo

Permitir operação no terminal e por scripts. A CLI monta o conjunto de comandos a partir das operações que a aplicação registrou para essa interface. Uma operação nova com parâmetros suportados passa a aparecer na ajuda e pode ser chamada sem alterar o código da CLI.

## Composição dos comandos

1. A composição obtém o [catálogo comum](../indice.md#catálogo-comum-e-exposição-por-interface) e seleciona as operações com exposição explícita para a CLI. O nome do comando, as opções e a ajuda são derivados dessa projeção. Cada invocação usa uma versão coerente do catálogo para descoberta e execução.
2. O registro associa caminhos e opções públicos ao ID e aos parâmetros da operação. A CLI rejeita colisões entre caminhos, opções e nomes reservados. Um registro inválido impede carregar o catálogo da invocação. Tipos de entrada que a CLI ainda não representa exigem um mapeamento explícito antes de publicar o comando.
3. Ao executar, a CLI resolve o caminho exato, valida a forma dos argumentos e converte os valores conforme o contrato da operação. Envia o ID e os parâmetros tipados à fronteira comum. A identidade vem de contexto confiável resolvido pela aplicação, separado dos argumentos.
4. O executor aplica autorização e revalida alvo, capacidade, revisões e escopo conforme a operação. A CLI apresenta somente o resultado que a aplicação autorizou. Aparecer na ajuda e concluir a validação de argumentos são etapas de descoberta e entrada, respectivamente. A autorização da operação ocorre no executor.

## Projeção de uma operação na CLI

O cadastro da aplicação guarda a referência da operação e seu caminho na CLI. Parâmetros, descrição, restrições e resultado vêm do contrato comum da operação. O bloco abaixo especifica a projeção proposta. A representação do catálogo executável fica na entrega de composição do despachante.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.exposicao_operacao_cli",
  "estado": "proposto",
  "fonte": "docs/especificacoes/interfaces/cli/especificacao.md",
  "campos": [
    {"nome": "operacao_id", "tipo": "texto", "restricoes": "Obrigatório. ID estável de uma operação registrada no catálogo comum."},
    {"nome": "caminho", "tipo": "lista de texto", "restricoes": "Obrigatório e não vazio. Cada item é um segmento público formado por letras minúsculas ASCII ou dígitos, com hífens únicos entre grupos. O caminho completo é único e estável na CLI."}
  ],
  "referencias_entidades": ["modelo.executor_operacoes_autorizadas"],
  "limitacoes": "Projeção proposta para operações registradas pela aplicação. A presença no catálogo de uma interface não concede autorização."
}
```

### Exemplo de composição

Se a operação `mute_envio` for publicada com caminho `mesa envio mute` e os parâmetros `mesa`, `canal`, `saida` e `mute`, ela gera invocações como as abaixo. O nome do executável e os valores ilustram o formato futuro.

```text
soundcraft mesa envio mute --help
soundcraft mesa envio mute --mesa mesa-ensaio --canal canal-17 --saida aux-3 --mute true --json
```

A primeira invocação mostra a descrição, os parâmetros obrigatórios, os tipos e os valores previstos no contrato. A segunda transforma os mesmos argumentos em uma solicitação tipada ao executor. Uma operação adicional segue o mesmo caminho desde o registro até a ajuda, com o mesmo código de montagem dos comandos.

## Convenções para os comandos gerados

- Agrupar subcomandos por assunto. Manter caminhos e nomes de opções publicados enquanto o contrato for compatível. Gerar `-h` e `--help` para o programa e para os subcomandos usando os mesmos dados do parser. Exibir ajuda sem conectar à mesa ou executar operações.
- Derivar opções longas dos nomes públicos dos parâmetros, com grafia consistente e hífens. Na primeira fatia, gerar opções de valor único para texto, inteiro, número finito, booleano e enum dos tipos suportados. Booleanos de operação recebem `true` ou `false` explicitamente. Aplicar valores padrão somente quando declarados no contrato. Recusar opções desconhecidas, repetidas ou sem valor, parâmetros obrigatórios ausentes e entradas adicionais. Aceitar números negativos quando o tipo e a faixa do parâmetro permitirem.
- Para parâmetros declarados como lista de texto, a opção recebe um único argumento com itens separados por vírgula, conserva a ordem e remove espaços externos de cada item. Itens vazios e repetições produzem erro de uso. O parser entrega um array à fachada. O [mute por contribuição](../../aplicacao/mesa/mute-contribuicoes.md#operação-de-fachada) usa esse formato.
- Oferecer saída legível e opção `--json` para scripts. Usar `stdout` para o resultado e `stderr` para diagnósticos. A saída JSON usa UTF-8, sem animação ou mensagens extras. O modo de automação conclui com resultado ou falha, sem aguardar perguntas. A composição fornece credenciais fora dos argumentos. A saída contém apenas resultados e diagnósticos previstos no contrato.
- Para comandos gerados, adotar `0` quando o comando cumprir seu contrato, `2` para erro de uso e `1` para recusa, falha ou resultado indefinido. O resultado da operação distingue dados desconhecidos, envio, efeito observado e entrega incerta conforme aplicável. Um comando de envio só comprova o efeito quando o resultado diz que ele foi observado. Preservar o significado publicado da saída de `observar` conforme o contrato do piloto.

### Acesso administrativo inicial

Quem usa a CLI é administrador: a composição cria a identidade do [terminal local](../../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador), sem pessoa, sem argumento e sem variável de ambiente. A regra para a TUI é decisão do usuário; a aplicação dela à CLI é proposta informada ao usuário. A proteção é o acesso ao computador.

O comando `registro consultar [--evento ID] [--pedido ID] [--resultado ESTADO] [--de UTC] [--ate UTC] [--somente-leitura] [--json]` usa o arquivo indicado por `SOUNDCRAFT_REGISTRO` e a configuração local do banco. Sem `--evento`, usa o [evento atual](../../dominio/eventos/calendario.md#resolução-do-evento-atual). `--de` e `--ate` usam ISO 8601 em UTC com `Z`. A consulta retorna `{estado: "consultado", registros: [...]}` com código 0, inclusive sem registros. Sem `--evento` e sem evento atual, consulta o contexto do [evento padrão](../../dominio/analise/registro-operacional.md#cadastro-sem-evento-atual), `evento-padrao`. Recusa retorna `acesso_negado`. Falha de arquivo retorna `falha_registro`. Um intervalo inválido retorna `filtros_invalidos`. Recusa e falhas concluem com código 1. O [contrato do piloto](../../aplicacao/piloto-voz-retorno.md#registro-local) descreve a gravação e o expurgo.

Com `--somente-leitura`, a consulta não altera o arquivo e responde conforme a [leitura sem escrita](../../dominio/analise/registro-operacional.md#consulta-e-análise), a mesma da [tela de pedidos de voz](../tui/especificacao.md#pedidos-de-voz).

`registro comandos consultar [--evento ID] [--pedido ID] [--grupo GRUPO] [--de UTC] [--ate UTC] [--json]` e `registro comandos resumir [--evento ID] [--de UTC] [--ate UTC] [--json]` leem o [registro de comandos de voz](../../aplicacao/avaliacao-comandos-voz.md#registro-de-comandos), sem alterar o arquivo. Sem `SOUNDCRAFT_REGISTRO`, leem o arquivo do banco com o sufixo `.registro.jsonl`; arquivo que ainda não existe responde sem registros.

[O que a voz guarda](../../aplicacao/avaliacao-comandos-voz.md#o-que-é-guardado-e-quem-escolhe) usa:

- `registro escolhas consultar` (`lido`, com `escolhas` e `espaco`) e `registro escolhas definir --revisao N [--resultado B] [--frase B] [--contexto B] [--acompanhar B]` (`escolhas_salvas` ou `inalterado`; recusas `escolhas_invalidas` e `conflito_revisao`).
- `registro limpar --tipo resultado|frase|contexto|audio|tudo [--de UTC] [--ate UTC] [--pessoa ID] [--gravacao ID] [--confirmar CODIGO] [--json]`. Sem `--confirmar`, `previa` com o código; com ele, `limpo` ou `limpo_em_parte`. Recusas: `filtro_obrigatorio`, `filtros_invalidos`, `previa_vencida` e `falha_registro`.
- `voz gravacoes consentir --pessoa ID --modos texto,pedidos,sessao --maior-de-idade true`, `voz gravacoes revogar --pessoa ID` e `voz gravacoes consentimentos`.
- `voz gravacoes listar [--de UTC] [--ate UTC] [--pessoa ID] [--sem-revisao true]`, `voz gravacoes mostrar --gravacao ID` e `voz gravacoes parar`.
- `voz gravacoes revisar --gravacao ID [--pedido ID] --marcacao MARCACAO [--complemento TEXTO] [--posicao-ms N]`.
- `voz gravacoes avaliar [--perfis-audio LISTA] [--limiar-dbfs N] [--filtro-detector FILTRO]` e `voz gravacoes promover --gravacao ID [--pedido ID] [--arquivo CAMINHO]`.

`voz escutar` e `voz testar` aceitam `--gravar pedidos|sessao` e `--gravar-minutos N`, de 1 a 60, obrigatório em `sessao` e recusado sem ela (`gravacao_invalida`).

Os comandos `instalacao conexao consultar` e `instalacao conexao salvar` usam o [cadastro de conexão](../../dominio/instalacao/conexao-mesa.md#administração-e-leitura-pela-cli). A leitura `observar --mesa ID` resolve o endereço pelo cadastro.

Os comandos `instalacao vinculo consultar --mesa ID`, `instalacao vinculo definir --mesa ID --equipamento ID --porta CODIGO [--entrada N] [--canal N] --revisao N` e `instalacao vinculo remover --mesa ID --equipamento ID --porta CODIGO --revisao N` usam o [vínculo com a entrada da mesa](../../dominio/instalacao/vinculo-entrada.md#operações).

Os comandos `instalacao retorno consultar --mesa ID`, `instalacao retorno definir --mesa ID --equipamento ID --auxiliar N [--auxiliar-direito N] --revisao N` e `instalacao retorno remover --mesa ID --equipamento ID --revisao N` usam o [vínculo de retorno](../../dominio/instalacao/vinculo-retorno.md#operações), com a mesma revisão do vínculo de entrada.

`audio entrada-administrativa consultar`, `audio entrada-administrativa definir --dispositivo NOME --api API --via N --papel ID --revisao N` e `audio entrada-administrativa remover --dispositivo NOME --api API --via N --revisao N` consultam ou configuram, pelo terminal local, as entradas administrativas de voz. Definir seleciona uma via e configura o papel de todas as vias selecionadas; remover tira somente a via. A revisão pertence à ACL e mudanças concorrentes são recusadas. O canal escolhido pode ser um microfone do computador; não autentica o locutor.

Os comandos `instalacao portas consultar [--equipamento ID]`, `instalacao portas conectar --equipamento-a ID --porta-a CODIGO --equipamento-b ID --porta-b CODIGO [--sentido VALOR]` e `instalacao portas desconectar --equipamento-a ID --porta-a CODIGO --equipamento-b ID --porta-b CODIGO` usam a [conexão entre portas](../../dominio/instalacao/conexao-portas.md#operações).

Os comandos `pessoa|equipamento|evento|papel|equipe vinculos --id ID` mostram a [ficha com os vínculos nos dois sentidos](../../aplicacao/vinculos-cadastro.md#consultas-de-ficha), e os comandos `vincular-*` e `evento definir-papeis` são os da [tabela de operações](../../aplicacao/vinculos-cadastro.md#operações-de-vínculo).

Os comandos `audio entrada-computador listar`, `consultar`, `definir --pessoa ID --dispositivo NOME --api API --via N [--canal-mesa N] --revisao N` e `remover --pessoa ID --revisao N` usam o [vínculo com a entrada do computador](../../dominio/voz/vinculo-entrada-computador.md#operações), que é outro cadastro: liga uma pessoa a um dispositivo de áudio do computador.

A [administração de concessões](../../dominio/acesso/gestao-acesso.md#administração-local-de-concessões) usa a identidade do terminal, inclusive sem evento atual.

- `acl permissoes` lista a permissão, o caso de uso, a descrição, os alcances e os campos do alvo fixo, quando houver.
- `acl consultar --papel ID` devolve a revisão e as regras do perfil. Cada regra traz `permissao`, `alcance`, os campos do alvo fixo e `evento` quando restrita a um evento.
- `acl conceder` e `acl revogar` exigem `--papel ID --permissao OPERACAO --alcance ALCANCE --revisao N`. Sem `--evento ID`, a regra vale em todos os eventos. Para `fixo`, informe os campos do alvo, como `--mesa M --canal C --saida S` no envio.
- `qualquer` vale para todo alvo aceito. `proprio_retorno` exige saída e `proprio_canal` exige canal. `todas` só aceita `qualquer` e exclui `atribuir_perfil_administrador`.
- Alcance incompatível retorna `alcance_invalido`. Revisão vencida retorna `conflito_revisao`. Repetir uma alteração com a revisão atual retorna `inalterada` e conserva a revisão.

O terminal usa `evento atual` para a [resolução do evento atual](../../dominio/eventos/calendario.md#resolução-do-evento-atual), sem parâmetros. `recuperado` traz a `origem` (`padrao`, `ocorrencia` ou `manual`) e conclui com 0, inclusive sem evento definido; `selecao_necessaria` (`referencia_invalida`) e `falha_leitura` concluem com 1.

O [calendário](../../dominio/eventos/calendario.md#operações-de-catálogo) usa `evento ocorrencia criar --evento ID --id ID --inicio AAAA-MM-DDTHH:MM --fim AAAA-MM-DDTHH:MM`, `evento ocorrencia alterar --id ID --revisao N [--inicio] [--fim]`, `evento ocorrencia remover --id ID --revisao N`, `evento ocorrencia listar --de AAAA-MM-DD --ate AAAA-MM-DD [--evento ID]` e `evento encerrar [--evento ID]`. O limite por inatividade usa `instalacao limite-evento consultar` (`lido`, com `limite` `{horas, revisao, origem}`) e `instalacao limite-evento definir --horas N --revisao N` (`limite_salvo` ou `inalterado`). Sucesso conclui com 0; recusa traz `estado: recusado` com `motivo` e conclui com 1.

A [instalação](../../dominio/instalacao/configuracoes-instalacao.md) oferece `instalacao configuracoes consultar`. O [serviço de voz](../../dominio/voz/configuracao-servico-voz.md) usa `instalacao servico-voz consultar` e `instalacao servico-voz definir --revisao N` com opções `--python`, `--modelo`, `--confianca-minima`, `--maximo-acoes`, `--limiar-sim`, `--limiar-nao`, `--passo`, as dos [limites dos pedidos](../../dominio/voz/configuracao-servico-voz.md#limites-dos-pedidos) e `--limpar python,modelo`. A lista usa os nomes das opções sem os dois hífens iniciais. Na composição, `SOUNDCRAFT_PYTHON`, `SOUNDCRAFT_PARAKEET_MODELO` e os [três limites](../../harness-interpretacao.md#execução-do-cadastro-por-voz) substituem os respectivos valores salvos. `--maximo-acoes` é uma opção legada, sem efeito na execução por voz.

A [palavra de aviso](../../dominio/voz/origem-voz.md#palavra-de-aviso) usa `instalacao palavra-aviso consultar` (`lido`, com `aviso` `{palavra, revisao, origem, fim?}`) e `instalacao palavra-aviso definir [--palavra TEXTO] [--fim TEXTO] --revisao N` (`palavra_salva` ou `inalterado`). Informe pelo menos uma expressão. O fim padrão é “fim do pedido”. As recusas são `palavra_invalida` e `conflito_revisao`. `voz residente simular` roda o [residente de voz](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#simulação-na-cli) sobre arquivos WAV e a mesa simulada; com `--cadastro true`, o pedido também pode ser um cadastro, gravado de verdade no banco local.

O terminal pode usar `evento etapa listar`, `consultar`, `atual`, `trocar`, `criar`, `renomear`, `definir-perfil`, `remover-perfil`, `vincular-configuracao`, `desvincular-configuracao` e `excluir` para o [cadastro de etapas](../../dominio/eventos/etapa.md#cadastro-local-da-etapa) e o [perfil por etapa](../../dominio/eventos/etapa.md#perfil-por-etapa). Em `evento etapa criar`, omitir `--id` deriva o identificador do nome dentro do evento. `definir-perfil` e `remover-perfil` recebem `--papel ID` ou `--pessoa ID`, exatamente um; o perfil de administrador exige a permissão `atribuir_perfil_administrador`, que o terminal tem. A etapa não tem acesso liberado ou restrito. O comando `evento etapa simular-troca` exercita a ativação com um cenário fictício.

`evento criar` exige `--nome`, e `evento atualizar --id ID --nome NOME` define ou troca o [nome do evento](../../dominio/eventos/evento.md#nome-do-evento). `evento listar` devolve identificador e nome. `equipamento cadastrar` e `equipamento atualizar` aceitam os [atributos descritivos](../../dominio/equipamentos/equipamento.md#atributos-descritivos) `--cor`, `--conexao`, `--modelo` e `--fabricante`. `equipamento listar` devolve também `rotulo`, o [link de identidade](../../aplicacao/vinculos-cadastro.md#referência-embutida-e-identidade) do equipamento, calculado entre todos os cadastrados.

`evento remover-equipamento --id EVENTO --equipamento ID [--canal N] [--uso ID]` [remove um uso gravado](../../dominio/eventos/uso-equipamento-evento.md#remoção-de-um-uso); as recusas são `uso_nao_encontrado` e `uso_ambiguo`.

Os grupos de gestão e de ACL usam o [adapter JSON da instalação](../../aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json), incluindo eventos, participantes, usos de equipamento e etapas.

O terminal também pode editar a [topologia JSON da instalação](../../aplicacao/cadastro-instalacao.md#edições-pontuais-pelo-operador) com `instalacao porta atualizar`, `instalacao fonte atualizar-canais` e `instalacao retorno atualizar`.

Nas sessões `simular-sessao` e `controlar-retorno`, a entrada JSONL `restaurar` usa a identidade do terminal e exige um evento atual. O [contrato de restauração do piloto](../../aplicacao/piloto-voz-retorno.md#restauração-administrativa) define o pedido, a concessão e as recusas.

`mesa acompanhar --mesa ID --json` abre uma [sessão contínua](../../aplicacao/piloto-voz-retorno.md#sessão-contínua-de-observação) que recebe comandos JSONL em stdin para consultar estado, revisar e confirmar patch ou encerrar. `instalacao patch consultar --mesa ID` consulta o [cadastro do patch](../../dominio/mesa/roteamento-mesa.md#cadastro-do-patch-observado) por uma invocação separada.

### Escuta dos microfones

`soundcraft voz escutar [--encerramento automatico|explicito] [--mesa ID] [--cadastro true] [--ensaio true] [--json]` inicia a [escuta contínua](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#escuta-na-cli). A invocação autoriza a captura local e o envio dos pedidos ao Jev. Com `--cadastro true`, também permite alterações reais no cadastro pela ACL da pessoa. O histórico usa `SOUNDCRAFT_REGISTRO` quando informado e, sem ela, o arquivo do banco com o sufixo `.registro.jsonl`. A [escolha salva](../../aplicacao/avaliacao-comandos-voz.md#o-que-é-guardado-e-quem-escolhe) pode desligá-lo para os pedidos de som. `--ensaio true` usa a mesa simulada no lugar da física, conforme o [modo de ensaio](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#modo-de-ensaio).

`voz escutar` publica o evento `patch_mesa` com os avisos da [conferência do patch salvo](../../dominio/mesa/roteamento-mesa.md#conferência-do-patch-salvo). O aviso não encerra nem suspende a escuta e não muda o código de saída.

Tanto `voz escutar` quanto `voz testar` aceitam `--limiar-dbfs` (número entre −90 e 0) ou `--limiar-automatico true`, `--perfil-audio` (`original`, `ganho`, `ganho-compressao` ou `adaptativo`) e `--filtro-detector` (`nenhum` ou `passa-altas`). Quando informados, substituem os ajustes de ambiente somente para essa sessão. O limiar e o filtro opcional alteram a detecção de fala; o perfil atua depois dela. Nenhum altera a mesa ou o driver.

Por exemplo, para testar uma entrada fraca sem enviar pedidos ao intérprete:

```powershell
npm run soundcraft -- voz testar --limiar-automatico true --perfil-audio adaptativo
```

Um limiar mais negativo pode detectar mais ruído; o filtro experimental reduz graves e também pode atenuar a fala. Avalie os resultados no ambiente de uso.

A mesa ativa com conexão `fork-fixado` vem do cadastro. Sem conexão, `mesa_sem_conexao`. Com várias, `mesa_ambigua` até escolher por ID. A escrita exige `127.0.0.1:porta`, sob pena de `mesa_fora_da_simulacao`. Outra instância em execução resulta em `residente_ja_iniciado`.

A consulta e a ficha mostram o cadastro e os valores efetivos. Confira Configurações da instalação para `configuracao_voz_incompleta` (lista `faltam`) ou `configuracao_voz_invalida` (lista `invalidos`). A credencial vem do cofre, com a variável como alternativa só na ausência da entrada. A falta retorna `credencial_jev_ausente` e a falha do cofre retorna `cofre_indisponivel`.

Na forma legível, cada pedido aparece como foi entendido antes de ir ao intérprete, só na tela; com `--json` o texto não sai. Com `--encerramento explicito`, diga a expressão de fim cadastrada para concluir, mesmo após pausas longas. A escuta automática é o padrão.

Quando só falta saber de qual canal se fala, a forma legível [pergunta](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#pergunta-do-canal): “Pedido de PESSOA, via N. Qual Voz: 1 Voz guia, 2 Voz apoio? Digite o número e Enter; outra resposta desiste.”. A resposta vale para a pergunta aberta, uma vez, por até 20 s; o que foi digitado antes dela é descartado. Outra resposta, o prazo ou um novo pedido encerram a pergunta, e o pedido sai em dúvida. A pergunta só existe com entrada e saída em terminal interativo. Com `--json` ou redirecionamento, o pedido termina em dúvida, sem esperar, e nenhum evento traz as opções. `voz testar` e `voz residente simular` não perguntam.

Quando uma ação administrativa exigir confirmação, a CLI apresenta posição, operação e parâmetros resolvidos e solicita “confirmo” ou “cancelo” pela mesma via do pedido. No modo JSON, o evento `confirmacao_solicitada` contém esses mesmos campos; a resposta é verificada localmente. A confirmação não concede acesso. A disponibilidade depende da implementação da operação e de sua autorização específica.

A saída traz uma linha por aviso, via recusada na abertura, pedido, queda e resultado, em JSON por linha com `--json`. Ctrl+C termina com `cancelado`, contadores e código 0. Recusa ou falha retorna 1.

### Teste do microfone

`soundcraft voz testar [--encerramento automatico|explicito]` mostra o que a [escuta entendeu de cada trecho](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#teste-do-microfone), sem gravar nem enviar. O pedido dito em partes mostra cada uma e, ao fechar, `Pedido completo`. O padrão é automático e o comando recusa `--json`. Ctrl+C termina com `cancelado`, contadores e código 0. Recusa ou falha retorna 1. Só no terminal local, como `voz escutar`.

### Processamentos de canal

Os [processamentos de um canal de entrada](../../aplicacao/executor-operacoes.md#processamentos-de-canal) usam o grupo `mesa canal`, com `--mesa ID --canal canal-N` em todos:

```text
soundcraft mesa canal processamentos --mesa ui --canal canal-1
soundcraft mesa canal gate --mesa ui --canal canal-1 [--bypass true|false] [--limiar-db N] [--ataque-ms N] [--retencao-ms N] [--liberacao-ms N] [--atenuacao-db N]
soundcraft mesa canal compressor --mesa ui --canal canal-1 [--bypass] [--joelho-suave] [--limiar-db] [--razao] [--ataque-ms] [--liberacao-ms] [--ganho-db]
soundcraft mesa canal de-esser --mesa ui --canal canal-1 [--ativo] [--frequencia-hz] [--limiar-db] [--razao]
soundcraft mesa canal eq --mesa ui --canal canal-1 [--bypass] [--hpf-frequencia-hz] [--hpf-inclinacao-db] [--lpf-frequencia-hz] [--lpf-inclinacao-db] [--banda1-frequencia-hz] [--banda1-q] [--banda1-ganho-db] ... [--banda4-ganho-db]
```

Cada ajuste exige ao menos um campo. A composição resolve `--mesa` pela [conexão cadastrada](../../dominio/instalacao/conexao-mesa.md#administração-e-leitura-pela-cli) e, neste recorte, só abre endereço em loopback, como o do `npm run mesa-simulada`. O pedido usa a identidade do [terminal local](../../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador). `consultado`, `aplicado_simulado` e `sem_alteracao` concluem com 0; os demais resultados, com 1. `mesa desfazer` só alcança ajustes feitos pelo mesmo processo, então uma invocação nova responde `sem_ajuste_para_desfazer`.

Os [controles de canal, envio, efeito e grupo de mute](../../aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute) seguem as mesmas regras de identidade, composição, códigos de saída e desfazer:

```sh
soundcraft mesa canal controles --mesa ui --canal canal-1
soundcraft mesa canal pan --mesa ui --canal canal-1 --posicao -20
soundcraft mesa canal ganho --mesa ui --canal canal-1 --ganho-db 12
soundcraft mesa canal phantom --mesa ui --canal canal-1 --ligado false
soundcraft mesa canal solo --mesa ui --canal canal-1 --solo true
soundcraft mesa canal delay --mesa ui --canal canal-1 --atraso-ms 2.5
soundcraft mesa canal inversao --mesa ui --canal canal-1 --invertido true
soundcraft mesa envio pan --mesa ui --canal canal-1 --saida aux-3 --posicao 0
soundcraft mesa envio pre-pos --mesa ui --canal canal-1 --saida aux-3 --pos true
soundcraft mesa envio-fx nivel --mesa ui --canal canal-1 --efeito fx-1 --nivel-db -10
soundcraft mesa envio-fx mute --mesa ui --canal canal-1 --efeito fx-1 --mute true
soundcraft mesa envio-fx pre-pos --mesa ui --canal canal-1 --efeito fx-1 --pos true
soundcraft mesa efeito controles --mesa ui --efeito fx-1
soundcraft mesa efeito nivel --mesa ui --efeito fx-1 --nivel-db -6
soundcraft mesa efeito mute --mesa ui --efeito fx-1 --mute false
soundcraft mesa efeito parametro --mesa ui --efeito fx-1 --algoritmo reverb --parametro1 0.5
soundcraft mesa efeito bpm --mesa ui --efeito fx-2 --bpm 96
soundcraft mesa grupo-mute controles --mesa ui
soundcraft mesa grupo-mute definir --mesa ui --grupo 1 --mute true
```

### Compatibilidade do piloto

O pacote expõe `soundcraft` como executável. No repositório, `npm run soundcraft -- COMANDO` invoca a mesma CLI. `soundcraft tui` é um nome reservado que abre o [terminal administrativo](../tui/especificacao.md#entrada-e-terminal), fora do catálogo; a ajuda da raiz o menciona. A entrada `node src/interfaces/cli-leitura.js` permanece disponível. Os caminhos `observar`, `simular-ajuste`, `simular-sessao` e `controlar-retorno` são registrados no catálogo. Eles preservam as opções existentes e usam JSON ou JSONL por padrão. `--json` explicita esse formato e `--texto` seleciona saída legível. Comandos novos usam texto por padrão, salvo contrato de compatibilidade. As opções globais de ajuda e formato pertencem à CLI e não entram no pedido tipado.

Em modo JSON, erros de argumentos mantêm o envelope dos quatro comandos do piloto. Para `observar` o erro de argumentos conserva o código 1. Em comandos novos, caminho ou argumentos inválidos retornam código 2 e diagnóstico em `stderr`. A ajuda termina com código zero, inclusive para grupos, sem abrir arquivo de configuração, resolver identidade ou despachar.

O contexto do despachante no piloto é o da execução local supervisionada. A pessoa indicada no comando é parte do alvo resolvido pela configuração, que delimita os envios do piloto. A composição lê `SOUNDCRAFT_BANCO` para selecionar o JSON da instalação e cria a identidade do terminal local. A interface não escolhe adapter nem armazenamento; a composição escolhe, também para o histórico de `SOUNDCRAFT_REGISTRO` e a sessão de `SOUNDCRAFT_SESSAO_RETORNO`. A CLI e o terminal partem da mesma [composição](../../../../src/composicao/terminal.js). Opções como `--repositorio`, `--arquivo` e `--config` seguem como parâmetros entregues à composição. Os grupos `papel`, `pessoa`, `equipe`, `equipamento` e `evento` exigem banco disponível. As operações de mesa seguem sem mesa real composta no executável; os [processamentos](#processamentos-de-canal) compõem somente a mesa simulada em loopback.

Cadastre futuras operações na composição da aplicação, com ID, descrição, parâmetros, autorização, execução e exposição por interface. Acrescente teste da exposição, dos parâmetros e do despacho. O módulo de parsing e ajuda consome o catálogo sem regras por comando. Use `formatoPadrao` e `erroUsoLegado` somente para registrar compatibilidade já contratada. [Catálogo do piloto](../../../../src/aplicacao/operacoes/catalogo-operacoes-piloto.js)

### Comissionamento de envio no piloto

O comando `retorno comissionar-envio` exige o terminal local e uma autorização explícita por invocação. Resolve o endereço pela conexão cadastrada e revisada. Verifica identidade, nível inicial, ajuste e restauração com duas conexões. A saída tem os resultados das duas conexões conforme o [contrato do T5](../../aplicacao/piloto-voz-retorno.md#comissionamento-de-nível-de-envio-no-t5). A operação é exposta somente na CLI.

### Comissionamento de voz no piloto

`retorno comissionar-voz --config ARQUIVO --pessoa ID [--dispositivo NOME_OU_INDICE --api API] --duracao-ms N --mesa ID --revisao-conexao N --canal N --aux N --firmware VERSAO --autorizar-local true --autorizar-jev true --autorizar-teste true [--taxa N] [--prazo-ms N] [--json]` executa o [teste supervisionado físico de uma frase](../../aplicacao/piloto-voz-retorno.md#comissionamento-de-voz-de-um-envio). O prazo é aplicado a cada observação e à tentativa Jev. `--dispositivo` e `--api` seguem a regra do teste de voz: juntos ou omitidos juntos, com o [vínculo da pessoa](../../dominio/voz/vinculo-entrada-computador.md#uso-pela-voz) e as mesmas recusas quando omitidos. O código 0 indica prova física comprovada. Os demais desfechos retornam 1, e erros de uso retornam 2. A saída é a evidência da invocação e pode ser salva em um JSON local.

### Teste de voz do piloto

`retorno testar-voz --config ARQUIVO --pessoa ID [--dispositivo NOME_OU_INDICE --api API] --duracao-ms N --nivel-simulado N --autorizar-local true --autorizar-jev true [--taxa N] [--prazo-ms N] [--cadastro true] [--laco true] [--json]` executa o [teste supervisionado](../../aplicacao/piloto-voz-retorno.md#teste-supervisionado-do-microfone-na-cli). Com `--cadastro true`, a frase pede um cadastro, gravado no cadastro em uso e não em simulação, conforme a [execução do cadastro por voz](../../harness-interpretacao.md#execução-do-cadastro-por-voz): exige os limites do ambiente e `SOUNDCRAFT_REGISTRO`, vale também sem evento atual, ignora `--nivel-simulado` e retorna código 0 também em `concluido`. `--dispositivo` e `--api` são informados juntos ou omitidos juntos; omitidos, o comando usa o [vínculo da pessoa com a entrada do computador](../../dominio/voz/vinculo-entrada-computador.md#uso-pela-voz), com as recusas descritas lá. A taxa padrão é 48000 Hz e a alternativa é 16000 Hz. O prazo padrão da chamada Jev é 5000 ms. O Parakeet usa `SOUNDCRAFT_PYTHON` e `SOUNDCRAFT_PARAKEET_MODELO`. A captura usa o mesmo Python ou o executável indicado em `SOUNDCRAFT_PYTHON_CAPTURA`. A credencial do Jev vem do cofre e, na ausência da entrada, de `TYPESAFE_API_KEY`. Os resultados `aplicado_simulado`, `sem_fala` e `sem_comando` retornam código 0. Recusas, ambiguidades e falhas retornam código 1.

Com `--laco true`, o pedido de som passa pelo [laço do harness](../../aplicacao/casos/voz/executar-pedido-pelo-laco.md) com o mesmo catálogo de operações da CLI e da tela Mesa, no lugar do catálogo do piloto, inclusive os [processamentos](../../harness-interpretacao.md#processamentos-de-canal-por-voz) e os [controles](../../harness-interpretacao.md#controles-por-voz). Vale somente para mesa simulada: o `mesa.endereco` do arquivo do piloto precisa ser `127.0.0.1:porta`, senão `recusado` com `mesa_fora_da_simulacao`, antes da captura e do provedor. O ID da mesa nas concessões é o da mesa cadastrada com conexão nesse endereço; sem nenhuma, o próprio endereço; com mais de uma, `mesa_ambigua`. Exige `SOUNDCRAFT_VOZ_CONFIANCA_MINIMA`, sem valor padrão (`limites_de_voz_ausentes` ou `limites_de_voz_invalidos`). `--nivel-simulado` segue obrigatório e é ignorado. Não combina com `--cadastro true` (`escolha_laco_ou_cadastro`). `sem_alteracao` também retorna código 0. Sem `--laco`, o comando não muda.

Quando `SOUNDCRAFT_REGISTRO` está configurado, a resposta inclui `pedido_id` após a abertura autorizada do [histórico de voz](../../aplicacao/piloto-voz-retorno.md#histórico-da-invocação-de-voz). Use esse identificador em `registro consultar --pedido ID`. Uma falha de gravação preserva o desfecho na resposta, inclui `registro: "falha_registro"` e retorna código 1.

## Evolução por marco

| Marco | Aplicação da especificação |
| --- | --- |
| M1 | Derivar comandos, opções e ajuda do catálogo, e usar o despachante com o contexto local do piloto. Registrar [`observar`](../../aplicacao/piloto-voz-retorno.md#cli-de-leitura-supervisionada), [`validar-config`](../../aplicacao/piloto-voz-retorno.md#validação-local-da-configuração), [`simular-ajuste`](../../aplicacao/piloto-voz-retorno.md#primeiro-ajuste-simulado-de-envio), [`simular-sessao`](../../aplicacao/piloto-voz-retorno.md#sessão-de-ajuste-simulado), [`controlar-retorno`](../../aplicacao/piloto-voz-retorno.md#sessão-de-controle-do-retorno) e [`audio transcrever`](../../integracoes/adapters/whisper.md#comando-operacional). |
| M2 | Compor mute e fader com o catálogo compartilhado, identidade confiável e ACL persistida. Os grupos `mesa envio` e `mesa canal` (`mute`, `nivel`) estão registrados e executam sobre uma mesa simulada ([executor](../../aplicacao/executor-operacoes.md#operações-de-mesa-de-m2-pela-cli-simulado)), assim como as [operações genéricas](../../harness-interpretacao.md#execução-das-operações-genéricas) `mesa ajustar-nivel`, `mesa definir-mute` e `mesa desfazer`. Cada efeito segue o escopo observado e as verificações do executor. O [cadastro local da instalação](../../aplicacao/cadastro-instalacao.md) usa o grupo `instalacao`. O [cadastro de músicos e suas escolhas](../../aplicacao/escolha-retorno-local.md) usa os grupos `ensaio` e `retorno`. |
| M3 | O texto livre chega ao harness e a proposta validada segue ao fluxo de comandos tipados. [`retorno interpretar`](../../aplicacao/retorno-texto-acl.md) usa opções montadas por concessão e cenário de loopback. |
| M4 | A entrada de voz segue sua própria origem e regras de etapa. As operações autorizadas podem ser reutilizadas pela CLI e pelo fluxo de voz. |

## Critérios de aceite e validação

A publicação de uma operação também pelo harness ou por outra interface segue o [critério de integração com o catálogo comum](../indice.md#critério-de-aceite-da-integração-com-o-catálogo).

- Uma segunda operação de teste, registrada com exposição CLI e tipos suportados, aparece na ajuda e executa pelo despachante sem alterar o módulo da CLI. Uma operação registrada só para outra interface fica fora da ajuda e é recusada por invocação direta.
- Exercitar pelo executável a ajuda por subcomando, as colisões de cadastro, os argumentos inválidos, a saída JSON separada de diagnósticos e os códigos de saída. Ajuda e erro de uso deixam o executor sem chamada.
- Verificar com dependências simuladas o ID e os parâmetros exatos, a recusa sem efeito quando a ACL nega, o resultado observado e a entrega incerta sem reenvio automático. Conferir a compatibilidade de `observar` com os testes do piloto.

## Decisões abertas

A distribuição do pacote, a complementação de comandos no shell e a identidade de operador ficam para as entregas que precisarem dessas decisões. A integração com o harness deve reaproveitar os contratos de operação registrados pela aplicação.

## Referências

- Convenções de ajuda, subcomandos, códigos de saída e canais de saída. [Command Line Interface Guidelines](https://clig.dev/)
- Uso de modelos declarativos como base para gerar comandos. [Azure CLI AAZ](https://azure.github.io/aaz-dev-tools/pages/usage/cli-generator/)
- Geração de ajuda a partir das definições de comandos e opções em Node.js. [Commander](https://github.com/tj/commander.js/blob/master/docs/help-in-depth.md)
