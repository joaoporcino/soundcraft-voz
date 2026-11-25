---
nome: "Casos de uso de pessoas, equipes e eventos"
resumo: "Casos propostos para cadastros de pessoas, papéis, equipes, eventos, acesso e origens de voz."
status: "em_construcao"
ultima_alteracao: "2026-11-25"
links_referencia: ["../../arquitetura.md", "../../plano-de-execucao.md", "formato-caso-uso.md", "../dominio/pessoas/pessoa.md", "../dominio/pessoas/equipe.md", "../dominio/eventos/evento.md", "../dominio/acesso/gestao-acesso.md", "../dominio/voz/origem-voz.md"]
---
## Situação atual

- Estado: casos propostos e incompletos para o modelo futuro, sem contratos executáveis ou liberação de operações.
- Integração: interfaces encaminham operações ao executor autorizado proposto; casos coordenam entidades e repositórios. O sistema atual tem cadastros e fluxos próprios, sem equivalência automática a estes casos.
- Validação: revisão documental dos contratos relacionados; sem implementação nova, teste funcional, validação de segurança ou acesso a equipamento.

# Casos de uso de pessoas, equipes e eventos

Este documento reúne objetivos relacionados aos contratos de pessoas, papéis, equipes, eventos, participantes, etapas, acesso e voz. Os [casos de equipamentos](casos-uso-equipamentos.md) cobrem cadastro, instalação e uso de equipamento no evento (EQ-08); os [casos da mesa](casos-uso-mesa.md) tratam operação e aplicação de configurações. Não se cria outra fonte de verdade para essas relações.

Cada variante de criar, consultar, listar, alterar ou remover é uma operação conhecida com contrato tipado próprio, quando fizer sentido; não há autorização para CRUD ou alteração de campos arbitrários. Pessoas, papéis e equipes são reutilizáveis; a escala específica do evento e o uso atual de equipamento não alteram automaticamente os cadastros habituais. Mudança de etapa ou status não aplica configuração da mesa por presunção.

**Fluxo comum:** receber ator, operação e parâmetros tipados; resolver alvos inequívocos sem revelar dados não autorizados; o [executor](executor-operacoes.md) verifica identidade, operação, instância e campos; consultar estado e revisão, validar entidades e efeitos conhecidos; solicitar confirmação se exigida; revalidar identidade, permissões, contexto, alvos, revisão e confirmação imediatamente antes do efeito; persistir atomicamente quando aplicável. Nas consultas, filtrar campos e instâncias autorizadas inclusive em buscas e resultados derivados. Identidade ausente e permissão desconhecida não concedem acesso; referências ambíguas exigem esclarecimento. A política de ACL, confirmação, auditoria e os contratos de erro precisam de definição. O fluxo comum não pressupõe transação com a mesa nem configura acesso automaticamente.

Os critérios abaixo são requisitos para testes futuros, no [formato de caso de uso](formato-caso-uso.md). Cada caso está `proposto_incompleto`; variantes ainda precisam de parâmetros, erros e políticas executáveis. As regras de exclusão com vínculos não permitem presumir cascata. Dados ausentes não comprovam estado, presença ou identidade.

## PES-01 — Manter pessoa

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-01 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, listar, corrigir ou remover pessoa; ator autorizado em interface suportada. |
| Fonte e domínio | [Pessoa](../dominio/pessoas/pessoa.md); cadastro atual documentado separadamente. |
| Entrada | Nome e referência para variantes pertinentes; filtros, campos, identificação e revisão a definir. |
| Pré-condições | Identidade e autorização; na exclusão, referências e política de retenção conhecidas. |
| Fluxo | Aplicar fluxo comum; validar cadastro, carregar relações pertinentes e persistir somente a variante solicitada. |
| Autorização e confirmação | Verificar leitura ou escrita, alvo e campos; confirmação de remoção conforme política futura. |
| Resultado e falhas | Retornar cadastro, lista ou resultado de remoção; nome não identifica pessoa unicamente. |
| Concorrência e efeitos | Revisar referências de equipes, eventos e equipamentos; exclusão com efeito desconhecido deve aguardar regra. |
| Critérios de validação | Testar cada variante permitida, nome inválido ou ambíguo, negação, vínculos, conflito, falha e confirmação quando exigida. |
| Pendências | Definir identidade, nome obrigatório, duplicidade, filtros, remoção e retenção. |

## PES-02 — Manter associações habituais da pessoa

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-02 — proposto_incompleto |
| Objetivo e atores | Consultar, associar e desassociar papéis possíveis e equipamentos associados à pessoa. |
| Fonte e domínio | [Pessoa](../dominio/pessoas/pessoa.md); `possuiPapelHabitual` e `usaHabitualmenteEquipamento` propostos. |
| Entrada | Pessoa, referência de papel ou equipamento e revisão; tipo de associação e cardinalidades pendentes. |
| Pré-condições | Referências existentes e inequívocas; autorização para todas as instâncias afetadas. |
| Fluxo | Aplicar fluxo comum e persistir associação habitual; consultar associações sem inferir escala ativa. |
| Autorização e confirmação | Autorizar leitura ou alteração da pessoa, associação e alvos; confirmação quando definida. |
| Resultado e falhas | Retornar associação persistida ou resultado conhecido; não estabelece propriedade, uso atual nem permissão. |
| Concorrência e efeitos | Tratar remoções e alterações concorrentes; impacto sobre participantes e usos de eventos precisa de política. |
| Critérios de validação | Testar múltiplas associações, referência ausente, duplicidade conforme regra, negação, conflito e falha. |
| Pendências | Definir identidade, duplicidade, semântica de equipamento permitido/habitual e efeito em escalas existentes. |

## PES-03 — Manter papel

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-03 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, listar, alterar ou remover papel reutilizável. |
| Fonte e domínio | [Papel](../dominio/pessoas/papel.md) e [gestão de acesso](../dominio/acesso/gestao-acesso.md). |
| Entrada | Código, nome e referência conforme variante; formato e revisão pendentes. |
| Pré-condições | Ator autorizado; referências e consequências de alterar ou remover papel devem ser conhecidas. |
| Fluxo | Aplicar fluxo comum; manter dados do papel; alterações de regras de acesso seguem AC-01. |
| Autorização e confirmação | Autorizar campo e operação; não atribuir privilégios por nome de papel. |
| Resultado e falhas | Retornar dados ou resultado; papel cadastrado não concede acesso por si só. |
| Concorrência e efeitos | Revalidar vínculos a pessoas, equipes, eventos e regras; não apagar ou substituir referências sem política. |
| Critérios de validação | Testar variantes autorizadas, código inválido ou duplicado conforme regra, negação, vínculos, cancelamento e conflito. |
| Pendências | Definir identificação, unicidade, exclusão, histórico e acesso aos metadados. |

## PES-04 — Manter equipe

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-04 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, listar, alterar ou remover equipe reutilizável. |
| Fonte e domínio | [Equipe](../dominio/pessoas/equipe.md). |
| Entrada | Código, nome, referência e revisão conforme variante; atributos obrigatórios ainda pendentes. |
| Pré-condições | Ator autorizado e referências do cadastro resolvidas; verificar eventos relacionados antes de exclusão. |
| Fluxo | Aplicar fluxo comum; gerir dados da equipe; composição segue PES-05. |
| Autorização e confirmação | Autorizar operação, alvo e campos; confirmação conforme política. |
| Resultado e falhas | Retornar dados ou resultado; não alterar escalas já criadas por presunção. |
| Concorrência e efeitos | Alterações simultâneas exigem revisão; propagação a eventos já criados depende de decisão. |
| Critérios de validação | Testar variantes, código inválido, acesso negado, vínculos com eventos, conflito e falha de persistência. |
| Pendências | Definir identidade, duplicidade, exclusão, retenção e efeito em eventos. |

## PES-05 — Gerir integrantes e papéis habituais da equipe

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-05 — proposto_incompleto |
| Objetivo e atores | Consultar ou alterar composição habitual e papéis dos integrantes de uma equipe. |
| Fonte e domínio | [Equipe](../dominio/pessoas/equipe.md), [pessoa](../dominio/pessoas/pessoa.md) e [papel](../dominio/pessoas/papel.md); `papeisHabituaisDe`. |
| Entrada | Equipe, pessoa, papéis e revisão para a variante; coleções e obrigatoriedade pendentes. |
| Pré-condições | Referências inequívocas; pessoa e papel existentes; autorização sobre associações. |
| Fluxo | Aplicar fluxo comum; manter integrante no contexto da equipe e consultar papéis habituais. |
| Autorização e confirmação | Autorizar equipe, vínculo, pessoa, papéis e efeitos; confirmação quando exigida. |
| Resultado e falhas | Retornar composição atual; não confundir papel habitual com papel efetivo no evento ou autorização. |
| Concorrência e efeitos | Revisar equipe e dependências; não modificar escala de evento automaticamente. |
| Critérios de validação | Testar inclusão, consulta, alteração e remoção quando definidas, pessoa inválida, negação, duplicidade, conflito e falha. |
| Pendências | Definir regras de duplicidade, cardinalidade e se papéis da equipe devem ser subconjunto dos papéis possíveis da pessoa. |

## EVT-01 — Manter evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-01 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, listar, corrigir ou remover evento e seus dados cadastrais. |
| Fonte e domínio | [Evento](../dominio/eventos/evento.md). |
| Entrada | Código, nome, equipe quando aplicável, referência e revisão; obrigatoriedade e número de equipes pendentes. |
| Pré-condições | Ator autorizado; ao remover ou trocar referência, conhecer vínculos e estado aplicável. |
| Fluxo | Aplicar fluxo comum; validar dados, resolver referências e persistir. Não equiparar evento ao cadastro antigo de sessão. |
| Autorização e confirmação | Autorizar operação, alvo e campos; confirmação e impacto de exclusão dependem da política. |
| Resultado e falhas | Retornar evento ou resultado; criação não inicia evento, etapa ou configuração da mesa automaticamente. |
| Concorrência e efeitos | Revalidar vínculos a participantes, etapas e equipamentos; não presumir propagação, cascata ou retenção. |
| Critérios de validação | Testar variantes, referências inválidas, negação, confirmação exigida, vínculo ativo, conflito e falha. |
| Pendências | Definir identidade, data quando necessária, número de equipes, exclusão e retenção. |

## EVT-02 — Preparar e ajustar escala do evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-02 — proposto_incompleto |
| Objetivo e atores | Associar equipe, consultar ou ajustar participantes e papéis efetivos, inclusive substituições. |
| Fonte e domínio | [Evento](../dominio/eventos/evento.md), [participante](../dominio/eventos/participante-evento.md), [equipe](../dominio/pessoas/equipe.md) e [pessoa](../dominio/pessoas/pessoa.md). |
| Entrada | Evento, equipe quando aplicável, pessoa/participante, papéis e revisão; formato e cardinalidade pendentes. |
| Pré-condições | Referências existentes e autorização; regras de convidados e correspondência com papéis possíveis ainda não fechadas. |
| Fluxo | Aplicar fluxo comum; validar pertencimento ao evento; manter escala específica sem alterar equipe ou cadastro da pessoa. |
| Autorização e confirmação | Autorizar evento, participante, papéis e efeitos; confirmar quando política exigir. |
| Resultado e falhas | Retornar escala atual; participante pode acumular papéis conforme contrato proposto, sem concessão automática de acesso. |
| Concorrência e efeitos | Mudança da equipe ou de escala durante a edição exige revalidação; efeito sobre origens e usos precisa de verificação. |
| Critérios de validação | Testar substituição temporária, múltiplos papéis quando permitidos, participante de outro evento, negação, duplicidade, conflito e cancelamento. |
| Pendências | Definir inicialização a partir da equipe, convidados, unicidade, papéis permitidos e propagação posterior. |

## EVT-03 — Gerir estados e transições do evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-03 — proposto_incompleto |
| Objetivo e atores | Consultar ou solicitar mudança de estado configurável do evento. |
| Fonte e domínio | [Evento](../dominio/eventos/evento.md) e [acesso](../dominio/acesso/gestao-acesso.md). |
| Entrada | Evento, estado de origem e destino, revisão e contexto; catálogo e representação de estados pendentes. |
| Pré-condições | Estado atual e transição verificáveis; regras e acesso definidos; não assumir lista fixa. |
| Fluxo | Aplicar fluxo comum; validar transição de acordo com regras definidas e persistir estado; reavaliar pedidos pendentes se o contexto de acesso mudar. |
| Autorização e confirmação | Autorizar transição e alvo; confirmação conforme regra específica. |
| Resultado e falhas | Retornar estado persistido, recusa ou conflito; não inferir troca de etapa ou aplicação na mesa. |
| Concorrência e efeitos | Alterações concorrentes de estado, permissões ou revisão invalidam pressupostos e exigem revalidação. |
| Critérios de validação | Testar transição válida quando definida, estado desconhecido, negação, alteração concorrente, cancelamento e falha. |
| Pendências | Definir ciclo de vida dos estados configuráveis, relação com etapa, contexto de ACL e transições permitidas. |

## EVT-04 — Gerir etapas do evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-04 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, alterar ou remover etapa, suas associações propostas e referência opcional de configuração salva. |
| Fonte e domínio | [Etapa](../dominio/eventos/etapa.md), [evento](../dominio/eventos/evento.md) e [configuração salva](../dominio/mesa/configuracao-salva.md). |
| Entrada | Evento, etapa, nome, participantes e referências opcionais; tipos, ordenação e revisão pendentes. |
| Pré-condições | Evento resolvido; participantes pertencentes ao evento; referências autorizadas e regras disponíveis. |
| Fluxo | Aplicar fluxo comum; manter a etapa no contexto do evento; registrar relação conhecida sem carregar a configuração. |
| Autorização e confirmação | Autorizar evento, etapa, campos e referências; exclusão e confirmação dependem de política. |
| Resultado e falhas | Retornar dados da etapa; associação não implica presença, uso de equipamento ou efeito físico. |
| Concorrência e efeitos | Revalidar vínculos, etapa ativa e revisão antes de alterar ou excluir; não presumir cascata. |
| Critérios de validação | Testar etapa válida, participante de outro evento, configuração inexistente, negação, conflito e falha. |
| Pendências | Definir identidade, ordem, cardinalidade, vínculos a equipamentos e restrições de remoção. |

## EVT-05 — Ativar ou trocar etapa

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-05 — proposto_incompleto |
| Objetivo e atores | Solicitar a transição entre etapas de um evento. |
| Fonte e domínio | [Evento](../dominio/eventos/evento.md) e [etapa](../dominio/eventos/etapa.md); `validarTransicaoDeEtapa` proposto. |
| Entrada | Evento, etapa de origem e destino, revisão; representação de etapa ativa pendente. |
| Pré-condições | Etapas pertencentes ao evento; transição e autorização identificadas; estado atual conhecido. |
| Fluxo | Aplicar fluxo comum e validar transição na entidade; persistir resultado apenas com regra definida. Aplicação na mesa é operação distinta e depende de contrato. |
| Autorização e confirmação | Verificar permissão configurável; dirigente e operador são exemplos, não concessões automáticas; confirmação conforme política. |
| Resultado e falhas | Retornar etapa ativa persistida ou impedimento; não presumir mudança de acesso ou recall. |
| Concorrência e efeitos | Revalidar revisão, permissões e contexto; efeito de mudança simultânea de estado ou configuração ainda indefinido. |
| Critérios de validação | Testar transição válida, etapa de outro evento, negação, cancelamento, concorrência e falha; garantir que não haja recall implícito. |
| Pendências | Definir etapa ativa, transições, relação com estado, confirmações e eventual coordenação com recall. |

## AC-01 — Administrar permissões e regras

| Campo | Especificação |
| --- | --- |
| Identificador e estado | AC-01 — proposto_incompleto |
| Objetivo e atores | Consultar e manter permissões e regras associadas a papéis, ações, campos, contextos e alvos. |
| Fonte e domínio | [Permissão](../dominio/acesso/permissao.md), [regra](../dominio/acesso/regra-acesso.md) e [gestão de acesso](../dominio/acesso/gestao-acesso.md). |
| Entrada | Permissão e regra tipadas, papel, alvo e contexto quando aplicáveis; formato de escopo, negação e revisão pendentes. |
| Pré-condições | Identidade administrativa e autoridade para gerir a regra e seus efeitos; política de administração precisa existir. |
| Fluxo | Aplicar fluxo comum; validar operação conhecida, campo, escopo e vínculos; persistir somente variante definida. |
| Autorização e confirmação | Proteger leitura e alteração de regras; exigir confirmação onde política determinar e reavaliar direitos antes do efeito. |
| Resultado e falhas | Retornar regra persistida ou impedimento; a simples existência do papel não concede permissão. |
| Concorrência e efeitos | Mudanças podem afetar solicitações pendentes e acesso administrativo; revalidar e tratar recuperação conforme política, sem supor cascata. |
| Critérios de validação | Testar regras válidas, operação ou campo inválido, acesso negado, conflito, alterações simultâneas, cancelamento e falha. |
| Pendências | Definir autenticação administrativa, catálogo, negação, precedência, delegação, proteção contra perda de acesso e auditoria. |

## AC-02 — Avaliar e executar operação autorizada

| Campo | Especificação |
| --- | --- |
| Identificador e estado | AC-02 — proposto_incompleto |
| Objetivo e atores | Verificar acesso a leitura, alteração de campo ou comando tipado e encaminhar operação autorizada. |
| Fonte e domínio | [Executor](executor-operacoes.md), [gestão de acesso](../dominio/acesso/gestao-acesso.md), [participante](../dominio/eventos/participante-evento.md). |
| Entrada | Identidade comprovada conforme política, operação registrada, alvo, campos, contexto e confirmação quando aplicável. |
| Pré-condições | Dados suficientes e política de acesso conhecida; transcrição e proposta de LLM não comprovam identidade. |
| Fluxo | Resolver contexto e papéis aplicáveis; avaliar ACL; exigir confirmação quando aplicável; revalidar e despachar caso conhecido. |
| Autorização e confirmação | Avaliar leitura, alteração e execução separadamente; uniões de permissões não eliminam restrições ou confirmação. |
| Resultado e falhas | Retornar resultado, negação, esclarecimento ou falha sem vazar campos restritos; não executar em caso de incerteza relevante. |
| Concorrência e efeitos | Reavaliar ao mudar identidade, papel, contexto, alvo ou revisão; proteção deve abranger chamadas indiretas. |
| Critérios de validação | Testar acesso permitido, negado, identidade ausente, múltiplos papéis, escopo, busca indireta, cancelamento e revogação concorrente. |
| Pendências | Definir identidade, resolução de negação e conflitos, composição de ações, expiração de confirmação e falhas. |

## VOZ-01 — Configurar entradas e canais de captura

| Campo | Especificação |
| --- | --- |
| Identificador e estado | VOZ-01 — proposto_incompleto |
| Objetivo e atores | Consultar e configurar entrada de áudio e canais conhecidos, locais ou remotos quando houver suporte. |
| Fonte e domínio | [Entrada de áudio](../dominio/voz/entrada-audio.md), [canal de captura](../dominio/voz/canal-captura.md) e [capturador](../integracoes/capturador-audio.md). |
| Entrada | Referências de entrada e canais, provider, dados de mapeamento e revisão; formato e disponibilidade pendentes. |
| Pré-condições | Identidade autorizada e fonte verificável; identificar dispositivo e canal por evidência, não por nome. |
| Fluxo | Aplicar fluxo comum; registrar o que é conhecido; consulta e captura por adapter dependem de contrato e capacidade. |
| Autorização e confirmação | Autorizar dados, origem e eventual captura; política e confirmação para fontes remotas pendentes. |
| Resultado e falhas | Retornar configuração e evidência disponível ou indeterminado; indisponível não significa silêncio. |
| Concorrência e efeitos | Reavaliar driver, roteamento e mapeamento quando mudarem; não presumir índice estável ou conexão com pessoa. |
| Critérios de validação | Testar referência inválida, mudança de dispositivo, mapeamento incerto, negação, falha do provider, cancelamento e concorrência. |
| Pendências | Definir identificação estável, transporte remoto, autenticação, capacidades e persistência; não pressupor implementação. |

## VOZ-02 — Configurar origem de voz do evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | VOZ-02 — proposto_incompleto |
| Objetivo e atores | Vincular origem ao evento e gerir habilitação explícita de comandos. |
| Fonte e domínio | [Origem de voz](../dominio/voz/origem-voz.md), [uso de equipamento](../dominio/eventos/uso-equipamento-evento.md) e [canal de captura](../dominio/voz/canal-captura.md). |
| Entrada | Evento, equipamento, uso e caminho de captura quando aplicáveis, estado de habilitação e revisão; formato pendente. |
| Pré-condições | Para microfone habilitado no recorte inicial: um uso inequívoco com participante no mesmo evento e equipamento e caminho verificável. |
| Fluxo | Aplicar fluxo comum; resolver vínculos, validar mapeamento e persistir configuração; revalidar vínculos antes de processar comandos. |
| Autorização e confirmação | Autorizar alteração e campos; habilitar não autentica falante nem concede acesso; confirmação conforme política. |
| Resultado e falhas | Retornar configuração ou bloqueio por dados ausentes, ambíguos ou desatualizados; uso coletivo não habilita comandos por microfone no recorte inicial. |
| Concorrência e efeitos | Mudança de uso, patch, driver ou permissão invalida premissas e exige revalidação; não executar com identidade não comprovada. |
| Critérios de validação | Testar vínculo único válido, coletivo, pessoa ausente, evento incorreto, caminho incerto, negação, mudança concorrente e cancelamento. |
| Pendências | Definir identidade e confirmação de falante, valor inicial, relação viaCaptura/canalCaptura, fontes remotas e regras de evidência. |

