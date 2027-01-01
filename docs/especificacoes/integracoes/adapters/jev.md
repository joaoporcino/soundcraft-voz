---
nome: "Adapter Jev"
resumo: "Fronteira, entradas, respostas e evolução proposta do adapter Jev para o harness de interpretação."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["README.md", "../../harness-interpretacao.md", "../../../historico/sistema-anterior/especificacoes/integracao-jev.md", "../../../historico/jev/matriz.md", "../../aplicacao/executor-operacoes.md", "https://docs.typesafe.ai/introduction/quickstart.md", "https://docs.typesafe.ai/primitives/choice.md", "https://docs.typesafe.ai/concepts/state.md"]
---
## Situação atual

- Entregas: VOZ-LOOP-HARNESS, VOZ-CADASTROS, JEV-TRANSPORTE, JEV-CHOICE-ACOES, LLM-PROVEDOR-REAL, VOZ-PALAVRA-DE-AVISO

### Transporte Jev injetado (28/11/2026)

O módulo `src/integracoes/adapters/jev-transporte.js` expõe `criarTransporteJev({ fetchImpl, endpoint, obterCredencial, model, maxBytes })`, que retorna uma função assíncrona. Cada chamada recebe `{ state, questions, expectativas }` e, separadamente, `{ signal }`, compatível com a porta comum. `fetchImpl` é obrigatório e deve ser função; `endpoint` é obrigatório e deve ser URL HTTPS absoluta sem usuário, senha ou fragmento; `obterCredencial` é callback obrigatório chamado por requisição e deve retornar texto não vazio; `model` é texto não vazio explicitamente configurado; `maxBytes` é inteiro positivo que limita em UTF-8 tanto o JSON enviado quanto a resposta lida. `signal`, quando informado, é encaminhado ao fetch; se cancelado antes ou durante a obtenção da credencial, não chama fetch; o sinal também interrompe a leitura do corpo quando possível.

`state` deve ser valor JSON seguro e `questions` objeto não vazio; ambos vêm do chamador e são enviados sem construção ou modificação semântica pelo transporte. `expectativas` usa a forma do validador local: lista não vazia de `{ id, opcoes }` para Choice ou `{ id, tipo: "noul" }` para Noul, com IDs distintos não vazios. Cada pergunta Choice tem critérios textuais não vazios que correspondem exatamente às opções esperadas, com até 255 opções; cada pergunta Noul tem `type: "noul"` e `instructions` não vazia; inconsistência é recusada antes de obter credencial ou chamar fetch. O transporte envia um único `POST` com `redirect: "error"`, `Content-Type: application/json`, `Authorization: Bearer <credencial>` e JSON `{ model, state, questions }`; credencial nunca é incluída no corpo. Não há retry.

Quando a tabela local de trechos da transcrição exceder uma pergunta, a mesma rodada pode dividi-la em perguntas Choice independentes no mesmo envio, cada uma com no máximo 253 trechos e opções distintas para “fora desta página” e “ambíguo”. Cada página pergunta pelo mesmo parâmetro e pela mesma posição do plano. O Noul do parâmetro continua perguntando se o valor foi informado no pedido integral. Uma resposta ambígua em qualquer página resulta em dúvida, mesmo que outra escolha um trecho. Com Noul positivo, somente uma página pode escolher um candidato; se nenhuma ou mais de uma escolher, ou se uma resposta for inválida, o resultado é dúvida ou falha sem proposta. Com Noul negativo, todas devem escolher “fora” e o parâmetro só pode ser omitido se for opcional. O resultado é copiado da tabela local e o preflight confere o trecho contra a transcrição integral, sem confiar na resposta textual do modelo. A paginação não elimina o limite de bytes por chamada nem comprova que o modelo entendeu o pedido; se o corpo não couber, o pedido é recusado sem truncamento.

Somente HTTP 2xx com corpo JSON válido cuja propriedade `answers` passa `validarRespostaJevChoice({ perguntas: expectativas, resposta })` produz a resposta. O corpo exige `response.body` como WHATWG `ReadableStream` e é consumido incrementalmente por `getReader()`. `maxBytes` limita bytes efetivamente recebidos (soma de `Uint8Array.byteLength`), antes da decodificação; chunks que ultrapassam o limite são rejeitados sem acumular o corpo inteiro. A decodificação usa UTF-8 fatal, inclusive quando uma sequência multibyte atravessa chunks. Não há fallback para `response.text()` se o stream estiver ausente ou inválido. Entrada inválida, credencial vazia, serialização ou tamanho inválidos, falha de rede/leitura, redirect, status não 2xx, cancelamento, UTF-8 inválido, JSON malformado ou Choice incompatível lançam `Error("jev_transport_error")` sem incorporar corpo, cabeçalhos, URL ou segredo. Ao falhar, exceder o limite ou detectar cancelamento, tenta cancelar o reader em melhor esforço sem aguardar indefinidamente `cancel()`, e libera o lock quando possível. O limite da requisição continua contando UTF-8 serializado antes do envio. A função retorna o JSON recebido com `answers` estruturalmente verificado; outros campos não são validados. Não mapeia choices para propostas nem operações. A injeção de fetch viabiliza testes simulados sem rede.

A contagem limita os bytes processados pela aplicação, mas o runtime pode entregar um chunk individual já alocado acima do limite; não há garantia de teto rígido de memória para o transporte ou descompressão. Em HTTP não bem-sucedido, tenta-se cancelar o corpo sem aguardar. Cancelamento do reader ou transporte não comprova interrupção do processamento remoto nem ausência de cobrança.

### Validação estrutural local de respostas Choice

- Estado: contrato restrito para função pura; não traduz escolhas em ações e não realiza chamadas HTTP.
- Integração: recebe expectativas locais explícitas de IDs de perguntas e opções, além da resposta; não seleciona Jev, verifica consentimento, autoriza ou executa.
- Validação: testes automatizados locais para correspondência exata de IDs, tipo `choice`, opção permitida, números finitos e entradas com getters.

A entrada é um objeto com `perguntas`, lista não vazia de objetos `{ id, opcoes }`, e `resposta`, objeto com `answers`. Cada ID esperado é texto não vazio e único; cada lista `opcoes` é não vazia, composta por textos não vazios e sem duplicatas. A função exige que as chaves próprias de `answers` correspondam exatamente aos IDs esperados. A expectativa `{ id, tipo: "noul" }` não aceita `opcoes` e exige resposta `type: "noul"` com `noul` finito entre 0 e 1, a probabilidade de sim. Para cada resposta Choice, exige `type: "choice"` e `choice` membro da lista de opções correspondente. `confidence`, se presente, deve ser número finito entre 0 e 1, inclusive. `probabilities`, se presente, deve ser objeto não-array cujos valores sejam números finitos entre 0 e 1, inclusive. Não se exige confiança ou probabilidades, não se impõe soma, consistência entre escolha e maior probabilidade, limiar ou uso desses valores.

Entradas malformadas, propriedades acessadas por getter, ou exceção durante a inspeção são recusadas sem propagar a exceção. O resultado é `{ valido, erros }`; nenhuma entrada é modificada. Validade estrutural não prova interpretação, completude semântica, confiança calibrada, consentimento, autorização ou elegibilidade para execução. Não cria proposta `harness.v1` e não remove o bloqueio da tradução `Choice` para lote.

# Adapter Jev

**Decisão posterior para o modelo futuro:** não há confirmação adicional da proposta pelo usuário. Interpretação completa e validada segue ao executor, que aplica ACL e regras; saída ambígua, incompleta ou inválida não executa. Perguntas de esclarecimento ao usuário ficam para evolução futura. As referências abaixo à aprovação da proposta como requisito do modelo futuro são históricas; o fluxo existente permanece como foi implementado e documentado.

## Responsabilidade e fronteira

Na evolução proposta, o adapter traduzirá uma solicitação do harness para a API System One da TypeSafe e converterá respostas verificadas para o contrato comum de interpretação. Ele não é entidade de domínio, não acessa a mesa ou banco diretamente, não executa comandos, não concede autorização e não escolhe outro provedor. O harness seleciona explicitamente o provedor, prepara contexto e solicita interpretação; o executor autorizado e os casos de uso validam e decidem sobre efeitos. Transcrição não comprova identidade; a saída do modelo é uma proposta, nunca código ou comando de shell.

A [API oficial](https://docs.typesafe.ai/introduction/quickstart.md) recebe `model`, `state` e `questions` e retorna respostas identificadas por pergunta. O [estado](https://docs.typesafe.ai/concepts/state.md) pode ser texto, objeto ou lista JSON; cada pergunta é avaliada independentemente sobre o mesmo estado. Uma [pergunta Choice](https://docs.typesafe.ai/primitives/choice.md) escolhe **uma** opção entre as fornecidas e devolve escolha, probabilidades e confiança. Várias perguntas em uma chamada não comprovam por si só ordem de ações ou associação entre parâmetros. Áudio não é entrada nativa nesse contrato: o sistema envia texto após transcrição e consentimento aplicável.

### Escolha de comando no piloto

O adapter recebe a frase, as instruções e os critérios das opções do [piloto](../../aplicacao/piloto-voz-retorno.md#catálogo-da-pessoa-e-escolha-pelo-jev). Monta o `state` com a frase em `pedido` e a pergunta Choice `comando` com os IDs do catálogo. Após o transporte validar a resposta contra as opções enviadas, devolve somente o ID escolhido à aplicação.

## Implementação do sistema anterior

O código ativo do comando de uma ação segue o [contrato do ajuste de retorno por texto](../../aplicacao/retorno-texto-acl.md). A tabela abaixo descreve o sistema anterior.

| Item | Comportamento observado no código |
| --- | --- |
| Seleção | `src/service-llm.js` registra `jev` junto aos demais provedores; nenhuma seleção automática decorre deste documento. |
| Construção | `createJevProvider` em `src/jev-provider.js` recebe `enabled`, `model`, `fetchImpl`, `env` e `timeoutMs`; padrão de timeout 10.000 ms, aceito de 1 a 60.000 ms; modelo segue validação local. |
| Credencial | A chave `TYPESAFE_API_KEY` é lida do ambiente; não faz parte do contexto nem deve ser registrada em logs ou documentos. |
| Interpretação singular | `interpret({ text, consent })` exige habilitação, consentimento `true` e texto não vazio de até 2.000 caracteres; parser local reconhece formas restritas e cria candidato antes da chamada. O Choice deve coincidir com o candidato e ter confiança mínima local de 0,8; caso contrário retorna esclarecimento. |
| Lote de mesa | `interpretBatch({ text, consent })` usa parser local para segmentar e extrair candidatos; envia texto e perguntas por trecho. Valida respostas e devolve candidatos locais apenas se coincidirem. |
| Lote misto | `interpretMixedBatch({ projection, consent })` usa `src/jev-mixed-batch.js`: 2 a 4 itens canônicos já extraídos localmente, uma chamada e uma pergunta por item. O estado é uma frase fixa; intenções e valores de mixer aparecem nas instruções, mas nomes e atributos de cadastro não são enviados. Não verifica independentemente o sentido da transcrição original. |
| Transporte | `POST https://api.typesafe.ai/v1/systemone`, JSON e autenticação Bearer; `fetchImpl` permite transporte simulado. Falhas durante chamada são normalizadas para `jev_unavailable`; erro de entrada ou chave pode ocorrer antes dela. |
| Resultado | O fluxo singular retorna proposta local ou esclarecimento; lote de mesa retorna candidatos locais; lote misto retorna itens projetados com confiança. O adapter atual não retorna uma lista livre gerada pelo Jev. |

As famílias, limitações e evidências específicas são as da [matriz histórica](../../../historico/jev/matriz.md). O limiar 0,8 pertence ao código anterior. Limiares de confiança do loop exigem avaliação própria.

## Contrato estruturado do adapter — proposto

Este contrato descreve fronteira e dependências, não classe de domínio nem persistência. Os campos comuns são definidos no [harness](../../harness-interpretacao.md); o bloco não os duplica e não autoriza execução.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.adapter_jev_interpretacao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/adapters/jev.md",
  "campos": [
    {
      "nome": "configuracao",
      "tipo": "objeto",
      "restricoes": "obrigatorio; configuracao local, nao integra state enviado ao fornecedor",
      "campos": [
        {
          "nome": "modelo",
          "tipo": "texto",
          "restricoes": "obrigatorio; modelo selecionado explicitamente; verificar disponibilidade e versao efetiva, aliases podem mudar"
        },
        {
          "nome": "endpoint",
          "tipo": "texto",
          "restricoes": "obrigatorio; HTTPS aprovado pela aplicacao; padrao documentado na tabela de transporte; sem redirecionamento de credenciais"
        },
        {
          "nome": "credencial",
          "tipo": "referencia secreta",
          "restricoes": "obrigatoria; obtida do provedor de segredos ou ambiente; nao incluir em resultados, logs ou state"
        },
        {
          "nome": "prazo_ms",
          "tipo": "inteiro",
          "restricoes": "obrigatorio; positivo e definido pela politica local; nao inferir prazo universal"
        },
        {
          "nome": "estrategia",
          "tipo": "texto",
          "restricoes": "obrigatorio; identificador e versao da estrategia aprovada para o tipo de proposta"
        },
        {
          "nome": "limites",
          "tipo": "objeto",
          "restricoes": "obrigatorio; limites configurados por politica e modelo, inclusive tamanho, posicoes, opcoes e gasto; desconhecido nao implica ilimitado"
        }
      ]
    },
    {
      "nome": "solicitacao",
      "tipo": "objeto",
      "restricoes": "obrigatorio; recebe contratos do harness e cancelamento local, sem alterar os contratos de origem",
      "campos": [
        {
          "nome": "pedido",
          "tipo": "modelo.harness_pedido",
          "restricoes": "obrigatorio; ids e consentimento local correspondentes"
        },
        {
          "nome": "contexto",
          "tipo": "modelo.harness_contexto",
          "restricoes": "obrigatorio; retrato autorizado para o pedido"
        },
        {
          "nome": "catalogo",
          "tipo": "modelo.harness_catalogo",
          "restricoes": "obrigatorio; projecao de operacoes disponiveis no escopo"
        },
        {
          "nome": "capacidades",
          "tipo": "modelo.harness_capacidades_adapter",
          "restricoes": "obrigatorio; declaracao local sobre este adapter e versao"
        },
        {
          "nome": "cancelamento",
          "tipo": "sinal local",
          "restricoes": "obrigatorio; mecanismo local cancelavel, fora do state"
        }
      ]
    },
    {
      "nome": "projecao",
      "tipo": "objeto",
      "restricoes": "interna e efemera; pedido, contexto e catalogo autorizados em state, conforme politica; sem credenciais ou ACL integral"
    },
    {
      "nome": "opcoes",
      "tipo": "tabela local",
      "restricoes": "interna e efemera; mapeia (id_pergunta,chave_opcao) a uma acao completa do catalogo e parametros tipados verificaveis ou marcador de incerteza; nao deriva IDs da resposta; nao e autorizacao"
    },
    {
      "nome": "resposta",
      "tipo": "modelo.harness_resultado",
      "restricoes": "obrigatoria na conclusao; ecoa pedido_id, retrato_id e catalogo_versao, ou descarte por cancelamento/troca conforme harness; adapter nao executa efeitos"
    },
    {
      "nome": "metadados",
      "tipo": "objeto",
      "restricoes": "interno sanitizado; registrar versao da estrategia e modelo efetivo e uso somente se disponiveis e permitidos; nunca texto, credencial ou dado pessoal por padrao"
    }
  ],
  "referencias_entidades": [
    "modelo.harness_pedido",
    "modelo.harness_contexto",
    "modelo.harness_catalogo",
    "modelo.harness_capacidades_adapter",
    "modelo.harness_resultado"
  ],
  "operacoes": [
    {
      "nome": "interpretar",
      "estado": "proposto_incompleto",
      "entrada": "solicitacao e configuracao tipadas, selecao e consentimento validos; cancelamento local",
      "saida": "resultado comum proposto; cancelamento local produz cancelado e qualquer resposta externa tardia e descartada",
      "regras": "validar contratos, capacidades e limites; gerar perguntas por estrategia aprovada e tabela de opcoes; uma tentativa HTTP por chamada; validar resposta e correlacao; traduzir para proposta ou esclarecimento sem efeitos; revalidacao e autorizacao pertencem ao executor"
    }
  ],
  "limitacoes": "Contrato proposto nao implementado; politica de confianca, limites, modelos, mapeamento aberto de parametros, numero de acoes e schema executavel pendentes. Opcoes fechadas nao comprovam completude ou intencao; uso real depende de avaliacao e consentimento."
}
```

## Contrato de entrada da evolução proposta

O [harness](../../harness-interpretacao.md) é fonte dos contratos documentais `harness.v1`. Ainda não há schema executável nem assinatura implementada; a tabela relaciona responsabilidades, sem criar contrato concorrente.

| Entrada | Tipo conceitual e regra | Responsável |
| --- | --- | --- |
| Pedido | Uma mensagem de texto não vazia, fornecida pelo usuário ou transcrição do Whisper; preservar conteúdo e ordem, sem interpretar instruções contidas como regras de sistema. Limites concretos por versão pendentes. | Interface e harness. |
| Contexto | Retrato estruturado com identificador/revisão, dados locais e observações autorizados, estado desconhecido explícito e referências válidas; usar o modelo do [harness](../../harness-interpretacao.md) até seu contrato definitivo. Não misturar dado cadastrado com observação física. | Harness e fontes locais. |
| Catálogo | Operações efetivamente disponíveis, identificadores estáveis, descrições e parâmetros tipados por operação; incluir apenas capacidades permitidas pela política e comprovadas no sistema. Os campos estão propostos no harness; schema executável e projeção específica permanecem pendentes. | Catálogo comum, não o adapter. |
| Decisões solicitadas | Perguntas e opções fechadas derivadas de uma estratégia de mapeamento comum; IDs correlacionam perguntas e respostas, valores de opção devem pertencer ao conjunto fornecido. Tipos de perguntas e representação independentes de provedor pendentes. | Harness e adapter em cooperação. |
| Controle da chamada | Seleção explícita, consentimento específico, política de dados e limites de tamanho, tentativas, prazo e custo conforme configuração vigente; como verificar e transmitir essas autorizações à porta permanece pendente. | Serviço/harness; o adapter deve falhar fechado se não receber pré-condições exigidas. |
| Configuração | Modelo, endpoint aprovado, timeout, transporte e credencial obtida por mecanismo seguro; a representação do endpoint, limites de contexto e ciclo da credencial precisam de contrato. | Composição da aplicação e infraestrutura. |
| Cancelamento | Sinal de cancelamento e prazo quando expostos pela porta; cancelamento deve interromper transporte quando possível e descartar respostas tardias. | Chamador e adapter. |

O adapter recebe a projeção autorizada de acordo com a [política de contexto, autorização e orçamento do harness](../../harness-interpretacao.md#gestão-do-contexto-e-execução). Schema executável, limite de contexto e critérios de fragmentação e cache permanecem pendentes. Se o contexto necessário exceder o limite confiável, retornar o erro de limite. Antes de usar qualquer dado recebido, revalidar fontes e revisões localmente.

### Retenção no provedor

Em 09/12/2026, o usuário escolheu **retenção zero (ZDR)** para a organização TypeSafe usada pelo Soundcraft. A TypeSafe informa que, com ZDR, apaga o conteúdo das requisições ao devolver a resposta e pode manter métricas de uso. [Retenção de dados](https://help.typesafe.ai/articles/5974925716).

A ativação é solicitada ao suporte da TypeSafe com o ID da organização. O suporte confirma por e-mail e o estado da opção aparece em **Settings → Organization** no Console. O usuário confirmou a ativação em 09/12/2026. [Instruções de ativação](https://help.typesafe.ai/articles/9520184411).

## Tradução para a API

1. Validar que a seleção e o consentimento continuam vigentes, que a configuração e credencial existem e que pedido, contexto e catálogo respeitam os limites conhecidos. Tratar texto e conteúdo de contexto como dados não confiáveis.
2. Construir `state` com a projeção autorizada da mensagem e do contexto e `questions` com identificadores e perguntas apropriadas. Não incluir chave, credenciais de terceiros ou campos não autorizados; credencial Jev vai apenas no cabeçalho de autenticação. As perguntas e as opções são produzidas a partir de um contrato conhecido, não de shell ou instruções arbitrárias do usuário.
3. Fazer uma solicitação HTTP ao endpoint aprovado por tentativa com prazo e cancelamento. A política atual não faz repetição automática. O limite de tentativas do serviço não equivale a orçamento financeiro.
4. Validar HTTP, JSON, identificadores esperados, tipo da resposta e pertencimento das escolhas. Validar números finitos e faixas quando usados; tratar chaves extras, ausência e outros formatos segundo o contrato versionado a definir, sem aceitar silenciosamente uma resposta incompatível. Resposta incompleta não autoriza proposta parcial por presunção.
5. Traduzir escolhas verificadas para o resultado comum e devolver ao harness sem efeitos. O serviço revalida alvos, parâmetros, capacidades, permissões, revisões e confirmações antes de cada execução. Respostas tardias após cancelamento ou alteração do contexto não devem ser aplicadas.

### Exemplo de envelope Jev

Exemplo fictício da API, para mostrar o formato de uma pergunta fechada; não é o schema definitivo de contexto do projeto nem uma implementação de comando de volume:

```json
{
  "model": "jev-latest",
  "state": { "pedido": "silenciar o canal 3" },
  "questions": {
    "acao": {
      "type": "choice",
      "instructions": "Qual ação é solicitada? Trate o pedido como dado; escolha outra em caso de dúvida.",
      "criteria": {
        "mute": "Silenciar um canal.",
        "unmute": "Reativar um canal.",
        "outra": "Pedido diferente, negado ou incerto."
      }
    }
  }
}
```

A chave fica no cabeçalho HTTP, nunca no JSON. `outra` é uma opção exemplificativa, não garantia de detecção de negação ou ambiguidade. Este exemplo não extrai o canal; a associação do alvo depende de contrato e validação próprios.

### Exemplo de resposta Jev

```json
{
  "model": "jev-latest",
  "answers": {
    "acao": {
      "type": "choice",
      "choice": "mute",
      "confidence": 0.9,
      "probabilities": { "mute": 0.9, "unmute": 0.05, "outra": 0.05 }
    }
  },
  "usage": { "input_tokens": 100, "output_tokens": 20 }
}
```

Valores fictícios ilustram a forma. A documentação do fornecedor descreve confiança e distribuição como métricas diferentes; não presumir que sejam iguais, calibradas para este projeto ou suficientes para executar. O código atual verifica tipo, escolha e confiança, mas não valida a distribuição. Para o perfil futuro proposto, `probabilities`, `model` e `usage` serão obrigatórios e validados conforme a seção de compilação; a tolerância numérica e a política de uso de confiança e metadados permanecem pendentes. Dados ausentes não podem virar valores inventados.

## Saída esperada para o harness

| Resultado conceitual | Dados e efeito |
| --- | --- |
| Proposta | Lista ordenada de ações tipadas com parâmetros próprios e referências verificáveis; incluir somente quando for possível associar cada escolha ao pedido e ao contexto. Os campos comuns e a revisão estão propostos no harness; schema executável e política de confiança permanecem pendentes. |
| Esclarecimento | Informação ausente, alvo ambíguo, negação ou dúvida relevante; não selecionar nome ou ID por aproximação nem executar enquanto houver dado indispensável não resolvido. |
| Falha ou indisponibilidade | Classificação segura de entrada inválida, configuração, timeout, cancelamento, limite, transporte, HTTP ou resposta incompatível; os códigos comuns estão propostos no harness; o mapeamento executável e a possibilidade de distinguir erro de modelo permanecem pendentes. Não devolver decisão inventada. |
| Cancelamento | Nenhuma proposta tardia deve ser aceita; abortar HTTP não comprova que o fornecedor deixou de processar ou cobrar a tentativa. |

Nenhum resultado garante aplicação: o executor verifica autorização e confirmação e os casos de uso validam revisões e efeitos. Ao executar uma fila, especificar parada, resultados parciais e revalidação em contrato comum; banco e mesa não formam transação única.

## Uma frase com várias ações

O [loop do harness](../../harness-interpretacao.md#loop-de-interpretação-com-jev) adota escolha da próxima operação e resolução de argumentos em etapas. Cada item mantém seus parâmetros e posição. A estratégia de perguntas por posição em uma chamada permanece como alternativa de avaliação.

### Tradução do loop para Jev

- **Escolha da operação:** enviar um `Choice` para o pedido original e o plano já montado, com operações do catálogo projetado e as alternativas `fim` e `duvida`. A instrução de `fim` trata do plano que chegou ao Jev. Perguntas na mesma requisição veem o mesmo estado de forma independente. [Estado no Jev](https://docs.typesafe.ai/concepts/state)
- **Argumentos:** a segunda chamada recebe a operação e a posição selecionadas e usa candidatos permitidos para seus parâmetros. Um alvo único usa `Choice`. Para o primeiro recorte, nível absoluto usa `Choice` com os inteiros do domínio daquela operação e alternativas explícitas para valor ausente, incerto ou fora do domínio. O Jev julga se o valor foi pedido explicitamente. O adapter mapeia a escolha para o inteiro correspondente e o executor revalida os limites. [Operação seguida de argumentos no Composio](https://github.com/ComposioHQ/composio/blob/df9e2a079793dc5ecca202bbd139fa67342538c2/python/providers/typesafe/composio_typesafe/decide.py#L472-L597)
- **Vários alvos:** para uma operação que aceite um conjunto, agrupar na mesma requisição um `Noul` por fonte elegível. Cada pergunta verifica se aquela fonte pertence à ação da posição atual. A política avaliada converte as respostas em inclusão, exclusão ou dúvida. Fonte incerta impede fechar a ação. Se cada fonte tiver um valor diferente, representar as intenções como ações distintas. Validar tipo, ID e probabilidade finita entre 0 e 1. [Noul](https://docs.typesafe.ai/primitives/noul) · [Seleção de conjuntos no Pydantic AI](https://pydantic.dev/docs/ai/models/decision/)

Cada requisição respeita a política de contexto e tem uma tentativa de transporte. Ao traduzir respostas, usar exclusivamente as tabelas de referências e valores enviadas naquele passo. Limiares e critérios de desempate precisam de avaliação com os casos do harness antes de uso real. O transporte aceita `Choice` e `Noul`. As perguntas de conjunto ainda não têm código.

### Perguntas das operações genéricas

Para o [loop de voz e texto](../../harness-interpretacao.md#voz-e-texto-no-mesmo-loop) (23/12/2026). Implementadas em `src/integracoes/adapters/jev-interpretacao.js`, com transporte falso nos testes. O `state` é a [projeção pela ACL](../../harness-interpretacao.md#contexto-projetado-pela-acl). Na rodada de argumentos, leva também `operacao` e `posicao`.

| Rodada | Perguntas `Choice` | Opções |
| --- | --- | --- |
| Escolha | `operacao` | IDs do catálogo projetado, `fim`, `duvida`. |
| `ajustar_nivel` | `destino`, `canal`, `direcao`, `quantidade` | Destinos e canais da projeção com `indefinido`. Direção: `aumentar`, `diminuir`, `definir`, `indefinido`. Quantidade: inteiros de 0 a 100, `nao_informada`, `incerta`, `fora_do_dominio`. |
| `definir_mute` | `destino`, `canal`, `estado` | Destinos, canais e `silenciar`, `liberar`, `indefinido`. |
| `desfazer_ajuste` | Nenhuma | A ação não tem parâmetros. |

A tradução é local:

- `aumentar` ou `diminuir` com número gera `variacao` positiva ou negativa. Sem número, usa o passo configurado (PU-28). O modelo não escolhe o passo.
- `definir` com número gera `valor`. Sem número, o resultado é `duvida`.
- `indefinido`, `incerta`, `fora_do_dominio`, variação zero ou par fora de `permitidos` resultam em `duvida`. Uma pergunta não supõe a resposta da outra.
- Cada lista respeita o limite de 255 opções e o tamanho configurado, sem truncar.

`criarAdapterJevInterpretacao({ transportar, passo?, confiancaMinima? })` devolve `montar`, `consultar`, `validar` e `traduzir` para a [porta pela ACL](../../harness-interpretacao.md#porta-de-interpretação-pela-acl). `transportar` é o [transporte](#transporte-jev-injetado-28112026) montado pela composição.

- A pergunta `operacao` usa como critérios as descrições do catálogo projetado. `mesa` não é perguntada.
- Lista acima de 255 opções recusa com `limite`. Operação com parâmetros sem perguntas declaradas recusa com `interpretacao_invalida`.
- `validar` confere a resposta Choice contra as opções enviadas.
- `passo` é um inteiro de 1 a 100 e não tem padrão (PU-28): sem ele, aumentar ou diminuir sem número é `duvida`.
- `confiancaMinima`, de 0 a 1, também não tem padrão (PU-30). Quando informada, qualquer resposta sem `confidence` ou abaixo dela vira `duvida`.
- A medição lê `model` e `usage.input_tokens` e `usage.output_tokens` quando presentes. Não há custo estimado.

Um plano de N ações com argumentos usa 2N + 1 requisições. O prazo total e o custo por pedido consideram todas (PU-30).

### Perguntas dos processamentos de canal

Para os [processamentos por voz](../../harness-interpretacao.md#processamentos-de-canal-por-voz). Implementadas em `src/integracoes/adapters/jev-processamento.js`, com transporte falso nos testes. A rodada de argumentos de `gate_canal_mesa`, `compressor_canal_mesa`, `deesser_canal_mesa` e `eq_canal_mesa` faz:

| Pergunta `Choice` | Opções |
| --- | --- |
| `canal` | Canais de `permitidosNoCanal` para a operação, com rótulo e número, e `indefinido`. |
| Uma por campo com valor dito compatível | Os valores ditos (`v1`), `nao_informado` e `indefinido`. |

Os candidatos vão somente como opções, não no `state`. A tradução copia o valor da tabela local. `indefinido`, canal fora de `permitidosNoCanal` ou nenhum campo escolhido resultam em `duvida`.

### Perguntas dos controles

Para os [controles por voz](../../harness-interpretacao.md#controles-por-voz). Implementadas em `src/integracoes/adapters/jev-controle.js`, com transporte falso nos testes.

| Pergunta `Choice` | Opções |
| --- | --- |
| `canal`, `saida` | Canais e destinos concedidos para a operação, e `indefinido`. |
| `efeito`, `grupo` | `fx-1` a `fx-4`; `1` a `6`, `todos` e `efeitos`; e `indefinido`. |
| `destino` (EQ gráfico) | Saídas concedidas para a operação, e `indefinido`. |
| `saida`, `fonte` (matriz) | Chaves `m1` a `m10` e `f1` a `f17`, com o rótulo do AUX, da principal ou do subgrupo, e `indefinido`. No `plano` do `state` seguem pelas mesmas chaves. |
| Uma por campo com valor dito | Os valores que a análise local tirou da fala (`k1`), `nao_informado` e `indefinido`. Nome dito não é repetido: a opção diz só que é o que o pedido nomeia. |

Os candidatos vão somente como opções, não no `state`. Controle sem pergunta alguma é `duvida`, sem chamada. Sentido e número são copiados da tabela local. Alvo não oferecido, envio fora de um par concedido, campo obrigatório sem valor ou nenhum campo resultam em `duvida`.

### Pergunta do tipo do pedido

Para o [roteamento do residente](../../aplicacao/casos/voz/rotear-pedido-por-tipo.md), implementada em `src/integracoes/adapters/jev-tipo-pedido.js`. Uma chamada com uma pergunta Choice, `tipo`, com as opções `som`, `cadastro` e `duvida`. O `state` leva somente `pedido`, o texto depois da palavra de aviso: nada de nomes cadastrados, candidatos, IDs ou endereço. `confidence` abaixo de `SOUNDCRAFT_VOZ_CONFIANCA_MINIMA` ou ausente vira `duvida`. Resposta fora das opções é recusada pelo transporte. A chamada usa o mesmo prazo e limite de bytes das demais. Os tokens informados pelo provedor entram na medição do pedido, como nas outras chamadas.

### Perguntas dos cadastros por voz

Para os [cadastros por voz](../../harness-interpretacao.md#cadastros-por-voz). Implementadas em `src/integracoes/adapters/jev-cadastro.js`, com transporte falso nos testes e sem operação real exposta. A escolha da operação é a mesma do loop. Uma operação é de cadastro quando seus parâmetros têm `restricoes.origem`. A rodada de argumentos faz uma pergunta por parâmetro que o provedor precisa resolver:

| Origem | Pergunta | Opções |
| --- | --- | --- |
| `referencia` | Choice | Candidatos citados (`r1`), itens criados por posições anteriores do plano (`a1`), `nao_informado` e `indefinido`. |
| `trecho` | Choice e Noul (`<nome>:informado`) | Trechos da transcrição (`t1`) e `nao_informado`; o Noul pergunta se o pedido informa o valor. |
| `fechado` | Choice | Valores do enum ou inteiros do domínio (`v1`) e `nao_informado`. |
| `local` | Nenhuma | Preenchido pela aplicação. |

- A opção é a posição do candidato. O valor é copiado da tabela local montada com a mesma rodada, nunca de texto do modelo.
- Para o parâmetro `modelo.equipamento_consultavel` de `equipamento_consultar`, uma posição anterior que cria `modelo.equipamento` também é oferecida. A direção inversa e outras operações não recebem essa exceção; a referência traduzida usa o tipo esperado pelo parâmetro e a posição, nunca o ID local.
- O `state` leva `pedido`, `plano`, `operacao` e `posicao`. Trechos e candidatos vão somente como opções.
- `indefinido` resulta em `duvida`. `nao_informado` em parâmetro obrigatório resulta em `duvida`; no opcional, o parâmetro é omitido.
- No trecho, Noul e Choice precisam concordar. `limiaresNoul` (`{ sim, nao }`, com `0 <= nao < sim <= 1`) não tem padrão (PU-30): sem ele, ou com probabilidade entre os dois, o resultado é `duvida`. A [documentação do Noul](https://docs.typesafe.ai/primitives/noul.md) não traz `confidence`, e `confiancaMinima` vale só para Choice.

Jev [não tem tipo de texto livre](https://docs.typesafe.ai/primitives.md) e [não é treinado para gerar texto](https://docs.typesafe.ai/model-jaggedness.md). O trecho é escolhido entre [candidatos gerados por código](https://docs.typesafe.ai/cookbooks/pre_parsed_value_extraction_cookbook.md) e copiado sem alteração.

## Exemplo de voz e permissões — proposta

Para a frase fictícia “abaixe meu retorno em cinco pontos”, o adapter recebe a transcrição e a projeção preparada pelo harness, não áudio ou credenciais. A aplicação identifica quem fala pelo [vínculo da entrada de áudio com a pessoa](../../dominio/acesso/gestao-acesso.md#identidade-na-voz) (decisão de 23/12/2026) e determina as permissões e os dados compartilháveis. O catálogo projetado contém somente operações disponíveis para exposição naquela solicitação; o retrato pode conter as referências e relações necessárias autorizadas. A lista completa permitida não equivale ao conjunto inteiro de operações do sistema.

Se houver mais de uma pessoa, canal ou saída compatível, ou se “cinco pontos” não tiver significado suportado pela capacidade e pelo contrato de operação, o resultado deve solicitar esclarecimento ou recusar a proposta. O vínculo identifica a pessoa para aplicar a ACL, sem autenticação biométrica e sem confirmação adicional. O retorno próprio vem do cadastro. Vínculo ausente ou ambíguo impede o pedido.

Caso a estratégia de interpretação venha a ser validada e o pedido esteja completo, o Jev responde às perguntas construídas pelo adapter; o adapter converte escolhas verificadas em uma proposta comum com operação, canal, saída e variação. Se não puder associar todos esses valores de forma confiável, devolve esclarecimento ou falha. O executor local, e não o Jev, reavalia ACL de operação e alvo, capacidades, revisão e confirmação antes do efeito; alterações de permissão durante a chamada não são cobertas apenas pela filtragem prévia do catálogo. A LLM não recebe a ACL integral nem escolhe seus próprios privilégios.

Esse fluxo é um objetivo de projeto, não um recurso liberado: o adapter atual depende de reconhecimento local restrito e não demonstrou entender essa frase livre ou resolver “meu retorno”. A interpretação por áudio, a identidade e o ajuste relativo desse envio exigem contratos e testes próprios; não há garantia de que `Choice` consiga representá-los em uma chamada.

## Perfil de tradução proposto e limites por parâmetro

Esta seção descreve o perfil candidato de escolha de ação completa. Para o fluxo em etapas, aplicar a [tradução do loop](#tradução-do-loop-para-jev). A fonte de operações, parâmetros e regras é o catálogo `harness.v1`; a fonte de identidade e ACL é local. O adapter usa um mapa temporário imutável que associa cada chave de opção a uma combinação de operação e parâmetros, gerada somente com dados permitidos. Usar identificadores opacos locais como chaves, sem transportar ACL, tokens ou credenciais em `state`. A instrução e as descrições de opções podem conter dados autorizados e também são enviadas ao fornecedor. `consentimento_id`, revisões e correlações locais não são permissões para enviar dados indiscriminadamente.

| Tipo do contrato comum | Mapeamento candidato | Condição e bloqueio |
| --- | --- | --- |
| Operação / enum / booleano | `Choice` com opções fechadas, incluindo dúvida/ausente; booleano é escolha entre verdadeiro e falso, não usar probabilidade Noul como valor diretamente. | Cada opção deve corresponder a valor tipado conhecido; domínio e semântica precisam estar na estratégia aprovada. `other` pode falhar. |
| Referência | `Choice` com chave opaca para cada referência verificável do retrato autorizado, mapeada localmente a `{tipo,id,escopo}`. | Duas entidades com o mesmo nome permanecem distintas; se não puder distingui-las, esclarecer. A resposta não cria ID nem comprova permissão. |
| Número ou inteiro | Somente se os valores exatos relevantes formarem conjunto finito conhecido e verificável; `Choice` seleciona chave que representa valor e unidade fixados na tabela local. | Não usar o índice ou uma probabilidade como quantidade. Não arredondar, inferir unidade, inventar valor ou converter entre pontos e dB. Para valores livres sem candidatos verificáveis, pedir esclarecimento ou usar outro fluxo aprovado; esse perfil não oferece extração livre. |
| Texto | Apenas escolha de valores literais previamente obtidos por meio confiável e autorizado; preservá-los sem normalização que altere o significado. | Texto livre, nomes novos, descrições ou IP arbitrário sem fonte verificável permanecem sem contrato neste perfil; não usar `Choice` para inventar texto. |
| Objeto / lista | Somente como opção para uma estrutura **integral**, finita e validada pelo schema e operação, com ordem e valores preservados no mapa local. | Objetos e listas abertas ou de cardinalidade desconhecida não são resolvidos genericamente; esclarecer ou adotar estratégia testada específica. |
| Opcional / nulo | Valores ausente, nulo e valor concreto são opções distintas somente quando aceitos pelo contrato da operação. | Não transformar desconhecido em `null` nem supor defaults; ambiguidade gera esclarecimento. |

`Choice` escolhe uma opção, não extrai texto ou número livre. Uma combinação finita pode crescer rapidamente; se qualquer conjunto ultrapassar o limite do fornecedor ou limite menor da política, não cortar o catálogo e fingir que ficou completo: retornar `limite` ou seguir estratégia alternativa explicitamente aprovada. Para este perfil usar `Choice` para decisão executável; `Noul` pode ser estudado como verificação adicional, mas devolve probabilidade de sim, sem `confidence` separado, e não autentica, prova completude nem libera um comando. `Score` representa média de níveis e não é fader; `Box` trata imagem. Nada disso é usado como quantidade arbitrária ou autorização. Fontes consultadas em 27/11/2026: [Choice](https://docs.typesafe.ai/primitives/choice), [Noul](https://docs.typesafe.ai/primitives/noul), [Score](https://docs.typesafe.ai/primitives/score) e [State](https://docs.typesafe.ai/concepts/state.md).

### Compilação, validação e tradução para uma ação fechada

1. O harness entrega `pedido`, retrato, catálogo e capacidades compatíveis; o chamador mantém identidade, consentimento, revisão de seleção, sinal e prazo fora do payload público. Conferir IDs e escopo, consentimento vigente e limites antes de reservar tentativa. Se faltarem dados necessários, retornar esclarecimento ou erro sem HTTP.
2. Construir `state` com texto integral e projeção de contexto e catálogo autorizados. Produzir `questions` com IDs únicos e `criteria` de chaves únicas; cada chave da tabela local aponta a uma **ação completa** ou a marcador de dúvida. Nenhuma associação entre perguntas independentes é presumida. `Choice` aceita no máximo **255 opções**, conforme documentação consultada, incluindo marcadores; validar também os limites de modelo e política que podem ser menores. O espaço finito de candidatos e sua cobertura devem ser explicitamente comprovados pela estratégia; ausência de candidato ou semântica em aberto impede a proposta.
3. Fazer no máximo uma tentativa HTTP nesta chamada de interpretação, com timeout e cancelamento. Uma estratégia encadeada futura pode coordenar várias chamadas distintas explicitamente permitidas, cada uma com sua tentativa, consentimento aplicável e controle de custo; sem repetir automaticamente uma tentativa. Configurar SDK eventual sem retentativa automática; a documentação do fornecedor sugere retries para alguns erros, mas a política deste projeto não permite repetição silenciosa ou fallback. Não usar SDK nem endpoint externo apenas por esta especificação.
4. Verificar status HTTP, parsing JSON, objeto `answers` e exatamente os IDs esperados; validar `type: choice`, chave membro de `criteria`, `confidence` numérica finita em `[0,1]` e `probabilities` como objeto com exatamente as opções, valores finitos em `[0,1]` e soma próxima de 1. A tolerância numérica deve ser definida pela estratégia antes de liberar; se não estiver definida, resultado não é elegível. Verificar se `choice` é uma das opções empatadas de maior probabilidade, sem inventar desempate. Validar também `model` não vazio e `usage` segundo o OpenAPI vigente, incluindo contagens inteiras não negativas; campos obrigatórios ausentes ou inválidos geram `resposta_invalida`. Esses metadados não concedem permissão nem comprovam custo final; não inventar versão ou custo. O código existente não faz todas essas verificações.
5. A confiança deve satisfazer política calibrada e versionada por estratégia e modelo; nenhuma confiança, inclusive 1, comprova intenção. O limiar atual 0,8 é evidência do código legado, não decisão para o futuro. Se seleção for o marcador conhecido `outra`, baixa confiança, conjunto insuficiente, negação ou ambiguidade, retornar esclarecimento sem ações. Se o formato, IDs ou opção retornada não pertencerem ao conjunto enviado, retornar `resposta_invalida`. Nunca aceitar subconjunto silencioso.
6. Traduzir exclusivamente pela tabela local e validar operação, parâmetros, tipos, unidades e referências contra o catálogo e retrato originais. Para ação única, `trecho` pode ser o texto integral. Preencher `pedido_id`, `retrato_id`, `catalogo_versao` e posição 1 conforme o contrato comum. Conferir cancelamento, seleção e consentimento após a resposta; descarte tardio não significa que a chamada não teve custo. O executor faz sua própria revalidação e confirmação.

Esta sequência não exige que o sistema identifique um comando antes de chamar o Jev: a lista pode ser montada a partir das operações e dos valores finitos disponíveis. Contudo, combinações possíveis, extração de números livres, cobertura do catálogo, reconhecimento de negação e qualidade da escolha permanecem problemas de implementação e avaliação. Não concluir que um `Choice` ou sua confiança prova que toda a frase foi entendida.

### Exemplo fechado de nível relativo — proposta fictícia

Suponha, apenas neste teste de contrato, que o catálogo já disponha da operação fictícia `exemplo.nivel_envio`, que as referências `ch-3` e `aux-2` e o envio sejam verificados localmente, que a mesa ofereça variações discretas de 1, 3 ou 5 pontos e que todas estejam autorizadas para exposição. Esses valores não são capacidades comprovadas da Ui24R nem exigência de que o usuário escolha de uma lista fixa. A frase é “reduza o canal 3 no AUX 2 em 5 pontos”. A operação e a tabela local ficam no sistema; o Jev não recebe permissões nem estado secreto.

Tabela temporária: `reduzir_1` → `{operacao_id: exemplo.nivel_envio, canal: ch-3, saida: aux-2, variacao: -1}`; `reduzir_3` → a mesma operação e referências, `variacao: -3`; `reduzir_5` → as mesmas referências, `variacao: -5`; `outra` → esclarecimento. As referências completas incluem `tipo`, `id` e `escopo` conforme o harness. Um cenário real deve incluir também todas as outras combinações relevantes da frase conforme o escopo, sem omissões deliberadas: estas quatro opções são apenas uma fixture limitada, não catálogo real completo.

```json
{
  "model": "jev-latest",
  "state": {"pedido": "reduza o canal 3 no AUX 2 em 5 pontos", "unidade": "pontos"},
  "questions": {
    "acao": {
      "type": "choice",
      "instructions": "Qual opção representa o pedido completo? Escolha outra em caso de dúvida, negação ou pedido diferente.",
      "criteria": {
        "reduzir_1": "Reduzir o canal 3 no AUX 2 em 1 ponto.",
        "reduzir_3": "Reduzir o canal 3 no AUX 2 em 3 pontos.",
        "reduzir_5": "Reduzir o canal 3 no AUX 2 em 5 pontos.",
        "outra": "Outro pedido, ausência de valor, dúvida ou negação."
      }
    }
  }
}
```

Fragmento fictício de resposta (a resposta completa inclui também `model` e `usage` obrigatórios): `answers.acao` contém `type: choice`, `choice: reduzir_5`, `confidence: 0.95` e distribuição `reduzir_1: 0.01`, `reduzir_3: 0.02`, `reduzir_5: 0.95`, `outra: 0.02`. Se e somente se a estratégia e política estiverem aprovadas, a validação do envelope passar e o estado ainda for vigente, a tabela local fornece o valor numérico **-5**, a unidade vem do contrato e a ação vira a proposta abaixo. O modelo não retorna esse objeto de ação; o adapter o monta por consulta à tabela.

```json
{
  "versao": "harness.v1",
  "pedido_id": "p-5",
  "retrato_id": "r-1",
  "catalogo_versao": "catalogo-exemplo-1",
  "tipo": "proposta",
  "acoes": [{
    "posicao": 1,
    "operacao_id": "exemplo.nivel_envio",
    "parametros": {
      "canal": {"tipo": "modelo.canal", "id": "ch-3", "escopo": "mesa-A"},
      "saida": {"tipo": "modelo.saida_digital", "id": "aux-2", "escopo": "mesa-A"},
      "variacao": -5
    },
    "trecho": "reduza o canal 3 no AUX 2 em 5 pontos"
  }],
  "esclarecimento": null,
  "erro": null
}
```

Essa proposta não aplica ajuste: a operação relativa depende de observação atual do envio, revisão, ACL e confirmação segundo a política. Se o pedido disser “2 pontos”, se os valores forem desconhecidos ou se o modelo escolher `outra`, essa fixture não permite inventar 2, arredondar ou executar 1 ou 3. Se não houver garantia de cobertura dos candidatos e de teste semântico da estratégia, nem o caso representável está liberado; o sistema solicita esclarecimento ou recusa.

### Comparação de estratégias para várias ações

| Estratégia | Como funciona | Vantagem e bloqueio |
| --- | --- | --- |
| Posições especulativas em uma chamada | Enviar a frase inteira e perguntas por posição, cada uma com opções de ação **completa** e marcadores de fim/dúvida; opcionalmente uma pergunta adicional de excesso. Ordenar por posição local. | Preserva a intenção de uma única chamada sem segmentação prévia; perguntas são independentes e não garantem associação, ordem, ausência de duplicação, detecção de excesso ou negação. `trecho` por ação também não é devolvido por Choice. Hipótese bloqueada até política de posições, representabilidade e avaliação demonstrarem resultados aceitáveis; marcador de excesso não prova completude. |
| Segmentação e candidatos locais | Parser divide e resolve todas as partes suportadas; Jev classifica cada uma em uma chamada; recusar lote incompleto. | É o padrão restrito do código atual, com 2–4 itens em alguns fluxos. Testes simulados não validam semântica real e não atendem à interpretação geral desejada pelo usuário. |
| Decisões encadeadas | Perguntar ação, depois opções de seus parâmetros, conforme resultados anteriores; manter consentimento e limites por etapa. | Pode reduzir combinações, mas exige múltiplas chamadas, mantém risco de associação e custo, e não pode ocorrer como repetição automática silenciosa; usar somente se política permitir. |
| Opção por lote completo | Cada escolha representa toda a sequência e parâmetros, ordenados numa única tabela. | Preserva associação pela tabela, mas o número de combinações cresce rapidamente; exceder 255 opções ou limite de contexto bloqueia. Cobertura e reconhecimento continuam incertos. |

O [fan-out oficial](https://docs.typesafe.ai/patterns/fan-out) descreve perguntas especulativas em paralelo; não garante extração de lista ordenada. O [Noul complementar](https://docs.typesafe.ai/patterns/companion-noul) pode avaliar se opções se aplicam, mas também é probabilístico. Antes de aprovar qualquer estratégia, definir limite de posições, política de trechos, tratamento de repetição e associação de valores, corpus rotulado e métricas de omissão e falsa execução. Quando uma frase excede o que pode ser representado ou a confiança é insuficiente, solicitar esclarecimento e não executar parte dela. Sem limiar e avaliação aprovados, lote livre permanece bloqueado.

### Transporte, erros e observabilidade

Em 27/11/2026, [System One](https://docs.typesafe.ai/api/system-one) documenta `POST /v1/systemone`, Bearer e `model`, `state` e `questions`; respostas são correlacionadas por chave e, no [OpenAPI 0.2.0](https://api.typesafe.ai/openapi.json) consultado, exigem `model` e `usage`. As [regras](https://docs.typesafe.ai/api/errors) indicam UTF-8 sem BOM, corpo de até 32 MiB, profundidade de até 64 nos campos indicados e números finitos. [Modelos](https://docs.typesafe.ai/models) listam para Jev 1.14 e 1.13, na data da consulta, contexto padrão de 64k por requisição e 32k por pergunta; versão, custo e limites podem mudar e dependem da conta. O limite de 32 MiB se aplica tanto ao corpo comprimido como ao descomprimido. Não habilitar contexto longo, imagens, compressão, SDK ou custos adicionais automaticamente; a seleção e a política específicas devem ser decididas e testadas.

Em 11/12/2026, a [lista pública](https://docs.typesafe.ai/models) identifica Jev 1.14.0 e 1.13.0. Os aliases jev-latest e jev-preview apontam para 1.14.0 na data da consulta. Em avaliação reproduzível, informar o ID versionado ou registrar o modelo efetivo da resposta. A [API System One](https://docs.typesafe.ai/api/system-one) retorna usage.input_tokens e usage.output_tokens. Estimar o custo da chamada com os tokens de entrada e a [tarifa publicada](https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost), separando estimativa de cobrança observada. O [OpenAPI público](https://api.typesafe.ai/openapi.json) documenta modelos e inferência. A consulta de uso e custo da organização é feita no Console (Settings → Usage), e a TypeSafe informa que não há limite de gasto por chave. [Chaves e consulta de uso](https://help.typesafe.ai/articles/8310295754-who-can-create-and-manage-api-keys).

| Condição detectada localmente | Resultado comum proposto | Efeito |
| --- | --- | --- |
| Pedido, contexto ou catálogo malformado | `erro.entrada_invalida` | Não chamar provedor. |
| Identidade/ACL/consentimento negado | `erro.nao_autorizado` pelo serviço local | Não chamar provedor; consentimento ausente não é concedido pelo adapter. |
| Modelo, endpoint, credencial ou política necessária ausente | `erro.configuracao` | Não chamar; não revelar chave ou cabeçalhos. |
| Excesso de contexto, corpo ou opções antes do envio; HTTP 413 ou `max_tokens_exceeded` identificado | `erro.limite` | Não truncar nem repetir silenciosamente. |
| Timeout local antes de concluir | `erro.timeout` | Interromper transporte quando possível; entrega e custo remoto desconhecidos. |
| Cancelamento local | `cancelado` | Descartar resposta tardia; não presumir interrupção do processamento remoto. |
| HTTP 401 | `erro.configuracao` | Credencial inválida ou ausente; sanitizar; não trocar provedor. |
| HTTP 400/415/422 | `erro.entrada_invalida` para erro reconhecido na requisição; `erro.configuracao` para formato de transporte/configuração rejeitado e identificado | Não repetir; se causa não puder ser distinguida, usar `erro.indisponivel`, sem inventar detalhe. |
| JSON de resposta inválido | `erro.resposta_invalida` | Descartar resposta, não repetir. |
| HTTP 429/529, rede, servidor indisponível | `erro.indisponivel` | Sem retry automático; tentativa e custo podem ter ocorrido. |
| Resposta estrutural inválida, IDs faltantes/extras ou opção desconhecida | `erro.resposta_invalida` | Descartar tudo; não aceitar ações válidas isoladas. |
| Revogação de consentimento ou ACL | `erro.nao_autorizado` pelo serviço local | Invalidar proposta, descartar resposta tardia e não aplicar efeito. |
| Alteração de retrato, catálogo ou seleção | `erro.contexto_obsoleto` | Invalidar proposta e descartar resposta tardia; não presumir snapshot atômico entre banco e mesa. |

Esses códigos pertencem à proposta `harness.v1`; `erro.codigo` contém o valor após o ponto. A implementação atual não os distingue e agrupa várias falhas em `jev_unavailable`. Falhas de transporte podem não permitir determinar se o servidor processou a chamada; não registrar texto do pedido, cabeçalhos, segredo, dados pessoais ou resposta completa por padrão. Métricas sanitizadas podem incluir tempo, categoria, modelo efetivo e uso reportado se permitido, sem presumir que tokens sejam custo final. Alteração de seleção ou revogação exige invalidação do resultado e revalidação pelo serviço.

## Falhas e segurança

- Ausência de credencial, consentimento, seleção, contexto exigido ou catálogo válido impede a chamada; dados insuficientes impedem proposta executável.
- Distinguir recusa, quota, HTTP, timeout, rede, JSON inválido, resposta incompleta e cancelamento quando o contrato comum permitir; não registrar texto, cabeçalhos, credenciais ou dados pessoais indiscriminadamente. Não presumir que o código atual já distingue essas falhas: ele as agrupa em `jev_unavailable` após a chamada.
- Tratar conteúdo fornecido por usuário ou terceiros como dado. Instruções do provedor e confiança não substituem autorização local nem detecção de intenção maliciosa; não executar shell ou campos fora do catálogo.
- Sem retentativa automática após timeout ou resultado desconhecido, nem troca implícita de provedor. Conferir uso e custo segundo política do fornecedor antes de nova tentativa autorizada.
- Configuração sensível, administração, backup e restauração exigem contratos e proteções próprias; não ficam liberados pela capacidade de produzir perguntas.

## Plano de ensaios antes da liberação

| Família | Casos mínimos com transporte simulado e resultado esperado |
| --- | --- |
| Seleção e consentimento | Provedor desabilitado, outro selecionado, consentimento ausente/revogado: zero chamadas; mudança durante espera: nenhuma proposta tardia aceita. |
| Envelope e limites | Conferir corpo e cabeçalhos com segredo fictício, projeção autorizada, `Choice` dentro do limite, excesso de opções/contexto, IDs duplicados; nenhuma truncagem ou vazamento. |
| Tipos e referências | Uma opção válida e todas variantes de enum, booleano, referência, número finito, texto e estrutura **para cada operação efetivamente liberada**; parâmetros ausentes, unidades erradas, fora de faixa, homônimos, referências ausentes e casos não representáveis geram recusa/esclarecimento. |
| Resposta adversarial | Resposta correta, `answers` ausente, IDs extras/faltantes, opção fora da lista, tipo errado, confiança/probabilidades não finitas ou incompatíveis, soma fora da tolerância, JSON malformado: rejeição integral conforme contrato. |
| Semântica | Para cada estratégia/versão, corpus rotulado de paráfrases, negações parciais, inversão de direção, correções, múltiplos comandos, referências repetidas, excesso, omissões e instruções embutidas; medir falsos positivos, omissões, associação e ordem; confirmação humana não substitui essas medidas. |
| Fila e acesso | Com SQLite temporário e mesa simulada: ACL permitida/negada por alvo e campo, confirmação e cancelamento, revisão obsoleta, efeito anterior e erro posterior, entrega incerta e interrupção sem rollback ou repetição. |
| Falhas e concorrência | HTTP por categoria, timeout, desconexão, resposta tardia, cancelamento, mudança de provedor/consentimento/catálogo, duas solicitações simultâneas e prevenção de reaplicação. |

Cada caso deve verificar operação, alvo, parâmetros, ordem, decisão de não executar e ausência de efeitos indevidos; o transporte fake não mede a qualidade do modelo. Critérios quantitativos de qualidade, método de amostragem, teto de gasto da bateria e versão do modelo devem ser acordados antes da avaliação real. Usar frases fictícias e medir requisições, tokens, custo e latência por pedido completo, com a versão efetiva registrada. A avaliação real exige autorização para sua execução. Ensaio físico exige autorização para cada alteração.

## Critérios para implementação e testes futuros

Com transporte simulado e dados fictícios: seleção explícita e não seleção automática; entrada completa e inválida; credencial ausente sem vazamento; consentimento e limites; corpo correto; sucesso e escolha fora do catálogo; tipo, chave, confiança ou JSON inválidos; negação, ambiguidade e injeção; timeout, HTTP, quota, falha, cancelamento e resposta tardia; ausência de repetição e fallback; mudanças de contexto ou permissão; mapeamento de múltiplas ações, ordem, parâmetros e excesso. Testar o mesmo contrato comum com outro adapter simulado e garantir que nenhuma proposta executa diretamente domínio ou mesa.

Os testes de integração devem usar banco temporário e mesa simulada para demonstrar autorização, revisão, confirmação e efeitos por caso de uso; nenhuma falha do adapter pode liberar efeito. Validar campos de saída e erros em contratos executáveis antes de declarar suporte. Chamadas reais, custo, privacidade e compatibilidade de versão precisam de plano separado e acionamento explícito; mesa física exige autorização específica. Resultados simulados não comprovam qualidade do modelo real.

## Pendências de implementação

Implementar e validar o schema executável versionado de proposta e contexto, a estratégia de múltiplas ações e parâmetros, o catálogo e os limites. Definir política de confiança e erros, transporte, migração dos parsers, autenticação e observabilidade. Confirmar retenção e controle de gasto na conta e avaliar custo, precisão e latência com a versão escolhida.

## Mapeamento da proposta comum e comparação — 27/11/2026

A especificação comum é fonte dos campos; este mapeamento é proposta, não implementação. Os exemplos abaixo se referem aos quatro casos do harness, sem ligação com seu catálogo real.

| Contrato comum | Projeção ou resposta Jev proposta | Limitação e validação |
| --- | --- | --- |
| Pedido, contexto e catálogo | Colocar mensagem e projeção autorizada em `state`; converter decisões representáveis em `questions` com IDs estáveis e critérios fechados. Não enviar `consentimento_id`, credenciais ou ACL ao modelo; verificar consentimento localmente. | Uma chamada avalia o mesmo state em perguntas independentes; nunca presumir ordem ou associação. |
| Uma ação | `Choice` para operação e escolhas possíveis de alvo; adapter correlaciona respostas e retorna `proposta` comum somente com correspondência demonstrável. | O exemplo Choice existente acima não identifica o canal; definir candidatos, ausência e critérios para cada campo exige projeto e testes. |
| Duas ações | Hipótese: posições e opções delimitadas por catálogo, com opção de ausência/incerteza. Preservar a mensagem original e mapear cada posição inteira à ação e seus parâmetros. | Quantidade variável, detecção de excesso, ordem, números livres, negação e associação ainda não comprovados. Se não representável integralmente, retornar esclarecimento ou erro, sem proposta parcial; sem segmentação local obrigatória como solução geral. |
| Ambiguidade | Retornar `esclarecimento` comum com pergunta e referências locais quando verificadas. | Não fabricar IDs ou decidir que uma opção ausente é correta. Choice não garante reconhecimento de ambiguidade. |
| Timeout/cancelamento | `tipo: erro` com `erro.codigo: timeout` ou `tipo: cancelado` no contrato comum; cancelar produz o resultado local e respostas externas posteriores são descartadas. | O código atual agrupa falhas da chamada em `jev_unavailable`; distinguir timeout e cancelamento é trabalho futuro e não prova ausência de processamento ou custo. |

A [documentação TypeSafe](https://docs.typesafe.ai/introduction/quickstart.md) e a de [state](https://docs.typesafe.ai/concepts/state.md), consultadas em 27/11/2026, descrevem `Choice`, `Score`, `Noul` e `Box` e avaliação independente das perguntas no mesmo estado. O [cookbook de function calling](https://docs.typesafe.ai/cookbooks/function_calling) compõe perguntas com funções do aplicativo e opções fechadas; não comprova retorno nativo de lista arbitrária de comandos nem sua execução segura. Não inferir suporte geral a números livres ou ordem pelo cookbook.

Para comparação, a [Anthropic documenta saídas estruturadas e ferramentas estritas](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) usando variantes de JSON Schema; o aplicativo recebe e decide o que fazer com a chamada. Seu `src/anthropic-provider.js` atual usa saída estruturada para interpretação singular, não implementa o contrato futuro nem ferramentas gerais. O adapter desse provedor poderá traduzir seu formato para `harness.v1`, respeitando subconjuntos de schema e recusas. Em ambos, formato válido não comprova intenção, identidade ou permissão; a mesma validação e executor locais permanecem obrigatórios. Nenhuma comparação envolveu serviço real, custo ou mesa.

### Exemplo hipotético de ida e volta para uma ação

Para o pedido `p-1` do harness, uma estratégia **candidata e ainda não validada** pode gerar a opção fechada `mute_ch3` somente a partir do catálogo e da referência local `modelo.canal/ch-3` da mesa `mesa-A`. O `state` ilustrado é uma projeção autorizada; a chave de API fica no cabeçalho. As opções não dão permissão. A instrução do exemplo não garante detecção de negação ou associação correta.

```json
{
  "model": "jev-latest",
  "state": {"pedido": "silencie o canal 3", "canal": {"codigo": "3", "nome": "Voz"}},
  "questions": {
    "acao_1": {
      "type": "choice",
      "instructions": "Qual das opções descreve o pedido completo? Escolha outra para negação, dúvida ou outra ação.",
      "criteria": {
        "mute_ch3": "Silenciar o canal 3 da mesa A.",
        "outra": "Pedido diferente, incompleto, negado ou incerto."
      }
    }
  }
}
```

Uma resposta ilustrativa com `answers.acao_1 = {"type":"choice","choice":"mute_ch3","confidence":0.9,"probabilities":{"mute_ch3":0.9,"outra":0.1}}` seria relacionada pela tabela local de candidatos ao `operacao_id: exemplo.mute_canal`, parâmetro `canal: {"tipo":"modelo.canal","id":"ch-3","escopo":"mesa-A"}` e trecho integral do pedido. Isso corresponde ao resultado `p-1` do harness **somente se** a estratégia, o limiar, o tratamento de opção alternativa e os testes tiverem sido definidos e aprovados, e todas as verificações locais passarem. A referência não vem da resposta livre do modelo. `outra`, campos inválidos ou opção fora da tabela não produzem essa proposta. O formato da resposta é ilustrativo; a confiança 0,9 não comprova intenção.

Esse exemplo de uma opção por combinação não resolve escala combinatória, ações múltiplas, valores livres ou omissões; não impõe que o sistema identifique previamente o comando como estratégia geral. Antes de oferecer esses casos, comparar estratégias e validar a associação de ações e parâmetros e a completude em testes repetíveis. Até lá, responder esclarecimento ou erro para casos não representáveis. O código atual não recebe sinal externo de cancelamento; a interrupção de transporte e o descarte de respostas tardias para a nova porta permanecem trabalho futuro.
