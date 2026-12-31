---
nome: "Registro operacional e análise de dados"
resumo: "Domínio do histórico de pedidos do Soundcraft, com consulta e análise sujeitas à ACL."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../arquitetura.md", "../../aplicacao/piloto-voz-retorno.md", "../../harness-interpretacao.md", "../acesso/gestao-acesso.md"]
---

## Situação atual

- Entregas: PILOTO-REGISTRO, VOZ-CADASTROS, DOMINIO-CALENDARIO

# Registro operacional e análise de dados

## Registro do pedido

O histórico associa cada pedido aos eventos da transcrição, interpretação, autorização e execução. O domínio define a identidade, a ordem e o significado desses dados. Os [eventos do harness](../../harness-interpretacao.md#eventos-de-interpretação) são uma das entradas do histórico.

O recorte do piloto persiste um objeto por pedido concluído. Cada linha traz a versão de armazenamento `soundcraft.registro_operacional.v1`. O [evento simulado](../../aplicacao/piloto-voz-retorno.md#registro-por-pedido-simulado) continua disponível como projeção para os testes existentes.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.registro_operacional",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/analise/registro-operacional.md",
  "campos": [
    {
      "nome": "pedido_id",
      "tipo": "identificador",
      "restricoes": "obrigatório; estável e único no histórico; correlaciona as etapas do mesmo pedido"
    },
    {
      "nome": "iniciado_em",
      "tipo": "texto",
      "restricoes": "obrigatório; instante em UTC no formato ISO 8601"
    },
    {
      "nome": "origem",
      "tipo": "texto",
      "restricoes": "obrigatório no piloto; cli ou simulacao"
    },
    {
      "nome": "evento_id",
      "tipo": "referencia",
      "restricoes": "opcional; usar quando houver evento identificado, sem inferir vínculo ausente",
      "referencia": "modelo.evento"
    },
    {
      "nome": "pessoa_id",
      "tipo": "referencia",
      "restricoes": "opcional; ator associado ao pedido, quando conhecido",
      "referencia": "modelo.pessoa"
    },
    {
      "nome": "papeis",
      "tipo": "lista",
      "restricoes": "opcional; IDs dos papéis do ator no evento consultados na gravação, quando conhecidos"
    },
    {
      "nome": "pedido_original_id",
      "tipo": "identificador",
      "restricoes": "opcional; identifica o pedido original na restauração associada, quando registrado"
    },
    {
      "nome": "intencao",
      "tipo": "texto",
      "restricoes": "opcional; valor tipado pelo catálogo usado na execução, quando disponível"
    },
    {
      "nome": "alvo",
      "tipo": "objeto",
      "restricoes": "opcional; identifica o recurso resolvido localmente; para envio do piloto, canal e AUX com índices iniciados em 1"
    },
    {
      "nome": "anterior",
      "tipo": "numero",
      "restricoes": "opcional; valor anterior observado no controle de nível"
    },
    {
      "nome": "posterior",
      "tipo": "numero",
      "restricoes": "opcional; valor posterior efetivamente observado no controle de nível"
    },
    {
      "nome": "unidade",
      "tipo": "texto",
      "restricoes": "obrigatório quando anterior ou posterior estiver presente; a unidade segue o contrato do controle"
    },
    {
      "nome": "resultado",
      "tipo": "texto",
      "restricoes": "obrigatório no desfecho; conserva a distinção do contrato de origem entre recusa, efeito observado e resultado desconhecido"
    },
    {
      "nome": "motivo",
      "tipo": "texto",
      "restricoes": "opcional; código estruturado de falha, recusa ou cancelamento, quando disponível"
    },
    {
      "nome": "ciclos",
      "tipo": "lista",
      "restricoes": "obrigatório; pode estar vazia; eventos estruturados na ordem do pedido, descritos abaixo"
    }
  ],
  "limitacoes": [
    "Na CLI do piloto, a concessão de consulta cabe ao administrador. O arquivo aplica a política de retenção do piloto. O registro simulado atual tem uma projeção própria."
  ]
}
```

A simulação de voz registra a entrada e as etapas efetivamente alcançadas. Cada ciclo tem ordem no pedido, instante UTC, etapa (`entrada`, `transcricao`, `interpretacao`, `autorizacao` ou `execucao`) e resultado estruturado. Pode incluir posição no plano, motivo, duração em milissegundos, provedor, modelo efetivo e contagens de tokens inteiras não negativas quando conhecidas. Custo estimado e cobrança observada têm significados distintos. Áudio bruto, credenciais e conteúdo bruto do provedor ficam fora do histórico. O recorte atual do piloto usa `guardar_texto: false`. O [registro de comandos de voz](../../aplicacao/avaliacao-comandos-voz.md#registro-de-comandos) usa linhas próprias `v3`, sem conteúdo e fora desta consulta. O [conteúdo opcional](../../aplicacao/avaliacao-comandos-voz.md#conteúdo-gravado) (frase, contexto e áudio) fica fora deste histórico, e a [limpeza](../../aplicacao/avaliacao-comandos-voz.md#limpeza) antes do prazo só alcança as linhas de comando, de escuta e o desfecho de som.

## Tipos de registro e compatibilidade

A linha sem `tipo` continua sendo o registro de pedido `soundcraft.registro_operacional.v1`, descrito acima, sem mudança de campos. Os dois tipos novos usam `soundcraft.registro_operacional.v2` e o campo `tipo`: `cadastro_voz` e `troca_evento`. O mesmo arquivo pode misturar as duas versões, e o leitor atual lê as duas, com a mesma retenção, os mesmos filtros e a mesma ACL. Um programa anterior a esta versão recusa o arquivo que tenha linha `v2` (`falha_registro`) e o preserva: voltar de versão exige separar o histórico antes.

Nos dois tipos, `pedido_id` identifica o registro e é aceito pelo filtro `--pedido`, `iniciado_em` é o instante usado na retenção e nos filtros de data, e `resultado` é o desfecho filtrável.

### Desfechos do cadastro por voz

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.registro_cadastro_voz",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/analise/registro-operacional.md",
  "campos": [
    {"nome": "pedido_id", "tipo": "identificador", "restricoes": "obrigatório; o mesmo ID do pedido nas etapas"},
    {"nome": "iniciado_em", "tipo": "texto", "restricoes": "obrigatório; UTC ISO 8601"},
    {"nome": "resultado", "tipo": "texto", "restricoes": "obrigatório; concluido, recusado, duvida ou falha"},
    {"nome": "motivo", "tipo": "texto", "restricoes": "código estruturado; obrigatório em recusado"},
    {"nome": "evento_id", "tipo": "referencia", "restricoes": "evento atual no início do pedido ou o contexto reservado evento-padrao", "referencia": "modelo.evento"},
    {"nome": "pessoa_id", "tipo": "referencia", "restricoes": "opcional; ator do pedido", "referencia": "modelo.pessoa"},
    {"nome": "papeis", "tipo": "lista", "restricoes": "opcional; IDs dos papéis do ator no evento; ausente no evento padrão"},
    {"nome": "canal_origem", "tipo": "inteiro", "restricoes": "somente no evento padrão; canal do microfone do pedido"},
    {"nome": "acoes", "tipo": "lista", "restricoes": "obrigatória, pode estar vazia; por posição: operacao (ID do catálogo), resultado, motivo e referencias"},
    {"nome": "ciclos", "tipo": "lista", "restricoes": "obrigatória, pode estar vazia; mesmo formato do registro de pedido"}
  ]
}
```

| `resultado` | Quando | Efeito |
| --- | --- | --- |
| `concluido` | Todas as ações gravaram. | Gravação feita. |
| `recusado` | O domínio ou a autorização recusou uma ação; `motivo` leva o código, como `negado`, `nome_duplicado` ou `entrada_ocupada`. | Nenhum na ação recusada. |
| `duvida` | Falta informação ou há ambiguidade; `motivo` leva `duvida`, `incompleto`, `referencia_ambigua` ou outro código. | Nenhum na ação em dúvida. |
| `falha` | Interpretação inválida, erro de execução ou resultado desconhecido. | Desconhecido quando o motivo é `resultado_desconhecido`. |

As ações seguem a ordem e param na primeira não concluída. O `resultado` do pedido é o dessa ação, e as posições concluídas antes continuam em `acoes`, o que representa o desfecho parcial. Ações não tentadas não aparecem.

O formato aceita em `referencias` somente `id`, `evento`, `pessoa`, `equipamento`, `participante`, `papel`, `equipe`, `uso`, `ocorrencia`, `mesa` e `dono` (IDs) e `canal` e `entrada` (números). Qualquer outro parâmetro é descartado. Novos registros de cadastro por voz gravam esse objeto vazio: a consulta do histórico ainda não filtra cada referência pela ACL do leitor. Linhas anteriores continuam legíveis no formato existente.

Sem registro disponível o pedido é `recusado` com `registro_indisponivel`, sem executar nada e sem linha. Disponível significa: histórico configurado, evento atual lido com sucesso, terminal local (a mesma condição de gravação do piloto) e arquivo e trava que aceitam escrita. Falha ao gravar depois da execução mantém o resultado, acrescenta `registro: falha_registro` e não repete a ação. A gestão local pela CLI e pela TUI não depende do registro. O caso de uso é [executar cadastro por voz](../../aplicacao/casos/voz/executar-cadastro-voz.md).

#### Cadastro sem evento atual

**Decisão do usuário (23/12/2026, PU-33).** À pergunta "Sem evento ativo, a voz pode cadastrar e registrar o pedido como "padrão" no histórico?", o usuário respondeu "Pode". A explicação que acompanhava a pergunta: o pedido fica registrado como "padrão", sem aparecer na lista de eventos, e continua valendo a permissão de quem fala.

- A linha usa como `evento_id` o contexto reservado `evento-padrao`, o mesmo das concessões em memória, com `pessoa_id` e `canal_origem`. `evento_criar` recusa esse ID (`id_reservado`), e ele não aparece em `evento_listar`.
- Sem evento significa leitura bem-sucedida sem seleção. Falha de leitura, documento ausente ou evento selecionado não encontrado recusam sem escrita.
- A permissão é a do [evento padrão](../acesso/gestao-acesso.md#evento-padrão-sem-evento-definido): sem evento, todo microfone vinculado tem o perfil de operador de mesa e pode cadastrar. Essa consequência foi explicada ao usuário depois da resposta. Nenhum canal passa a ser atendido por causa do registro.
- O pedido de cadastro tem também a linha do próprio teste de voz, com o mesmo `pedido_id` e o mesmo contexto.
- O terminal consulta essas linhas com `registro consultar` sem `--evento` enquanto não há evento, ou com `--evento evento-padrao`.

A resposta foi dada sobre cadastros. Os ajustes de mesa por voz e os comandos do piloto continuam exigindo evento para gravar. Registrá-los do mesmo modo é a recomendação da PU-33, sem decisão sobre eles.

### Troca do evento atual

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.registro_troca_evento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/analise/registro-operacional.md",
  "campos": [
    {"nome": "pedido_id", "tipo": "identificador", "restricoes": "obrigatório; ID da transição, criado quando ela é percebida"},
    {"nome": "iniciado_em", "tipo": "texto", "restricoes": "obrigatório; igual a percebido_em"},
    {"nome": "resultado", "tipo": "texto", "restricoes": "obrigatório; evento_trocado"},
    {"nome": "causa", "tipo": "texto", "restricoes": "obrigatória; selecao, encerramento, inicio_ocorrencia, fim_ocorrencia, inatividade ou encerramento_servico"},
    {"nome": "origem_anterior", "tipo": "texto", "restricoes": "obrigatória; padrao, ocorrencia ou manual"},
    {"nome": "evento_anterior", "tipo": "referencia", "restricoes": "ausente se a origem anterior é padrao", "referencia": "modelo.evento"},
    {"nome": "origem_nova", "tipo": "texto", "restricoes": "obrigatória; padrao, ocorrencia ou manual"},
    {"nome": "evento_novo", "tipo": "referencia", "restricoes": "ausente se a origem nova é padrao", "referencia": "modelo.evento"},
    {"nome": "efetivo_em", "tipo": "texto", "restricoes": "obrigatório; UTC em que a troca passou a valer; não posterior a percebido_em"},
    {"nome": "percebido_em", "tipo": "texto", "restricoes": "obrigatório; UTC da resolução que a percebeu"}
  ]
}
```

Há troca quando muda o par origem e evento. Renovar a mesma seleção não é troca; a ocorrência do mesmo evento que assume uma seleção manual é. A troca de ou para o evento padrão é registrada, mas a linha de troca não entra no contexto do padrão: ela aparece na consulta do evento anterior e na do novo, cada uma autorizada pela ACL do evento consultado, e por isso cita o ID do outro. Uma troca de evento excluído fica sem consulta por esse ID, cuja ACL deixou de existir.

| Causa | Origem da percepção |
| --- | --- |
| `selecao` | Pedido `evento_selecionar`. |
| `encerramento` | Pedido `evento_encerrar` ou exclusão do evento atual. |
| `inicio_ocorrencia` | Chegada do início, ou criação de ocorrência já em curso. |
| `fim_ocorrencia` | Chegada do fim, inclusive o que termina a seleção feita durante a ocorrência. |
| `inatividade` | Limite vencido, inclusive por redução do limite. |
| `encerramento_servico` | Porta de sessão do residente (PU-44); nenhum executável a compõe ainda. |

Início, fim e inatividade acontecem sozinhos. São percebidos no despacho ou na escrita de calendário seguinte, que refaz em ordem as transições desde a última observação; `efetivo_em` é o instante do horário e `percebido_em` o da percepção. O que um processo sem despacho resolve, como a ACL durante uma sessão longa, não grava linha: a troca fica para o próximo despacho.

#### Entrega sem duplicata

Na mesma escrita protegida por trava, o [documento de cadastros](../eventos/calendario.md#persistência) guarda o estado observado e as trocas pendentes, cada uma com seu ID. Duas instâncias sobre o mesmo documento não criam a mesma transição duas vezes. O despacho grava as pendências no JSONL somente se o ID ainda não estiver lá e depois as remove. Falha ao gravar é publicada (`Falha ao registrar a troca de evento.`), não nega o pedido e mantém a pendência. São guardadas no máximo 200 pendências; acima disso, as mais antigas se perdem. Sem `SOUNDCRAFT_REGISTRO`, as pendências apenas se acumulam até esse limite. Linha com `iniciado_em` de mais de 30 dias é expurgada como as demais.

### Dados pessoais

Entram `pessoa_id` e os IDs de papéis; linhas anteriores também podem conter os IDs e números listados em `referencias`. Nomes, apelidos, contatos, descrições, transcrição, áudio e resposta bruta do provedor não entram. Os IDs seguem a mesma retenção de 30 dias.

## Consulta e análise

A consulta do piloto restringe a saída a um evento por vez. O evento informado, o [evento atual](../eventos/calendario.md#resolução-do-evento-atual) ou, sem ele, o evento padrão define o contexto. Filtros opcionais incluem pedido, resultado e limites inclusivos de data e hora UTC. Intervalo invertido ou data inválida gera recusa. O caso de uso recebe o ator de um contexto confiável, usa a [ACL comum](../acesso/gestao-acesso.md) para autorizar escopo e campos e consulta a porta de persistência. A autorização dos campos também vale para filtros e agrupamentos. Na CLI, o [terminal local](../acesso/gestao-acesso.md#terminal-local-é-administrador) lê todos os campos do formato do piloto, que exclui texto e áudio. A concessão `historico_consultar_piloto`, com escopo `{recurso: "historico"}`, continua nos perfis iniciais para pessoas em interfaces futuras, que ainda precisam de contrato. Agregações futuras usarão a mesma política.

A opção `somente-leitura` da mesma operação (usada pela [tela de pedidos de voz](../../interfaces/tui/especificacao.md#pedidos-de-voz) e aceita na CLI) lê sem criar, expurgar ou travar o arquivo. Linhas além da retenção de 30 dias ficam de fora da resposta. Linha inválida, incompleta ou de versão desconhecida não recusa a consulta: a resposta traz `linhas_ignoradas`, a contagem no arquivo inteiro, além de `evento`, o evento consultado. Sem histórico configurado, responde `historico_desligado`. Sem a opção, o comportamento não muda: arquivo com linha ilegível é `falha_registro` e é preservado.

O registro de uma ação do terminal não a atribui a uma pessoa; pedido de voz mantém a pessoa que fala. Concessões para perfis de outras interfaces ficam para a definição de cada interface. O expurgo automático ocorre na inicialização do repositório, segundo a política do piloto.

## Camadas e validação

Os casos de uso ficam na aplicação. O adapter JSONL do piloto e a futura implementação SQLite ficam em integrações, atrás da mesma porta de persistência. As permissões do sistema operacional protegem o acesso direto aos arquivos; a ACL do Soundcraft controla a leitura pela aplicação.

Validar com registros fictícios, incluindo pedido com vários ciclos, recusa sem efeito, consulta e agrupamento negados, mudança de concessão durante leitura e expurgo somente pela política aprovada.
