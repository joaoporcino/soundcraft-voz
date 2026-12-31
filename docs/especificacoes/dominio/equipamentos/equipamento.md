---
nome: "Equipamento"
resumo: "Contrato de Equipamento com portas físicas embutidas e referência ao cadastro SQLite existente."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js", "equipamento-entrada.md", "equipamento-saida.md"]
---
## Situação atual

- Entregas: PERSIST-EQUIPAMENTOS, DOMINIO-EQUIPAMENTOS, GESTAO-CADASTROS-CLI, INTERFACE-TUI, CADASTRO-APELIDOS-CONJUNTOS

# Equipamento

## Interface `Equipamento`

Foi acordado representar `Equipamento` como uma interface no modelo futuro, com os dados comuns `nome`, `tipo` e `portas`. A forma de acesso a esses dados na interface e as assinaturas executáveis ainda não foram definidas; há método de domínio inicialmente proposto no contrato. A lista de portas está registrada no contrato de dados futuro abaixo; isso não determina se uma interface da linguagem possuirá um atributo concreto.

Discutimos representar portas como objetos embutidos no equipamento, sem ciclo de vida independente. Os contratos das implementações referenciam esta estrutura; a decisão proposta é reter portas junto ao equipamento entre sessões, sem ciclo independente. A identidade das portas e o mecanismo/esquema de persistência ainda precisam ser definidos.

As implementações discutidas têm documentos próprios: [equipamento de entrada](equipamento-entrada.md), [equipamento de saída](equipamento-saida.md), [EquipamentoMesa](../mesa/equipamento-mesa.md) e [equipamento conector](equipamento-conector.md). O contrato de SQLite na seção histórica descreve somente o cadastro existente: nenhuma dessas classes ou a criação automática de portas é declarada implementada.

### Campos comuns

| Campo | Tipo conceitual | Regra |
| --- | --- | --- |
| `nome` | Texto | Nome do equipamento; obrigatoriedade pendente. |
| `tipo` | Texto ou tipo a definir | Tipo do equipamento; representação, valores permitidos e obrigatoriedade pendentes. |
| `portas` | Lista de objetos embutidos | Cada porta pertence ao equipamento. Identificação, presença e quantidade exigidas para cada implementação ainda serão definidas. |

### Atributos descritivos

Servem para identificar um equipamento por descrição numa frase, como em "o microfone azul sem fio", e para distinguir equipamentos de mesmo nome na tela. Não provam estado físico, conexão nem compatibilidade. Todos são opcionais e informados pelo cadastro; ausência é desconhecido e nunca é preenchida por padrão.

| Campo | Tipo | Regra |
| --- | --- | --- |
| `cor` | Texto | 1 a 40 caracteres, sem espaço nas bordas nem caracteres de controle. Exemplo: `azul`. |
| `conexao` | Enumeração | `sem_fio` ou `com_fio`, exatamente. |
| `modelo` | Texto | 1 a 80 caracteres, mesmas regras de `cor`. Exemplo: `SM58`. |
| `fabricante` | Texto | 1 a 80 caracteres, mesmas regras de `cor`. Exemplo: `Shure`. |

- `equipamento_cadastrar` e `equipamento_atualizar` recebem `cor`, `conexao`, `modelo` e `fabricante`, e `equipamento_consultar` devolve os informados. A atualização troca apenas os atributos enviados; ainda não há operação para apagar um atributo gravado. Valor fora da regra é recusado com `atributo_invalido: <campo>`, sem gravar.
- **Mesa da instalação:** `marca` e `modelo` dela pertencem ao levantamento. Os quatro atributos não são publicados para a mesa, e alterá-los é recusado com `atributo_da_instalacao`.
- **Dados anteriores:** equipamentos gravados sem os campos continuam válidos, e a consulta os omite. Um valor já presente no documento que não atenda à regra também é omitido, sem invalidar o banco. Não há migração.
- **Limites:** o adapter SQLite, que a aplicação não compõe, não grava os atributos. A lista de equipamentos não os devolve. A cápsula do sistema anterior não foi incluída.

Os [apelidos](../../aplicacao/identificacao-cadastro.md#apelidos), o uso destes atributos para reconhecer o equipamento em um pedido e o [conjunto de equipamentos](conjunto-equipamentos.md) têm contrato próprio, a implementar.

## Contrato estruturado de Equipamento

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equipamento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/equipamentos/equipamento.md",
  "campos": [
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "obrigatoriedade pendente; Classificação: dado cadastral configurado explicitamente; fonte: cadastro do equipamento; recuperar do cadastro, sem inferir do estado físico; decisão proposta: reter entre sessões; identidade e mecanismo/esquema de persistência pendentes."
    },
    {
      "nome": "tipo",
      "tipo": "texto ou tipo a definir",
      "restricoes": "representacao, valores permitidos e obrigatoriedade pendentes; Classificação: dado cadastral configurado explicitamente; fonte: cadastro do equipamento; recuperar do cadastro, sem inferir do estado físico; decisão proposta: reter entre sessões; identidade e mecanismo/esquema de persistência pendentes."
    },
    {
      "nome": "cor",
      "tipo": "texto",
      "restricoes": "opcional; 1 a 40 caracteres sem espaco nas bordas; Classificação: dado cadastral configurado explicitamente; identifica o equipamento por descricao."
    },
    {
      "nome": "conexao",
      "tipo": "texto",
      "restricoes": "opcional; sem_fio ou com_fio; Classificação: dado cadastral configurado explicitamente; identifica o equipamento por descricao."
    },
    {
      "nome": "modelo",
      "tipo": "texto",
      "restricoes": "opcional; 1 a 80 caracteres sem espaco nas bordas; Classificação: dado cadastral configurado explicitamente; identifica o equipamento por descricao."
    },
    {
      "nome": "fabricante",
      "tipo": "texto",
      "restricoes": "opcional; 1 a 80 caracteres sem espaco nas bordas; Classificação: dado cadastral configurado explicitamente; identifica o equipamento por descricao."
    },
    {
      "nome": "portas",
      "tipo": "lista de objetos embutidos",
      "restricoes": "portas embutidas pertencem ao equipamento; regras de identificacao e quantidade pendentes; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes.",
      "campos": [
        {
          "nome": "codigo",
          "tipo": "texto",
          "restricoes": "identificacao e obrigatoriedade pendentes; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes."
        },
        {
          "nome": "nome",
          "tipo": "texto",
          "restricoes": "obrigatoriedade pendente; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes."
        },
        {
          "nome": "funcaoAudio",
          "tipo": "texto",
          "restricoes": "entrada, saida ou ambas em relacao ao equipamento; representacao de porta sem funcao de audio pendente; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes."
        }
      ]
    }
  ],
  "referencias_entidades": [],
  "operacoes": [
    {
      "nome": "localizarPorta",
      "estado": "implementado",
      "entrada": "equipamento com portas embutidas válidas; codigo local textual",
      "saida": "objeto da porta ou undefined",
      "regras": "Busca por igualdade textual exata do codigo somente na coleção portas do equipamento. Codigo é obrigatório e único dentro do agregado, sensível a maiúsculas/minúsculas; duplicidade ou estrutura inválida gera erro. Não altera o agregado."
    },
    {
      "nome": "validarFuncaoAudio",
      "estado": "implementado",
      "entrada": "texto",
      "saida": "um dos valores entrada, saida ou ambas",
      "regras": "Validação pura e exata; TypeError para tipo diferente de texto e RangeError para texto fora dos valores permitidos. Não representa fluxo nem compatibilidade física."
    },
    {
      "nome": "criarPortaEmbutida",
      "estado": "implementado",
      "entrada": "objeto com codigo, nome e funcaoAudio",
      "saida": "novo objeto porta com esses três campos",
      "regras": "Neste recorte, codigo e nome são textos não vazios e funcaoAudio é entrada, saida ou ambas. Valores são preservados sem normalização; não valida unicidade sem o agregado. Campos extras são ignorados."
    }
  ],
  "limitacoes": "Implementada somente a representação local mínima da porta, sua validação e localização no agregado em memória. Interface completa, persistencia, identificacao/codificacao da porta padrao e conectores físicos pendentes; nenhuma função representa fluxo, presença ou compatibilidade física."
}
```

## Porta física embutida — modelo futuro

Uma porta é um ponto físico de conexão pertencente a um único equipamento. Equipamentos podem ter uma ou mais portas físicas; não existe cadastro ou ciclo de vida de porta independente no modelo proposto. A decisão proposta é reter cadastro e portas junto ao equipamento entre sessões; mecanismo e esquema de persistência ainda não foram definidos. Porta física é distinta de canal, mixagem e outros recursos digitais que pode transportar.

**Métodos da porta embutida:** a representação local tem `criarPortaEmbutida`; sua localização ocorre no contexto do equipamento por `localizarPorta`. Eles não executam persistência nem criam ciclo de vida independente. Avaliação de compatibilidade depende de tipo de conector e regras ainda não definidos. A função de áudio, por si só, não comprova compatibilidade física ou direção de sinal. Exclusão com vínculos e operações de alteração ainda precisam de contrato; não criar cadastro independente ou concluir que a porta não terá comportamentos futuros.

### Validação restrita de `funcaoAudio`

Implementou-se a validação isolada do valor conhecido deste campo: `entrada`, `saida` ou `ambas`, sempre em relação ao equipamento. Ela retorna o valor recebido sem normalização. Ausência de `funcaoAudio` continua fora do escopo porque a representação de porta sem função ainda está pendente. A validação não define direção de sinal, compatibilidade de conector ou identidade, e não libera nenhuma operação EQ.

```js
validarFuncaoAudio(valor) -> "entrada" | "saida" | "ambas"
```

Valores que não sejam texto lançam `TypeError`; textos fora dos três valores conhecidos lançam `RangeError`. A validação é local e pura.

### Representação e localização da porta embutida — recorte técnico

Para implementar a fatia local, cada porta criada por `criarPortaEmbutida` tem a forma `{ codigo, nome, funcaoAudio }`. Nesse recorte, `codigo` e `nome` são textos não vazios e `funcaoAudio` é obrigatório; os três valores são preservados exatamente como fornecidos. Campos extras na entrada são ignorados. Esta decisão técnica dá forma executável ao subconjunto, mas não declara esses campos obrigatórios em todas as futuras especializações ou tipos de porta.

`codigo` identifica a porta somente dentro do equipamento proprietário. A comparação é textual exata e sensível a maiúsculas/minúsculas; cada agregado deve ter ao menos uma porta e não pode repetir `codigo`. `localizarPorta` recebe o agregado e esse código, retorna o objeto embutido ou `undefined` quando não há correspondência e rejeita estrutura inválida ou códigos duplicados. As funções não mutam os argumentos. Não há identidade global, igualdade estrutural, persistência ou ciclo de vida independente de porta definidos por esta implementação.

O campo `funcaoAudio` conserva exclusivamente os valores `entrada`, `saida` e `ambas`. Isso não estabelece direção de sinal, alimentação, dados, compatibilidade entre conectores ou conexão física. As especializações de entrada e saída têm construção local inicial da porta padrão, com convenções próprias documentadas; identidade física, conectores e persistência continuam pendentes.

A estrutura a seguir detalha o campo `portas` do contrato futuro acima, em uma **decisão documental provisória**, não o formato do SQLite atual. Ela poderá ser revisada. Campos opcionais ausentes indicam informação não registrada; não se deve inferir um valor a partir da ausência.

| Campo ou relação | Tipo e presença | Descrição |
| --- | --- | --- |
| `codigo` | Tipo e obrigatoriedade pendentes | Código proposto para identificar a porta. |
| `nome` | Tipo e obrigatoriedade pendentes | Nome proposto para a porta. |
| `funcaoAudio` | Entrada, saída ou ambas | Função de áudio em relação ao equipamento. Como representar portas sem função de áudio está pendente. |

A representação do tipo físico do conector ainda não foi decidida. Não há campo definido para conectores ou plugues neste contrato. A função de áudio não determina a direção de alimentação ou dados.

### Conector físico configurável — proposta

Para o recorte da medusa informado pelo usuário, propõe-se acrescentar opcionalmente a cada porta `conector: { tipo, genero }`. `tipo` é texto não vazio informado no cadastro, como `XLR`, e `genero` é `macho`, `femea` ou `desconhecido`. Quando presente, o objeto exige exatamente esses dois campos. Campos ausentes no registro anterior continuam significando informação não cadastrada; `null`, tipos inválidos, campos adicionais e valores fora dessa lista devem ser recusados, sem inferir ou preencher gênero pela posição ou número de canal. O conector é um atributo da porta do equipamento, não um cadastro global.

O campo deve ser preservado na criação, leitura e alteração do JSON e em importação/exportação compatíveis. O SQLite e registros antigos não ganham valores presumidos. O gênero físico, a função de áudio e o sentido de uma conexão são dados distintos: nenhuma dessas propriedades, isoladamente, comprova compatibilidade, percurso ou direção de sinal. A identificação de ambas as pontas e a atualização de conexões existentes exigem dados confirmados. O domínio e o banco JSON já aceitam o campo; o SQLite não o grava.

**Levantamento anterior:** arquivos gravados antes deste contrato guardam `conector` só como o texto do tipo, por exemplo `"xlr"`. Esse texto, quando não vazio, continua aceito na leitura e é apresentado como `{ tipo, genero: "desconhecido" }`. O arquivo não é convertido: o texto permanece até alguém alterar o conector daquela porta. Cadastro e alteração continuam exigindo os dois campos.

Equipamentos de entrada e de saída têm respectivamente uma porta padrão local de saída e de entrada criada automaticamente pelas funções nas especificações [entrada](equipamento-entrada.md) e [saída](equipamento-saida.md). Os nomes e códigos adotados são convenções locais, sem indicar conectores físicos. Mesa e medusa podem possuir várias conexões, sem presumir uma única porta padrão. A representação completa de conexões e vias, exclusão de equipamento com conexões e persistência permanecem em aberto.

## Contrato estruturado do SQLite existente

Este bloco descreve exclusivamente a tabela SQLite e as operações existentes. Ela ainda não contém `portas`: o contrato de domínio que estamos especificando, inclusive o campo `portas`, aparece na seção **Contrato estruturado de Equipamento** acima. Nenhuma classe POO ou execução por LLM é comprovada por esta tabela.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.equipment",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "equipment",
    "versao_esquema": 7
  },
  "fonte": "sistema-anterior/src/registry.js",
  "campos": [
    {
      "nome": "id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária"
    },
    {
      "nome": "name",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; texto não vazio"
    },
    {
      "nome": "kind",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; texto não vazio"
    },
    {
      "nome": "color",
      "tipo_sqlite": "TEXT",
      "restricoes": "opcional"
    },
    {
      "nome": "wireless",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional; 0 ou 1"
    },
    {
      "nome": "capsule",
      "tipo_sqlite": "TEXT",
      "restricoes": "opcional"
    },
    {
      "nome": "model",
      "tipo_sqlite": "TEXT",
      "restricoes": "opcional"
    }
  ],
  "referencias_tabelas": [],
  "operacoes_registry": [
    "addEquipment",
    "listEquipment",
    "correctEquipment"
  ]
}
```

## Campos de persistência atuais

Esta tabela descreve somente a tabela SQLite `equipment` existente. Ela não possui o campo `portas`; a estrutura de portas pertence ao contrato especificado acima. Há funções locais de validação e localização em memória, mas nenhuma implementação de persistência para portas.

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `id` | `INTEGER` | chave primária |
| `name` | `TEXT` | obrigatório; texto não vazio |
| `kind` | `TEXT` | obrigatório; texto não vazio |
| `color` | `TEXT` | opcional |
| `wireless` | `INTEGER` | opcional; 0 ou 1 |
| `capsule` | `TEXT` | opcional |
| `model` | `TEXT` | opcional |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `addEquipment`, `listEquipment`, `correctEquipment`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

No cadastro existente, instrumento é um tipo textual, não uma classe separada. O contrato de classes acima é uma decisão de modelagem e ainda não está implementado. O cadastro não confirma o estado da mesa nem cobertura completa de testes ou comandos por provedor.


## Ciclo de vida comum

Decisão proposta: reter cadastro e portas embutidas junto ao equipamento entre sessões; mecanismo e esquema de persistência não estão implementados, e portas não têm ciclo independente. Estes contratos não definem estado físico detectado: quando observado em outro contexto, deve ser sincronizado após conexão/reconexão e nunca atribuído por padrão.

## Métodos de domínio propostos

As operações implementadas são funções puras locais de validação, construção de representação e busca no agregado em memória; não fazem persistência, autorização, captura nem comandos externos. O restante dos métodos propostos continua incompleto: exposição, identidade persistente, erros transacionais e validação física permanecem pendentes. Casos de uso coordenam efeitos externos; nenhuma operação EQ foi liberada por este registro.
