---
nome: "Origem de comando de voz"
resumo: "Interface proposta para vínculos de origem de comandos de voz configurados por evento."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["origem-microfone-mesa.md", "../eventos/evento.md", "../acesso/gestao-acesso.md", "../../integracoes/capturador-audio.md"]
---
## Situação atual

- Entregas: VOZ-ORIGEM, VOZ-PALAVRA-DE-AVISO

# Origem de comando de voz

Uma origem configura, para um evento, um vínculo por meio do qual áudio pode ser usado para solicitar comandos. Esta interface descreve somente dados comuns; cada implementação especifica como relacionar a fonte de áudio e sua atribuição. Não cadastra celular ou tablet nem presume que futuras fontes estejam ligadas a uma mesa.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.origem_captura_voz",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/voz/origem-voz.md",
  "campos": [
    {
      "nome": "evento",
      "tipo": "referencia a modelo.evento",
      "restricoes": "obrigatoria; exatamente um evento por origem configurada; Classificação: vínculo explicitamente configurado; fonte: evento selecionado para configurar a origem; decisão proposta: reter vínculo entre sessões; mecanismo/esquema e identidade pendentes; validar escopo ao recuperar."
    },
    {
      "nome": "comandosHabilitados",
      "tipo": "booleano",
      "restricoes": "obrigatorio; false impede comandos pela origem; true nao autentica nem concede acesso e exige verificacoes da implementacao e politica local; Classificação: configuração explícita de habilitação, não prova de consentimento/autorização; fonte: ação autorizada; decisão de retenção, autoria, consentimento, valor inicial, revogação e mecanismo/esquema pendentes; ausência não habilita."
    }
  ],
  "referencias_entidades": [
    "modelo.evento"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Interface proposta nao implementada; identidade, discriminacao das implementacoes, persistencia, metodo, autenticacao e revisoes pendentes."
}
```

## Relações e regras

A implementação por microfone referencia o uso do equipamento no evento e o canal de captura; equipamento e participante são obtidos pelo uso. Por decisão do usuário, aplica-se o perfil do participante da última atribuição persistida, sem autenticar o falante; mudança explícita exige revalidação. Isso não comprova quem falou: qualquer pessoa no microfone pode usar os acessos associados. A autorização e a revalidação pertencem à [gestão de acesso](../acesso/gestao-acesso.md) e ao executor.

A [interface de captura](../../integracoes/capturador-audio.md) descreve como obter o áudio, não substitui esta interface de domínio nem identifica o falante. O harness interpreta texto e não concede autorização. Uma implementação futura de origem pode ter outro modo de vínculo, ainda não especificado. O tipo discriminador e a identidade permanecem pendentes. A decisão proposta é reter vínculos configurados entre sessões; mecanismo e esquema de persistência não estão implementados.

## Palavra de aviso

**Decisão de 23/12/2026 (usuário):** o residente de voz escuta o tempo todo as entradas de áudio que são microfone, e um comando só começa depois da palavra de aviso. A palavra é configurável em cada instalação e pode mudar depois; o padrão é "mesa de som". Esta regra substitui a proposta de habilitar a palavra apenas na passagem de som. A [etapa atual](../eventos/etapa.md#etapa-inicial-e-acesso) pode limitar o que o pedido alcança, sem desligar a escuta. A CLI oferece [escuta contínua](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#escuta-na-cli) e simulação por WAV (entrega VOZ-PALAVRA-DE-AVISO).

1. A captura abre as entradas do computador com [vínculo fixo](vinculo-entrada-computador.md) de pessoa ativa e, no USB da mesa, as vias dos [microfones do evento](origem-microfone-mesa.md#origens-do-momento). Via sem pessoa não é transcrita.
2. O detector de voz separa os trechos de fala de cada via, sem misturar vias, e a transcrição ocorre neste computador.
3. A palavra é procurada no início do trecho transcrito, sem diferenciar acento, caixa ou pontuação. Palavra parecida não vale.
4. Sem a palavra, áudio e texto são descartados. Não vão ao provedor, ao histórico nem ao log. As exceções são o trecho dentro da espera da regra 6 e a continuação da regra 7. A transcrição não é mostrada, com duas exceções na tela local, sem gravação: o [teste do microfone](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#teste-do-microfone) e, no `voz escutar`, só o pedido na saída legível, conforme a [escuta na CLI](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#escuta-na-cli).
5. Com a palavra, só o que vem depois dela segue para o [laço do harness](../../harness-interpretacao.md#voz-e-texto-no-mesmo-loop), com a pessoa da origem como ator. A palavra ouvida não concede permissão, e a ACL é conferida como sempre.
6. A palavra sozinha não gera comando e deixa aquela via à espera do pedido. Se a próxima fala transcrita da mesma via começar em até 5 s depois do fim da fala da palavra, o texto inteiro dela é o pedido, sem repetir a palavra.
7. O pedido dito com pausas é montado neste computador e vai ao intérprete uma única vez, inteiro. Depois da parte que abre o pedido (regra 5 ou 6), cada fala da mesma via que começar em até 1,5 s depois do fim da anterior é acrescentada a ele.

**Decisão de 25/12/2026 (usuário):** à pergunta “Aceitar uma pausa curta entre “mesa de som” e o pedido?”, a resposta foi “Sim, até 5 segundos”.

**Decisão de 25/12/2026 (usuário):** à pergunta “Crio um modo de teste que mostra na tela o que o programa entendeu da sua fala?”, a resposta foi “Pode criar”, sabendo que o modo só roda quando ligado, não grava nada e não chama o Jev. Esta decisão tratava só do comando `voz testar`.

**Decisão de 25/12/2026 (usuário):** à pergunta “Mostro também no voz escutar o pedido que foi entendido?”, a resposta foi “Pode mostrar”, sabendo que só apareceria a parte depois da palavra de aviso, na tela dele, sem gravar. O texto não entra no histórico, no registro operacional, em arquivo, em log nem no `--json`. Fala sem a palavra, trecho descartado e pedido descartado continuam sem texto.

**Decisão de 25/12/2026 (usuário):** depois de um uso em que só a primeira parte de um pedido dito com pausas foi enviada, o usuário propôs: “creio que podemos esperar mais um pouco depois de cada fala, ou vamos enviando para o jev o texto com cada parte a mais?”.

Desenho técnico adotado para essa decisão: cada parte é transcrita localmente e o Jev recebe o texto completo uma só vez. Enviar parte a parte poderia executar um pedido incompleto e multiplicaria o custo. O detector não muda e continua fechando o trecho em 700 ms de silêncio, de modo que a palavra dita logo depois de outra conversa continua no início do trecho.

Sobre a continuação da regra 7:

- A pausa é medida no áudio da via, do fim da fala da última parte ao começo da seguinte. O prazo de 1,5 s é constante do domínio, o tempo de transcrição não conta e cada parte recomeça o prazo.
- As partes são unidas por um espaço, sem a pontuação final (`. , ; : ! ? …`) da parte anterior.
- O pedido fecha quando o áudio da via passa do prazo sem fala em andamento nem trecho por transcrever começados dentro dele.
- Parte que comece com a palavra de aviso não é continuação: o pedido anterior fecha e é enviado, e ela segue a regra normal.
- Pedido incompleto por falha não é enviado. Se uma parte falhar na transcrição ou não couber na fila, o pedido inteiro é descartado e contado em `pedido_incompleto`. O mesmo vale para a primeira parte, dita depois da palavra sozinha: a falha dela encerra a espera, e a fala seguinte não é tomada como o pedido. Som curto e trecho sem fala são ignorados, sem prolongar o prazo.
- **Decisão de 26/12/2026.** A duração total do pedido é livre. O detector entrega blocos locais de até 15 s com `parcial: true` para as partes intermediárias de uma fala contínua. O residente reúne os blocos antes de reconhecer a palavra de aviso. Nenhum bloco isolado dispara um comando. Perder um bloco ou mudar a origem invalida a fala inteira, inclusive o restante.
- No modo automático, as pausas de 5 s e 1,5 s separam falas como antes. No modo explícito, a palavra abre o pedido mesmo quando dita sozinha. A via aguarda quantas pausas forem necessárias até a expressão final, retirada antes do envio. Uma nova palavra de aviso substitui a montagem incompleta. A perda de parte, troca de origem, queda ou cancelamento descartam a montagem.
- A expressão de fim é configurável na mesma revisão da palavra de aviso, com padrão “fim do pedido”. Ambas aceitam de uma a cinco palavras. Comparam-se ignorando caixa, acentos e pontuação. A igualdade entre elas é recusada. O fim só vale no final do pedido, inclusive sozinho, e suas palavras podem atravessar pausas da mesma via. O documento antigo sem `fim` usa o padrão. Alterar só o início preserva o fim, e alterar só o fim preserva o início.
- Troca de vínculo, pessoa, evento, palavra ou conexão entre as partes cancela o pedido (`invalidado`). Queda da via e encerramento o descartam sem enviar.

Sobre a espera da regra 6:

- A pausa é medida no áudio da via, do fim da fala da palavra ao começo da fala seguinte. Os 700 ms de silêncio que fecham o trecho fazem parte dela, e o tempo de transcrição não conta. O prazo de 5 s é constante do domínio.
- Vale para um único trecho. Se ele começar com a palavra, vale a regra normal, e a palavra sozinha recomeça a espera.
- Não passa para outra via nem para outra pessoa. Troca de vínculo, pessoa, evento, palavra ou conexão entre os dois trechos a cancela, pela mesma conferência de origem usada no pedido.
- Trecho curto ou sem fala transcrita não consome nem prolonga a espera. Queda da via e encerramento a descartam.
- Fala que começa depois do prazo segue a regra normal. A palavra que ficou sem pedido é contada como `palavra_sem_pedido`.

A palavra é um texto de uma a cinco palavras; quanto mais curta ou comum, maior o risco de disparo em conversa. Fica com a configuração da instalação, ao lado do limite de horas do [calendário](../eventos/calendario.md), e muda pela CLI e pelo terminal por quem administra a instalação. Os caminhos e limites ficam na [configuração do serviço de voz](configuracao-servico-voz.md). As operações são `instalacao_palavra_aviso_consultar` e `instalacao_palavra_aviso_definir` (`palavra`, `fim`, `revisao`), na CLI e no terminal; a alteração por voz ainda não existe. As expressões são gravadas no documento JSON de cadastros; sem gravação, valem os padrões, e a consulta não reescreve o arquivo. O SQLite experimental não tem o campo.

O detector separa os trechos pelo nível do sinal: o limiar padrão é −45 dBFS e pode ser ajustado na [escuta local](../../aplicacao/casos/voz/escutar-palavra-de-aviso.md#escuta-na-cli). A fala é encerrada por 700 ms de silêncio, com no mínimo 200 ms. O intervalo de 15 s é de processamento local. Música e ruído acima do limiar contam como fala. Esses valores não foram medidos no local.

Está em aberto na PU-50 se a palavra pode aparecer no meio da frase. A capacidade do computador para transcrever todos os microfones ao mesmo tempo ainda não foi medida: a fila é limitada e, quando configurada uma espera máxima, o trecho que a excede é descartado com registro da contagem, sem o conteúdo. A interpretação também mantém limites de tamanho, descritos no [harness](../../harness-interpretacao.md#loop-de-interpretação-com-jev). O [roteiro T9](../../../avaliacoes.md#t9--palavra-de-aviso) mede os disparos falsos.

## Histórico da decisão

O contrato proposto anteriormente continha `equipamento`, `usoEquipamento`, `mesa`, `viaCaptura` e `canalCaptura` diretamente na origem genérica. Em 27/11/2026, a origem foi refinada para interface comum; `usoEquipamento` e `canalCaptura` passaram ao contrato específico. Equipamento é obtido do uso; mesa e caminho devem ser verificados pelo mapeamento de captura e roteamento; `viaCaptura` deixa de ser campo independente para evitar duplicar `canalCaptura`. Não há migração executada nem equivalência presumida com tabelas existentes. O ID `modelo.origem_captura_voz` permanece para o mesmo conceito de origem configurada, agora com fronteira de interface explicitada.

## Ciclo de vida comum

Decisão proposta: reter configuração e vínculos explícitos entre sessões; mecanismo e esquema de persistência não estão implementados. Estado operacional observado permanece separado do cadastro, não recebe valor padrão e deve ser redescoberto/sincronizado após reinício ou reconexão. Ausência de observação permanece desconhecida; isso não define por si só retenção de consentimento, autoria ou habilitação.

## Métodos de domínio

Nenhum método próprio foi definido. A identificação e a autorização do solicitante, a captura e o despacho são responsabilidades externas; contratos executáveis e métodos comuns exigem definição posterior.
