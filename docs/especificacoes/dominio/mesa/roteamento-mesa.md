---
nome: "Roteamento da mesa"
resumo: "Modelo de domínio proposto para roteamento da mesa."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["equipamento-mesa.md"]
---
## Situação atual

- Entregas: SOUNDCRAFT-FX-PATCH-MATRIZ, MESA-PATCH-CADASTRO, MESA-PATCH-CONFERENCIA-ABERTURA

# Roteamento da mesa

Um roteamento relaciona pontos de sinal compatíveis. Exemplos: porta física de entrada para entrada digital; mixagem para porta física de saída; origem ou ponto de captação para uma via USB DAW; via USB de retorno para uma entrada da mesa. A porta USB pode transportar múltiplas vias em ambos os sentidos. A direção da porta, número de vias e possibilidades de patch dependem do equipamento e da configuração. Não impor uma cardinalidade universal um-para-um nem assumir que toda via USB é uma saída com fader próprio. Identificação das portas embutidas, critérios de compatibilidade, ciclos e regras de alteração ainda precisam ser especificados.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.roteamento_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/roteamento-mesa.md",
  "campos": [
    {
      "nome": "origem",
      "tipo": "referencia a ponto de sinal",
      "restricoes": "porta, canal, mixagem ou ponto suportado; tipo e identidade dependem do equipamento; Classificação: relação/visão para origem, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "destino",
      "tipo": "referencia a ponto de sinal",
      "restricoes": "entrada digital, porta ou fluxo suportado; tipo e identidade dependem do equipamento; Classificação: relação/visão para destino, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "pontoCaptacao",
      "tipo": "referencia ou valor",
      "restricoes": "quando aplicavel; ponto de sinal e dependencia de fader conforme mesa e configuracao; Classificação: relação/visão para pontoCaptacao, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    },
    {
      "nome": "via",
      "tipo": "identificacao de via",
      "restricoes": "quando aplicavel em interface multicanal; formato e escopo pendentes; Classificação: relação/visão para via, não um valor do processador. Se é cadastrada pelo sistema ou observada na mesa, e sua persistência, ainda depende da fonte; definir no contrato de origem para não duplicar estado."
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa",
    "modelo.entrada_digital",
    "modelo.saida_digital",
    "modelo.canal"
  ],
  "operacoes": [
    {
      "nome": "correspondeExtremos",
      "estado": "proposto_incompleto",
      "entrada": "origem e destino",
      "saida": "resultado de correspondência ou desconhecido",
      "regras": "Compara extremos registrados; não prova que o patch físico esteja aplicado ou que exista relação 1:1."
    }
  ],
  "limitacoes": "Modelo de dominio proposto; nao implementado nem validado em equipamento. Formato de persistencia, metodos e limites dependem de especificacao. Metodos propostos incompletos: tipos executaveis, erros, capacidades e exposicao pendentes; nao implementados."
}
```

## Cadastro do patch observado

O recorte Ui24R usa números de 1 para cima na fronteira da aplicação. Uma rota de `entrada` liga um destino digital de 1 a 24 a uma origem física de 1 a 20. Uma rota de `aux` liga um destino físico de 1 a 10 a uma origem AUX digital de 1 a 10. `origem: null` representa ausência de rota indicada pelo equipamento. Origem de outro tipo, chave ausente ou valor malformado deixa o destino indisponível para cadastro e preserva eventual rota cadastrada. Uma origem pode alimentar mais de um destino.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.patch_mesa_cadastrado",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/mesa/roteamento-mesa.md",
  "campos": [
    {"nome": "mesa", "tipo": "identificador", "restricoes": "Obrigatório. ID estável de equipamento de mesa ativo. Chave de um patch por mesa."},
    {"nome": "revisao", "tipo": "inteiro", "restricoes": "Obrigatório. Avança após gravação. Revisão 0 representa ausência de cadastro na consulta."},
    {"nome": "rotas", "tipo": "lista de objetos", "restricoes": "Obrigatória. Campos tipo (entrada ou aux), destino (inteiro) e origem (inteiro ou nulo). O par tipo e destino é único. Uma origem nula registra desligamento explícito. Os limites são definidos pelo recorte Ui24R acima."}
  ],
  "referencias_entidades": ["modelo.equipamento_mesa", "modelo.roteamento_mesa", "modelo.conexao_mesa"]
}
```

O adapter identifica as chaves de fonte `i.N.src` e `hwoutaux.N.src` no protocolo da Ui24R. `hw.N` e `a.N` indicam as origens admitidas, respectivamente. `none` e valor vazio representam desligamento explícito no recorte. Os demais formatos não integram este cadastro. Número igual entre origem e destino não é pressuposto.

`instalacao patch consultar --mesa ID` lê a revisão e as rotas persistidas. Em `mesa acompanhar`, `{"acao":"revisar_patch"}` mostra a diferença entre rotas cadastradas e as disponíveis na geração atual. Para gravar, envie `{"acao":"confirmar_patch","proposta":"ID"}` com a proposta emitida pela mesma sessão. A ação exige operador local e uma proposta ainda atual. O patch observado deve continuar na mesma geração e revisão de observação. O adapter confere as revisões do patch e da conexão sob a trava de escrita. Uma mudança, desconexão ou confirmação vencida exige nova revisão. Campos operacionais como fader e mute não modificam a revisão de patch.

O [adapter JSON](../../aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json) guarda o conjunto de rotas confirmadas por ID de mesa e revisão. Alterações preservam destinos desconhecidos, e a consulta de um patch ainda ausente retorna revisão zero. Falha ou recusa preservam o último cadastro.

No adapter SQLite experimental, a primeira gravação válida do patch migra o schema v4 para v5 na mesma transação.

## Conferência do patch salvo

**Decisão do usuário (30/12/2026).** O sistema confere o patch salvo com a mesa ao iniciar e avisa a diferença. A voz continua com o patch salvo, mesmo divergente ou não conferido: o risco de atribuir a fala a outra pessoa foi aceito (PU-65). O caso de uso é [conferir o patch salvo](../../aplicacao/casos/mesa/conferir-patch-salvo.md).

### Quando ocorre

- Ao abrir o terminal administrativo (`tui`) e quando `voz escutar` começa a escutar. Uma escuta recusada não abre essa conexão. A simulação por arquivos WAV e os demais comandos não abrem essa conexão.
- Na reconexão da mesa, quando uma rota muda durante o uso e depois de uma confirmação do patch.
- Vale para a mesa do documento da instalação. Cada processo mantém no máximo uma observação para a conferência; a voz iniciada pelo terminal usa a que ele já mantém.
- A observação só lê a mesa. Nenhuma rota é enviada, e a divergência nunca é corrigida na mesa.

A leitura inicial chega em partes. A comparação ocorre após 1 segundo sem nova rota, com limite de 6 segundos desde a abertura da geração. Sem geração em 6 segundos, o resultado é `nao_conferido`, e a observação segue tentando conectar. Os dois prazos são constantes do caso de uso.

### Comparação

Para cada destino de `entrada` e `aux` do recorte Ui24R:

| Salvo | Observado na geração atual | Classificação |
| --- | --- | --- |
| rota | mesma origem, inclusive `null` | igual |
| rota | outra origem reconhecida, inclusive `null` | diferença |
| sem rota | origem reconhecida, inclusive `null` | diferença, com `anterior: null` |
| rota | recebido com origem não reconhecida | não reconhecida |
| rota | não recebido | não recebida |
| sem rota | não reconhecido ou não recebido | ignorado |

Origem não reconhecida pode ser uma mudança real, como um canal ligado à entrada de linha. Ela entra no aviso, mas não pode ser salva por este cadastro.

### Resultados

| Estado | Condição | Aviso |
| --- | --- | --- |
| `conferindo` | aguardando a leitura | não |
| `conferido` | todas as rotas salvas são iguais, sem diferença | não |
| `divergente` | ao menos uma diferença | sim, com as rotas |
| `parcial` | nenhuma diferença, com rota salva não reconhecida ou não recebida | sim, com os destinos |
| `sem_patch_salvo` | revisão 0 do cadastro | orienta revisar e salvar |
| `nao_conferido` | não houve comparação válida | sim, com o motivo |

Os motivos de `nao_conferido` são `conexao_nao_cadastrada`, `mesa_indisponivel`, `conexao_alterada` e `falha_consulta`. A perda da conexão muda o resultado para `nao_conferido` com `mesa_indisponivel`: uma conferência anterior não vale para a conexão nova. Se a revisão da conexão cadastrada mudar, a composição encerra a observação e abre outra com o endereço atual. O início do terminal relê o cadastro ao abrir e a cada volta, o que também retoma uma observação que falhou.

O resultado contém `mesa`, `revisao` do patch salvo e, quando houver, `mudancas` (`anterior` e `nova`, no formato de `revisar_patch`), `naoReconhecidas` e `naoRecebidas` (listas de `tipo` e `destino`). O endereço da mesa não aparece. O resultado fica em memória e não é gravado.

```json
{"estado":"divergente","mesa":"mesa-ui24r","revisao":3,"mudancas":[{"anterior":{"tipo":"entrada","destino":5,"origem":5},"nova":{"tipo":"entrada","destino":5,"origem":7}}],"naoReconhecidas":[],"naoRecebidas":[]}
```

```json
{"estado":"nao_conferido","mesa":"mesa-ui24r","motivo":"mesa_indisponivel"}
```

### Responsabilidades

- O domínio, em `src/dominio/mesa/patch-mesa.js`, compara as rotas. O cadastro do patch observado usa a mesma função.
- O caso de uso, em `src/aplicacao/casos-de-uso/mesa/conferir-patch-salvo.js`, recebe a conexão cadastrada e as portas `consultarPatchSalvo`, `consultarConexao`, `consultarObservacoes`, `agendar` e `publicar`. Relê o patch e a revisão da conexão a cada comparação. Exceção de porta vira `falha_consulta`.
- A composição, em `src/composicao/conferencia-patch.js`, exige o terminal local antes de abrir a observação, mantém a sessão e oferece a revisão do cadastro. A conferência não é operação de catálogo nem é exposta à voz.

### Efeito na voz

A [entrada física informada no vínculo](../voz/entrada-usb-mesa.md#da-entrada-física-à-via) define a via do microfone sem usar o patch. O patch salvo define a via só quando essa entrada não foi informada e define o canal da mesa associado ao microfone. Uma divergência pode, portanto, atribuir a fala a outra pessoa, com os acessos dela, somente nos microfones sem entrada física informada. A conferência não altera origens, vias, ACL nem pedidos em andamento.

### Aviso e confirmação

- No terminal, a situação aparece no [início](../../interfaces/tui/especificacao.md#tui-01-início-e-diagnóstico), e a pessoa pode abrir a revisão.
- Em `voz escutar`, o resultado sai como evento `{"tipo":"patch_mesa", ...}`, com os campos acima, para cada aviso novo e na volta a `conferido` depois de um aviso. `conferindo` e a primeira conferência sem diferença não são anunciados. A revisão é feita no terminal ou por `mesa acompanhar`.
- O mesmo aviso não se repete, inclusive após reconexão com as mesmas diferenças. `conferindo` e a perda da conexão não zeram essa memória.
- A revisão e a gravação usam o [cadastro do patch observado](#cadastro-do-patch-observado), com suas recusas. Dispensar a revisão mantém o patch salvo e o aviso na tela. Nenhum resultado grava sozinho.

Ao encerrar, o processo fecha a observação no prazo já definido para a [sessão contínua](../../aplicacao/piloto-voz-retorno.md#sessão-contínua-de-observação). Falha nesse encerramento não impede o da voz.

### Critérios da conferência

- `PATCH-CONFERENCIA-RESULTADO`: com a mesa simulada, cada linha das tabelas de comparação e de resultados produz a classificação descrita. Patch igual não avisa. Origem não reconhecida nunca resulta em `conferido`.
- `PATCH-CONFERENCIA-NAO-BLOQUEIA`: com a mesa desligada, a conexão ausente ou uma porta que falha, o terminal abre e a voz escuta. Com patch divergente, as origens de voz são idênticas às calculadas sem a conferência. Nenhuma mensagem de alteração chega à mesa simulada.
- `PATCH-CONFERENCIA-ACOMPANHA`: mudança de rota por outro cliente e reconexão atualizam o resultado. Diferença igual não repete o aviso, evento de geração anterior não muda o resultado e nada é publicado após o encerramento.
- `PATCH-CONFERENCIA-CONFIRMACAO`: o arquivo de cadastro não muda sem confirmação. Após confirmar, a nova comparação resulta em `conferido` quando não restam diferenças nem rotas pendentes. Proposta vencida ou conflito de revisão é recusado e mantém o aviso.

## Ciclo de vida, ressincronização e invalidação


Estado observado da mesa é uma projeção em memória: após reinício/desconexão, ressincronizar pelo adapter antes de tratá-lo como atual; não restaurar cópia antiga nem reaplicar automaticamente. Configuração nativa da mesa, configuração salva pelo sistema e cadastro são ciclos distintos. Fonte, persistência e leitura de cada campo dependem do contrato e da capacidade comprovada do adapter; não se presume esquema SQLite.

## Métodos de domínio propostos

O método no contrato compara apenas extremos declarados da relação; não valida compatibilidade de tipos, direção, capacidade nem patch instalado. Não há base suficiente para propor um validador de compatibilidade até que o contrato de pontos de sinal e a matriz de capacidade definam esses aspectos. Esse método proposto é independente do cadastro de patch acima. O método não persiste nem envia comandos.
