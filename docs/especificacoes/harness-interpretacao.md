---
nome: "Harness comum de interpretação"
resumo: "Contratos propostos de contexto, interpretação e propostas independentes de provedor."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["../arquitetura.md", "../plano-de-execucao.md", "dominio/eventos/evento.md", "dominio/mesa/envio.md", "aplicacao/executor-operacoes.md", "integracoes/adapters/jev.md", "https://json-schema.org/specification"]
---
## Situação atual

- Estado: contratos documentais propostos e componentes experimentais de retrato mínimo de evento, preflight, semântica parcial e fila; harness completo, esquemas executáveis e catálogo geral não implementados.
- Integração: testes locais compõem componentes experimentais com ACL e mesas simuladas; o [adapter Jev](integracoes/adapters/jev.md) ainda não implementa este contrato completo.
- Validação: testes automatizados com fixtures para montagem local do retrato e SQLite temporário; sem chamada paga, LLM real ou mesa física.

### Montagem local mínima do retrato de evento

- Estado: fatia experimental implementada para projetar somente o identificador de um evento selecionado; não monta o retrato geral nem o catálogo.
- Integração: `montarRetratoEvento({ eventoId, retratoId, geradoEm, escopo, leitor, autorizarConsulta, autorizarCampo, lerRevisoes })` recebe seleção e dependências explicitamente injetadas. Não recebe nem transmite ator ou política ACL; callbacks fechados são responsáveis por usar contexto confiável fora desta função.
- Validação: testes `node:test` cobrem autorização literal `true`, omissões, erros sem dados, revisão antes/depois, leitura SQLite temporária e ausência de participantes/usos no resultado. Sem teste físico ou integração de ACL de produção.

Contrato da fatia: `leitor.consultarEvento(eventoId)` é a única leitura; a referência da função é capturada antes das esperas. Propriedades obrigatórias da entrada devem ser propriedades próprias de dados, sem getters. `autorizarConsulta({ eventoId, escopo })` deve retornar literalmente `true` para permitir consulta; `autorizarCampo({ eventoId, escopo, campo: "id", acao: "ler" })` deve retornar literalmente `true` para incluir a referência e seu campo identificador. Não inferir autorização do fato de o evento existir. `lerRevisoes({ eventoId, escopo })` retorna objeto com tokens textuais não vazios `fonte` e `acl`; snapshots são comparados integralmente antes e depois das leituras e qualquer diferença, ausência ou erro recusa a projeção. Os callbacks recebem objetos de solicitação novos em cada chamada.

O sucesso retorna somente `{ valido: true, contexto }`, com `contexto` `harness.v1`, `retrato_id`, `gerado_em` RFC 3339 UTC, `completude: "parcial"`, escopo textual selecionado, uma entidade contendo `ref`, `fonte`, `atributos` e `relacoes`; `ref` tem tipo `modelo.evento`, ID selecionado e escopo selecionado, `fonte` usa origem `cadastro`, revisão textual da fonte e `observado_em: null`, e `atributos`/`relacoes` são vazios. A completude é sempre parcial porque participantes, usos, outras fontes e campos não foram avaliados. Resultado recusado retorna somente código genérico, sem evento, campos, dados da exceção ou detalhes de política. Esta fatia não consulta participantes/usos, não monta catálogo, não chama provedor e não autoriza operação. Callbacks são injetados e não autenticados pela função; a revisão detecta mudanças observáveis, mas não cria transação atômica nem elimina corrida após a última leitura.

### Fronteira experimental comum de provedor

Contrato local desta rodada: `criarPortaInterpretacao({ provedores, verificarVigencia, validarResultado, limiteBytes, prazoMs })` recebe registro fechado de funções de adapter por ID, duas funções locais injetadas e limites explícitos positivos. `interpretar({ selecao, consentimentoId, projecao, signal? })` exige `selecao` com ID e revisão, consentimento identificado e projeção JSON já autorizada e sem segredos; não constrói o retrato nem determina quais dados podem sair. A projeção é copiada e limitada em bytes UTF-8 sem truncamento antes de qualquer callback. Dados não JSON, getters, ciclos e campos adicionais na entrada são recusados. Não existe provedor padrão ou fallback.

`verificarVigencia` recebe seleção e consentimento fora da projeção e deve retornar literalmente `true` tanto antes da chamada quanto depois do retorno; precisa englobar validade da seleção, revisão, consentimento e política local. A função injetada é responsável por obter dados confiáveis: ID não é prova de consentimento. O adapter escolhido recebe somente cópia da projeção e sinal local de interrupção; `validarResultado` recebe cópias da projeção e resposta e precisa retornar literalmente `true`. A porta não despacha ações e não autoriza efeito. Falha, negação, limite, resposta inválida, timeout ou cancelamento não retornam proposta; timeout e cancelamento descartam resposta tardia e sinalizam o adapter em melhor esforço, sem prometer interromper processamento remoto ou cobrança. As verificações de política não são atômicas com serviços externos; revisão antes de cada efeito, privacidade da projeção, política de consentimento e schema completo continuam pendentes. Somente provedores fakes nos testes, sem rede ou credenciais.

A verificação de vigência também é repetida após a validação assíncrona da resposta, antes de devolvê-la; revogação nesse intervalo descarta o resultado. Isso não elimina mudanças depois da última verificação nem autoriza efeitos futuros.

### Fatia local de validação do envelope

- Estado: contrato restrito proposto para uma função pura que rejeita envelopes inconsistentes; não implementa interpretação, adapter ou execução.
- Integração: recebe pedido e catálogo já montados e a resposta de um adapter escolhido externamente; não seleciona provedor nem consulta serviços.
- Validação: testes `node:test` determinísticos com objetos locais; não avaliam semântica de parâmetros, autorização, consentimento, validade do catálogo ou resposta real de provedor.

O validador aceita apenas os tipos `proposta`, `esclarecimento` e `erro` definidos nos exemplos abaixo. Exige `pedido_id`, `retrato_id` e `catalogo_versao` como textos não vazios no pedido e na resposta, e exige correspondência entre eles; quando `catalogo.versao` é texto não vazio, também exige que corresponda a `pedido.catalogo_versao`. Para propostas, exige uma ou mais ações, posições inteiras começando em 1 sem lacunas, IDs presentes no catálogo e `parametros` como objeto. Para esclarecimento e erro, exige lista de ações vazia e os campos exclusivos do tipo. Objetos de entrada não são modificados. A função retorna `{ valido, erros }`; não transforma resultado inválido em executável nem declara válida a semântica da proposta. Chaves adicionais, referências, trechos e os campos internos do esclarecimento/erro além dos mínimos estruturais não são validados nesta fatia. Esta regra não substitui JSON Schema, validação por operação, executor, ACL ou revalidação de estado.

### Resolução estrutural de referência no retrato

- Estado: validação pura de uma identidade tipada contra `contexto.entidades`; não implementa catálogo nem executor.
- Integração: recebe referência e retrato já montado localmente; não carrega dados nem altera o retrato.
- Validação: testes determinísticos para referência única, ausente, ambígua e malformada.

A referência é `{ tipo, id, escopo }`, com `tipo` e `id` textos não vazios e `escopo` texto não vazio ou `null`, conforme os contratos documentais. A função exige exatamente uma entidade cujo `ref` tenha os mesmos três valores. Zero correspondências é referência não resolvida; mais de uma é ambígua. Esta checagem só comprova presença estrutural no retrato fornecido: não prova autorização, pertinência para operação, verdade atual, relação de domínio nem capacidade da mesa. Não se infere referência a partir de texto nem se valida semântica dos parâmetros.

### Resolução local de referências em ações propostas

- Estado: fluxo puro proposto para resolver referências que o catálogo declara explicitamente como parâmetros do tipo `referencia`.
- Integração: consome lista de ações, catálogo e contexto já disponíveis em memória; não chama adapter, provedor, executor, persistência ou mesa.
- Validação: testes determinísticos para catálogo/operação/parâmetro/referência ausentes, duplicidade e resolução integral.

Decisões locais desta fatia: processar ações na ordem recebida e exigir posições inteiras sequenciais a partir de 1; exigir operação única por `id` no catálogo; ler parâmetros declarados em `operacoes[].parametros`; tratar como referência somente parâmetro cujo `tipo` seja exatamente `referencia`; validar parâmetros obrigatórios declarados; quando `restricoes.tipo` existir como texto não vazio, exigir que corresponda a `referencia.tipo`; resolver cada identidade com a regra da seção anterior. Parâmetros não declarados como referência não são inspecionados nem incluídos na tabela de resoluções. Catálogo, operação, definição de parâmetro ou referência ambígua/ausente resulta em falha de toda a lista, sem resolução parcial. Em sucesso, o resultado lista por ação e nome de parâmetro a identidade e a entidade encontradas, sem reescrever ou executar a ação. Esta validação não substitui validação completa de parâmetros, ACL, invariantes de domínio, revisão ou executor; ausência de operação no catálogo também não constitui autorização.

### Plano local de ações tipadas

- Estado: função pura para empacotar uma proposta não vazia cuja ordem e estrutura mínima correspondem ao contrato `harness.v1`.
- Integração: recebe somente ações locais já tipadas; não acessa catálogo, contexto, adapter ou executor.
- Validação: testes determinísticos para preservação da ordem e duplicatas, estrutura inválida, posições e isolamento das entradas.

Decisões locais: exigir para cada ação exatamente as chaves `posicao`, `operacao_id`, `parametros` e `trecho`; exigir posição inteira igual à posição no array (começando em 1), `operacao_id` texto não vazio, `parametros` objeto não-array e `trecho` texto. A lista vazia é inválida porque esta função recebe proposta, não esclarecimento ou erro. O plano contém uma cópia estruturada das ações na ordem recebida; não ordena, completa, normaliza, deduplica ou interpreta. Repetições de operação são preservadas, pois o contrato não proíbe a mesma operação mais de uma vez. A função não verifica valores internos dos parâmetros, identidade no catálogo, semântica, ACL, revisão, consentimento ou capacidades. Sucesso gera apenas dado local para revisão/validação posterior e jamais autoriza ou executa ação.

### Fila incremental simulada

- Estado: coordenador assíncrono de teste, isolado dos adapters e do executor de produção.
- Integração: recebe plano local, mapa de handlers injetados por ID de operação, função de autorização por ação e opcional sinal de cancelamento.
- Validação: testes com callbacks em memória cobrem preflight integral, sequência, autorização individual, falha, cancelamento e retornos conhecidos.

Antes de iniciar callbacks, validar integralmente o plano com a regra acima, confirmar que cada `operacao_id` tem exatamente uma propriedade própria de dados cujo valor é uma função no mapa injetado, e copiar essa referência para um snapshot local. Propriedade ausente resulta em `despachante_ausente`; accessor/getter, valor não-função ou falha ao obter descriptor resulta em `despachante_invalido`, sem executar getter nem chamar autorização ou handler. Operações repetidas são permitidas e reutilizam a função capturada uma vez no início. Alterações, remoção ou substituição posteriores no mapa original não mudam os handlers daquele lote. Durante a fila, chamar `autorizarAcao(acao, sinal)` para cada ação imediatamente antes do handler capturado; somente retorno literal `true` permite esse handler. Negação ou erro de autorização para a fila. Chamar um handler por vez, aguardando seu retorno antes da próxima autorização.

O protocolo de retorno do handler é fechado: somente `{ "estado": "concluido", "retorno": valor }` (com `retorno` presente e copiável por `structuredClone`) permite continuar. São terminais conhecidos `{ "estado": "negado" }`, `{ "estado": "indisponivel" }`, `{ "estado": "resultado_desconhecido" }`, `{ "estado": "falha" }` e `{ "estado": "cancelado" }`; todos param a fila. `negado` é recusa; `cancelado` é cancelamento; `indisponivel`, `resultado_desconhecido` e `falha` são falhas. Forma malformada, chave extra ou estado não reconhecido também para como falha. Toda resposta copiável, inclusive terminal ou inválida, é preservada como resposta opaca na posição correspondente. Essa resposta não declara efeito.

Sinal já cancelado impede o início; cancelamento entre ações impede as seguintes. Se um handler retorna `concluido` enquanto o sinal é cancelado, seu retorno conhecido é registrado e a fila para antes da próxima ação. Se handler lança erro, seu resultado é desconhecido e a fila para; resultados retornados anteriormente permanecem registrados. Nenhum rollback ou compensação é presumido. O resultado é estado de coordenação e retornos opacos dos doubles de teste; não prova efeito físico, execução real ou autorização do sistema. Este módulo é somente para testes locais e não deve receber handlers de produção.

Um teste integrado usa consentimento fictício e ACL SQLite em memória para executar em ordem nível, mute e pré/pós-fader, com preflight e verificação semântica escalar. Enum inválido ou referência ambígua impede o lote; negação, falha após efeito e cancelamento interrompem as ações posteriores sem rollback. O teste confere o escopo da fixture antes de reduzir referências a IDs e fixa a unidade de nível apenas na fixture. Não implementa política geral de consentimento, identidade canônica ou resolução de escopo, tampouco integra provedor ou mesa real.

### Preflight local do lote proposto

- Estado: composição pura das verificações estruturais disponíveis antes de entregar uma proposta ao planejador/fila simulada.
- Integração: recebe pedido, catálogo, retrato e resposta comum já montados; não chama autorização nem despacho.
- Validação: testes `node:test` cobrem correlação, catálogo duplicado/malformado, nomes e tipos dos parâmetros, referências e recusa de propostas incompletas.

O preflight aceita somente resposta `proposta`; exige os campos documentados do pedido, correlação dos IDs, versão `harness.v1`, retrato com `retrato_id` correspondente e lista de entidades. Para esta fila, uma origem `transcricao` exige `origem_voz` não nula e resolvida no retrato; texto digitado pode ter origem nula. Para esta fila, exige retrato e catálogo `completa_no_escopo`; versões parciais impedem provar cobertura e unicidade dentro do escopo. Valida o catálogo inteiro conforme seus campos estruturais documentados, IDs globais únicos e nomes de parâmetros únicos; exige operação e parâmetros conhecidos, todos os obrigatórios presentes, nenhum parâmetro adicional e tipo estrutural correspondente por ação. Tipos verificáveis são texto, número finito, inteiro, booleano, enum como escalar JSON, objeto, lista e referência local. No recorte experimental proposto para escalares, `null` só é aceito quando `nulo_permitido` for literalmente `true`: presença com `null` satisfaz obrigatoriedade e o valor nulo não é submetido a enum ou limites numéricos; a declaração das demais restrições ainda deve ser válida. Para referência, objeto e lista, `null` continua recusado até existirem contratos e validação próprios. Referência não nula exige objeto fechado `{tipo,id,escopo}`, tipo esperado e correspondência única no retrato. O resultado válido inclui o plano estrutural e a tabela de resoluções, sem modificar entradas. A aceitação estrutural e semântica não concede autorização nem prova que uma operação concreta suporte valor nulo.

Limite deliberado: a função não interpreta restrições livres de `restricoes` para provar membro de enum, unidade, faixa numérica, nulidade, nem aplica JSON Schema aninhado de objeto/lista; esses formatos precisam de contrato executável antes de validação completa. O valor de catálogo `confirmacao: "exigida"` permanece apenas um dado estrutural histórico e não faz este preflight pedir aprovação; a decisão vigente é encaminhar pedidos completos ao executor sem confirmação adicional, mantendo ACL e revalidação nesse componente. Assim, aprovação estrutural não comprova validade semântica, autorização, consentimento vigente, capacidade, revisão ou segurança do despacho. A fila simulada continua exigindo sua autorização injetada por ação e não deve ser conectada a efeitos reais.

# Harness comum de interpretação

**Decisão posterior de operação:** comandos entendidos e completos não aguardam confirmação adicional do usuário; passam pelas validações e ACL do executor. Ambiguidade ou dados insuficientes não geram efeito. Perguntas interativas para esclarecer pedidos são uma evolução futura. Referências abaixo à confirmação de proposta ou ao fluxo interativo de esclarecimento são históricas e não definem requisito inicial; consentimento para uso de provedor e observação do efeito da mesa são conceitos distintos. A decisão não altera a integração existente.

## Fronteiras e evidências

O harness recebe um único texto digitado ou transcrito, prepara projeção autorizada e catálogo, consulta o adapter selecionado e valida sintaticamente o resultado. `origem_voz` referencia a interface de origem configurada; o vínculo por microfone é uma implementação proposta dessa interface, não uma identidade de falante. A interface coleta entrada e apresenta proposta ou esclarecimento; a captura de voz e o Whisper produzem texto, sem autenticar falante. O catálogo descreve operações efetivamente disponíveis e seus parâmetros; o adapter traduz a porta comum para o fornecedor e não acessa banco ou mesa. O [executor](aplicacao/executor-operacoes.md) coordena identidade, ACL, confirmação e despacho explícito para os casos de uso; estes validam invariantes e usam portas de persistência ou mesa. O adapter da mesa traduz comandos para seu equipamento. Não executar shell ou código recebido de modelo; seleção explícita, sem fallback automático.

O código atual em `src/jev-provider.js` usa parser local e escolha Jev concordante; `src/jev-mixed-batch.js` recebe projeções canônicas de 2–4 itens, sem interpretação independente do texto original. Há lotes limitados com confirmação e revalidação no serviço; [integração atual](../sistema-atual/especificacoes/integracao-jev.md) e [matriz](../historico/jev/matriz.md) registram limites e testes. Isso não implementa este contrato. Sessões e retornos da implementação antiga não são automaticamente equivalentes a evento e saída dos novos domínios.

## Contratos estruturados propostos

Os blocos seguintes usam a convenção documental `soundcraft.entidade.v1`; `harness.v1` é a versão proposta do protocolo comum. Os nomes indicados são canônicos para este desenho, não provam campos persistidos ou implementados. Objeto fechado: chaves adicionais são inválidas, exceto objetos `atributos` e `parametros`, limitados pelo esquema de domínio ou operação indicado. Obrigatório significa presente e não nulo, salvo indicação explícita. Identificadores são textos não vazios e opacos; datas seguem RFC 3339 UTC. Campos ausentes não equivalem a zero, falso, vazio ou ausência física. Um JSON Schema executável futuro pode formalizar estes contratos, discriminadores e `oneOf`; o bloco documental atual não é esse schema nem garante comparação automatizada.

### Pedido

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_pedido",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; valor fixo harness.v1"
    },
    {
      "nome": "pedido_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; identificador opaco gerado localmente, unico entre pedidos ativos e estavel durante seu ciclo; nao e credencial"
    },
    {
      "nome": "texto",
      "tipo": "texto",
      "restricoes": "obrigatorio; nao vazio; tamanho maximo por politica e capacidade; sem truncamento silencioso"
    },
    {
      "nome": "origem",
      "tipo": "enum",
      "restricoes": "obrigatorio; texto ou transcricao"
    },
    {
      "nome": "origem_voz",
      "tipo": "referencia ou nulo",
      "restricoes": "obrigatorio; referencia verificada a modelo.origem_captura_voz quando conhecida e autorizada; nao autentica falante",
      "campos": [
        {
          "nome": "tipo",
          "tipo": "texto",
          "restricoes": "obrigatorio; valor fixo modelo.origem_captura_voz"
        },
        {
          "nome": "id",
          "tipo": "texto",
          "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
        },
        {
          "nome": "escopo",
          "tipo": "texto ou nulo",
          "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
        }
      ]
    },
    {
      "nome": "provedor",
      "tipo": "texto",
      "restricoes": "obrigatorio; selecionado explicitamente pela configuracao local"
    },
    {
      "nome": "consentimento_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; referencia a concessao local valida para provedor, dados e finalidade no momento da chamada; revogacao invalida resultado pendente; formato e persistencia da concessao pendentes"
    },
    {
      "nome": "retrato_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; identifica retrato usado"
    },
    {
      "nome": "catalogo_versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; identificador imutavel da projecao para este pedido e solicitante; muda quando projecao ou politica mudar"
    }
  ],
  "referencias_entidades": [
    "modelo.origem_captura_voz"
  ],
  "limitacoes": "Proposto; validação executável e integração pendentes."
}
```

### Contexto

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_contexto",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; harness.v1"
    },
    {
      "nome": "retrato_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; referencia local opaca unica por montagem"
    },
    {
      "nome": "gerado_em",
      "tipo": "data-hora",
      "restricoes": "obrigatorio; coleta nao implica atomicidade entre fontes"
    },
    {
      "nome": "completude",
      "tipo": "enum",
      "restricoes": "obrigatorio; completa_no_escopo somente se todas fontes do escopo foram avaliadas e incluidas; parcial se qualquer fonte falha, e omitida ou nao e avaliada; nao significa completude da mesa"
    },
    {
      "nome": "escopo",
      "tipo": "texto",
      "restricoes": "obrigatorio; descricao do escopo autorizado e limites de origem"
    },
    {
      "nome": "entidades",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; pode ser vazia quando explicitamente sem dados; tipos e atributos permitidos por politica e dominio",
      "campos": [
        {
          "nome": "ref",
          "tipo": "referencia",
          "restricoes": "obrigatorio; identidade tipada e escopo",
          "campos": [
            {
              "nome": "tipo",
              "tipo": "texto",
              "restricoes": "obrigatorio; id do contrato de dominio existente, por exemplo modelo.canal"
            },
            {
              "nome": "id",
              "tipo": "texto",
              "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
            },
            {
              "nome": "escopo",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
            }
          ]
        },
        {
          "nome": "fonte",
          "tipo": "proveniencia",
          "restricoes": "obrigatorio; cadastro, observacao ou derivado",
          "campos": [
            {
              "nome": "origem",
              "tipo": "enum",
              "restricoes": "obrigatorio; cadastro, observacao_mesa ou derivado"
            },
            {
              "nome": "revisao",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; token de fonte verificavel; null se indisponivel e nao autoriza alteracao que a exija"
            },
            {
              "nome": "observado_em",
              "tipo": "data-hora ou nulo",
              "restricoes": "obrigatorio; momento de coleta para observacao, null se nao aplicavel"
            }
          ]
        },
        {
          "nome": "atributos",
          "tipo": "objeto",
          "restricoes": "obrigatorio; somente atributos autorizados do dominio, conforme contrato de origem; valores ausentes sao desconhecidos"
        },
        {
          "nome": "relacoes",
          "tipo": "lista de referencia",
          "restricoes": "obrigatorio; liga campo de referencia declarado pelo dominio a alvo verificavel no retrato; vazia nao prova inexistencia",
          "campos": [
            {
              "nome": "campo",
              "tipo": "texto",
              "restricoes": "obrigatorio; nome exato do campo de relacao definido no contrato da entidade de origem"
            },
            {
              "nome": "alvo",
              "tipo": "referencia",
              "restricoes": "obrigatorio; resolve em entidades do mesmo retrato",
              "campos": [
                {
                  "nome": "tipo",
                  "tipo": "texto",
                  "restricoes": "obrigatorio; id do contrato de dominio existente, por exemplo modelo.canal"
                },
                {
                  "nome": "id",
                  "tipo": "texto",
                  "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
                },
                {
                  "nome": "escopo",
                  "tipo": "texto ou nulo",
                  "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
                }
              ]
            }
          ]
        }
      ]
    },
    {
      "nome": "observacoes",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; pode ser vazia; nao confundir observacao com cadastro",
      "campos": [
        {
          "nome": "alvo",
          "tipo": "referencia",
          "restricoes": "obrigatorio; resolve em entidades do retrato",
          "campos": [
            {
              "nome": "tipo",
              "tipo": "texto",
              "restricoes": "obrigatorio; id do contrato de dominio existente, por exemplo modelo.canal"
            },
            {
              "nome": "id",
              "tipo": "texto",
              "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
            },
            {
              "nome": "escopo",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
            }
          ]
        },
        {
          "nome": "propriedade",
          "tipo": "texto",
          "restricoes": "obrigatorio; propriedade reconhecida na capacidade local"
        },
        {
          "nome": "valor",
          "tipo": "valor JSON ou nulo",
          "restricoes": "obrigatorio; null somente com estado desconhecido"
        },
        {
          "nome": "estado",
          "tipo": "enum",
          "restricoes": "obrigatorio; conhecido ou desconhecido"
        },
        {
          "nome": "unidade",
          "tipo": "texto ou nulo",
          "restricoes": "obrigatorio; explicita quando pertinente"
        },
        {
          "nome": "fonte",
          "tipo": "proveniencia",
          "restricoes": "obrigatorio; origem observacao_mesa, revisao e horario verificaveis quando existentes",
          "campos": [
            {
              "nome": "origem",
              "tipo": "enum",
              "restricoes": "obrigatorio; cadastro, observacao_mesa ou derivado"
            },
            {
              "nome": "revisao",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; token de fonte verificavel; null se indisponivel e nao autoriza alteracao que a exija"
            },
            {
              "nome": "observado_em",
              "tipo": "data-hora ou nulo",
              "restricoes": "obrigatorio; momento de coleta para observacao, null se nao aplicavel"
            }
          ]
        }
      ]
    }
  ],
  "referencias_entidades": [
    "modelo.evento",
    "modelo.etapa_evento",
    "modelo.participante_evento",
    "modelo.uso_equipamento_evento",
    "modelo.equipamento",
    "modelo.equipamento_mesa",
    "modelo.canal",
    "modelo.saida_digital",
    "modelo.envio"
  ],
  "limitacoes": "Projecao da aplicacao; modelos de evento e mesa ainda propostos e nao equivalem a tabelas atuais. Sem garantia de revisao ou snapshot atomico."
}
```

### Catálogo

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_catalogo",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; revisao do catalogo projetado"
    },
    {
      "nome": "completude",
      "tipo": "enum",
      "restricoes": "obrigatorio; completa_no_escopo ou parcial"
    },
    {
      "nome": "operacoes",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; ids unicos; somente implementadas, habilitadas e autorizadas para exposicao",
      "campos": [
        {
          "nome": "id",
          "tipo": "texto",
          "restricoes": "obrigatorio; identificador estavel atribuido pelo sistema"
        },
        {
          "nome": "descricao",
          "tipo": "texto",
          "restricoes": "obrigatorio; significado para interpretacao"
        },
        {
          "nome": "parametros",
          "tipo": "lista de objeto",
          "restricoes": "obrigatorio; nomes unicos; esquema completo por operacao",
          "campos": [
            {
              "nome": "nome",
              "tipo": "texto",
              "restricoes": "obrigatorio"
            },
            {
              "nome": "tipo",
              "tipo": "enum",
              "restricoes": "obrigatorio; texto, numero, inteiro, booleano, enum, referencia, objeto ou lista"
            },
            {
              "nome": "obrigatorio",
              "tipo": "booleano",
              "restricoes": "obrigatorio"
            },
            {
              "nome": "restricoes",
              "tipo": "objeto",
              "restricoes": "obrigatorio; enum, unidades, faixas, nulidade e tipo de referencia quando pertinentes; para objeto ou lista inclui schema JSON Schema 2020-12 de propriedades ou itens; vazio se nao aplicavel"
            }
          ]
        },
        {
          "nome": "efeito",
          "tipo": "enum",
          "restricoes": "obrigatorio; leitura, cadastro, mesa ou administracao"
        },
        {
          "nome": "capacidade",
          "tipo": "texto ou nulo",
          "restricoes": "obrigatorio; capacidade exigida ou null quando nao aplicavel"
        },
        {
          "nome": "confirmacao",
          "tipo": "enum",
          "restricoes": "obrigatorio; exigida ou politica_local"
        },
        {
          "nome": "revisao_exigida",
          "tipo": "booleano",
          "restricoes": "obrigatorio; revalidacao local conforme operacao"
        }
      ]
    }
  ],
  "referencias_entidades": [],
  "limitacoes": "Autorizacao real e regras de operacao nao derivam do catalogo recebido pelo modelo."
}
```

### Capacidades do adapter

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_capacidades_adapter",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "provedor",
      "tipo": "texto",
      "restricoes": "obrigatorio; id selecionado explicitamente"
    },
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; versao da declaracao do adapter"
    },
    {
      "nome": "multiplas_acoes",
      "tipo": "enum",
      "restricoes": "obrigatorio; suportado, limitado ou desconhecido; nao garante qualidade"
    },
    {
      "nome": "saida_estruturada",
      "tipo": "enum",
      "restricoes": "obrigatorio; nativa, traduzida ou desconhecida"
    },
    {
      "nome": "limite_entrada",
      "tipo": "inteiro ou nulo",
      "restricoes": "obrigatorio; limite positivo conhecido na unidade descrita; null desconhecido"
    },
    {
      "nome": "unidade_limite",
      "tipo": "enum ou nulo",
      "restricoes": "obrigatorio; caracteres, bytes ou tokens; null quando limite desconhecido"
    },
    {
      "nome": "cancelamento",
      "tipo": "enum",
      "restricoes": "obrigatorio; suportado, melhor_esforco ou desconhecido; nao garante estorno; refere-se ao transporte local, nao a parada ou ausencia de custo no provedor"
    },
    {
      "nome": "observacoes",
      "tipo": "texto",
      "restricoes": "obrigatorio; limites de versao e suporte, sem segredos"
    }
  ],
  "referencias_entidades": [],
  "limitacoes": "Proposto; validação executável e integração pendentes."
}
```

### Resultado de interpretação

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.harness_resultado",
  "estado": "proposto",
  "fonte": "docs/especificacoes/harness-interpretacao.md",
  "campos": [
    {
      "nome": "versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; harness.v1"
    },
    {
      "nome": "pedido_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; igual ao pedido"
    },
    {
      "nome": "retrato_id",
      "tipo": "texto",
      "restricoes": "obrigatorio; igual ao pedido"
    },
    {
      "nome": "catalogo_versao",
      "tipo": "texto",
      "restricoes": "obrigatorio; igual ao pedido"
    },
    {
      "nome": "tipo",
      "tipo": "enum",
      "restricoes": "obrigatorio; proposta, esclarecimento, erro ou cancelado"
    },
    {
      "nome": "acoes",
      "tipo": "lista de objeto",
      "restricoes": "obrigatorio; nao vazia apenas para proposta, vazia nos demais tipos; ordem e significativa",
      "campos": [
        {
          "nome": "posicao",
          "tipo": "inteiro",
          "restricoes": "obrigatorio; consecutivo, inicia em 1"
        },
        {
          "nome": "operacao_id",
          "tipo": "texto",
          "restricoes": "obrigatorio; presente no catalogo do pedido"
        },
        {
          "nome": "parametros",
          "tipo": "objeto",
          "restricoes": "obrigatorio; somente chaves e valores validados pelo contrato da operacao; referencias pertencem ao retrato"
        },
        {
          "nome": "trecho",
          "tipo": "texto",
          "restricoes": "obrigatorio; trecho da mensagem associado; nao prova completude ou intencao"
        }
      ]
    },
    {
      "nome": "esclarecimento",
      "tipo": "objeto ou nulo",
      "restricoes": "obrigatorio; nao nulo se e somente se tipo esclarecimento; null nos demais tipos",
      "campos": [
        {
          "nome": "pergunta",
          "tipo": "texto",
          "restricoes": "obrigatorio; identifica informacao faltante ou ambigua"
        },
        {
          "nome": "opcoes",
          "tipo": "lista de referencia",
          "restricoes": "obrigatorio; somente referencias locais verificaveis; pode ser vazia",
          "campos": [
            {
              "nome": "tipo",
              "tipo": "texto",
              "restricoes": "obrigatorio; id do contrato de dominio existente, por exemplo modelo.canal"
            },
            {
              "nome": "id",
              "tipo": "texto",
              "restricoes": "obrigatorio; identificador local opaco, unico no escopo do retrato"
            },
            {
              "nome": "escopo",
              "tipo": "texto ou nulo",
              "restricoes": "obrigatorio; identificador da mesa ou evento quando necessario para unicidade; null somente se nao aplicavel"
            }
          ]
        }
      ]
    },
    {
      "nome": "erro",
      "tipo": "objeto ou nulo",
      "restricoes": "obrigatorio; nao nulo se e somente se tipo erro; null nos demais tipos",
      "campos": [
        {
          "nome": "codigo",
          "tipo": "enum",
          "restricoes": "obrigatorio; entrada_invalida, nao_autorizado, limite, configuracao, indisponivel, timeout, resposta_invalida ou contexto_obsoleto; nao_autorizado e produzido apenas pelo controle local, nunca por decisao do modelo"
        },
        {
          "nome": "mensagem",
          "tipo": "texto",
          "restricoes": "obrigatorio; sanitizada, sem credenciais ou conteudo sensivel"
        }
      ]
    }
  ],
  "referencias_entidades": [],
  "limitacoes": "Confianca nao e autorizacao; nenhum resultado executa acoes. Codigos sao proposta comum, nao afirmam distincao no adapter atual."
}
```

### Semântica do contrato e fronteira de chamada

O catálogo usa `restricoes` como objeto fechado: chaves opcionais `enum` (lista não vazia de valores do tipo), `minimo` e `maximo` (números finitos inclusivos), `unidade` (texto), `tipo` (ID de domínio exigido para referência), `nulo_permitido` (booleano) e `schema` (objeto JSON Schema 2020-12 sem referências remotas; obrigatório para objeto ou lista). Quando omitido, `nulo_permitido` é falso; parâmetros desconhecidos, números não finitos e valores fora da restrição são recusados. Cada catálogo deve definir limites necessários e revisões próprias da operação; schemas compostos e seus identificadores precisam ser validados localmente antes da publicação. Este vocabulário é proposta documental; compatibilidade com subconjuntos de schema dos fornecedores depende do adapter.

### Validação semântica restrita após o preflight estrutural

`validarSemanticaLote({ preflight, catalogo })` é uma etapa pura separada do preflight estrutural: recebe um resultado estrutural válido já produzido por `preflightLoteProposto` e não altera, substitui nem alarga o contrato dessa função. Rejeita preflight não válido ou ausente como `incompleto`. Retorna `invalido` com erro e posição/parâmetro diante de restrição inválida ou valor violador; retorna `incompleto` com as posições/parâmetros que exigem schema; retorna `valido_no_recorte` quando todas as verificações suportadas passam. Esse último estado significa apenas que os parâmetros escalares avaliáveis nesta fatia passaram; não significa intenção correta, capacidade real, autorização ou liberação de execução. A função não produz nem altera plano.

Nesta decisão local, `tipo: "enum"` exige `restricoes.enum` não vazia, evitando aceitar qualquer escalar sem domínio declarado. A lista enum contém valores primitivos JSON do tipo declarado; cada valor da ação deve corresponder exatamente a um membro. Para `numero` e `inteiro`, `minimo` e `maximo`, quando presentes, devem ser finitos, aplicáveis a esses tipos e coerentes (`minimo <= maximo`); comparação é inclusiva. `enum` e os limites só restringem o que foi explicitamente declarado. Não há busca, inferência ou preenchimento de limites a partir da mesa. Restrições desconhecidas ou malformadas invalidam o lote inteiro, com posição e parâmetro; nenhum resultado parcial é produzido.

Parâmetros `objeto` e `lista` presentes em uma ação tornam o resultado `incompleto` neste recorte, com ou sem campo `schema`; enum em referência também fica incompleto, pois este passo não duplica a resolução estrutural do preflight. Campo `schema` ausente ou não-objeto não é validado como válido. A função não executa nem implementa subconjunto de JSON Schema 2020-12, não inspeciona a semântica do schema e não trata `schema` como prova de validação. Referências permanecem avaliadas estruturalmente pelo preflight existente, sem duplicação neste passo. Ausência de `unidade` ou restrição não autoriza uso físico; esta etapa não interpreta unidades nem limites operacionais.

Há divergência documental ainda pendente: esta especificação existente nomeia JSON Schema 2020-12 para objetos/listas, enquanto `docs/arquitetura.md` mantém a escolha do formato, versão, migração e implementação do validador como candidatas/decisões pendentes. A implementação local mantém objetos/listas `incompletos` até essa decisão e não resolve nem altera a arquitetura.

O resultado é uma união exclusiva: `proposta` exige pelo menos uma ação e os dois outros campos nulos; `esclarecimento` exige ações vazias, objeto de esclarecimento e erro nulo; `erro` exige ações vazias, esclarecimento nulo e objeto de erro; `cancelado` exige ações vazias e ambos nulos. `nao_autorizado` pode ser produzido pelo serviço local ao compor o resultado, nunca concedido ou decidido pela LLM. O harness gera `cancelado` ao receber cancelamento local e descarta qualquer resposta tardia; deve solicitar interrupção ao transporte quando possível. Abort não garante término do processamento remoto ou ausência de cobrança.

O serviço guarda fora da projeção o contexto do ator resolvido pelo sistema, a revisão imutável da seleção do provedor, consentimento e associação da proposta ao pedido. Na voz por microfone, o ator é o participante da atribuição persistida, sem autenticação do falante; a identificação das demais interfaces permanece a definir. Confere vínculos e revogação antes da chamada, ao receber resultado e antes de cada execução. O identificador no JSON não é prova de identidade nem autorização. Se uma fonte não puder ser lida, o retrato é parcial; se a informação necessária estiver ausente, deve ser solicitada ou o pedido recusado. Fontes não atômicas não formam uma revisão transacional comum. A disponibilidade de versões confiáveis, o tempo máximo de validade e o mecanismo de concessão/revogação ainda dependem de contratos e testes locais.

## Gestão do contexto e execução

O retrato é montado a partir das fontes locais autorizadas. Evento pode referenciar participantes, etapas e usos de equipamento; uso pode ser coletivo, sem pessoa. Mesa possui canais e saídas digitais; envio relaciona canal e saída, sem confundir seu fader com o fader geral. São modelos propostos; relações, capacidades e identificadores só são incluídos quando uma fonte local os comprova. Para voz, o participante e seus papéis são resolvidos pelo vínculo persistido e ACL, não pela LLM ou por autenticação de falante; o vínculo não prova quem fala. A etapa não altera automaticamente os acessos, conforme [gestão de acesso](dominio/acesso/gestao-acesso.md).

O escopo pretendido é enviar catálogo completo **disponibilizado ao solicitante** e retrato operacional autorizado, mediante consentimento. O serviço decide quais campos podem sair; segredos, credenciais, tokens e backups são excluídos. IP, retenção do fornecedor, orçamento, limites exatos, cache e critério de expiração exigem decisão; até então não liberar envio dos dados correspondentes por presunção. Não interpretar omissão por privacidade como inexistência; se faltar dado necessário ou tamanho exceder o limite conhecido, solicitar esclarecimento ou retornar `limite`; não cortar nem executar parcialmente. Uma nova chamada ou fragmentação exige política e consentimento adequados, sem repetição automática. A seleção do provedor é explícita; alteração durante espera invalida resultado.

O serviço recebe proposta somente se todos os IDs, versões, campos e parâmetros forem válidos, o pedido completo estiver representado e a associação ação/alvo/valor estiver demonstrada pela estratégia e testes. Validade estrutural não comprova intenção, correção semântica ou autorização. Ausência, homônimos, negação com escopo incerto, parâmetros ou unidades implícitos geram esclarecimento, sem executar subconjunto. Nenhuma pontuação concede acesso. Identidade e ACL são locais e verificadas também para leitura de dados e retorno de resultados.

O executor apresenta efeitos e solicita confirmação quando exigida; vincula-a à proposta e revisões. Antes de cada ação revalida identidade, ACL, capacidade, referência, política, revisões e confirmação aplicáveis. Uma lista é sequencial e para no primeiro erro, recusa, cancelamento ou contexto obsoleto; os itens anteriores conservam seus efeitos e posteriores são não tentados. Para uma ação já enviada, cancelamento não prova que não ocorreu; retorno deve distinguir sucesso local confirmado, envio sem confirmação física, entrega desconhecida e não tentado. Não repetir comandos de entrega incerta nem presumir rollback ou transação entre SQLite e mesa. O formato exato dos resultados de execução e a atomicidade de cada operação pertencem ao executor e seguem pendentes.

## Exemplos de contrato

Todos os IDs, operações e valores seguintes são **fictícios**, exclusivamente para ilustrar o formato futuro; os IDs de operação não liberam funções. `contexto` e `catalogo` abaixo são compartilhados pelos quatro pedidos; limites são hipóteses do exemplo, não limites universais nem capacidades comprovadas. O retrato é parcial: não comprova que a mesa pertence ao evento, a ligação de microfone ao canal ou a identidade e ACL da pessoa; não inclui o envio observado. Nenhuma autorização pode ser inferida dele. A solicitação conceitual de interpretação é a composição de `pedido`, `contexto`, `catalogo` e `capacidades_adapter`; somente a projeção consentida chega ao provedor. O sinal local de cancelamento e prazo acompanha a chamada fora do JSON. A saída de `interpretar` é o `modelo.harness_resultado`; nenhum exemplo executa efeitos.

### Dados compartilhados

```json
{
  "contexto": {
    "versao": "harness.v1",
    "retrato_id": "r-1",
    "gerado_em": "2026-11-27T12:00:00Z",
    "completude": "parcial",
    "escopo": "exemplo ficticio; subconjunto ilustrativo",
    "entidades": [
      {
        "ref": {
          "tipo": "modelo.evento",
          "id": "evento-A",
          "escopo": null
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "ev-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Culto"
        },
        "relacoes": [
          {
            "campo": "etapas",
            "alvo": {
              "tipo": "modelo.etapa_evento",
              "id": "etapa-A",
              "escopo": "evento-A"
            }
          },
          {
            "campo": "participantes",
            "alvo": {
              "tipo": "modelo.participante_evento",
              "id": "participante-A",
              "escopo": "evento-A"
            }
          },
          {
            "campo": "usosEquipamento",
            "alvo": {
              "tipo": "modelo.uso_equipamento_evento",
              "id": "uso-A",
              "escopo": "evento-A"
            }
          }
        ]
      },
      {
        "ref": {
          "tipo": "modelo.etapa_evento",
          "id": "etapa-A",
          "escopo": "evento-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "et-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Passagem"
        },
        "relacoes": [
          {
            "campo": "evento",
            "alvo": {
              "tipo": "modelo.evento",
              "id": "evento-A",
              "escopo": null
            }
          }
        ]
      },
      {
        "ref": {
          "tipo": "modelo.equipamento_mesa",
          "id": "mesa-A",
          "escopo": null
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "mesa-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Mesa A"
        },
        "relacoes": [
          {
            "campo": "canais",
            "alvo": {
              "tipo": "modelo.canal",
              "id": "ch-3",
              "escopo": "mesa-A"
            }
          },
          {
            "campo": "saidasDigitais",
            "alvo": {
              "tipo": "modelo.saida_digital",
              "id": "aux-2",
              "escopo": "mesa-A"
            }
          }
        ]
      },
      {
        "ref": {
          "tipo": "modelo.canal",
          "id": "ch-3",
          "escopo": "mesa-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "ch-rev-1",
          "observado_em": null
        },
        "atributos": {
          "codigo": "3",
          "nome": "Voz"
        },
        "relacoes": []
      },
      {
        "ref": {
          "tipo": "modelo.saida_digital",
          "id": "aux-2",
          "escopo": "mesa-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "aux-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "AUX 2"
        },
        "relacoes": []
      },
      {
        "ref": {
          "tipo": "modelo.pessoa",
          "id": "pessoa-A",
          "escopo": null
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "pessoa-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Ana"
        },
        "relacoes": []
      },
      {
        "ref": {
          "tipo": "modelo.participante_evento",
          "id": "participante-A",
          "escopo": "evento-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "participante-rev-1",
          "observado_em": null
        },
        "atributos": {},
        "relacoes": [
          {
            "campo": "evento",
            "alvo": {
              "tipo": "modelo.evento",
              "id": "evento-A",
              "escopo": null
            }
          },
          {
            "campo": "pessoa",
            "alvo": {
              "tipo": "modelo.pessoa",
              "id": "pessoa-A",
              "escopo": null
            }
          }
        ]
      },
      {
        "ref": {
          "tipo": "modelo.equipamento",
          "id": "microfone-A",
          "escopo": null
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "equip-rev-1",
          "observado_em": null
        },
        "atributos": {
          "nome": "Microfone A"
        },
        "relacoes": []
      },
      {
        "ref": {
          "tipo": "modelo.uso_equipamento_evento",
          "id": "uso-A",
          "escopo": "evento-A"
        },
        "fonte": {
          "origem": "cadastro",
          "revisao": "uso-rev-1",
          "observado_em": null
        },
        "atributos": {},
        "relacoes": [
          {
            "campo": "evento",
            "alvo": {
              "tipo": "modelo.evento",
              "id": "evento-A",
              "escopo": null
            }
          },
          {
            "campo": "participante",
            "alvo": {
              "tipo": "modelo.participante_evento",
              "id": "participante-A",
              "escopo": "evento-A"
            }
          },
          {
            "campo": "equipamento",
            "alvo": {
              "tipo": "modelo.equipamento",
              "id": "microfone-A",
              "escopo": null
            }
          }
        ]
      }
    ],
    "observacoes": [
      {
        "alvo": {
          "tipo": "modelo.canal",
          "id": "ch-3",
          "escopo": "mesa-A"
        },
        "propriedade": "mute",
        "valor": false,
        "estado": "conhecido",
        "unidade": null,
        "fonte": {
          "origem": "observacao_mesa",
          "revisao": "obs-1",
          "observado_em": "2026-11-27T11:59:59Z"
        }
      }
    ]
  },
  "catalogo": {
    "versao": "catalogo-exemplo-1",
    "completude": "parcial",
    "operacoes": [
      {
        "id": "exemplo.mute_canal",
        "descricao": "Silenciar um canal.",
        "parametros": [
          {
            "nome": "canal",
            "tipo": "referencia",
            "obrigatorio": true,
            "restricoes": {
              "tipo": "modelo.canal"
            }
          }
        ],
        "efeito": "mesa",
        "capacidade": "exemplo.mute",
        "confirmacao": "exigida",
        "revisao_exigida": true
      },
      {
        "id": "exemplo.nivel_envio",
        "descricao": "Ajustar nivel relativo de envio de canal para saida.",
        "parametros": [
          {
            "nome": "canal",
            "tipo": "referencia",
            "obrigatorio": true,
            "restricoes": {
              "tipo": "modelo.canal"
            }
          },
          {
            "nome": "saida",
            "tipo": "referencia",
            "obrigatorio": true,
            "restricoes": {
              "tipo": "modelo.saida_digital"
            }
          },
          {
            "nome": "variacao",
            "tipo": "numero",
            "obrigatorio": true,
            "restricoes": {
              "unidade": "pontos"
            }
          }
        ],
        "efeito": "mesa",
        "capacidade": "exemplo.envio_relativo",
        "confirmacao": "exigida",
        "revisao_exigida": true
      }
    ]
  },
  "capacidades_adapter": {
    "provedor": "provedor-exemplo",
    "versao": "1",
    "multiplas_acoes": "desconhecido",
    "saida_estruturada": "traduzida",
    "limite_entrada": null,
    "unidade_limite": null,
    "cancelamento": "melhor_esforco",
    "observacoes": "Apenas ilustrativo; nenhuma capacidade foi comprovada."
  }
}
```

### Uma ação

```json
{
  "pedido": {
    "versao": "harness.v1",
    "pedido_id": "p-1",
    "texto": "silencie o canal 3",
    "origem": "transcricao",
    "origem_voz": null,
    "provedor": "provedor-exemplo",
    "consentimento_id": "consentimento-exemplo",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1"
  },
  "resultado": {
    "versao": "harness.v1",
    "pedido_id": "p-1",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1",
    "tipo": "proposta",
    "acoes": [
      {
        "posicao": 1,
        "operacao_id": "exemplo.mute_canal",
        "parametros": {
          "canal": {
            "tipo": "modelo.canal",
            "id": "ch-3",
            "escopo": "mesa-A"
          }
        },
        "trecho": "silencie o canal 3"
      }
    ],
    "esclarecimento": null,
    "erro": null
  }
}
```

Verificar referência, capacidade de mute, ACL, revisão e confirmação. Envio à mesa não comprova efeito.

### Duas ações

```json
{
  "pedido": {
    "versao": "harness.v1",
    "pedido_id": "p-2",
    "texto": "silencie o canal 3 e reduza o canal 3 no AUX 2 em 5 pontos",
    "origem": "transcricao",
    "origem_voz": null,
    "provedor": "provedor-exemplo",
    "consentimento_id": "consentimento-exemplo",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1"
  },
  "resultado": {
    "versao": "harness.v1",
    "pedido_id": "p-2",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1",
    "tipo": "proposta",
    "acoes": [
      {
        "posicao": 1,
        "operacao_id": "exemplo.mute_canal",
        "parametros": {
          "canal": {
            "tipo": "modelo.canal",
            "id": "ch-3",
            "escopo": "mesa-A"
          }
        },
        "trecho": "silencie o canal 3"
      },
      {
        "posicao": 2,
        "operacao_id": "exemplo.nivel_envio",
        "parametros": {
          "canal": {
            "tipo": "modelo.canal",
            "id": "ch-3",
            "escopo": "mesa-A"
          },
          "saida": {
            "tipo": "modelo.saida_digital",
            "id": "aux-2",
            "escopo": "mesa-A"
          },
          "variacao": -5
        },
        "trecho": "reduza o canal 3 no AUX 2 em 5 pontos"
      }
    ],
    "esclarecimento": null,
    "erro": null
  }
}
```

A proposta inteira só é aceitável após verificar associação e ordem conforme estratégia testada; nenhuma verificação elimina a possibilidade de erro semântico; o ajuste relativo também exige observação atual e revisão do envio. Como não há essa observação no retrato ilustrado, a execução deve ser bloqueada até consulta autorizada e nova revisão; nunca inventar nível.

### Ambiguidade

```json
{
  "pedido": {
    "versao": "harness.v1",
    "pedido_id": "p-3",
    "texto": "reduza o volume no meu retorno",
    "origem": "transcricao",
    "origem_voz": null,
    "provedor": "provedor-exemplo",
    "consentimento_id": "consentimento-exemplo",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1"
  },
  "resultado": {
    "versao": "harness.v1",
    "pedido_id": "p-3",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1",
    "tipo": "esclarecimento",
    "acoes": [],
    "esclarecimento": {
      "pergunta": "Qual canal, saída e variação com unidade você deseja?",
      "opcoes": []
    },
    "erro": null
  }
}
```

Sem canal, saída e quantidade verificáveis, nenhuma ação é proposta ou aplicada.

### Falha

```json
{
  "pedido": {
    "versao": "harness.v1",
    "pedido_id": "p-4",
    "texto": "silencie o canal 3",
    "origem": "transcricao",
    "origem_voz": null,
    "provedor": "provedor-exemplo",
    "consentimento_id": "consentimento-exemplo",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1"
  },
  "resultado": {
    "versao": "harness.v1",
    "pedido_id": "p-4",
    "retrato_id": "r-1",
    "catalogo_versao": "catalogo-exemplo-1",
    "tipo": "erro",
    "acoes": [],
    "esclarecimento": null,
    "erro": {
      "codigo": "timeout",
      "mensagem": "O provedor não respondeu no prazo."
    }
  }
}
```

Sem proposta, confirmação ou execução; o prazo não garante que o provedor não tenha processado ou cobrado a chamada.

## Protocolos, interoperabilidade e avaliação

A versão de contrato é do sistema; a projeção para cada fornecedor pode ser diferente. O adapter recebe somente dados aprovados para a chamada. `Choice` Jev seleciona uma opção fechada; perguntas independentes não garantem associação entre parâmetros ou ordem. O [adapter Jev](integracoes/adapters/jev.md) é a fonte para tradução e estratégia ainda não comprovada. Uma API com ferramentas ou JSON estruturado pode representar outra estratégia; nenhuma libera execução nem garante completude. MCP é uma possível interface externa de descoberta e invocação de ferramentas, não componente obrigatório do harness e não substitui ACL. Referências oficiais consultadas em 27/11/2026: [JSON Schema](https://json-schema.org/specification), [MCP tools, versão 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) e [Choice Jev](https://docs.typesafe.ai/primitives/choice.md).

Antes de liberar implementação, criar schema executável e validadores independentes, catálogo efetivo por operação e adaptadores testados com o mesmo contrato. Exercitar frases com várias ações, associação, ordem, omissão, negação, dados conflitantes, permissões, alterações concorrentes, valores inválidos, limite, falha e cancelamento com provedores e mesa simulados; testes de segurança devem demonstrar ausência de caminhos alternativos ao executor. Avaliar precisão e completude com dados rotulados, inclusive falsos positivos, separadamente para cada provedor e versão; métricas, limiares e orçamento precisam de definição. Ensaios reais de serviço e de mesa exigem acionamento explícito, operador, política de privacidade e evidências; testes de estrutura não medem qualidade do modelo.
