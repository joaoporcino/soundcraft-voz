---
nome: "Casos de uso de equipamentos"
resumo: "Casos de uso propostos para equipamentos, portas, instalação e uso no evento."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["../../arquitetura.md", "../../plano-de-execucao.md", "formato-caso-uso.md", "executor-operacoes.md", "../dominio/equipamentos/equipamento.md", "../dominio/equipamentos/equipamento-entrada.md", "../dominio/equipamentos/equipamento-saida.md", "../dominio/equipamentos/equipamento-conector.md", "../dominio/mesa/equipamento-mesa.md", "../dominio/instalacao/conexao-portas.md", "../dominio/instalacao/via-interna.md", "../dominio/eventos/uso-equipamento-evento.md", "../dominio/eventos/evento.md", "../dominio/voz/origem-voz.md", "https://nodejs.org/download/release/v22.23.0/docs/api/sqlite.html"]
---
## Situação atual

- Estado: casos propostos e incompletos; protótipos locais cobrem cadastro em memória, referências de portas, persistência SQLite temporária e exclusão experimental de equipamento.
- Integração: adapters e serviço recebem conexão SQLite em memória injetada; não usam executor/ACL, interface, arquivo de banco ou equipamento físico.
- Validação: testes automatizados com `node:sqlite` em `:memory:` cobrem persistência, referências, exclusão de vínculos e rollback; sem validação de compatibilidade, topologia completa, instalação ou mesa física.

# Casos de uso de equipamentos

**Decisões atuais:** comandos autorizados, entendidos e completos são executados sem confirmação adicional; se houver dúvida ou ausência de dados não executam. Ao excluir equipamento, remover seus vínculos e limpar as referências afetadas sem excluir pessoas, eventos ou outros equipamentos; o serviço local descrito abaixo implementa esse recorte somente em memória. Nada disso altera a mesa física.

O escopo cobre equipamentos de entrada, saída, conexão e mesa como cadastro de equipamento, portas físicas embutidas, instalação e uso no evento. A mesa implementa `Equipamento`; suas operações de áudio, patch e rede pertencem aos [casos da mesa](casos-uso-mesa.md). O cadastro de um equipamento não comprova sua presença física nem habilita comandos. Referências e permissões precisam ser resolvidas com dados locais confiáveis; nomes ambíguos exigem esclarecimento sem divulgar alvos não autorizados.

O fluxo comum identifica ator e solicitação, autoriza operação e campos pelo [executor](executor-operacoes.md), resolve referências, valida regras, revalida autorização e revisão e persiste atomicamente quando aplicável, sem solicitar confirmação. Consultas não expõem campos restritos; pedido ambíguo ou incompleto não executa. Detalhes de ACL, concorrência, erros e auditoria continuam pendentes.

## Recorte experimental local: cadastro e ligação de portas

Este recorte técnico local é implementado por `src/aplicacao/equipamentos-memoria.js`, em `RepositorioEquipamentosMemoria`. Ele registra em memória equipamentos identificados por texto (`id`, `nome`, `tipo`) e uma lista não vazia de portas embutidas (`portas`); cada porta passa pela validação já existente de `criarPortaEmbutida`, incluindo `codigo`, `nome` e `funcaoAudio` (`entrada`, `saida` ou `ambas`). `tipo` é texto livre neste recorte e não valida especialização. Códigos de porta são locais ao equipamento e comparados exatamente, respeitando a validação do domínio. IDs, nomes e códigos devem ser texto não vazio; os valores originais são preservados.

`conectarPortas({id, extremidadeA, extremidadeB})` armazena uma relação topológica local. Cada extremidade contém `{equipamento, porta}` e é resolvida contra equipamento e código de porta já cadastrados. ID de equipamento e de conexão não podem se repetir no repositório. Referência inexistente falha antes de gravar; também não há gravação parcial em uma operação inválida. Leituras e resultados devolvem cópias dos registros. Não são criadas portas padrão automaticamente, pois códigos e nomes correspondentes seguem pendentes.

Essa forma é apenas uma representação local binária de dois endpoints para experimentação. Não define nem valida compatibilidade, direção de sinal, ocupação, conectores físicos, vias internas, derivações, medusas/divisores, topologia completa ou existência da ligação física; uma conexão armazenada não comprova instalação. As referências são resolvidas somente dentro do repositório em memória. Persistência durável, atualização/remoção, ACL, interface, transação distribuída e concorrência seguem fora do recorte.

## Recorte experimental: persistência SQLite temporária de equipamento

`src/integracoes/persistencia-equipamentos-sqlite.js` exporta `criarPersistenciaEquipamentosSQLite(db)` e exige uma conexão SQLite aberta injetada, sem transação já ativa. O projeto admite Node.js 22.13; `DatabaseSync.isTransaction` só aparece a partir da 22.16 na [documentação oficial Node.js v22.23](https://nodejs.org/download/release/v22.23.0/docs/api/sqlite.html#databaseistransaction), então o adapter não depende dessa propriedade. Após conferir que todos os bancos anexados são somente memória, ele testa `BEGIN IMMEDIATE` seguido de `ROLLBACK` antes de alterar PRAGMAs ou criar tabelas. Se `BEGIN` falhar, presume conexão indisponível/ocupada e não emite `ROLLBACK`, preservando qualquer transação do chamador; se a prova abrir a transação, desfaz apenas essa prova. Os testes usam `DatabaseSync(':memory:')`. Portanto, este adapter não pode inicializar nem gravar o banco do projeto ou outro arquivo.

O schema experimental é criado na conexão fornecida com tabelas `equipamento_local_experimental` e `porta_local_embutida_experimental`; os nomes e colunas não são contrato de produção nem migração. Equipamento tem `id` (`TEXT`, chave primária local), `tipo` e `nome` (`TEXT NOT NULL`). Porta embutida tem `equipamento_id`, `ordem`, `codigo`, `nome` e `funcao_audio` (`TEXT NOT NULL`), chave primária composta por equipamento e código, ordem única dentro do equipamento e chave estrangeira para equipamento com `PRAGMA foreign_keys=ON`, cuja ativação é conferida pelo adapter. A ordem local apenas preserva a ordem da representação fornecida e não confere semântica física. A função `cadastrarEquipamento({id,tipo,nome,portas})` aceita a representação já construída no domínio e valida-a por `criarPortaEmbutida`/`localizarPorta`; não cria portas padrão por conta própria. IDs são não vazios, preservados e únicos nesta base temporária; códigos são locais ao equipamento conforme o domínio.

Cadastro do equipamento e de todas as portas ocorre na mesma transação SQLite; qualquer erro antes do commit provoca rollback. `consultarEquipamento(id)` retorna `{id,tipo,nome,portas}` com portas embutidas reidratadas na ordem de entrada, ou `undefined`. Referência da porta ao proprietário é validada pela chave estrangeira; não existe API de porta independente, conexão entre equipamentos ou alteração/exclusão nesta fatia. Cópias retornadas não dão acesso ao banco. Tabelas experimentais, uso de SQLite em memória e ausência de operação de conexão não definem schema, persistência durável ou política de produção.

Na inicialização e antes de cada consulta pública, o adapter executa `PRAGMA foreign_key_check` e falha se houver qualquer referência órfã no banco em memória. Isso também detecta corrupção introduzida após a criação do repositório com `foreign_keys` temporariamente desligado. A verificação do schema confere colunas, tipos, `NOT NULL`, chaves primárias, a declaração da FK da porta e os conjuntos de colunas únicos não parciais exigidos: `(id)` em equipamento, `(equipamento_id,codigo)` e `(equipamento_id,ordem)` em porta. A verificação usa `PRAGMA index_list` e `PRAGMA index_info`, comparando nomes e ordem de colunas, sem interpretar SQL de constraints. Não comprova restrições `CHECK`, collation nem integridade física completa. Como `CREATE TABLE IF NOT EXISTS` não compõe todo o DDL em uma única transação, uma inicialização que falhe por schema preexistente incompatível pode deixar tabelas experimentais parciais na conexão; descarte essa conexão em memória após falha e não a reutilize como se inicializada.

IDs vazios/tipos/forma inválidos geram `TypeError`; equipamento ou código de porta duplicado na representação local gera `RangeError`; duplicidade de ID cadastrado gera `RangeError`; violações SQLite, falhas injetadas e falhas de leitura são propagadas após rollback quando a transação estiver aberta. O adapter não autentica nem autoriza, não valida conector, compatibilidade, sentido de sinal, existência física ou estado de mesa.

## Recorte experimental: exclusão transacional de equipamento

`src/aplicacao/excluir-equipamento-simulado.js` exporta `excluirEquipamentoSimulado({db, equipamentoId})`. É um serviço de aplicação local que recebe conexão SQLite aberta e injetada, aceita somente conexão cujo banco principal e anexados sejam exclusivamente `:memory:` (sem arquivo) e rejeita conexão já em transação. Antes da escrita compõe o adapter de eventos, que inicializa e confere os schemas experimentais existentes de equipamento, pessoa/opções, equipe e evento na mesma conexão; não duplica schema.

O ID deve ser texto não vazio; se o equipamento não existir, retorna `false` sem alterações. Para ID existente, abre uma única transação `BEGIN IMMEDIATE` e remove explicitamente, na ordem, as opções de equipamento das pessoas, os usos atuais em eventos, as portas embutidas e o equipamento. Confere que não restam referências órfãs com `PRAGMA foreign_key_check`, confirma que o equipamento foi removido e então faz commit; falha em qualquer etapa provoca rollback integral. Retorna `true` após sucesso. Pessoas, papéis, equipes, eventos e outros equipamentos são preservados. Não há conexões/vias persistidas neste schema experimental.

Este serviço não aplica ACL, não é exposto por rota/interface, não acessa arquivo de banco, serviço externo ou equipamento físico e não possui operação para alterar conexões. O comportamento em produção, concorrência distribuída, revisão/auditoria e schemas futuros continuam fora deste protótipo. O ID inexistente retorna `false` como resultado técnico local, sem afirmar que um equipamento esteja ausente fora desta conexão.

Os casos abaixo seguem o [formato de aplicação](formato-caso-uso.md); variantes com efeitos diferentes precisam de contratos tipados antes de exposição em CMD, API, MCP ou outra interface. Critérios são requisitos futuros de teste. Nenhum caso declara disponibilidade no sistema atual. Portas pertencem ao equipamento; não se cria uma rota independente de cadastro de portas por inferência. Os oito IDs EQ são mantidos. As variantes detalhadas ao final explicitam as intenções presentes nos contratos sem ampliar suporte.

**Regras comuns de comportamento:** consultas retornam somente instâncias e campos autorizados, omitindo campos não autorizados; filtros, ordenação e indicação de omissões ainda precisam evitar exposição indireta. Escritas não aceitam campos fora da variante nem presumem cascata. Se uma referência necessária for ambígua, pedir esclarecimento; se uma mudança concorrente invalidar a revisão aplicável, informar conflito e não sobrescrever silenciosamente. Uma ação cancelada antes de seu efeito não deve persistir a alteração. Erros de persistência não devem ser apresentados como sucesso. A autorização usa somente concessões aplicáveis e, para voz, o participante da atribuição persistida, sem autenticar quem fala.

**Exemplo EQ-01:** ao cadastrar um microfone, receber os dados exigidos pela especialização e validar os campos autorizados; a porta padrão pertence ao equipamento. Persistir o cadastro e sua porta como uma única alteração local quando a operação for definida; sucesso retorna dados autorizados do equipamento. Dados obrigatórios ausentes geram pedido de complemento ou invalidez conforme contrato; falha local não cria cadastro parcialmente confirmado. Identidade, obrigatoriedade, conector e política de duplicidade continuam pendentes: não inferir valores.

**Exemplo EQ-08:** para atribuir um microfone a um participante, identificar evento, participante e equipamento inequivocamente, verificar que pertencem ao contexto e que a alteração é autorizada, e registrar o uso atual. A associação não altera equipe nem configuração física da mesa. Ao trocar o usuário do microfone, atualizar explicitamente o vínculo e reavaliar pedidos pendentes; a partir do vínculo persistido, a voz usa os perfis do novo participante sem autenticar o falante. Vínculo ausente, ambíguo ou caminho de captura não verificável impede habilitar comandos por aquela origem. Forma transacional, compartilhamento, revisões e tratamento de substituições permanecem pendentes.

## Cenários complementares de comportamento por caso

Aplicam-se junto às variantes abaixo e às decisões de ACL vigentes. Não estabelecem parâmetros ainda indefinidos nem liberam operações.

| Caso | Comportamento observável e limites |
| --- | --- |
| EQ-02 consulta e lista | Retornar apenas itens e campos autorizados, inclusive portas quando permitido. Referência ambígua exige esclarecimento; erro de leitura não é lista vazia. Filtros e ordenação devem respeitar política de campos; comportamento para filtros sobre campos restritos permanece pendente. |
| EQ-03 alteração | Alterar somente campos solicitados e permitidos; campos não solicitados permanecem. Se a especialização pretendida afetar portas ou vínculos sem regra definida, interromper essa alteração e informar a lacuna. Conflito ou falha não resulta em sucesso parcial de cadastro local. |
| EQ-04 remoção | Remover equipamento e seus vínculos, limpar referências afetadas e preservar as demais entidades; sem efeito físico presumido. Representação do vazio e objetos subordinados seguem pendentes; conflito ou falha não deve produzir remoção local parcial. |
| EQ-05 portas | Operar a porta pelo equipamento proprietário; porta inexistente ou de outro equipamento não é tratada como pertencente ao alvo. Antes de remover ou modificar porta em uso, verificar conexões e regra aplicável; sem regra suficiente não presumir remoção de vínculos. |
| EQ-06 conexões e vias | Resolver extremidades e propriedades conhecidas antes de persistir a relação. Uma conexão registrada é cadastro e não prova instalação física; compatibilidade, ocupação e múltiplas derivações não são inferidas quando desconhecidas. Alterações concorrentes exigem reavaliação. |
| EQ-07 percurso | Mostrar relações acessíveis e indicar quando o resultado é parcial ou indeterminado, sem revelar elementos restritos. Percorrer de volta uma conexão topológica não prova que o áudio flui no sentido inverso. Detalhes de ciclos e limites de busca seguem pendentes. |
| EQ-08 uso no evento | Permitir um participante com vários equipamentos e uso coletivo sem participante, conforme os contratos. O vínculo coletivo por si só não habilita comandos de voz. Mudança do uso reavalia pedidos pendentes; exclusividade e compartilhamento simultâneo seguem pendentes. |

## EQ-01 — Cadastrar equipamento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-01 — proposto_incompleto |
| Objetivo e atores | Registrar equipamento de entrada, saída, conector ou mesa; ator autorizado por interface disponível. |
| Fonte e domínio | [Equipamento](../dominio/equipamentos/equipamento.md), [entrada](../dominio/equipamentos/equipamento-entrada.md), [saída](../dominio/equipamentos/equipamento-saida.md), [conector](../dominio/equipamentos/equipamento-conector.md), [mesa](../dominio/mesa/equipamento-mesa.md); `definirPortaPadrao` proposto. |
| Entrada | Nome, tipo e especialização; dados específicos e portas conforme contrato; tipos, obrigatoriedade e identificação pendentes. |
| Pré-condições | Ator identificado, autorização e dados suficientes; identidade e regra de duplicidade ainda indefinidas. |
| Fluxo | Aplicar fluxo comum; construir especialização. Entrada cria porta padrão de saída e saída cria porta padrão de entrada; conector e mesa não presumem porta única. Persistir equipamento e portas conjuntamente. |
| Autorização e confirmação | Autorizar criação e campos; revalidar antes de gravar, sem confirmação adicional. |
| Resultado e falhas | Retornar identificação e cadastro persistido ou falha; não inferir conector físico, conexão, presença ou efeito na mesa. |
| Concorrência e efeitos | Criação de porta padrão e equipamento deve manter consistência local; duplicação concorrente depende de regra de identidade. |
| Critérios de validação | Testar criação por especialização e porta padrão com direção correta; rejeitar dados inválidos e acesso negado; simular conflito, cancelamento e falha de persistência. |
| Pendências | Definir identidade e código da porta padrão, dados obrigatórios, especializações combinadas, duplicidade e revisão; não inventar tipo de plugue. |

## EQ-02 — Consultar e listar equipamentos

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-02 — proposto_incompleto |
| Objetivo e atores | Consultar equipamento ou listar cadastros acessíveis; ator autorizado. |
| Fonte e domínio | [Equipamento](../dominio/equipamentos/equipamento.md) e especializações. |
| Entrada | Referência para consulta; filtros e paginação para listagem quando definidos; seleção de campos. |
| Pré-condições | Identidade e autorização de leitura, incluindo campos e instâncias. |
| Fluxo | Aplicar fluxo comum de consulta; localizar por referência inequívoca e devolver apenas campos autorizados, incluindo portas quando permitido. |
| Autorização e confirmação | Autorizar leitura por operação, alvo e campo; consulta sem confirmação adicional. |
| Resultado e falhas | Retornar dados locais e sua origem ou ausência/ambiguidade sem expor registros não autorizados; ausência de dados não prova inexistência física. |
| Concorrência e efeitos | Informar revisão ou frescor quando disponíveis; política de consistência de listas ainda não definida. |
| Critérios de validação | Testar consulta, listagem filtrada por acesso, referência inválida ou ambígua, negação e falha de leitura. |
| Pendências | Definir identidade, paginação, filtros, tratamento de dados ausentes e política de divulgação de existência. |

## EQ-03 — Alterar dados de equipamento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-03 — proposto_incompleto |
| Objetivo e atores | Corrigir campos de cadastro permitidos sem alterar arbitrariamente relações ou configuração física. |
| Fonte e domínio | [Equipamento](../dominio/equipamentos/equipamento.md) e suas especializações. |
| Entrada | Referência inequívoca, alterações tipadas de nome e tipo quando suportadas, revisão; regras e campos editáveis pendentes. |
| Pré-condições | Cadastro existente, autorização para campos e estado/revisão conhecidos conforme contrato. |
| Fluxo | Aplicar fluxo comum; validar alterações e invariantes da especialização; persistir por revisão, sem sobrescrever portas ou vínculos não solicitados. |
| Autorização e confirmação | Autorizar operação, alvo, campos e efeitos indiretos; sem confirmação adicional. |
| Resultado e falhas | Retornar cadastro atualizado, conflito, cancelamento ou falha; não afirmar mudança física. |
| Concorrência e efeitos | Alteração de tipo ou especialização pode afetar portas e relações; comportamento e migração dependem de contrato, portanto não aplicar transformação não definida. |
| Critérios de validação | Testar correção permitida, campos inválidos ou não permitidos, negação, confirmação exigida, conflito e falha sem escrita parcial. |
| Pendências | Definir campos editáveis, transição de especialização, revisão e impacto sobre portas e referências. |

## EQ-04 — Remover equipamento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-04 — proposto_incompleto |
| Objetivo e atores | Remover cadastro quando regras e referências permitirem. |
| Fonte e domínio | [Equipamento](../dominio/equipamentos/equipamento.md), [conexão](../dominio/instalacao/conexao-portas.md) e [uso no evento](../dominio/eventos/uso-equipamento-evento.md). |
| Entrada | Referência inequívoca e revisão; política de remoção e retenção pendente. |
| Pré-condições | Identidade, autorização e conhecimento das referências relevantes; não presumir ausência de vínculos. |
| Fluxo | Autorizar, identificar vínculos e remover cadastro com suas relações no limite local; limpar referências afetadas sem excluir as outras entidades. |
| Autorização e confirmação | Autorizar exclusão e efeitos; sem confirmação adicional. |
| Resultado e falhas | Retornar remoção local ou negação, conflito, indisponibilidade ou falha; sem efeito físico presumido. |
| Concorrência e efeitos | Revalidar referências e revisão, manter integridade local e invalidar pedidos que dependam dos vínculos removidos. |
| Critérios de validação | Testar múltiplos vínculos, acesso negado, conflito e falha sem remoção parcial; verificar que os demais cadastros permaneçam. |
| Pendências | Definir representação de referência vazia, objetos subordinados, tratamento de histórico e implementação transacional; não excluir equipamento físico. |

## EQ-05 — Gerenciar portas do equipamento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-05 — proposto_incompleto |
| Objetivo e atores | Consultar, incluir ou alterar portas por meio de seu equipamento; remoção apenas com regra própria definida. |
| Fonte e domínio | [Equipamento e porta embutida](../dominio/equipamentos/equipamento.md); `localizarPorta` proposto. |
| Entrada | Referência do equipamento, identificador local quando aplicável e dados tipados da porta; código, nome e função de áudio conforme contrato incompleto. |
| Pré-condições | Equipamento existente; autorização e identidade local suficiente; portas padrão e referências devem ser preservadas segundo regras definidas. |
| Fluxo | Aplicar fluxo comum; localizar equipamento e porta; validar propriedade e função; persistir a alteração do agregado. Não cadastrar porta independente. |
| Autorização e confirmação | Autorizar operação, equipamento, porta, campos e efeitos indiretos; sem confirmação adicional aplicável. |
| Resultado e falhas | Retornar porta consultada ou equipamento atualizado; não inferir compatibilidade de plugue ou direção de dados. |
| Concorrência e efeitos | Revisar equipamento e conexões dependentes antes de alteração ou remoção; não deixar referências órfãs nem presumir cascata. |
| Critérios de validação | Testar localização por proprietário, porta inexistente, alteração válida quando definida, negação, confirmação, concorrência e referências em uso. |
| Pendências | Definir identificação, portas adicionais, representação de conector, edição/remoção e tratamento de vínculos. |

## EQ-06 — Gerenciar conexões e vias

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-06 — proposto_incompleto |
| Objetivo e atores | Consultar, registrar, alterar ou remover relações de instalação externa e vias internas de conectores. |
| Fonte e domínio | [Conexão externa](../dominio/instalacao/conexao-portas.md), [via interna](../dominio/instalacao/via-interna.md) e [conector](../dominio/equipamentos/equipamento-conector.md). |
| Entrada | Referências de equipamentos e portas; extremidades, coleção de portas da via e sentido conhecido quando aplicável; representação e cardinalidade pendentes. |
| Pré-condições | Portas identificadas e pertencentes aos respectivos equipamentos; via interna usa portas do mesmo conector; compatibilidade e ocupação devem ser verificáveis. |
| Fluxo | Aplicar fluxo comum; resolver extremidades; distinguir conexão entre equipamentos e via no conector; validar regras conhecidas e persistir somente quando contrato suficiente. |
| Autorização e confirmação | Autorizar operação e todos os alvos e campos afetados; confirmação depende da política de instalação. |
| Resultado e falhas | Retornar relação registrada ou pendência/bloqueio; cadastro não comprova ligação física ou segurança elétrica. |
| Concorrência e efeitos | Revalidar portas, revisões e ocupação; não presumir que várias fontes possam ser misturadas nem que uma derivação seja bidirecional. |
| Critérios de validação | Testar relações válidas quando regras definidas, portas de outro proprietário, referências inexistentes, negação, ambiguidade, conflito e falha. |
| Pendências | Definir formato de referências, ocupação, compatibilidade, representação de sentido, exclusão e relação entre campo `conexoes` e vias. |

## EQ-07 — Consultar caminho de instalação

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-07 — proposto_incompleto |
| Objetivo e atores | Investigar ligações a partir de uma porta, em qualquer sentido topológico. |
| Fonte e domínio | [Conexão](../dominio/instalacao/conexao-portas.md) e [via interna](../dominio/instalacao/via-interna.md); métodos de consulta e avaliação de sentido propostos. |
| Entrada | Referência inequívoca de equipamento e porta; destino opcional conforme contrato futuro. |
| Pré-condições | Leitura autorizada dos elementos e relações; identificação e dados disponíveis. |
| Fluxo | Aplicar fluxo comum de consulta; percorrer relações conhecidas, distinguir conexão externa e via interna e indicar lacunas ou sentido desconhecido. |
| Autorização e confirmação | Autorizar leitura de cada alvo e campo; não revelar elementos restritos por meio do resultado. |
| Resultado e falhas | Retornar caminho conhecido, parcial ou indeterminado; percurso reverso não comprova fluxo reverso, compatibilidade ou conexão física. |
| Concorrência e efeitos | Definir consistência da leitura, ciclos e tratamento de alterações durante percurso; não inferir caminho omitido por falta de permissão. |
| Critérios de validação | Testar percurso em ambas as direções, derivação, ciclo, referência inválida, leitura negada e informação parcial ou desconhecida. |
| Pendências | Definir algoritmo, limites de percurso, revisão, representação de trajetos e política para relações não acessíveis. |

## EQ-08 — Associar equipamento ao evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-08 — proposto_incompleto |
| Objetivo e atores | Consultar e manter uso atual no evento, com ou sem participante individual. |
| Fonte e domínio | [Uso de equipamento no evento](../dominio/eventos/uso-equipamento-evento.md), [evento](../dominio/eventos/evento.md) e [origem de voz](../dominio/voz/origem-voz.md). |
| Entrada | Evento e equipamento de entrada ou saída; participante opcional pertencente ao mesmo evento; para alteração ou remoção, referência e revisão do vínculo. |
| Pré-condições | Evento e equipamento resolvidos; participante, se indicado, pertence ao evento; autorização para todos os alvos. |
| Fluxo | Aplicar fluxo comum; validar relações e persistir uso atual; permitir vários equipamentos por participante sem presumir exclusividade. |
| Autorização e confirmação | Autorizar consulta ou alteração do vínculo, instâncias e campos; confirmação e tratamento de conflitos dependem de política. |
| Resultado e falhas | Retornar associação ou remoção local; equipamento coletivo sem participante é permitido. Isso não habilita voz, autentica pessoa nem prova ligação. |
| Concorrência e efeitos | Revalidar evento, equipamento, participante e revisão; compartilhamento simultâneo e duplicidade ainda não possuem regra geral. |
| Critérios de validação | Testar vários equipamentos por pessoa, equipamento coletivo, participante de outro evento, negação, cancelamento, conflito e falha. |
| Pendências | Definir identidade de uso, duplicidade, compartilhamento, remoção e regras de habilitação de origem de voz em seu próprio contrato. |

## Variantes propostas e critérios por operação

Esta seção completa as tabelas EQ sem criar novos IDs de caso. Identificadores após o ponto são nomes documentais, não nomes já registrados em API. Em todas as variantes, ator e ACL vêm do executor/contexto confiável; autorizar operação, alvo, campos e efeitos indiretos e revalidar antes do efeito, sem confirmação adicional. Se a fonte não fornecer revisão confiável, não alegar proteção contra concorrência: bloquear escrita quando a regra depender dela ou definir mecanismo antes da liberação. Resultados seguem o [executor](executor-operacoes.md), sem vazar alvos não autorizados. Testes listados são futuros.

### EQ-01 — Cadastro por especialização

#### EQ-01.entrada — criar equipamento de entrada

- **Tipo e entrada:** criação local; nome, tipo de entrada e dados específicos ainda não tipados, sem lista arbitrária de portas. O domínio prevê porta embutida padrão de saída construída automaticamente.
- **Pré-condições:** dados obrigatórios e identidade/duplicidade definidos; especialização compatível. O código, o identificador, o conector e o construtor da porta padrão estão pendentes.
- **Autorização/confirm./revisão:** autorização de criação e de cada campo; sem confirmação adicional; revisão para prevenção de duplicidade somente se houver identidade/revisão definida.
- **Efeito/erro/teste:** persistir equipamento e porta padrão no mesmo limite local quando implementado; retornar cadastro persistido. Erros previstos: inválido, negado, duplicado/conflito, cancelado e falha sem escrita parcial. Testar porta correta, criação atômica, duplicidade, negação, confirmação e falha.
- **Pendente:** identidade, campos obrigatórios, duplicidade, tipo físico de conector e representação/persistência da porta.

#### EQ-01.saida — criar equipamento de saída

- **Tipo e entrada:** criação local; nome, tipo de saída e dados específicos ainda não tipados. Prevê porta padrão embutida de entrada, sem exigi-la como entrada separada.
- **Pré-condições:** mesmas condições de identidade e dados do cadastro; código, conector e construtor da porta padrão pendentes.
- **Autorização/confirm./revisão:** autorizar criação e campos; confirmação e revisão conforme política/mecanismo definidos antes de liberar.
- **Efeito/erro/teste:** persistir cadastro e porta padrão conjuntamente; erro ou falha não pode deixar cadastro parcial. Testar direção de porta, rejeição de dados inválidos, negação, conflito, cancelamento e persistência simulada com falha.
- **Pendente:** obrigatoriedade e identidade, duplicidade, código da porta padrão e suporte a capacidades combinadas.

#### EQ-01.conector — criar equipamento conector

- **Tipo e entrada:** criação local; nome, tipo e eventuais portas conforme contrato de Equipamento; conexão externa e via interna não são presumidas como dados de criação.
- **Pré-condições:** tipo e portas inicializáveis conhecidos; número, IDs e conjunto de vias ainda não definidos.
- **Autorização/confirm./revisão:** autorizar criação e campos fornecidos; sem confirmação adicional; revalidar identidade/duplicidade antes da gravação quando suportado.
- **Efeito/erro/teste:** criar equipamento e portas embutidas, sem criar automaticamente conexões externas ou declarar correspondência interna. Testar estrutura vazia/inicial permitida quando definida, portas inválidas, negação, duplicidade e falha sem parcialidade.
- **Pendente:** portas iniciais, identificação, persistência e relação do campo `conexoes` com `via_interna`.

#### EQ-01.mesa — criar cadastro de mesa

- **Tipo e entrada:** criação de cadastro de `EquipamentoMesa` como especialização de Equipamento; apenas campos comuns e dados de mesa que tenham tipo definido. Não inclui conexão de rede, autenticação nem comando ao dispositivo.
- **Pré-condições:** identificação/modelo e campos de cadastro definidos; capacidade física e firmware não são inferidos do registro.
- **Autorização/confirm./revisão:** autorizar criação de cadastro e campos; sem confirmação adicional; revisão para duplicidade após definir identidade.
- **Efeito/erro/teste:** persistir somente cadastro local; nenhum envio ou teste físico. Testar separação entre cadastro e conexão, campos inválidos, negação, duplicidade e falha.
- **Pendente:** identificação de modelo/unidade, campos obrigatórios e relação com capacidades/adapter; criação de cadastro não declara suporte da mesa.

### EQ-02 — Leitura e listagem

#### EQ-02.consultar — consultar um equipamento

- **Tipo e entrada:** consulta sem mutação; referência tipada inequívoca e seleção de campos autorizados; formatos/IDs ainda pendentes.
- **Pré-condições:** leitura autorizada para instância e cada campo; referência local resolvível.
- **Autorização/confirm./revisão:** autorizar antes de revelar existência ou conteúdo; confirmação de leitura permanece política pendente. Ler revisão/frescor se a fonte fornecer; não tratar ausência de token como estado atual conhecido.
- **Efeito/erro/teste:** retornar somente campos autorizados e origem local; sem efeito persistente/físico. Distinguir negado para operação/alvo, ambíguo, ausente conforme política, indisponível e falha. Testar omissão de campos não autorizados, alvo ambíguo e vazamento indireto.
- **Pendente:** política de existência, indicação de campos omitidos, identidade e semântica de ausência. Campos sem permissão de leitura são omitidos.

#### EQ-02.listar — listar equipamentos

- **Tipo e entrada:** consulta de coleção; filtros, ordenação, cursor/paginação e projeção são parâmetros conceituais, ainda sem contrato/tipos.
- **Pré-condições:** autorização de leitura para coleção e escopo de cada resultado/campo; critérios não podem ampliar escopo do ator.
- **Autorização/confirm./revisão:** autorizar a consulta e os campos retornados; sem confirmação adicional; consistência e token de coleção/revisão não definidos.
- **Efeito/erro/teste:** retornar apenas itens acessíveis sem sugerir que a lista representa equipamentos físicos presentes. Testar escopo misto, filtros malformados, paginação estável, negação, falha e ocultação de itens restritos.
- **Pendente:** filtros, paginação, ordenação, consistência, limite e política de existência.

### EQ-03 — Alterações de cadastro

#### EQ-03.atualizar-campos — alterar campos comuns/específicos

- **Tipo e entrada:** atualização parcial tipada; referência, campos explicitamente editáveis e valores, mais revisão do cadastro quando disponível. Não aceitar patch/campo arbitrário.
- **Pré-condições:** cadastro e especialização existentes; validar tipos, invariantes e relações dependentes.
- **Autorização/confirm./revisão:** autorizar campo por campo e efeitos indiretos; sem confirmação adicional; comparar revisão e gravar atomicamente se houver mecanismo.
- **Efeito/erro/teste:** persistir somente campos autorizados e solicitados; não muda estado físico nem substitui portas/vínculos. Erros inválidos, negado, conflito, cancelado e falha. Testar campos proibidos, preservação de dados não enviados, concorrência e falha sem gravação parcial.
- **Pendente:** lista de campos editáveis, tipos, revisão e efeitos derivados.

#### EQ-03.mudar-especializacao — alterar tipo/categoria

- **Tipo e entrada:** transição de especialização, caso seja permitida; referência, novo tipo discriminado e revisão. Não há suporte contratual atual para mudança.
- **Pré-condições:** regra explícita de transição, compatibilidade dos dados e plano para portas, conexões e usos; na falta disso, operação não liberável.
- **Autorização/confirm./revisão:** autorizar campos e todas as relações afetadas; confirmação específica se a política assim exigir; revalidar revisão do equipamento e dos vínculos.
- **Efeito/erro/teste:** nenhuma conversão ou remoção implícita. Em implementação futura, falha deve preservar o cadastro anterior. Testar transições permitidas/proibidas, vínculos em uso, concorrência e rollback local definido.
- **Pendente:** decisão se transição existe, mapeamento e migração de portas/relações; até lá, recusar/não expor.

### EQ-04 — Remoção de equipamento

#### EQ-04.remover — excluir ou desativar cadastro

- **Tipo e entrada:** mutação destrutiva local; referência inequívoca, revisão e intenção de remoção. Exclusão física versus lógica ainda não decidida.
- **Pré-condições:** identificar conexões externas, vias internas, portas embutidas, usos em eventos e demais referências; ausência de resultados por falta de acesso não prova ausência de vínculos.
- **Autorização/confirm./revisão:** autorizar operação e efeitos, revalidar revisão e relações dentro do limite transacional local; não solicitar confirmação adicional.
- **Efeito/erro/teste:** remover equipamento e seus vínculos, limpar referências afetadas e preservar as demais entidades; nenhum efeito físico na mesa. Testar múltiplos vínculos, acesso negado, conflito e falha local sem remoção parcial.
- **Pendente:** formato de referência vazia, ciclo de objetos embutidos e dependentes, retenção/histórico e mecanismo transacional.

### EQ-05 — Portas embutidas

#### EQ-05.consultar-porta — localizar/consultar porta

- **Tipo e entrada:** consulta sem mutação; equipamento proprietário e identificador local da porta; filtros de campo conforme acesso.
- **Pré-condições:** equipamento resolvido e leitura da instância/campos permitida; a porta não tem identidade independente.
- **Autorização/confirm./revisão:** autorizar equipamento, porta e campos; confirmação de consulta pendente de política; revisão/frescor somente se fonte oferecer.
- **Efeito/erro/teste:** resultado é porta pertencente ao equipamento, ausência ou estado indeterminado conforme semântica futura; não inferir compatibilidade. Testar porta inexistente, ID ambíguo, tentativa de cruzar proprietário, negação e dados restritos.
- **Pendente:** formato, unicidade e significado de ausência do código local.

#### EQ-05.incluir-porta — incluir porta adicional

- **Tipo e entrada:** mutação do agregado Equipamento; proprietário, código/nome e função de áudio (`entrada`, `saida` ou `ambas` quando aplicável); tipos e obrigatoriedade incompletos.
- **Pré-condições:** equipamento admite porta adicional e regra de identidade/duplicidade definida; distinguir porta padrão automática de porta adicional.
- **Autorização/confirm./revisão:** autorizar inclusão e campos; sem confirmação adicional; validar revisão do equipamento e registrar a porta no mesmo limite local.
- **Efeito/erro/teste:** adicionar como objeto embutido; não criar cadastro isolado nem afirmar conector físico. Testar duplicidade local, função inválida, negação, conflito e gravação atômica.
- **Pendente:** quais especializações permitem adições, esquema, código e persistência.

#### EQ-05.alterar-porta — alterar porta existente

- **Tipo e entrada:** mutação do agregado; equipamento, ID local, campos tipados e revisão. Renomeação/alteração de função ainda sem contrato executável.
- **Pré-condições:** porta pertence ao equipamento e todos os vínculos/efeitos de mudança são conhecidos.
- **Autorização/confirm./revisão:** autorizar campos e efeitos em conexões/vias; confirmar conforme política; revalidar agregado e dependências antes de gravar.
- **Efeito/erro/teste:** nunca trocar identidade ou direção implicitamente nem quebrar relações; erros incluem não encontrada, incompatível, negado, conflito e falha. Testar porta em uso e sem uso, negação e concorrência.
- **Pendente:** campos editáveis, estabilidade de ID e estratégia para conexões/vias existentes.

#### EQ-05.remover-porta — remover porta embutida

- **Tipo e entrada:** mutação do agregado; equipamento, ID local e revisão.
- **Pré-condições:** porta existente; verificar referências externas e vias internas. A porta padrão automática não tem regra própria de remoção definida.
- **Autorização/confirm./revisão:** autorizar remoção e efeitos em cada relação; sem confirmação adicional; revalidar referências e revisão na gravação.
- **Efeito/erro/teste:** não remover porta referenciada nem propagar exclusão por inferência. Testar porta padrão, porta adicional, conexões e vias em uso, conflito e falha sem órfãos.
- **Pendente:** permissibilidade, retenção e comportamento diante de qualquer referência.

### EQ-06 — Relações de instalação

#### EQ-06.conexao-criar — registrar conexão externa

- **Tipo e entrada:** criar relação entre duas extremidades, cada uma com referência de equipamento e identificador local de porta; `sentidoSinal` pode ser desconhecido e sua representação está pendente.
- **Pré-condições:** ambas as portas existem e pertencem aos proprietários informados; regra de compatibilidade, ocupação/compartilhamento e duplicidade verificável. Cadastro não equivale à ligação física.
- **Autorização/confirm./revisão:** autorizar leitura e escrita sobre os dois equipamentos, portas e relação; confirmação segundo política de instalação; revalidar revisões e ocupação das duas extremidades.
- **Efeito/erro/teste:** persistir vínculo local somente; não emitir sinal nem afirmar instalação física. Erros: referência inválida/ambígua, incompatível/desconhecida, ocupado/conflito, negado, cancelado e falha. Testar proprietário errado, extremos iguais se essa regra vier a existir, concorrência e falha parcial.
- **Pendente:** formato, compatibilidade, direção, cardinalidade, duplicidade, transação entre recursos e evidência física.

#### EQ-06.conexao-consultar — consultar conexão/adjacência

- **Tipo e entrada:** consulta; uma extremidade tipada, opcionalmente direção topológica pretendida; consulta de `consultarOutraExtremidade` não implica direção de fluxo.
- **Pré-condições:** leitura autorizada da origem e de cada relação/destino antes de revelar destino.
- **Autorização/confirm./revisão:** checar ACL de origem, relação, destino e campos; sem confirmação adicional; usar revisão/frescor se disponível.
- **Efeito/erro/teste:** retornar relação conhecida ou resultado indeterminado, sem inferir ligação real, fluxo reverso ou ausência quando dados inacessíveis. Testar consulta por cada extremidade, destino restrito, inexistente e alteração concorrente.
- **Pendente:** consulta a relações parcialmente autorizadas e consistência da leitura.

#### EQ-06.conexao-alterar — alterar extremidades/sentido

- **Tipo e entrada:** atualização tipada da relação existente, identificação da conexão, novos valores permitidos e revisão; formato ainda pendente.
- **Pré-condições:** validar ambas as novas extremidades, propriedade, compatibilidade e ocupação; comportamento de substituir relação não está definido.
- **Autorização/confirm./revisão:** autorizar conexão e todos os equipamentos/portas antigos e novos; confirmação se exigida; revalidar todas as revisões e atualizar atomicamente no escopo local definido.
- **Efeito/erro/teste:** não deixar conexão parcialmente substituída nem inferir fluxo físico. Testar mudança válida quando contratada, extremidade restrita, conflito, falha e manutenção da relação anterior.
- **Pendente:** identidade da relação, campos alteráveis, ocupação, transação e semântica de substituição.

#### EQ-06.conexao-remover — remover conexão externa

- **Tipo e entrada:** remoção da relação identificada e sua revisão; não é remoção de equipamento/porta.
- **Pré-condições:** conexão existe e sua identidade é inequívoca.
- **Autorização/confirm./revisão:** autorizar relação e recursos afetados; sem confirmação adicional; revalidar estado/revisão imediatamente antes de remover.
- **Efeito/erro/teste:** remove apenas o vínculo local; não atua em cabo ou dispositivo físico. Testar relação ausente, negada, alteração concorrente e falha sem afetar outras conexões.
- **Pendente:** identificação, retenção histórica, confirmação e resposta quando o estado físico diverge.

#### EQ-06.via-criar — registrar via interna/derivação

- **Tipo e entrada:** criar correspondência interna vinculada a um único `EquipamentoConector`, com coleção de IDs locais de portas e sentido conhecido/desconhecido.
- **Pré-condições:** todas as portas pertencem ao mesmo conector; quantidade mínima, associação, isolamento e compatibilidade permanecem indefinidos. Coleção com mais de duas portas é possível no conceito; não indica mistura segura.
- **Autorização/confirm./revisão:** autorizar conector, portas, campos e relação; sem confirmação adicional; revalidar revisão e ocupação/caminhos existentes.
- **Efeito/erro/teste:** registrar topologia interna local sem criar conexão externa ou afirmar transporte de sinal. Testar portas de outro conector, portas repetidas conforme regra futura, derivação, sentido desconhecido, negação e conflito.
- **Pendente:** formato/cardinalidade, compatibilidade elétrica, isolamento, identidade e relação com `conexoes` do equipamento conector.

#### EQ-06.via-consultar — consultar portas relacionadas na via

- **Tipo e entrada:** consulta de `consultarPortasRelacionadas`; equipamento conector e porta local.
- **Pré-condições:** porta e via resolvidas no mesmo proprietário; autorização para origem, via e cada destino.
- **Autorização/confirm./revisão:** checar ACL de todos os itens retornados; sem confirmação adicional; indicar revisão/frescor se suportado.
- **Efeito/erro/teste:** retorna topologia cadastrada, não prova direção efetiva, compatibilidade ou mistura segura. Testar consulta de cada membro, via parcial/restrita, porta sem via, ciclo e estado de leitura inconsistente.
- **Pendente:** cardinalidade, algoritmo/limites, acesso parcial e consistência.

#### EQ-06.via-alterar — alterar portas ou sentido da via

- **Tipo e entrada:** atualizar uma via identificada, substituindo explicitamente a coleção de portas e/ou sentido; esquema, identidade e campos editáveis não definidos.
- **Pré-condições:** todas as portas pertencem ao mesmo conector; validar caminhos e dependências existentes antes de aceitar a nova configuração.
- **Autorização/confirm./revisão:** autorizar conector, via, portas antigas e novas e efeitos indiretos; sem confirmação adicional; revalidar revisão/dependências antes da gravação.
- **Efeito/erro/teste:** alterar somente a correspondência local, sem cascata para conexões externas. Testar mudança válida quando definida, referência de outro conector, via em uso, concorrência e falha sem via parcial.
- **Pendente:** identidade, regra de substituição, compatibilidade, transação e histórico.

#### EQ-06.via-remover — remover via interna

- **Tipo e entrada:** remover uma via interna identificada e sua revisão; identificador estável e retenção ainda não definidos.
- **Pré-condições:** via existente; caminhos, consultas e eventuais relações dependentes identificados.
- **Autorização/confirm./revisão:** autorizar conector, via, portas e efeitos; sem confirmação adicional; revalidar revisão e dependências imediatamente antes de remover.
- **Efeito/erro/teste:** excluir apenas a relação local, sem remover equipamento/portas ou conexões externas. Testar via em uso, inexistente, negada, concorrência e falha sem afetar outras vias.
- **Pendente:** bloqueio por dependência, retenção, identidade e auditoria.

### EQ-07 — Percurso topológico de instalação

#### EQ-07.percorrer — consultar caminho a partir de qualquer extremidade

- **Tipo e entrada:** consulta sem mutação; equipamento e porta de origem, destino opcional e sentido de consulta topológica; origem/destino tipados quando resolvidos.
- **Pré-condições:** leitura autorizada por relação, equipamento, porta e via; grafo e revisões disponíveis. Estados inacessíveis não equivalem a ausência de caminho.
- **Autorização/confirm./revisão:** autorizar cada elemento antes de incluí-lo; sem confirmação adicional de leitura; capturar revisões coerentes quando fonte suportar e indicar inconsistência/resultado parcial.
- **Efeito/erro/teste:** devolver percurso conhecido, parcial ou indeterminado distinguindo conexões externas de vias internas. Consulta reversa é topológica e não prova sinal reverso, compatibilidade, segurança elétrica ou conexão física. Falhas: origem inválida, acesso negado/parcial, ciclo/limite, conflito de leitura e falha.
- **Pendente:** algoritmo, limites, ciclos, destino opcional, revisão consistente e política de ocultação de caminhos restritos.

#### EQ-07.avaliar-sentido — avaliar sentido registrado

- **Tipo e entrada:** predicado/consulta dos métodos `avaliarSentidoSinal` da conexão e da via; origem/destino e sentido registrado.
- **Pré-condições:** relação conhecida e dados de direção suficientes; função pode resultar desconhecido.
- **Autorização/confirm./revisão:** autorizar leitura dos campos que fundamentam o resultado; confirmação de consulta conforme política; usar as mesmas revisões da topologia avaliada.
- **Efeito/erro/teste:** responder permitido, não permitido ou desconhecido segundo os dados registrados, sem testar eletricidade ou fluxo físico. Testar sentido ausente, incompatível, caminho reverso e leitura negada.
- **Pendente:** enumeração, regras por tipo de porta e se avaliação pode compor várias relações.

### EQ-08 — Uso atual do equipamento no evento

#### EQ-08.associar-individual — associar a participante

- **Tipo e entrada:** criar vínculo individual com evento, equipamento de entrada/saída e participante obrigatório do mesmo evento. A variante coletiva sem participante é `EQ-08.associar-coletivo`.
- **Pré-condições:** evento, equipamento e participante resolvidos; usos múltiplos por pessoa são permitidos no modelo; exclusividade, duplicidade e etapa não definidas.
- **Autorização/confirm./revisão:** autorizar cada alvo e vínculo; sem confirmação adicional; revisar evento/participante/equipamento para impedir uso de contexto obsoleto quando tokens existirem.
- **Efeito/erro/teste:** persistir associação atual local; não habilita voz, identifica quem falou, liga equipamento ou muda mesa. Testar participante de outro evento, várias entradas/saídas, duplicidade segundo regra futura, negação e conflito.
- **Pendente:** identidade e chave do vínculo, duplicidade, histórico e compartilhamento simultâneo.

#### EQ-08.associar-coletivo — associar sem participante

- **Tipo e entrada:** criar uso coletivo; evento e equipamento, sem participante individual.
- **Pré-condições:** evento e equipamento resolvidos; ausência de participante é intencional e não representa participante desconhecido nem lista de usuários inferida.
- **Autorização/confirm./revisão:** autorizar vínculo, evento e equipamento; sem confirmação adicional; revalidar revisões aplicáveis.
- **Efeito/erro/teste:** registrar uso sem pessoa; não habilitar comandos por voz nem autenticação. Testar leitura da ausência como coletivo, negação, duplicidade pendente e conflito.
- **Pendente:** representação persistente de ausência, identidade/duplicidade e política de uso concorrente.

#### EQ-08.consultar — consultar usos no evento/equipamento/participante

- **Tipo e entrada:** leitura de usos correntes com filtro por evento, equipamento ou participante; combinar filtros, ordenação e projeção ainda não definidos.
- **Pré-condições:** referências resolvidas e leitura autorizada para cada vínculo e alvo.
- **Autorização/confirm./revisão:** restringir resultados e campos por ACL, incluindo consultas indiretas; sem confirmação adicional; consistência da lista/revisão pendente.
- **Efeito/erro/teste:** retornar usos atuais autorizados, distinguindo vínculos individuais de coletivos; não inferir conexão, presença ou identidade vocal. Testar filtros cruzados, dados parcialmente inacessíveis, participantes de outro evento e falha.
- **Pendente:** consulta por índices, paginação, consistência e regra de divulgação de existência.

#### EQ-08.reatribuir — trocar participante/equipamento do uso atual

- **Tipo e entrada:** atualizar vínculo atual com nova referência de participante/equipamento; revisão e semântica de alteração integral/parcial pendentes.
- **Pré-condições:** relações pertencem ao mesmo evento e são válidas; estado atual pode mudar sem histórico de trocas solicitado para este vínculo.
- **Autorização/confirm./revisão:** autorizar vínculo antigo/novo, evento, participante e equipamento; sem confirmação adicional; revalidar relação e revisões antes da gravação atômica.
- **Efeito/erro/teste:** atualizar apenas uso atual; a origem de voz que dependa do vínculo precisa revalidar separadamente. Testar alteração concorrente, participante fora do evento, mudança para coletivo, falha sem vínculo dividido e negação.
- **Pendente:** se existe operação explícita de reatribuição, histórico/auditoria, duplicidade e propagação para origem de voz.

#### EQ-08.remover — remover associação de uso

- **Tipo e entrada:** remover o vínculo atual, não o equipamento ou evento; referência do vínculo e revisão.
- **Pré-condições:** vínculo existe; checar dependências como origem de voz sem presumir exclusão em cascata.
- **Autorização/confirm./revisão:** autorizar vínculo e efeitos dependentes; sem confirmação adicional; revalidar revisão no momento da remoção.
- **Efeito/erro/teste:** remover somente associação local; invalidar/ajustar configuração dependente somente segundo contrato próprio. Testar vínculo inexistente, origem dependente, negação, conflito e falha sem remoção de equipamento.
- **Pendente:** política de remoção e retenção, relação com origem de voz/etapa e eventual histórico.

## Pendências transversais e limites do inventário

### Revisão das variantes de equipamento — 27/11/2026

As 28 variantes abaixo foram confrontadas com os casos EQ, as regras comuns, a ACL e os vínculos indicados neste documento. A tabela aponta a origem da lacuna e o próximo passo; os itens de cada variante acima continuam sendo a fonte dos seus parâmetros e efeitos. **Negócio** requer decisão de comportamento; **contrato** requer especificação técnica posterior; **evidência** requer comprovação externa quando aplicável. Confirmação e revisão aplicáveis ainda dependem da política transversal do executor.

| Variantes examinadas | Lacuna, impacto e próximo passo |
| --- | --- |
| EQ-01.entrada, EQ-01.saida, EQ-01.conector, EQ-01.mesa | Negócio: dados obrigatórios, duplicidade e especializações combinadas; sem definição não há como decidir criação válida. Contrato: identidade e codificação de portas padrão; definir no cadastro antes de implementação. |
| EQ-02.consultar, EQ-02.listar | Negócio: divulgação de existência e tratamento de filtros sobre campos restritos; não permitir inferência indireta. Contrato: projeção, paginação e consistência; consultas omitem campos sem acesso. |
| EQ-03.atualizar-campos, EQ-03.mudar-especializacao | Negócio: campos alteráveis e se a transição existe; sem decisão não transformar portas ou vínculos. Contrato: revisão e atualização atômica. |
| EQ-04.remover | Negócio: exclusão ou desativação, vínculos bloqueantes e retenção; sem regra não inferir cascata. Contrato: verificação e gravação concorrente. |
| EQ-05.consultar-porta, EQ-05.incluir-porta, EQ-05.alterar-porta, EQ-05.remover-porta | Negócio: adições por especialização, edição/remoção de porta padrão e vínculos; sem regra não presumir modificação. Contrato: identidade local e revisão do agregado. |
| EQ-06.conexao-criar, EQ-06.conexao-consultar, EQ-06.conexao-alterar, EQ-06.conexao-remover | Negócio: compatibilidade, ocupação e remoção; sem dados suficientes não concluir que ligação é válida. Contrato: identidade, revisão e transação local. Evidência: cadastro não confirma a ligação física. |
| EQ-06.via-criar, EQ-06.via-consultar, EQ-06.via-alterar, EQ-06.via-remover | Negócio: cardinalidade, compatibilidade e relação com `conexoes`; sem definição não inferir mistura ou direção. Contrato: identidade e atualização local. Evidência: correspondência cadastrada não comprova fluxo físico. |
| EQ-07.percorrer, EQ-07.avaliar-sentido | Negócio: tratamento de caminhos restritos e representação de sentido desconhecido; consulta não comprova sentido físico. Contrato: limites, ciclos e consistência de leitura. |
| EQ-08.associar-individual, EQ-08.associar-coletivo, EQ-08.consultar, EQ-08.reatribuir, EQ-08.remover | Negócio: elegibilidade pessoa/equipamento, duplicidade e compartilhamento; uso coletivo não habilita voz. Contrato: identidade, concorrência e invalidação de origem dependente. Evidência: mapear captura antes de processar comando. |

- Nenhum contrato acima é executável. Identidades, parâmetros tipados, estados de erro, confirmação, ACL/campos, tokens de revisão, limites transacionais e auditoria ainda precisam de definição no executor e nas variantes antes de expor interfaces.
- Conexão externa, via interna e uso no evento são relações propostas distintas. Ainda não está decidido como persistir cada uma, como o campo `conexoes` do conector se relaciona às vias internas, nem como compatibilidade, ocupação, compartilhamento, exclusão ou etapa serão aplicados.
- Cadastro e topologia não provam presença, conexão física, sentido elétrico, sinal, segurança, identidade de participante ou comportamento de mesa. Não foram consultados equipamento, driver, serviço ou rede nesta revisão.
- O inventário foi limitado aos oito IDs existentes e às especializações/operações declaradas nos contratos citados: equipamentos de entrada, saída, conector e mesa; portas embutidas; conexão externa; via interna; consulta de caminho/sentido; uso por evento com participante opcional. Não se inferiram CRUDs como suporte implementado. Não há evidência nesta revisão para tratar de cabos como entidade, descoberta automática, instalação física remota ou ativação de origem de voz.
- Validação realizada nesta rodada: leitura e reconciliação documental apenas. Não foram executados testes automatizados, simulados, de serviço ou em mesa/equipamento físico.

