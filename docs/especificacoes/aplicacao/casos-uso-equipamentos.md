---
nome: "Casos de uso de equipamentos"
resumo: "Casos de uso propostos para equipamentos, portas, instalação e uso no evento."
status: "em_construcao"
ultima_alteracao: "2026-11-25"
links_referencia: ["../../arquitetura.md", "../../plano-de-execucao.md", "formato-caso-uso.md", "../dominio/equipamentos/equipamento.md", "../dominio/instalacao/conexao-portas.md", "../dominio/eventos/uso-equipamento-evento.md"]
---
## Situação atual

- Estado: casos propostos e incompletos; não são contratos executáveis nem liberação de operações.
- Integração: operações passam pelo executor autorizado proposto; entidades protegem invariantes e casos de uso coordenam repositórios e relações. A implementação atual não garante essa fronteira.
- Validação: análise documental dos contratos vinculados; nenhuma implementação, teste funcional ou verificação física foi feita nesta rodada.

# Casos de uso de equipamentos

O escopo cobre equipamentos de entrada, saída, conexão e mesa como cadastro de equipamento, portas físicas embutidas, instalação e uso no evento. A mesa implementa `Equipamento`; suas operações de áudio, patch e rede pertencem aos [casos da mesa](casos-uso-mesa.md). O cadastro de um equipamento não comprova sua presença física nem habilita comandos. Referências e permissões precisam ser resolvidas com dados locais confiáveis; nomes ambíguos exigem esclarecimento sem divulgar alvos não autorizados.

O fluxo comum de cada caso é: identificar ator e solicitação; autorizar operação, instância e campos pelo [executor](executor-operacoes.md); resolver referências e carregar estado; validar regras e, quando exigido, solicitar confirmação; revalidar autorização, contexto e revisão antes de efetivar; persistir atomicamente quando aplicável e informar resultado. Consultas também verificam acesso e não expõem campos restritos. Confirmação, detalhes de ACL e política de concorrência não estão decididos: não presumir autorização nem oferecer escrita irrestrita. Resultados devem distinguir inválido, negado, ambíguo, confirmação pendente, cancelado, conflito e falha; contratos de erro e auditoria continuam pendentes.

Os casos abaixo seguem o [formato de aplicação](formato-caso-uso.md); variantes com efeitos diferentes precisam de contratos tipados antes de exposição em CMD, API, MCP ou outra interface. Critérios são requisitos futuros de teste. Nenhum caso declara disponibilidade no sistema atual. Portas pertencem ao equipamento; não se cria uma rota independente de cadastro de portas por inferência.

## EQ-01 — Cadastrar equipamento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-01 — proposto_incompleto |
| Objetivo e atores | Registrar equipamento de entrada, saída, conector ou mesa; ator autorizado por interface disponível. |
| Fonte e domínio | [Equipamento](../dominio/equipamentos/equipamento.md), [entrada](../dominio/equipamentos/equipamento-entrada.md), [saída](../dominio/equipamentos/equipamento-saida.md), [conector](../dominio/equipamentos/equipamento-conector.md), [mesa](../dominio/mesa/equipamento-mesa.md); `definirPortaPadrao` proposto. |
| Entrada | Nome, tipo e especialização; dados específicos e portas conforme contrato; tipos, obrigatoriedade e identificação pendentes. |
| Pré-condições | Ator identificado, autorização e dados suficientes; identidade e regra de duplicidade ainda indefinidas. |
| Fluxo | Aplicar fluxo comum; construir especialização. Entrada cria porta padrão de saída e saída cria porta padrão de entrada; conector e mesa não presumem porta única. Persistir equipamento e portas conjuntamente. |
| Autorização e confirmação | Autorizar criação e campos; confirmar apenas quando política definida exigir; revalidar antes de gravar. |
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
| Autorização e confirmação | Autorizar leitura por operação, alvo e campo; a política de confirmação de consulta permanece pendente. |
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
| Autorização e confirmação | Autorizar operação, alvo, campos e efeitos indiretos; confirmação conforme política a definir. |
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
| Fluxo | Aplicar fluxo comum; verificar relações, apresentar impacto conhecido e executar somente quando houver política explícita para todos os vínculos. |
| Autorização e confirmação | Autorizar exclusão e consequências sobre alvos afetados; confirmação específica depende da política a definir. |
| Resultado e falhas | Retornar removido ou bloqueado por vínculos/política, conflito, cancelamento ou falha; não remover outros registros implicitamente. |
| Concorrência e efeitos | Revalidar referências e revisão na transação; não presumir cascata, desassociação ou preservação histórica. |
| Critérios de validação | Testar remoção permitida quando definida, vínculos ativos e desconhecidos, negação, cancelamento, conflito e falha sem remoção parcial. |
| Pendências | Definir exclusão física ou lógica, referências bloqueantes, histórico, confirmação e política para portas e mesa. |

## EQ-05 — Gerenciar portas do equipamento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EQ-05 — proposto_incompleto |
| Objetivo e atores | Consultar, incluir ou alterar portas por meio de seu equipamento; remoção apenas com regra própria definida. |
| Fonte e domínio | [Equipamento e porta embutida](../dominio/equipamentos/equipamento.md); `localizarPorta` proposto. |
| Entrada | Referência do equipamento, identificador local quando aplicável e dados tipados da porta; código, nome e função de áudio conforme contrato incompleto. |
| Pré-condições | Equipamento existente; autorização e identidade local suficiente; portas padrão e referências devem ser preservadas segundo regras definidas. |
| Fluxo | Aplicar fluxo comum; localizar equipamento e porta; validar propriedade e função; persistir a alteração do agregado. Não cadastrar porta independente. |
| Autorização e confirmação | Autorizar operação, equipamento, porta, campos e efeitos indiretos; confirmação conforme política aplicável. |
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

