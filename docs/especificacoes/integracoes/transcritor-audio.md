---
nome: "Porta de transcrição de áudio"
resumo: "Contrato proposto para transcrição independente de tecnologia e fornecedor."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["capturador-audio.md", "adapters/whisper.md", "../dominio/voz/origem-voz.md", "../harness-interpretacao.md"]
---
## Situação atual

- Estado: porta proposta, sem contrato executável nem implementação independente comprovada.
- Integração: recebe áudio da captura e devolve texto à aplicação; o harness recebe a transcrição conforme seu próprio contrato.
- Validação: análise documental e inspeção do worker existente; não comprova captura multicanal, qualidade de reconhecimento ou funcionamento da porta futura.

### Verificação estrutural mínima local

- Estado: validação pura limitada aos campos mínimos verificáveis da solicitação, sem implementar a porta de transcrição.
- Integração: recebe um objeto local e não captura, lê, converte ou transmite áudio.
- Validação: `node:test` exercita presença de `solicitacao` não vazia e do campo obrigatório `audio`; o formato e limites do áudio permanecem sem validação porque não estão definidos.

Essa verificação rejeita solicitação que não seja objeto, identificador ausente, não textual ou vazio, e campo `audio` ausente ou nulo. Aceitar a estrutura mínima não significa que o áudio tenha formato, duração, canais, origem ou tamanho válido, nem que a solicitação possa ser enviada a um adapter. Não se valida `origem`, pois sua obrigatoriedade depende de se tratar de comando e o contrato executável dessa distinção está pendente.

# Transcritor de áudio

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "integracao.transcritor_audio",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/transcritor-audio.md",
  "campos": [
    {"nome": "solicitacao", "tipo": "identificador opaco", "restricoes": "obrigatorio; correlaciona resultado e cancelamento; formato e unicidade pendentes"},
    {"nome": "audio", "tipo": "audio delimitado", "restricoes": "obrigatorio; dados, formato, taxa, canais e limites devem ser explicitados; transporte e representacao executaveis pendentes"},
    {"nome": "origem", "tipo": "referencia opaca", "restricoes": "obrigatoria para comandos; pertence ao contexto confiavel da aplicacao e nao comprova identidade"},
    {"nome": "idioma", "tipo": "texto ou ausente", "restricoes": "opcional; definido pela aplicacao ou deteccao quando suportada; valores e padrao pendentes"},
    {"nome": "contexto", "tipo": "lista de termos ou ausente", "restricoes": "opcional; somente dados autorizados; suporte, limites e formato dependem do adapter"},
    {"nome": "resultado", "tipo": "resultado de transcricao", "restricoes": "correlacionado ao pedido; texto reconhecido ou ausencia de fala, erro ou cancelamento; variantes e esquema executaveis pendentes"}
  ],
  "operacoes": [
    {"nome": "transcrever", "estado": "proposto_incompleto", "entrada": "solicitacao e audio delimitado", "saida": "resultado correlacionado", "regras": "nao interpreta comandos nem concede acesso; limites, formatos e prazo devem ser informados antes da execucao"},
    {"nome": "cancelar", "estado": "proposto_incompleto", "entrada": "identificador da solicitacao", "saida": "estado de cancelamento", "regras": "impede uso de resultado tardio; interrupcao efetiva do processamento e garantias dependem da implementacao"}
  ],
  "limitacoes": "Assinaturas, formatos, limites, sincronizacao, concorrencia, tempo limite, erros, resultados parciais e politica de contexto ainda nao foram definidos ou testados."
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
