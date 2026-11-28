---
nome: "Gestão de acesso"
resumo: "Decisões e limites do modelo proposto de permissões por papéis e contexto de evento."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["permissao.md", "regra-acesso.md", "../eventos/evento.md", "../eventos/participante-evento.md", "../pessoas/papel.md"]
---
## Situação atual

- Estado: Modelo proposto; não implementado como sistema geral de acesso por papel e contexto.
- Integração: Relaciona papel e participante do evento a permissões e regras propostas; não altera as proteções atualmente implementadas no serviço e interfaces.
- Validação: Regras acordadas pelo usuário e arquitetura revisadas documentalmente; nenhuma nova validação funcional, de segurança ou equipamento.

# Gestão de acesso

## Decisões acordadas

- Os acessos atribuídos permanecem até alteração explicitamente solicitada por alguém com perfil superior autorizado; não mudam automaticamente pela etapa. A relação de superioridade, quem pode alterá-la e a forma de solicitar e aplicar alterações ainda precisam ser definidos.
- Uma pessoa pode exercer mais de um papel no evento. Ela reúne os acessos permitidos pelos papéis aplicáveis. Esse acúmulo não remove limites ou validações da operação; não se solicita confirmação adicional.
- O papel efetivo no evento pode ser diferente do papel habitual na equipe, sem alterar o cadastro da equipe.
- O mesmo modelo de gestão deve controlar acesso a campos e execução de comandos. Leitura e alteração de campo são ações distintas; executar comando é uma terceira ação sobre um comando tipado.
- A ACL terá somente regras de concessão: permissões aplicáveis dos papéis acumulam; ausência de concessão não autoriza. Não há regras de negação explícita nesta versão.
- Perfis e permissões são configuráveis: o instalador futuro oferecerá perfis iniciais, e administradores autorizados poderão cadastrar perfis e conceder ou retirar acessos durante o uso. Ajustar o próprio retorno e permitir que o dirigente ajuste retornos individuais são exemplos de concessões configuráveis, não permissões rígidas.
- Não se solicita confirmação adicional para executar comando compreendido e completo; aplicar ACL e demais validações. Pedido ambíguo ou incompleto não executa; mensagens interativas de esclarecimento ficam para evolução futura.
- Consultas retornam apenas os campos cuja leitura é permitida. Campos não autorizados são omitidos, inclusive quando a consulta solicita um cadastro completo; política para indicação de omissões, filtros e ordenação ainda precisa de contrato.
- O instalador futuro oferecerá a escolha de um canal administrador para o operador da mesa. Não há autenticação de quem fala no microfone; o sistema usa a última atribuição persistida, até alteração explícita autorizada. O canal administrador e seu vínculo de captura exigem definição e verificação; não são automaticamente configurados por este documento.

## Estruturas propostas

- [Permissão](permissao.md) identifica leitura ou alteração de campo ou execução de comando tipado; catálogo concreto e operações específicas ainda serão definidos.
- [Regra de acesso](regra-acesso.md) associa papel, permissão, contexto e eventual escopo de alvo. Sua estrutura está em construção.
- [Participante do evento](../eventos/participante-evento.md) relaciona pessoa e papéis efetivos. Não existe ainda um contrato completo de identidade autenticada associado a ele.

O [executor de operações autorizadas](../../aplicacao/executor-operacoes.md) define o método proposto que centraliza essa verificação para operações expostas. O executor ainda não está implementado como proteção geral.

## Avaliação e limites

Não se define aqui um método de domínio para “autorizar” uma ação: essa avaliação exige ator atribuído por origem ou autenticado conforme interface, papel aplicável, evento, alvo e parâmetros. A coordenação pertence ao executor da aplicação. Predicados cadastrais não concedem acesso; resultado ausente ou desconhecido não constitui concessão.

O sistema responsável resolve o ator conforme a interface: para voz pelo microfone da mesa usa a atribuição persistida, sem autenticar a pessoa que fala; para outras interfaces o mecanismo permanece pendente. Verifica papéis, acesso, alvo e parâmetros sem solicitar confirmação adicional. Atribuição ausente, ambígua ou mapeamento inválido não concede acesso. Transcrição e proposta da LLM não alteram a atribuição nem concedem permissão. Mudanças exigem reavaliação de pedidos pendentes; mecanismo concreto ainda será definido.

São necessários contratos para identidade nas demais interfaces, escopo de alvos, catálogo de ações, alteração e revogação, concorrência e recuperação de acesso. Permissões devem ser verificadas em todas as interfaces, consultas, buscas e exportações: esconder um campo na interface não é proteção. A composição entre comandos e campos, valores derivados e vazamento por filtros e ordenação ainda precisa de definição.

Esses contratos propostos não comprovam que o código atual faça autorização multiusuário por papéis, e o token local do serviço não equivale a identidade de participante. Devem ser especificados casos de teste de identidades ausentes, união de papéis, alterações concorrentes, contextos desconhecidos, solicitações negadas e confirmações antes da implementação; incluir leitura e alteração de campos, execução de comandos, tentativa de acesso indireto por busca, exportação ou outra interface e escopos de instância.


## Origem de voz e outros dispositivos

Foi proposta a associação pessoa → microfone em uso → caminho até a mesa → via USB DAW capturada, com conferência de roteamento, driver e canal. Por decisão do usuário, o participante atribuído no estado persistido é usado para aplicar seus perfis, sem autenticação do falante, até atualização explícita. Isso é atribuição operacional, não prova de identidade: qualquer pessoa que fale no microfone pode receber os acessos associados, inclusive os de administrador se usar o canal administrativo. Compartilhamento, patch e mudança de driver exigem revalidação do vínculo técnico; sem mapeamento verificável não processar comandos.

Tablet e celular também podem ser origens de comandos, sujeitos a autenticação e autorização adequadas. Não foi decidido se esses dispositivos serão cadastrados como equipamentos físicos, como identidades de acesso ou ambos. Essa decisão deve preservar a distinção entre o dispositivo, a interface de uso e a identidade da pessoa.


## Persistência, identidade e ciclo de vida

A persistência de regras e associações de ACL, identidade para outras interfaces, revogação e invalidação/revalidação continuam pendentes. Para voz usa-se o participante do vínculo persistido, sem autenticar quem fala. Mudanças de papel, contexto ou política precisam provocar reavaliação antes de executar; mecanismo e recuperação ainda não definidos. Ausência de atribuição aplicável ou política desatualizada não concede acesso.
