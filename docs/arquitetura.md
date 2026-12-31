---
nome: "Arquitetura e visão do projeto"
resumo: "Fronteiras e decisões arquiteturais para o sistema atual e sua reconstrução orientada por especificações."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["estado/README.md", "estado/regras-arquitetura-ci.md", "estado/melhorias-scripts.md", "plano-de-execucao.md", "especificacoes/dominio/indice.md", "historico/sistema-anterior/dominio/README.md", "historico/arquitetura-anterior.md"]
---
# Arquitetura e visão do projeto

## Objetivo e estado

O sistema auxilia a equipe e o operador na organização e operação de áudio, por texto e voz, com interfaces e integrações independentes da mesa e do provedor de linguagem. A Ui24R é a mesa de referência disponível para estudo; o modelo proposto deve admitir outras mesas sem presumir que ofereçam os mesmos recursos.

O usuário pretende reconstruir o projeto a partir das especificações. O código anterior fica isolado em [sistema-anterior](https://github.com/joaoporcino/soundcraft-voz/tree/sistema-anterior-final/sistema-anterior) e serve como evidência consultada para questões específicas, sem impor suas entidades, testes ou decisões ao sistema novo. O banco existente não foi apagado nem migrado. O primeiro código da reconstrução está em `src/`, organizado por assunto de forma alinhada às especificações; há funções puras de intenção e um fluxo experimental de mute com dependências simuladas, sem determinar toda a estrutura futura nem liberar controle real. As propostas a seguir não comprovam implementação. O [plano](plano-de-execucao.md) registra tarefas e evidências; o [guia](README.md) separa especificações desejadas, sistema anterior, histórico e referências. A [arquitetura anterior](historico/arquitetura-anterior.md) preserva decisões e detalhes históricos, que devem ser lidos conforme sua data.

## Quatro pilares do desenvolvimento

**Decisão de 15/12/2026, por solicitação do usuário.** Os quatro pilares orientam o desenho e a revisão de cada mudança. A distribuição de responsabilidades, os limites de acesso à mesa e a escala de evidência são decisões do Soundcraft. As referências fundamentam essas escolhas sem impor uma implementação completa de cada método.

| Pilar | Decisão para o projeto | Pergunta de revisão |
| --- | --- | --- |
| P1 · Arquitetura hexagonal e Clean Architecture | Os casos de uso recebem portas. A [composição](#seleção-de-adapters-por-configuração) escolhe os adapters. A direção dos imports segue as [fronteiras](#verificação-executável-das-fronteiras), mesmo quando uma chamada em execução segue o sentido oposto. | É possível trocar a mesa por um simulador sem alterar a regra de negócio? |
| P2 · Modelagem orientada ao domínio (DDD) | O [domínio](#modelo-de-domínio-em-construção) protege invariantes e dá significado aos valores. A aplicação coordena o fluxo. O executor autoriza e revalida. O adapter traduz o protocolo. | Uma intenção inválida é recusada também quando o pedido chega por outra interface? |
| P3 · Governança por arquitetura evolutiva | Para cada decisão verificável, definir uma propriedade observável, o teste que detecta sua violação e o limite da prova. Combinar análise estática, testes de contrato e revisão das responsabilidades. | Qual mudança indevida faria a verificação falhar? O que ainda exige julgamento humano? |
| P4 · Qualidade por rastreabilidade e integração contínua | Ligar seção do contrato, entrega, critério, código e cenário à execução da revisão avaliada. Conferir também o caminho inverso, partindo do arquivo alterado. O [aceite](estado/README.md#planejamento-e-aceite-de-marcos) considera o cenário e a evidência exigidos. | Que requisito justifica a alteração e qual resultado demonstra o efeito ou a recusa? |

**Exemplo de aplicação.** Em um ajuste de envio, a sessão recebe a porta de mesa (P1). A intenção respeita a unidade e os limites da capacidade conhecida (P2). Retirar a capacidade entre a observação e o envio deve impedir a emissão no ensaio simulado (P3). O critério `REVALIDA-CAPACIDADE-NA-EMISSAO` de [SOUNDCRAFT-FADER-ENVIO](estado/entregas.md#soundcraft-fader-envio) liga o cenário ao [contrato do piloto](especificacoes/aplicacao/piloto-voz-retorno.md#verificação-de-capacidade-com-mesa-simulada) (P4).

O [plano de regras no CI](estado/regras-arquitetura-ci.md) relaciona decisões, verificações e contraexemplos. O [plano dos scripts](estado/melhorias-scripts.md) ordena as mudanças propostas. A revisão pelo Jev permanece [consultiva](especificacoes/infra/aderencia.md#revisão-consultiva), separada da interpretação dos comandos do piloto.

### Governança do desenvolvimento assistido por agentes

**Decisão de 15/12/2026, por solicitação do usuário.** Aplicar os quatro pilares também às instruções e aos fluxos de desenvolvimento. O `AGENTS.md` central orienta o trabalho. As skills descrevem procedimentos reutilizáveis. Revisores especializados examinam a divisão de responsabilidades (P1 e P2) e a qualidade das provas (P3 e P4). O agente principal confere os achados, resolve divergências com base nos contratos e responde pela integração.

Regras de revisão orientam o julgamento. Regras de execução limitam comandos. Verificações reproduzíveis pertencem aos scripts e ao CI. Nenhuma instrução local, delegação ou resposta de modelo concede autorização para efeitos externos. A [especificação de governança](especificacoes/infra/governanca-agentes.md) delimita cada mecanismo. O [plano de implantação](estado/governanca-agentes.md) organiza a evolução de regras, agentes e skills sob `INFRA-GOVERNANCA`.

### Referências bibliográficas por pilar

- **P1.** Alistair Cockburn, [Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture), 2005, portas e substituição de adapters. Robert C. Martin, [The Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html), 2012, direção das dependências. Mark Seemann, [Composition Root](https://blog.ploeh.dk/2011/07/28/CompositionRoot/), 2011, montagem das dependências na entrada da aplicação.
- **P2.** Eric Evans, [Domain-Driven Design Reference](https://www.domainlanguage.com/wp-content/uploads/2016/05/DDD_Reference_2015-03.pdf#page=17), 2015, seção *Layered Architecture*, isolamento do modelo de domínio.
- **P3.** Neal Ford, Rebecca Parsons e Patrick Kua, [Building Evolutionary Architectures](https://www.oreilly.com/library/view/building-evolutionary-architectures/9781491986356/ch02.html), O’Reilly, 2017, cap. 2, *Fitness Functions*, avaliação contínua de propriedades arquiteturais.
- **P4.** Martin Fowler, [Continuous Integration](https://martinfowler.com/articles/continuousIntegration.html), revisão de 2024, validação automatizada de cada integração. NASA, [Software Engineering Handbook, SWE-052](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695427/SWE-052%2B-%2BBidirectional%2BTraceability), rastreabilidade nos dois sentidos. A seção seguinte delimita o uso da ISO/IEC/IEEE 29148.

## Documentação, rastreabilidade e investigação de integrações

Adotamos documentação versionada junto ao código, com uma responsabilidade principal por informação e referências entre documentos. A organização é inspirada no [arc42](https://docs.arc42.org/), adaptada ao projeto: arquitetura reúne fronteiras, decisões gerais e riscos; especificações de domínio descrevem entidades e regras; casos de uso descrevem fluxos e condições; especificações de adapters descrevem traduções e limitações de integrações; o plano acompanha tarefas, evidências e bloqueios. Documentar uma decisão relevante em um registro próprio é permitido quando seu histórico e alternativas justificarem; caso contrário, mantê-la na arquitetura. Não criar documentos ou repetir decisões apenas para preencher seções de um modelo. A fonte de evidência do comportamento atual continua sendo o código e os resultados observados, conforme as regras do projeto.

Para relacionar necessidades, casos de uso, operações, contratos, adapters e testes, adotamos como referência os princípios de rastreabilidade de requisitos descritos na [ISO/IEC/IEEE 29148:2018](https://www.iso.org/obp/ui?_escaped_fragment_=iso%3Astd%3Aiso-iec-ieee%3A29148%3Aed-2%3Av1%3Aen). Isso é uma adaptação, não uma declaração de conformidade integral. Uma referência demonstra uma relação declarada, não execução nem suporte. Registrar, quando aplicável, fonte, versão, escopo, estado, evidência, limitações e próximo passo; distinguir evidência ausente de recurso comprovadamente não suportado.

Os diagramas de arquitetura podem usar os níveis de contexto, aplicações e componentes do [modelo C4](https://c4model.com/); diagramas de entidades e relações atendem a outra finalidade. Diagramas gerados a partir de especificações representam referências declaradas e não comprovam cardinalidade, comportamento ou aderência ao código.

### Fluxo de pesquisa e documentação de integrações

1. Delimitar objetivo, operações ou famílias, fontes, exclusões, evidências esperadas, critérios de aceite e parada antes de investigar. Identificar onde a informação já está registrada e evitar novas cópias.
2. Inventariar o que existe no sistema, na integração e nas fontes relevantes; atribuir tarefas independentes por família quando couber, com fontes e resultados verificáveis. Uma pessoa ou agente integra os resultados e revisa suas evidências.
3. Registrar diretamente na matriz aplicável a operação e seu alvo, leitura e escrita separadas, referências a fontes versionadas, destino na aplicação/porta/adapter/dependência, contrato, testes, limitações e próximo passo. Agrupar somente quando as operações compartilham significado e não se perde rastreabilidade; desdobrar quando diferem em efeitos, permissões, suporte ou testes.
4. Considerar a investigação de uma operação suficiente para o escopo definido quando houver evidência e destinação verificáveis, ou quando a lacuna estiver identificada com impacto e próximo passo. Uma pendência documentada não é implementação nem libera execução. Continuar pesquisa independente exigida pelo objetivo; não repetir buscas ou auditorias sem nova pergunta, evidência ou lacuna concreta.
5. Verificar cobertura contra o escopo, referências, critérios e documentação afetada. Distinguir verificações estruturais, testes simulados e testes físicos. Atualizar o plano e as pendências do usuário quando aplicável, preservando limitações e resultados históricos.

### Evolução proposta da matriz e da automação

**Decisão de 30/11/2026:** o estado da implementação passa a ter fonte estruturada única, [`docs/estado/estado.json`](estado/README.md) (`soundcraft.estado.v1`), com entregas, marcos, nível de evidência, evidências versionadas, dependências e pendências do usuário. O plano de execução e as pendências do usuário são vistas geradas, e `estado:check` no CI verifica referências, caminhos, exigências por nível e ausência de código sem entrega. Especificações descrevem contrato e apontam para IDs de entregas, sem repetir estado. O plano em prosa, a EAP e as pendências anteriores foram preservados em [`historico/`](historico/README.md). Esse formato registra estado de entregas; não substitui o padrão de contratos [`soundcraft.entidade.v1`](especificacoes/dominio/formato.md). Uma matriz por operação de mesa, se necessária, deve derivar dele ou estendê-lo, sem fonte paralela.

O [JSON Schema](https://json-schema.org/learn/getting-started-step-by-step) é candidato para validar a estrutura dos dados; um verificador próprio pode conferir identificadores, referências, estados e outras regras cruzadas. A escolha da representação, versão, migração e implementação do schema e do verificador permanecem pendentes. Essas verificações não comprovam correção das fontes, equivalência com o código nem efeito físico; análise de código e testes apropriados são complementares.

Uma skill específica para investigar integrações é candidata após o piloto comprovar utilidade e recorrência. Ela deverá orientar escopo, divisão de trabalho, pesquisa, consolidação e verificação conforme o fluxo acima, sem duplicar as regras do projeto ou a arquitetura. A skill ainda não foi criada. Para APIs HTTP futuras, [OpenAPI](https://spec.openapis.org/oas/latest.html) pode descrever a interface correspondente, sem substituir contratos de domínio ou outros transportes; sua adoção e geração são decisões futuras.

## Fronteiras propostas

```mermaid
flowchart LR
    interfaces["CLI / Ink / Web / API / MCP / voz"] --> app["Aplicação: operações autorizadas e casos de uso"]
    app --> dominio["Entidades e regras de domínio"]
    app --> persistencia["Porta de persistência"]
    app --> mesa["Porta de controle da mesa"]
    app --> harness["Harness comum de interpretação"]
    audio["Fontes de áudio"] --> captura["Porta de captura"] --> transcricao["Transcrição"] --> harness
    harness --> app
    harness --> llm["Adapter do provedor de LLM"]
    mesa --> adaptermesa["Adapter específico da mesa"]
```

O diagrama representa responsabilidades pretendidas, não componentes completos existentes. As setas representam dependência ou fluxo conceitual, sem definir protocolos ou implantação. CLI, Ink, interface web, API e MCP são formas de acessar operações comuns; a existência de uma operação numa interface não a torna automaticamente disponível em todas. O usuário escolheu Ink para a futura TUI administrativa; a [especificação inicial das interfaces](especificacoes/interfaces/indice.md) define fronteiras e telas propostas, sem comprovar implementação. Áudio e transcrição são entradas para interpretação, não formas de autenticação. A [porta de transcrição](especificacoes/integracoes/transcritor-audio.md) separa a captura do motor. O [adapter Whisper local](especificacoes/integracoes/adapters/whisper.md) é candidato a motor real. No sistema anterior, um worker combinava captura e transcrição.

Entidades expressam estado, invariantes e comportamentos próprios; casos de uso coordenam processos, persistência e integrações. Operações de consulta e alteração devem ser definidas conforme cada recurso: não é obrigatório oferecer CRUD completo onde uma ação não faz sentido ou depende de proteção especial. As pastas das especificações agrupam assuntos e não definem diretórios do código. Os módulos de casos de uso estão em [Organização da camada de aplicação](#organização-da-camada-de-aplicação). O [índice de domínio](especificacoes/dominio/indice.md) e o [mapa gerado](especificacoes/dominio/mapa-gerado.md) reúnem os contratos existentes; seus campos e pendências prevalecem sobre este resumo.

### Organização das operações e métodos de domínio

Os [pilares P1 e P2](#quatro-pilares-do-desenvolvimento) orientam a divisão de responsabilidades independentemente do framework. A separação de consultas e alterações segundo CQRS continua em avaliação.

Em 09/12/2026 foi definida a contribuição de um canal para uma mixagem como alvo comum do mute de Mesa. Principal e AUX são destinos explícitos. Um pedido com várias mixagens coordena a operação de um destino em ordem. O contrato fica junto à documentação dos casos de uso de Mesa e o código correspondente em `src/aplicacao/casos-de-uso/mesa/`. [Mute da contribuição](especificacoes/aplicacao/mesa/mute-contribuicoes.md)

### Organização da camada de aplicação

**Decisão de 23/12/2026.** As camadas de fora continuam: domínio, aplicação, integrações, interfaces e harness. Só a aplicação é dividida em módulos verticais, com o nome das pastas do domínio e um módulo de voz. A composição sai da aplicação.

```text
src/
  aplicacao/
    casos-de-uso/
      <módulo>/        index.js (API pública), um arquivo por caso de uso, apoio/
    operacoes/         fachada: catálogo, executor, validação de parâmetros e perfis
  composicao/          montagem, um arquivo por executável (CLI, TUI, piloto)
```

Módulos declarados: `acesso`, `equipamentos`, `eventos`, `instalacao`, `mesa`, `pessoas` e `voz`. A pasta nasce com o primeiro caso de uso. O grafo entre módulos é declarado em [modulos-aplicacao.cjs](../scripts/modulos-aplicacao.cjs): `mesa` usa `acesso`; `voz` usa `acesso` e `mesa`; os demais não usam outro módulo. Dependência nova entre módulos é decisão de arquitetura, registrada aqui antes do código.

`apoio/` guarda o auxiliar de um módulo que não é caso de uso. `operacoes/` fica acima dos módulos: importa os `index.js`, e nenhum caso de uso a importa.

#### Quem pode importar quem

| Origem | Pode importar | Não pode |
| --- | --- | --- |
| `dominio/` | domínio | todo o resto, `node:` e pacotes |
| `aplicacao/casos-de-uso/<módulo>/` | domínio; o próprio módulo, sem passar pelo próprio `index.js`; o `index.js` dos módulos permitidos | `operacoes/`, composição, integrações, interfaces, harness, `node:` e pacotes |
| `aplicacao/operacoes/` | domínio, `index.js` dos casos de uso, operações, harness e `node:` | composição, integrações, interfaces e pacotes |
| `harness/` | harness, domínio e `node:` | pacotes |
| `integracoes/` | domínio, integrações, `node:` e pacotes | aplicação, harness e interfaces |
| `composicao/` | qualquer camada exceto interfaces; casos de uso pelo `index.js`; é quem importa adapters de escrita | `export ... from` e repasse do que importou |
| `interfaces/` | composição, operações, `index.js` dos casos de uso e domínio | integrações e arquivos internos de um módulo |
| `interfaces/tui/` | o próprio diretório, `ink` e `react` | o resto |

A migração terminou em 24/12/2026: `src/aplicacao/` contém somente `casos-de-uso/` e `operacoes/`, e as linhas de base de soltos, casos sem documento e violações estão vazias.

#### Composição

A composição instancia adapters, lê a configuração que escolhe a implementação, liga as portas e devolve a fábrica ou o objeto montado. Não contém regra de negócio nem repassa o que importou: para expor um adapter, exporta uma função de montagem. A ausência de reexportação é verificada por script; a ausência de regra de negócio é conferida na revisão. Há um arquivo por executável, não um por módulo.

#### Comunicação entre módulos

| Situação | Mecanismo |
| --- | --- |
| Caso de uso com efeito (escrita na mesa, persistência) chamado por outro | porta injetada; o efeito passa pelo executor, que autoriza e revalida |
| Reuso de caso de uso ou função sem efeito protegido | import direto no mesmo módulo; `index.js` em módulo permitido |
| Pedido de fora (voz, harness, fila, interface) | catálogo por ID |

Código não chama código pelo catálogo: um ID em texto não aparece no grafo e não pode ser verificado. Não há ciclos. Um caso genérico é extraído quando existe o segundo consumidor real.

#### Limite de profundidade

No máximo 3 casos de uso em cadeia (simples, composto, orquestrador). Uma cadeia maior é erro. O número é escolha do projeto, sem fonte externa, e mede forma, não a qualidade da abstração.

#### Documento por caso de uso

Cada arquivo de caso de uso tem um documento em `docs/especificacoes/aplicacao/casos/<módulo>/<nome>.md`, no [modelo](especificacoes/aplicacao/casos/MODELO.md). `index.js` e `apoio/` ficam isentos.

As regras executáveis e as linhas de base estão na [verificação de aderência](especificacoes/infra/aderencia.md#organização-da-camada-de-aplicação).

Fontes da decisão: [Cockburn, arquitetura hexagonal](https://alistair.cockburn.us/hexagonal-architecture); [Martin, Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html) e [Screaming Architecture](https://blog.cleancoder.com/uncle-bob/2011/09/30/Screaming-Architecture.html); [Fowler, camadas e módulos](https://martinfowler.com/bliki/PresentationDomainDataLayering.html); [Simon Brown, monólito modular](https://simonbrown.je/modular-monolith); [Bogard, fatias verticais](https://www.jimmybogard.com/vertical-slice-architecture/); [Seemann, composition root](https://blog.ploeh.dk/2011/07/28/CompositionRoot/); [dependency-cruiser, regras](https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md).

### Verificação executável das fronteiras

O executor autoriza e revalida efeitos. Quando a revalidação depende do estado observado, o caso de uso prepara a intenção com a revisão da leitura. O executor autoriza o efeito antes de chamar a etapa que aplica essa intenção. A porta da mesa expressa capacidade, estado e resultado técnico. A identidade do operador e as recusas de acesso pertencem ao contrato do executor.

**Decisão de 23/12/2026.** O terminal administrativo tem três níveis: composição (`src/composicao/terminal.js`), entrada (`src/interfaces/tui-entrada.js`) e telas (`src/interfaces/tui/`). As telas recebem somente a porta `{listar, despachar}` e importam apenas o próprio diretório, `ink` e `react`, para que regra de negócio, autorização e persistência não passem para a interface. A validação de forma dos parâmetros fica na fachada quando a exposição a pede. [Decisões técnicas da TUI](especificacoes/interfaces/tui/especificacao.md#decisões-técnicas)

O lint verifica imports de todo `src/`. O domínio depende de módulos de domínio. Os casos na pasta `src/aplicacao/casos-de-uso/` dependem dos módulos de domínio e de casos de uso. A composição injeta portas para as integrações. Dependências concretas, como CLI, armazenamento e adapters, ficam fora desses diretórios.

**Decisão de 23/12/2026 (armazenamento).** A interface não escolhe adapter nem armazenamento; a composição escolhe. `src/interfaces/` não importa integrações nem lê as variáveis que localizam armazenamento (`SOUNDCRAFT_BANCO`, `SOUNDCRAFT_REGISTRO` e `SOUNDCRAFT_SESSAO_RETORNO`). Ela entrega o ambiente e os arquivos pedidos nos comandos à composição, de modo que a troca do banco altera somente a composição. O lint verifica as duas recusas. A composição mora em `src/composicao/`, só montando adapters e portas, sem reexportá-los, e só a interface a importa.

**Decisão de 09/12/2026.** Nenhum módulo de `src/` importa arquivos fora de `src/`, e somente `src/interfaces/` importa interfaces. O harness importa harness, domínio e módulos nativos do Node. O provedor de LLM chega por uma porta injetada. Os adapters traduzem os contratos das portas e as integrações ficam independentes da aplicação, do harness e das interfaces. Cada exceção de importação é registrada por arquivo e por caminho importado. O lint acusa novos imports proibidos e os testes detectam exceções obsoletas. Os contratos das portas são exercitados por testes vinculados às entregas. [Verificação de aderência](especificacoes/infra/aderencia.md#dependências-entre-camadas)

**Decisão de 09/12/2026 (escrita e classificação):** um adapter que emite comando de escrita para a mesa só pode ser importado por outro adapter de escrita ou por um módulo de composição (`src/composicao/`). A composição entrega o adapter ao executor, que autoriza e revalida o efeito. Os módulos de `src/aplicacao/` fora de `casos-de-uso/` importam domínio, casos de uso, aplicação, harness e módulos nativos, mas não integrações.

Prevê-se uma **fachada comum de operações**, chamada provisoriamente de `DataServer`: ela recebe solicitações das interfaces e as encaminha para operações explicitamente registradas. O catálogo comum é a fonte das operações que as interfaces podem projetar, com exposição explícita por interface. O nome, o formato executável e a divisão concreta entre fachada e despachante ainda serão definidos. A [especificação de interfaces](especificacoes/interfaces/indice.md#catálogo-comum-e-exposição-por-interface) descreve o reaproveitamento do catálogo. Ela não autoriza por conta própria, não executa SQL de escrita genérico e não substitui casos de uso, entidades, repositórios ou adapters. O executor de operações autorizadas já proposto é a fronteira de autorização e despacho; a fachada deve utilizá-lo ou integrar suas responsabilidades sem duplicar ou permitir contornar essa proteção.

**Decisão de 22/12/2026 (contrato de parâmetros):** a declaração da operação no catálogo comum é a única fonte autorada dos tipos e restrições de parâmetros. O harness deriva dela seus schemas e não mantém registro paralelo, para que interpretação, CLI e executor não apliquem contratos diferentes ao mesmo ID. A [especificação do harness](especificacoes/harness-interpretacao.md#fonte-dos-schemas-de-parâmetros) define a projeção e o subconjunto de JSON Schema aceito.

| Responsabilidade | Papel proposto |
| --- | --- |
| Interface | Receber pedidos por CMD, API, interface gráfica, MCP ou voz e apresentá-los em um contrato de operação conhecido. |
| Fachada e executor | Identificar operação, avaliar identidade, contexto, instância e campos, revalidar antes do efeito e despachar somente operações registradas. A autorização também abrange consultas e resultados. |
| Serviço de aplicação ou caso de uso | Coordenar processo, transação, entidades e integrações. Tratar revisões e observações do efeito conforme o contrato da operação. |
| Entidade de domínio | Expor comportamentos próprios e proteger suas invariantes, independente de HTTP, banco ou protocolo da mesa. |
| Repositório | Carregar e persistir dados conforme seu contrato, sem substituir autorização ou regras de negócio. |
| Adapter | Traduzir a porta de integração para a implementação específica, preservando erros e limites conhecidos. |

O padrão comum de operações contempla criar, consultar, listar, alterar e excluir quando fizerem sentido. Cada especificação deve declarar quais operações são suportadas, seus parâmetros, resultados, permissões, efeitos e restrições; a existência de uma entidade, campo ou tabela não libera automaticamente uma operação ou rota. Alteração parcial (`PATCH`) não permite atribuição arbitrária: campos e operação devem ser conhecidos e autorizados, e os métodos e invariantes pertinentes devem ser aplicados. Entidades embutidas, como portas, podem exigir alterações por meio de seu objeto proprietário; recursos controlados pela mesa podem não permitir criação ou exclusão. Uma operação da mesa também depende de capacidade e adapter correspondentes.

O [catálogo de casos de uso da mesa](especificacoes/aplicacao/casos-uso-mesa.md) propõe objetivos e dependências sem declarar operações implementadas ou suportadas. Cada variante precisa de contrato executável e avaliação de capacidade antes da implementação.

Os métodos próprios devem constar dos contratos de cada domínio, com parâmetros, retorno, invariantes e efeitos suficientemente definidos para implementação e validação. Uma operação simples pode invocar um método de uma entidade; um caso de uso pode coordenar várias entidades e serviços sem concentrar nelas persistência ou comunicação externa. Como exemplo ilustrativo, alterar o nome de uma pessoa envolve autorizar operação e campo, carregar e revisar o registro, invocar o comportamento de alteração definido pela entidade e persistir conforme a regra transacional. A assinatura desse método ainda não está definida. Não se presume que o banco e a mesa componham uma única transação, nem que envio confirme efeito físico.

Essa organização é proposta e não afirma que o sistema atual já tenha `DataServer`, repositórios comuns ou métodos de domínio completos. Os detalhes e as operações por entidade precisam ser especificados antes de implementar.

## Modelo de domínio em construção

- **Equipamentos e instalação:** equipamento tem portas próprias; especializações propostas incluem entrada, saída, conexão e mesa. Conexões entre portas e vias internas descrevem relações físicas distintas; percorrer a topologia nos dois sentidos não implica que o sinal seja bidirecional. Veja [equipamento](especificacoes/dominio/equipamentos/equipamento.md) e [conexões](especificacoes/dominio/instalacao/conexao-portas.md).
- **Mesa e áudio:** `EquipamentoMesa` implementa o contrato proposto de equipamento e reúne referências a canais, entradas, saídas e roteamento. Um [envio](especificacoes/dominio/mesa/envio.md) representa a contribuição de um canal para uma mixagem; as visões por canal e por saída consultam o mesmo estado. O fader geral da saída é distinto. O equilíbrio geral de uma saída estéreo, quando disponível, também é distinto do posicionamento de cada contribuição. O pan do canal para a mixagem principal e um eventual pan próprio de envio têm escopos distintos; suporte e relação entre controles dependem da mesa e do adapter. Se a contribuição principal for modelada como envio, suas visões não duplicam o mesmo controle. Vínculos estéreo preservam a identidade dos membros e não substituem o patching. O mapeamento do fader principal como envio precisa de confirmação no adapter. Processamentos e grupos são contratos separados, sujeitos às capacidades da mesa.
- **Presets:** [preset](especificacoes/dominio/mesa/preset.md), [referência externa](especificacoes/dominio/mesa/referencia-preset-externo.md) e [vínculo com pessoa](especificacoes/dominio/pessoas/vinculo-pessoa-preset.md) são contratos propostos. Cadastro, identificação e observação externa têm ciclos distintos; associação não aplica configuração nem concede acesso. A relação formal com configuração salva e os efeitos por mesa continuam pendentes.
- **Pessoas e eventos:** pessoa, papel e equipe são cadastros reutilizáveis. Um evento pode ajustar participantes, papéis e uso de equipamentos; uma pessoa pode usar mais de um equipamento. Etapas são propostas para divisões do evento; a troca requer permissão. Todo evento começa na passagem de som, e as outras etapas [podem restringir o acesso](especificacoes/dominio/eventos/etapa.md#etapa-inicial-e-acesso). Transições e aplicação de configurações permanecem a definir. O cadastro antigo de sessão não é automaticamente equivalente ao novo evento. Veja [evento](especificacoes/dominio/eventos/evento.md) e [etapa](especificacoes/dominio/eventos/etapa.md).
- **Voz:** entrada de áudio e canal de captura representam dados; uma origem de captura é configurada para um evento. Um equipamento pode constar no evento sem participante individual, como um microfone de coral, sem habilitar comandos. A habilitação é separada: para microfone no escopo inicial, requer uso atribuído a um único participante e caminho verificável; ausência ou ambiguidade impede processar comandos por essa origem. **Decisão de 23/12/2026:** a aplicação [identifica quem fala](especificacoes/dominio/acesso/gestao-acesso.md#identidade-na-voz) por esse vínculo, sem autenticação biométrica nem confirmação adicional. O vínculo sozinho não concede autorização, que vem da ACL. A origem de comando é uma interface de domínio proposta, com implementação inicial para microfone da mesa: essa implementação referencia o uso do equipamento e o canal de captura. Equipamento e participante são obtidos do uso, não duplicados; a via é o canal de captura e o mapeamento para a mesa precisa de evidência. A decisão substitui os campos propostos anteriormente sem criar implementação nem migração. Veja [origem de voz](especificacoes/dominio/voz/origem-voz.md).
- **Acesso:** ACL proposta apenas com concessões, acumuladas por papéis, e leitura filtrada por campo. Os acessos persistem até solicitação explícita de alteração por perfil superior autorizado, e a etapa atual pode limitar o que eles alcançam, sem reescrevê-los. Voz usa atribuição persistida do microfone sem autenticação do falante; o instalador deve permitir escolher canal administrador. Quem falar nele poderá usar os acessos correspondentes. Só o perfil de operador de mesa mexe na [master](especificacoes/dominio/acesso/gestao-acesso.md#master), por concessão da ACL (23/12/2026). Hierarquia, escopos, implantação e recuperação administrativa ainda exigem especificação. Veja [gestão de acesso](especificacoes/dominio/acesso/gestao-acesso.md).

### Referência e instância embutida

**Decisão de 24/12/2026.** Os cadastros seguem o modelo que o usuário descreveu de uma plataforma low code, com classes referenciadas e classes embutidas. Todo vínculo entre dois cadastros é de um destes tipos:

| Tipo | O que é | Nomes equivalentes |
| --- | --- | --- |
| **Referência** | Um link. A outra instância existe sozinha e continua existindo se o link for removido. | Associação (UML), referência entre agregados (DDD) |
| **Embutida** | A instância só existe dentro da instância pai e é alterada por meio dela. | Composição (UML), entidade interna do agregado (DDD) |

Uma embutida pode ter referências. O participante só existe dentro do evento e aponta para a pessoa, que existe sozinha.

| Pai | Embutida | Múltipla | Referências que ela guarda |
| --- | --- | --- | --- |
| Evento | [participante](especificacoes/dominio/eventos/participante-evento.md) | sim | pessoa, papéis |
| Evento | [uso de equipamento](especificacoes/dominio/eventos/uso-equipamento-evento.md) | sim | equipamento, participante |
| Evento | [etapa](especificacoes/dominio/eventos/etapa.md) | sim | papel, perfil (papel) e mesa |
| Evento | [ocorrência](especificacoes/dominio/eventos/calendario.md) | sim | — |
| Equipe | [integrante](especificacoes/dominio/pessoas/equipe.md) | sim | pessoa, papéis habituais |
| Equipamento | [porta](especificacoes/dominio/equipamentos/equipamento.md) | sim | — |

Os papéis habituais e os equipamentos que a pessoa pode usar são referências simples: não guardam dados próprios do vínculo.

Regras para todo cadastro, novo ou alterado:

- **Escolha do tipo.** Se a instância faz sentido sem o pai ou é usada por mais de um, é referência. Se não existe fora do pai, é embutida. O contrato do domínio declara o tipo antes do código.
- **Identidade.** Cada cadastro declara, no domínio, os campos que formam o nome do link, como `nome`. Interfaces mostram esse nome. O ID aparece só quando a identidade não distingue duas instâncias. A identidade serve para exibir; a gravação usa o ID.
- **Um dono.** O vínculo é gravado em um lugar só. O outro sentido é obtido por consulta e nunca é uma segunda cópia.
- **Dois sentidos.** Os dois lados mostram o vínculo e permitem alterá-lo. Cada vínculo é declarado uma vez, e um teste recusa vínculo sem os dois lados declarados.
- **Exclusão.** Excluir o pai exclui as embutidas e retira as referências a ele, sem excluir a instância referenciada. As recusas de cada contrato continuam, como a do [evento com etapas](especificacoes/dominio/eventos/calendario.md) e a da [etapa com perfis ou configurações](especificacoes/dominio/eventos/etapa.md#cadastro-local-da-etapa).
- **Exibição.** Referência aparece como link para a outra ficha. Embutida múltipla aparece como tabela na ficha do pai, e embutida única, como formulário dentro da ficha.
- **Acesso.** Ver ou alterar pelo lado inverso exige a mesma permissão e produz o mesmo efeito que pelo lado do dono.

A regra vale para os cadastros da instalação. O estado da mesa não é cadastro: canais, envios e cenas são observados na mesa e referenciados pelo identificador dela.

## Aplicação e autorização

### Decisões posteriores: operação direta e cadastros

O modelo futuro não solicita aprovação ou confirmação adicional para executar comandos: uma solicitação entendida e completa é processada imediatamente depois de verificar ACL, alvo, parâmetros, capacidade, estado e revisões aplicáveis. Se não for entendida ou for ambígua, incompleta, inválida ou não autorizada, não executa nem adivinha; esclarecimento por mensagem é evolução futura, não requisito do fluxo inicial. Não é autorização para transformar texto da LLM em shell ou ignorar regras e limitações. Estas decisões substituem referências anteriores à confirmação como condição do modelo futuro; não alteram nem descrevem o fluxo atualmente implementado.

O cadastro de pessoa contém múltiplos papéis e equipamentos que pode assumir ou usar. O evento pode atribuir vários papéis e equipamentos à mesma pessoa, inclusive para troca de instrumento na programação; elegibilidade não representa uso físico atual. Perfis e concessões são configuráveis: o instalador futuro oferece perfis iniciais, e administradores autorizados podem criar perfis e conceder ou retirar acessos durante o uso. Como exemplos configuráveis, músico ajusta o próprio retorno e dirigente pode ajustar o retorno de cada integrante; não são regras rígidas nem concessões comprovadas do sistema atual.

Ao solicitar explicitamente mudança de etapa, o sistema deve solicitar a aplicação das configurações de mesa vinculadas, como cue ou snapshot quando suportados. Não escolher a configuração sozinho, não reescrever concessões na troca e não declarar efeito físico apenas pelo envio. A sequência, o estado da etapa diante de falhas e a recuperação de efeitos parciais permanecem pendentes; não há transação distribuída presumida.

Ao excluir uma pessoa, equipamento ou evento, remover seus vínculos com outras entidades e deixar os locais afetados vazios ou sem a associação, sem excluir as entidades relacionadas por inferência. Objetos subordinados que não existam fora do pai e campos que exigiam a referência precisam de tratamento específico antes da implementação; a regra não autoriza apagar a mesa física. A remoção de vínculos locais deve preservar integridade transacional e reavaliar pedidos pendentes. Retenção, referências obrigatórias e forma de representar vazio ainda precisam de contrato.

A recuperação e correção de cadastros e acessos deverá ser possível por interface administrativa, começando pelo CMD e admitindo futura interface gráfica, respeitando o acesso administrativo configurado. Os detalhes de autenticação, recuperação quando o administrador não estiver disponível e proteção da interface ainda não foram definidos; a existência do painel atual não comprova essa capacidade futura.

O [executor de operações autorizadas](especificacoes/aplicacao/executor-operacoes.md) é um componente proposto para envolver operações expostas pelas interfaces, inclusive consultas e ferramentas de LLM. Deve avaliar ator, permissão, alvo e campos, revalidar antes do efeito e despachar operações tipadas conhecidas, sem confirmação adicional no modelo futuro. Regras e invariantes continuam no domínio e nos casos de uso. A cobertura de todos os caminhos e sua implementação ainda não foram demonstradas; contratos anteriores de confirmação são histórico a reconciliar, não requisito atual.

Revisões transacionais protegem dados locais conforme os contratos aplicáveis. Uma transação no banco não desfaz automaticamente um comando enviado à mesa; resultados devem distinguir persistência, envio, confirmação observada e efeito desconhecido. Backup, restauração e configurações sensíveis exigem contratos e proteções próprios.

Para a revisão experimental de evento, o schema novo v2 deve recusar sem modificar bases v1 até uma migração explícita ser projetada e testada. A revisão usa encarnação e contador no próprio SQLite; a proteção e suas limitações constam no [contrato de evento](especificacoes/dominio/eventos/evento.md). Não autoriza acesso ao banco anterior nem torna abertura de arquivo segura contra substituição concorrente.

## Integrações

A documentação dos [adapters concretos](especificacoes/integracoes/adapters/README.md) fica agrupada separadamente dos contratos compartilhados de integração e das entidades de domínio. A [porta comum de mesa](especificacoes/integracoes/porta-mesa.md) detalha a proposta de observação, comando, concorrência e ciclo de conexão, ainda sem implementação. Essa organização documental não define diretórios do código nem confirma suporte ou implementação.

### Seleção de adapters por configuração

A aplicação adota portas e adapters com seleção explícita na **raiz de composição**. Os casos de uso recebem as portas já configuradas. A composição mantém, para cada porta, um registro de fábricas das implementações disponíveis na distribuição, identificadas por IDs estáveis. Esse registro é parte da infraestrutura da aplicação. O domínio da instalação pode representar os vínculos e as regras de administração das conexões. [Arquitetura hexagonal](https://alistair.cockburn.us/hexagonal-architecture/) · [Composition Root](https://blog.ploeh.dk/2011/07/28/CompositionRoot/)

O cadastro guarda a configuração de cada integração operacional. Um registro de conexão identifica a implementação escolhida e seus parâmetros, como endereço da mesa ou modelo do provedor. Várias conexões podem usar o mesmo tipo de adapter com parâmetros próprios. Credenciais seguem o contrato de cada integração e podem ser referenciadas conforme a política de segredos. [Configuração de componentes no OpenTelemetry Collector](https://opentelemetry.io/docs/collector/configuration/#configuration-structure)

Para a Ui24R no M1, o cadastro local guarda o endereço no [registro de conexão da mesa](especificacoes/dominio/instalacao/conexao-mesa.md), ligado ao ID de equipamento. A troca de endereço é uma operação administrativa sobre esse registro; a abertura do banco por si só não migra a configuração.

Ao abrir uma sessão, a composição resolve o ID no registro da porta, valida os parâmetros e a compatibilidade conhecida e instancia o adapter. ID indisponível ou configuração incompatível impedem a abertura da sessão. As capacidades dependentes do equipamento e do estado da conexão são verificadas conforme o contrato da porta. Uma configuração atualizada é aplicada às novas sessões. A sessão ativa conserva a implementação selecionada, com as revisões e revalidações aplicáveis. Incluir um novo tipo de adapter exige implementar a porta e registrar a fábrica na distribuição.

A seleção do **adapter de persistência** vem da configuração de inicialização, junto com a localização da base. A composição resolve essa escolha antes de ler o cadastro operacional. JSON e SQLite podem implementar a mesma porta de repositório. A migração de dados entre implementações segue um procedimento próprio. [Seleção de cliente na inicialização do Knex](https://knexjs.org/guide/#configuration-options)

### Persistência e estado operacional da mesa

O modelo separa dados persistidos do estado operacional observado. Cadastros, vínculos, políticas e configurações persistem conforme cada contrato. Faders, mute, parâmetros e medidores observados da mesa ficam em memória durante a operação. O usuário pode solicitar salvamento de configurações na mesa ou no sistema conforme o contrato aplicável. Auditoria e retenção têm regras próprias.

A [administração local de concessões](especificacoes/dominio/acesso/gestao-acesso.md#administração-local-de-concessões) consulta o evento selecionado e a função do operador no mesmo snapshot que protege a regra e sua revisão. O catálogo aplica a política antes de alterar a ACL. O instalador é a fronteira de recuperação do papel administrador.

O [cadastro local de etapas](especificacoes/dominio/eventos/etapa.md#cadastro-local-da-etapa) usa a revisão durável do evento. A composição do banco é responsável pelas migrações de schema. A persistência da etapa usa a mesma transação para alterar o cadastro e avançar a revisão do evento.

Em 13/12/2026, o usuário definiu um único adapter de banco para os cadastros e a ACL da CLI. A composição entrega à aplicação as portas de cadastro sobre o mesmo [repositório JSON da instalação](especificacoes/aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json). Cada escrita valida e substitui o documento sob a trava do adapter. A seleção de um arquivo existente é configuração da composição. A migração de bases SQLite existentes exige procedimento próprio.

Em 23/12/2026, o usuário decidiu que a versão final terá um só banco, em SQLite, com a topologia da instalação junto dos cadastros e da ACL. O JSON da instalação deixa de ser fonte operacional depois da migração, que ocorre quando todos os domínios estiverem implementados. O procedimento de migração, com conferência e retorno, ainda exige contrato.

O estado em memória é uma projeção da observação fornecida pelo adapter, não uma segunda fonte de verdade permanente. Distinguir valor desconhecido, leitura em andamento, observado e desatualizado; o formato e a granularidade ainda precisam ser definidos. Após desconexão marcar informações afetadas como potencialmente desatualizadas; ao reconectar sincronizar e informar o grau de completude, sem atribuir valores padrão a campos ausentes. Regras de sincronização, ordenação, atualização concorrente, expiração e evidência de leitura dependem do adapter. Um comando enviado ou estado local otimista não comprova aplicação na mesa. Ao reiniciar o processo, não restaurar automaticamente uma cópia antiga como estado atual nem aplicá-la à mesa.

O acompanhamento contínuo da Ui24R usa o cadastro de conexão e a porta de observação. Cada geração do transporte alimenta uma projeção limitada aos campos reconhecidos. Um processo separado contém o fork e sua reconexão. A CLI encerra esse processo ao fechar a sessão.

O caso de uso de [cadastro do patch observado](especificacoes/dominio/mesa/roteamento-mesa.md#cadastro-do-patch-observado) combina as rotas da geração atual com o patch persistido. A confirmação identifica uma proposta revisada nessa sessão. A aplicação revalida a observação, e o adapter confere as revisões do cadastro e da conexão na escrita. A persistência guarda o patch declarado para a instalação. A mesa continua sendo a fonte do estado observado. A [conferência do patch salvo](especificacoes/dominio/mesa/roteamento-mesa.md#conferência-do-patch-salvo) compara os dois ao iniciar o terminal e a voz e apenas avisa a diferença.

**Recuperação do evento:** conforme decisão do usuário em 27/11/2026, após reinício o sistema futuro recuperará o último evento e seus vínculos atuais persistidos. Propõe-se guardar uma referência local ao último evento ativado e atualizá-la quando a ativação for concluída; a [recuperação do último evento](especificacoes/dominio/eventos/evento.md#recuperação-do-último-evento-selecionado) define a leitura e a referência inválida; o registro ao concluir uma ativação e o mecanismo transacional ainda exigem contrato. Isso não demonstra presença física, identidade do falante, conectividade ou que a mesa mantém configuração anterior. Ao reconectar, o adapter deve sincronizar o estado observável antes de depender dele; valores ausentes ou ainda não atualizados permanecem desconhecidos. A recuperação não aplica nem restaura faders, mutes ou outras configurações na mesa. Ator, autorização, confirmação e revisões devem ser reavaliados; para voz, usa-se a atribuição persistida sem autenticar quem fala. Se a referência de evento estiver ausente ou inválida, solicitar seleção, sem escolher outra por suposição. O tratamento de dados parcialmente recuperados ainda precisa de contrato e testes. A escolha baseada em data é possibilidade futura.

**Histórico local de diagnóstico.** Em 09/12/2026, o usuário decidiu guardar cada comando e seus ciclos para analisar a transcrição, a interpretação e o resultado. O harness produz os eventos da interpretação. A aplicação reúne esses eventos com os da entrada e da execução, e o serviço de registro usa uma porta de persistência para gravar, consultar e expurgar o histórico. O [piloto](especificacoes/aplicacao/piloto-voz-retorno.md#registro-local) usa um arquivo JSONL configurado localmente. O adapter serializa o acesso ao arquivo e faz o expurgo com troca atômica na inicialização do repositório. Para a operação com eventos, a proposta é implementar a porta com o adapter SQLite do banco local, em tabelas próprias do histórico. Isso permite consultas por evento, pedido e período e expurgo por data. A fábrica do banco valida o conjunto de tabelas e a versão, então a inclusão do histórico depende de um esquema versionado e de migração para as bases existentes. Ver [eventos de interpretação](especificacoes/harness-interpretacao.md#eventos-de-interpretação).

Em 11/12/2026, o usuário definiu o histórico e a análise operacional como [domínio de registro operacional](especificacoes/dominio/analise/registro-operacional.md). O domínio define os registros e a correlação. A aplicação reúne os dados e aplica a ACL comum à consulta, aos filtros e às agregações. A composição fornece a porta de persistência. Adaptadores permanecem na camada de integrações.

**Novo banco e instalação:** para a reconstrução, a decisão é iniciar com banco novo vazio, sem migrar automaticamente os registros do banco atual. O código e banco atuais permanecem como evidência e não devem ser apagados nesta rodada. O instalador no terminal poderá receber escolhas como modelo de mesa e provedor, preparar configurações e popular dados iniciais apenas quando comprovados para a versão escolhida. Não deduzir configuração física, estado dos faders ou capacidades desconhecidas e não aplicar comandos à mesa apenas por instalar. Em 24/12/2026 o usuário escolheu o cofre do Windows para a chave do Jev. O [instalador](especificacoes/interfaces/instalador.md) usa a instalação JSON existente. A preparação usa fichas estáticas e passos independentes da tela. O início por `instalar.cmd` verifica o Node e prepara as bibliotecas antes de carregar o assistente Ink. A interface usa a fronteira administrativa e a composição monta os passos. O comando local é opcional. A composição injeta as portas de processo, arquivos e leitura. A instalação consulta o cadastro antes de gravar pela operação existente, com revisão. O modelo é validado antes de configurar o serviço de voz. A composição injeta a porta de segredos e a TUI envia a chave diretamente à fronteira local. Os dados iniciais por modelo seguem em aberto na PU-06. A criação futura de banco vazio exige especificação de entrada de modelo/identificação da mesa e provedor escolhidos, credencial recebida com segurança e configuração inicial comprovada; deve criar banco vazio e depois inserir dados declarados pelo usuário ou catálogo verificado. Deve distinguir erro de instalação e recuperação parcial, evitar duplicação em repetição e não conflitar com arquivos existentes. Procedimento de confirmação e implementação permanecem pendentes.

**Fronteira inicial para arquivo da reconstrução:** a aplicação poderá criar explicitamente um arquivo novo em caminho fornecido pelo chamador, com reserva exclusiva, identidade e versão próprias. Reabrir requer arquivo existente e reconhecido; banco alheio, incompleto, incompatível ou corrompido deve falhar sem recriar ou limpar dados. Os adapters experimentais só poderão aceitar arquivo por conexão aprovada pela fábrica, nunca por desativação geral da proteção. A inicialização precisa identificar falhas antes de declarar a base pronta; mudanças de schema exigem migração versionada futura. Fechamento e reabertura em arquivo temporário testam recuperação local, sem provar segurança de produção, recuperação de falha de energia, concorrência multiprocesso ou instalação completa. A fonte contratual e limites concretos ficam na especificação de casos de pessoas e eventos.

Casos de uso podem combinar cadastros persistentes e estado em memória por serviços e contratos explícitos, preservando origem e atualização. Cada campo deve ter fonte, ciclo de vida e persistência definidos na especificação aplicável antes da implementação; se ainda não houver decisão, registrar pendência. Estado desejado, observado e configuração salva são conceitos distintos, sem presumir campos ou armazenamento duplicados. SQLite e memória não formam transação única com a mesa. Uso futuro por múltiplos processos exige decisão específica; cache compartilhado não é adotado por esta decisão.

### Credenciais de administração da mesa

A autenticação da mesa é distinta da identidade e ACL do nosso sistema. O [manual Ui24R v1.0, seção 10.1](https://adn.harmanpro.com/product_documents/documents/5503_1492037684/ui24r_Manual_V1.0_Web_original.pdf) descreve usuário e senha para a área CONFIG de rede, mas não estabelece neste trecho que nossa integração deva persistir cookie, nem que o WebSocket use a mesma autenticação. Mecanismo, escopo, duração, expiração, firmware e suporte do adapter precisam de investigação específica; não presumir que uma sessão administrativa da mesa autorize uma pessoa no sistema.

Se necessário, credenciais ou tokens sensíveis podem ser fornecidos por interação ou armazenados com proteção adequada no sistema operacional/cofre de segredos. A chave do provedor fica no Gerenciador de Credenciais do Windows, pela [porta de segredos](especificacoes/interfaces/instalador.md); outros segredos seguem pendentes de decisão. Referência a um segredo pode ser persistida se o contrato permitir; senha, cookie ou token não devem ser gravados em texto claro no SQLite, em logs, backups comuns, fixtures ou contexto de LLM. Renovação, revogação, acesso ao segredo, proteção de transporte e recuperação devem ser especificados e testados antes da implementação. Não armazenar nem reutilizar senha relatada anteriormente pelo usuário automaticamente.

### Mesa

Uma porta de controle e adapters específicos devem traduzir operações tipadas para o protocolo e as capacidades de cada mesa. Não presumir que um recurso existente no equipamento também esteja disponível no adapter ou no firmware. A [capacidade da mesa](especificacoes/integracoes/capacidade-mesa.md) distingue suporte conhecido, desconhecido e limitações. O [fork independente](https://github.com/joaoporcino/soundcraft-ui) da biblioteca comunitária foi criado para evoluir o protocolo. A composição de leitura da CLI usa uma versão fixada do fork. O script de diagnóstico separado usa a biblioteca original; sua lógica de observação fica em `src/integracoes/`, e o script só trata os argumentos.

**Decisão de 09/12/2026:** a consulta limitada de leitura depende da porta de [sessão de leitura da mesa](especificacoes/aplicacao/piloto-voz-retorno.md#composição-inicial-de-leitura), sem conhecer a biblioteca nem a conexão. O adapter Soundcraft implementa a porta sobre a conexão do fork e a composição de leitura. A composição da aplicação cria a sessão e a entrega à consulta. Assim, o adapter não importa a aplicação, e a regra de prazos e encerramento incerto continua na aplicação. Outros adapters de mesa não dependem desse fork. Detalhes e limitações estão na [especificação do adapter Soundcraft](especificacoes/integracoes/adapters/soundcraft-ui.md). Operações sobre equipamento real exigem testes próprios e autorização explícita.

Para testes de integração sem publicar pacote, admite-se fixar no projeto um tarball gerado a partir de commit identificado do fork, com hash de integridade, licença e procedimento de reprodução documentados. A cópia é uma distribuição da biblioteca independente, não a fonte do adapter; atualizar exige regenerar a partir do fork e conferir origem, conteúdo e hash. A integração experimental não libera conexão ou efeitos reais enquanto os contratos correspondentes não forem validados.

**Faixas e escalas de controles:** não fixar como universal uma faixa de fader ou de processamento de um modelo específico. A validação deve considerar capacidades confiáveis da mesa, versão e adapter: limites, unidade, escala, resolução, suporte a silêncio representado por −∞ e disponibilidade de operação, quando aplicáveis. A representação e a origem dessas capacidades ainda precisam de contrato; valor ou suporte desconhecido não deve ser inventado nem tratado como ilimitado. O adapter faz a tradução para a escala específica; não se presume conversão universal. Dados do manual fundamentam apenas o modelo e versão documentados e não comprovam suporte executável ou efeito observado.

**Escala normalizada proposta para faders:** oferecer posição de `0` a `100` como representação comum da posição entre os extremos disponíveis, quando o adapter dispuser de mapeamento confiável. Não é uma porcentagem de decibéis, amplitude ou volume percebido; a curva e a resolução dependem do controle e do adapter. `0` não implica silêncio ou −∞ e `100` não implica um valor específico em dB sem evidência da mesa. Conversão, arredondamento, leitura inversa, limites aplicáveis, representação de −∞ e resultado sem mapeamento conhecido ainda precisam de contrato e testes. Pedidos em dB exigem capacidade e conversão específicas; não presumir que aumentar cinco pontos corresponda a aumentar 5 dB. Um resultado normalizado não comprova efeito físico.

#### Primeira evidência de escrita no M1

Em 20/12/2026, o usuário aprovou preparar um [comissionamento supervisionado pela CLI](especificacoes/aplicacao/piloto-voz-retorno.md#comissionamento-de-nível-de-envio-no-t5). A composição liga um controlador e um observador em conexões diferentes. O caso de uso coordena um ajuste mínimo e uma restauração autorizados. A autorização é temporária, vinculada ao par, à revisão da conexão e à identidade observada. Operações regulares continuam exigindo capacidade declarada e verificada. A prova produz evidência para revisão e não persiste permissão nem capacidade.

O ensaio físico de uma frase liga a saída tipada do Jev à mesma prova de comissionamento em dois clientes. A composição limita a escolha a um aumento para o par e a pessoa previamente autorizados. A prova conserva as verificações físicas de identidade, escopo e restauração. A CLI normal mantém a resolução de capacidade separada.

## Captura e transcrição

A [interface proposta de captura](especificacoes/integracoes/capturador-audio.md) separa o modelo da fonte das implementações de captura local ou remota. Para USB, define descoberta, origem de blocos, falhas e revalidação após reconexão; identidade e caminho não comprovados impedem comandos. Driver, API de áudio, canais simultâneos e disponibilidade dependem do dispositivo e precisam de validação. Para celular ou tablet ainda faltam definir transporte, autenticação, autorização e segurança. Captura pela USB de áudio e controle da mesa são integrações distintas. Transcrição, incluindo Whisper, não deve presumir quem falou a partir do canal.

O [condicionamento do trecho para transcrição](especificacoes/integracoes/adapters/parakeet.md#condicionamento-do-trecho-para-transcrição) é responsabilidade dos adapters, do lado da transcrição: trata por software o trecho já delimitado, sem alterar a mesa, e não é conhecido por aplicação nem domínio.

### Interpretação por LLM

O [harness comum](especificacoes/harness-interpretacao.md) reúne catálogo de operações, montagem de contexto, propostas tipadas e coordenação. Cada adapter traduz a API do seu provedor. A aplicação fornece ao harness a seleção explícita do provedor e a revisão correspondente. Consentimento, limites, falhas, confirmação e autorização permanecem sob controle local; nenhuma resposta vira comando arbitrário de shell.

**Decisão de 09/12/2026 (usuário):** no M1, toda frase do piloto é interpretada pelo Jev, sem interpretação local alternativa. A aplicação valida a escolha contra o catálogo e a configuração e aplica as travas antes do efeito; falha ou indisponibilidade do provedor não executa. [Comandos do piloto](especificacoes/aplicacao/piloto-voz-retorno.md#comandos)

**Decisão de 23/12/2026 (usuário):** voz e texto usam o [mesmo loop](especificacoes/harness-interpretacao.md#voz-e-texto-no-mesmo-loop), com operações genéricas do catálogo comum, contexto projetado pela ACL e executor que a revalida. A voz do piloto migra em etapas.

Os contratos documentais propostos `harness.v1` definem pedido, retrato, catálogo, capacidades e resultado; os parâmetros das operações já são [derivados e validados localmente](especificacoes/harness-interpretacao.md#fonte-dos-schemas-de-parâmetros); schema executável dos demais envelopes e implantação permanecem pendentes. MCP é interface externa opcional, não requisito da porta interna. O executor continua responsável por autorização e confirmação, independentemente do provedor. Para uma mensagem transcrita, pretende-se permitir uma lista ordenada de ações em uma chamada quando o provedor e os testes sustentarem isso; ambiguidade pode exigir esclarecimento ou etapas adicionais. Contexto, privacidade, limites e tratamento de IP ainda precisam de definição. Os fluxos existentes têm contratos e coberturas parciais e não comprovam o harness futuro; a [integração Jev do sistema anterior](historico/sistema-anterior/especificacoes/integracao-jev.md) e sua [matriz](historico/jev/matriz.md) registram o escopo e as limitações.

**Cadastros por voz (proposta de 23/12/2026).** Os [cadastros por voz](especificacoes/harness-interpretacao.md#cadastros-por-voz) usam o mesmo catálogo e executor. Três fronteiras valem para eles: o modelo escolhe entre opções e nunca gera o valor gravado, que é copiado da transcrição ou preenchido localmente; o ator vem da entrada de áudio e não herda o operador local da CLI; e o resultado vai para o registro, sem estado de conversa pendente. Sem evento definido, a ACL aplica o [evento padrão](especificacoes/dominio/acesso/gestao-acesso.md#evento-padrão-sem-evento-definido) decidido pelo usuário.

**EQ assistida (proposta de 23/12/2026).** A análise de espectro fica num adapter ou worker; o cálculo da [sugestão](especificacoes/dominio/analise/sugestao-equalizacao.md) e o critério do [aviso de microfonia](especificacoes/dominio/analise/aviso-microfonia.md) são regras puras de domínio. Nada disso fica no LLM. O Jev recebe só o contexto estruturado e a sugestão calculada. [Pesquisa](referencias/pesquisa-eq-assistida.md#encaixe-na-arquitetura)

## Sistema anterior e transição

O protótipo tinha terminal, painel web local limitado, serviço local, persistência SQLite, conexão com a mesa e fluxos de voz e LLM com escopos distintos. A base Node.js usava `node:sqlite` e a biblioteca de conexão mencionada. A captura e a transcrição usavam Python. Essas escolhas descrevem o sistema anterior. Consulte seu [inventário](historico/sistema-anterior/dominio/README.md) para questões históricas delimitadas. Para verificar a disponibilidade de um recurso na reconstrução, use o código e as evidências da entrega.

O canal administrativo local do protótipo tinha limites próprios de autenticação. O modelo de ACL e o executor central acima ainda não protegem automaticamente os caminhos existentes. O painel do protótipo cobria um subconjunto das operações. A reconstrução foi direcionada a um banco novo vazio, sem migração automática; o procedimento e a preservação das evidências existentes ainda devem ser detalhados antes da execução.

## Documentação e validação

As especificações usam o [formato documentado](especificacoes/dominio/formato.md), estado explícito e contratos versionados. O mapa gerado mostra referências declaradas; não valida cardinalidade, comportamento ou aderência ao código. A conferência automática entre especificações, implementação e banco permanece pendente. Mantenha os documentos coerentes e execute as verificações exigidas em `AGENTS.md`.

Testes devem verificar regras, autorização, parâmetros, concorrência, cancelamento e falhas com banco temporário, transporte e mesa simulados quando aplicável. O projeto utiliza `node:test` e ESLint para Node.js, pytest e Ruff para Python e GitHub Actions para verificações compartilhadas, conforme configuração efetiva. Avaliações de voz e LLM devem usar cenários repetíveis e verificar ações e parâmetros deterministicamente; a LLM não é a única validação. Playwright é ferramenta para a futura interface web e para inspeção específica quando autorizada.

Teste simulado não comprova funcionamento de hardware, driver ou provedor real; envio não comprova efeito físico. Chamadas pagas, testes com mesa e alterações externas exigem execução explícita e registro separado. Consultar o [plano](plano-de-execucao.md) para resultados datados, pendências e limites.

## Questões abertas

Ainda precisam ser definidos, entre outros: contratos executáveis; hierarquia, escopos e administração da ACL; contrato de captura e mapeamento de canais; capacidades por modelo, adapter e firmware; contexto e formato final de propostas da LLM; e procedimento de reconstrução e dados. As pendências específicas estão nos contratos e no plano; não presumir que um exemplo ou o mapa gerado as resolva.
