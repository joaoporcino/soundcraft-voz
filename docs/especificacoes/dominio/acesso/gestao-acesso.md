---
nome: "Gestão de acesso"
resumo: "Decisões e limites do modelo proposto de permissões por papéis e contexto de evento."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["permissao.md", "regra-acesso.md", "../eventos/evento.md", "../eventos/participante-evento.md", "../pessoas/papel.md"]
---
## Situação atual

- Estado: Modelo proposto; não implementado como sistema geral de acesso por papel e contexto.
- Integração: Relaciona papel e participante do evento a permissões e regras propostas; não altera as proteções atualmente implementadas no serviço e interfaces.
- Validação: Regras acordadas pelo usuário e arquitetura revisadas documentalmente; nenhuma nova validação funcional, de segurança ou equipamento.

# Gestão de acesso

## Decisões acordadas

- As permissões podem variar conforme o contexto configurável do evento; passagem e ao vivo são exemplos, não lista fechada. Ainda está em discussão se a própria etapa será esse contexto ou se haverá outro estado.
- Uma pessoa pode exercer mais de um papel no evento. Ela reúne os acessos permitidos pelos papéis aplicáveis. Esse acúmulo não remove limites, confirmação ou validação exigidos pela operação.
- O papel efetivo no evento pode ser diferente do papel habitual na equipe, sem alterar o cadastro da equipe.
- O mesmo modelo de gestão deve controlar acesso a campos e execução de comandos. Leitura e alteração de campo são ações distintas; executar comando é uma terceira ação sobre um comando tipado.

## Estruturas propostas

- [Permissão](permissao.md) identifica leitura ou alteração de campo ou execução de comando tipado; catálogo concreto e operações específicas ainda serão definidos.
- [Regra de acesso](regra-acesso.md) associa papel, permissão, contexto e eventual escopo de alvo. Sua estrutura está em construção.
- [Participante do evento](../eventos/participante-evento.md) relaciona pessoa e papéis efetivos. Não existe ainda um contrato completo de identidade autenticada associado a ele.

O [executor de operações autorizadas](../../aplicacao/executor-operacoes.md) define o método proposto que centraliza essa verificação para operações expostas. O executor ainda não está implementado como proteção geral.

## Avaliação e limites

Não se define aqui um método de domínio para “autorizar” uma ação: essa avaliação exige identidade autenticada, papel aplicável, contexto, alvo, parâmetros e política de conflitos, todos com decisões ainda pendentes. A coordenação dessa verificação pertence ao executor da aplicação referido acima. Predicados cadastrais em pessoa, participante, etapa ou permissão não concedem acesso; resultado ausente ou desconhecido nunca deve ser tratado como concessão.

O sistema responsável pela execução deve identificar e autenticar a origem quando a operação exigir, determinar seus papéis e contexto aplicáveis, verificar acesso, alvo e parâmetros, e exigir as confirmações próprias. Dados ausentes, identidade não comprovada, contexto desconhecido ou permissão não identificada não concedem acesso. Transcrição de voz e proposta da LLM não comprovam identidade nem concedem permissão. Ao alterar papel, contexto ou autorização, pedidos pendentes precisam ser reavaliados antes de executar; o mecanismo concreto de invalidação ainda será definido.

São necessários contratos e decisões para autenticação, usuários e dispositivos, contexto de acesso, escopo de alvos, catálogo de ações, atribuição e revogação, negação explícita e conflitos entre regras, operações com confirmação, concorrência e recuperação de acesso. Permissões devem ser verificadas no serviço para todas as interfaces (CMD, API, MCP, interface gráfica e voz), inclusive em consultas, respostas, buscas, exportações e operações indiretas: esconder um campo na interface não é proteção. A composição das permissões necessárias para comandos que leem ou alteram campos e a política de valores derivados ainda precisa ser definida. A autorização de uma operação e a confirmação de uma ação específica são verificações distintas. Não inferir que o papel de dirigente, músico ou operador concede algum comando particular: as permissões serão configuradas e verificadas.

Esses contratos propostos não comprovam que o código atual faça autorização multiusuário por papéis, e o token local do serviço não equivale a identidade de participante. Devem ser especificados casos de teste de identidades ausentes, união de papéis, alterações concorrentes, contextos desconhecidos, solicitações negadas e confirmações antes da implementação; incluir leitura e alteração de campos, execução de comandos, tentativa de acesso indireto por busca, exportação ou outra interface e escopos de instância.


## Origem de voz e outros dispositivos

Foi proposta a associação pessoa → microfone em uso → caminho até a mesa → via USB DAW capturada, com conferência de mesa, roteamento, interface, driver e canal efetivo. Isso pode identificar a origem provável da captura, mas não prova quem fala no microfone; não se deve automaticamente conceder permissões pessoais apenas pelo canal. Se identidade for indispensável e não puder ser comprovada, exigir identificação ou confirmação definida pela política. Compartilhamento, alterações de patch, driver e falhas devem invalidar conclusões desatualizadas.

Tablet e celular também podem ser origens de comandos, sujeitos a autenticação e autorização adequadas. Não foi decidido se esses dispositivos serão cadastrados como equipamentos físicos, como identidades de acesso ou ambos. Essa decisão deve preservar a distinção entre o dispositivo, a interface de uso e a identidade da pessoa.
