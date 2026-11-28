---
nome: "Porta de transcrição de áudio"
resumo: "Contrato proposto para transcrição independente de tecnologia e fornecedor."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["capturador-audio.md", "adapters/whisper.md", "../dominio/voz/origem-voz.md", "../harness-interpretacao.md"]
---
## Situação atual

- Estado: há uma porta experimental com motor injetado, consentimento literal e cancelamento por `AbortSignal`; não implementa captura nem adapter de fornecedor.
- Integração: recebe um payload de áudio opaco e entrega somente texto reconhecido ou estados neutros; não interpreta comandos, concede acesso nem chama serviços externos.
- Validação: testes fake cobrem consentimento, validação mínima, falhas, cancelamento anterior e resposta tardia. Não comprovam formato de áudio, reconhecimento, cancelamento físico do motor ou qualidade de transcrição.

### Verificação estrutural mínima local

- Estado: validação pura limitada aos campos mínimos verificáveis da solicitação, sem implementar a porta de transcrição.
- Integração: recebe um objeto local e não captura, lê, converte ou transmite áudio.
- Validação: `node:test` exercita presença de `solicitacao` não vazia e do campo obrigatório `audio`; o formato e limites do áudio permanecem sem validação porque não estão definidos.

Essa verificação rejeita solicitação que não seja objeto, identificador ausente, não textual ou vazio, e campo `audio` ausente ou nulo. Aceitar a estrutura mínima não significa que o áudio tenha formato, duração, canais, origem ou tamanho válido, nem que a solicitação possa ser enviada a um adapter. Não se valida `origem`, pois sua obrigatoriedade depende de se tratar de comando e o contrato executável dessa distinção está pendente.

### Porta experimental com motor injetado

`criarTranscritorLocal({ motor })` aceita uma única função assíncrona injetada, sem resolver modelo, abrir arquivo, capturar áudio, acessar rede ou selecionar fornecedor. `transcrever({ solicitacao, audio, consentimento, signal })` exige objeto de entrada plano, propriedades próprias de dados para `solicitacao`, `audio` e `consentimento`, identificador textual não vazio, payload `audio` presente e não nulo, e `consentimento === true`. A porta captura esses valores uma vez antes de qualquer espera; accessors/getters nos campos necessários são inválidos e nunca são invocados. O booleano representa somente a autorização explícita fornecida pelo chamador para esta chamada; não é persistido nem prova consentimento de terceiros. Recusa ou entrada inválida não invoca o motor.

O payload de áudio é opaco para a porta: não há formato, duração, canal, taxa, codificação ou limite definidos. O motor fake/injetado recebe `{ solicitacao, audio, signal }` e deve resolver para `{ estado: "transcrito", texto: string não vazia }` ou `{ estado: "sem_fala" }`. O resultado deve ser objeto plano com propriedades próprias de dados exatamente no formato da variante; accessors/getters e chaves extras são falha sem leitura dos getters. Outros retornos resultam em `falha`; exceções do motor também resultam em `falha`, sem propagar texto arbitrário como sucesso. A saída válida preserva o identificador capturado da solicitação. `sem_fala`, erro, recusa e cancelamento são estados diferentes.

O sinal é opcional; quando presente deve seguir a interface `AbortSignal`. Sinal já cancelado impede invocar o motor. Se cancelar enquanto o motor trabalha, a porta passa o sinal ao motor e encerra imediatamente sua própria espera com `cancelado`, descarta qualquer resposta ou rejeição tardia e remove o listener de aborto; ela não garante que o motor interrompa o processamento. Sem cancelamento, a saída do motor é validada antes da publicação. Nenhuma concorrência, timeout ou resultado parcial é oferecido.

Este contrato é restrito ao invólucro e ao motor injetado. A validação não prova que áudio seja válido, que texto seja correto, que origem/evento permaneça associado, nem que o chamador tenha obtido consentimento de forma válida. Um fluxo que use transcrição como comando ainda deve fornecer e verificar origem confiável e autorização no executor. Testes usam funções fake e não instalam modelo, capturam áudio ou fazem chamadas externas.

# Transcritor de áudio

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "integracao.transcritor_audio",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/transcritor-audio.md",
  "campos": [
    {"nome": "solicitacao", "tipo": "texto", "restricoes": "obrigatorio e nao vazio na porta experimental; correlaciona resultado e cancelamento; unicidade pendente"},
    {"nome": "audio", "tipo": "payload opaco", "restricoes": "obrigatorio e nao nulo; formato, taxa, canais, duracao, limites, transporte e representacao pendentes; a porta nao interpreta"},
    {"nome": "origem", "tipo": "referencia opaca", "restricoes": "obrigatoria para comandos; pertence ao contexto confiavel da aplicacao e nao comprova identidade"},
    {"nome": "consentimento", "tipo": "booleano", "restricoes": "na porta experimental deve ser literalmente true; declara somente a decisao do chamador para a chamada, sem provar sua validade ou persistir evidencia"},
    {"nome": "signal", "tipo": "AbortSignal ou ausente", "restricoes": "opcional; se cancelado antes do motor, nao invoca; se cancelado durante, descarta resultado tardio; interrupcao do motor nao garantida"},
    {"nome": "idioma", "tipo": "texto ou ausente", "restricoes": "opcional; definido pela aplicacao ou deteccao quando suportada; valores e padrao pendentes"},
    {"nome": "contexto", "tipo": "lista de termos ou ausente", "restricoes": "opcional; somente dados autorizados; suporte, limites e formato dependem do adapter"},
    {"nome": "resultado", "tipo": "variante fechada", "restricoes": "porta experimental retorna transcrito com texto nao vazio, sem_fala, entrada_invalida, recusado, falha ou cancelado; resultado inclui solicitacao quando identificavel"}
  ],
  "operacoes": [
    {"nome": "transcrever", "estado": "proposto_incompleto", "entrada": "solicitacao, payload de audio opaco, consentimento literal e sinal opcional", "saida": "variante neutra correlacionada", "regras": "motor assíncrono injetado; sem captura, seleção de modelo, transporte ou interpretação de comando; só publica formatos de resultado explicitamente reconhecidos"},
    {"nome": "cancelar", "estado": "proposto_incompleto", "entrada": "AbortSignal opcional na chamada", "saida": "estado cancelado se o sinal estiver ativo antes da publicação", "regras": "o motor recebe o sinal; resposta após cancelamento é descartada, mas a interrupção física do processamento não é garantida"}
  ],
  "limitacoes": "Contrato executável é somente o invólucro do motor injetado. Formato/limites de áudio, origem/evento, timeout, sincronização, concorrência, streaming, configuração de contexto, qualidade e cancelamento efetivo não foram definidos nem validados. Testes usam fakes."
}
```

Uma solicitação representa um trecho delimitado; transcrição ao vivo e resultados parciais exigem contrato adicional, sem presumir suporte universal. O áudio entregue deve ter associação verificável à origem e ao evento durante o processamento; mudança ou revogação invalida resultados pendentes. A aplicação revalida identidade, autorização e confirmação antes de qualquer ação. Uma transcrição vazia não é comando nem prova ausência de fala; erro, cancelamento e resultado vazio não são intercambiáveis.

Os adapters devem declarar processamento local ou remoto, envio de dados, formatos e limites conhecidos. O áudio e o texto são sensíveis: não registrar ou reter automaticamente por diagnóstico; qualquer retenção futura exige política própria. Texto, idioma detectado e métricas são observações sujeitas a erro; confiança do modelo não constitui autorização nem garantia de correção.

Antes de implementar: definir representação do áudio, relação com captura multicanal, formatos de resultado e erro, ciclo de vida, limites, concorrência, cancelamento, contexto permitido e critérios de aceitação com exemplos reais e simulados. O [adapter Whisper](adapters/whisper.md) é uma implementação candidata dessa porta, não uma dependência obrigatória.

## Avaliação futura de transcritores locais

A preferência é por uma solução **local, sem cobrança por uso**, que permita uso comercial conforme a licença aplicável. Processamento local evita dependência de rede durante a transcrição, mas não garante menor latência: modelo, computador, carregamento e captura devem ser medidos. Ausência de cobrança por API não elimina custo de hardware ou energia. Download e instalação podem requerer rede e execução explícita.

Comparar inicialmente o `faster-whisper` já utilizado, com modelos `base` e outros tamanhos viáveis, e o **Parakeet TDT v3** como candidato independente. Identificar versão exata, pesos, biblioteca e backend; verificar separadamente licenças, condições de distribuição e uso comercial de cada componente. Português suportado não comprova qualidade em português brasileiro, compatibilidade com o computador ou adequação ao projeto. Nenhuma opção foi selecionada ou validada por esta comparação proposta.

Procedimento proposto, antes de escolher um adapter:

1. Fixar computador, sistema operacional, CPU/GPU, memória, versões, modelo e configurações; documentar disponibilidade offline após instalação e todas as permissões de uso e distribuição. Excluir candidatos que não atendam à operação local, custo e licenças pretendidos; registrar motivo.
2. Utilizar os mesmos áudios de referência, com transcrição correta revisada e autorização para uso: fala em português brasileiro, diferentes pessoas e condições, comandos curtos e múltiplos, nomes, números, negações, silêncio, ruído, música e reverberação. Separar dados de ajuste e avaliação; voz sintética pode complementar, mas não substituir pessoas e condições reais. Definir consentimento, armazenamento e descarte antes de coletar áudio.
3. Medir separadamente tempo de carga a frio, transcrição com modelo carregado, tempo do fim da fala ao texto final e, quando captura estiver disponível, latência completa. Registrar mediana, p95, número de amostras, falhas, CPU/GPU e memória; mesmas condições de entrada e recursos para todos, descrevendo diferenças inevitáveis.
4. Contar erros de palavras e, principalmente, erros que alterem intenção: direção aumentar/diminuir, negação, alvo, números, valores e comandos omitidos ou inventados. Avaliar silêncio e ruído por possíveis textos indevidos; comparar transcrição com referência, sem atribuir ao transcritor a decisão da LLM. Registrar também resultados incompletos ou ambíguos.
5. Comparar qualidade, latência, uso de recursos, licenças e facilidade de manutenção; definir antecipadamente amostragem e limites aceitáveis para o ambiente. Caso nenhum atenda aos critérios, registrar o bloqueio e não declarar vencedor. Resultados são evidência apenas para as condições testadas, não garantia de segurança.

Esses testes não autorizam enviar comandos à mesa, gravar pessoas sem consentimento ou executar chamadas pagas. A autorização de ações permanece no executor e na ACL. Os testes ainda não foram realizados; as evidências sintéticas anteriores do plano não equivalem a esta comparação.
