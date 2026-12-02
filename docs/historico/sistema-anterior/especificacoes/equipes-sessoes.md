---
nome: "Equipes, papéis e formação da sessão"
resumo: "**Criação assistida:** grupo e papel podem ser propostos pelo contrato genérico de provedor e criados após confirmação e revisão transacional. Associações e alterações de formação também usam proposta"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["integracao-jev.md", "../../../plano-de-execucao.md"]
---
## Situação atual

- Estado: Implementado para cadastro e formação por sessão.
- Integração: Cadastro local, passagem guiada e serviço com sessão ativa.
- Validação: Testes com SQLite temporário e fluxo simulado; sem dados ou equipamento reais.

# Equipes, papéis e formação da sessão

**Criação assistida:** grupo e papel podem ser propostos pelo contrato genérico de provedor e criados após confirmação e revisão transacional. Associações e alterações de formação também usam propostas e métodos revisados, como descrito abaixo. Ver [integração por provedor](integracao-jev.md).

**Relações assistidas:** as dez variantes de inclusão e remoção de integrante, função habitual, grupo, participante e papel por sessão aceitam nomes únicos ou IDs explícitos, são revistas pelo operador e usam os métodos transacionais `Reviewed`. Referências ausentes ou ambíguas pedem esclarecimento; o provedor recebe somente a intenção, não nomes ou IDs. Não se infere identidade, presença ou permissão pelo papel.

**Consulta assistida:** formação por sessão e integrantes por grupo podem ser consultados com nome único ou ID explicitamente informado, resolvido localmente em transação de leitura. Homônimos e dados ausentes exigem esclarecimento; a consulta não identifica o falante nem altera a formação.

**Rodada em 20/11/2026:** variantes revisadas para inclusão e remoção de integrante, função habitual, grupo, participante e papel efetivo verificam na transação os dados e relações selecionados. O CMD usa essas variantes; operações legadas mantêm seus contratos. A revisão da formação completa pode recusar alterações em outros integrantes da mesma sessão. Sem mudança de esquema ou backup. Quatorze testes próprios passaram, inclusive concorrência por segunda conexão; suíte compartilhada 400/400 com simulação. Os parágrafos seguintes descrevem historicamente as telas anteriores a esta rodada.

No CMD é possível adicionar integrante a partir da lista do grupo, com seleção de pessoa existente e revisão explícita. A tela reconsulta grupo e pessoa antes da operação e delega duplicidade e referências ao comando de domínio; não cria papel nem participação em sessão automaticamente. O contrato de inclusão anterior não recebe revisão dos objetos relacionados: alterações após a recarga e antes da gravação não são detectadas como revisão. Funções e formação também têm telas próprias, descritas abaixo. Testes com banco temporário cobrem inclusão, duplicidade, cancelamento e ausência de função automática.

No detalhe do integrante, a remoção exige confirmação e reconsulta a associação, exibindo suas funções. O comando existente mantém os bloqueios de referências por funções e formação; a recusa é informada e não exclui relações dependentes automaticamente. A reconsulta não cria revisão transacional, e retorno falso é informado como associação já ausente. Testes com banco temporário cobrem confirmação, cancelamento, bloqueios e recarga.

No detalhe do integrante, é possível adicionar função habitual escolhida por nome e ID e remover uma função atual após seleção e confirmação. A tela reconsulta integrante e função antes de enviar, usa comandos específicos existentes e recarrega a lista; não altera função efetiva de sessão ou permissão. Os comandos não recebem revisão transacional do contexto; testes cobrem duplicidade, cancelamento, função removida antes do envio e ausência de efeitos na formação.

O CMD permite associar e desassociar grupo na formação de uma sessão. A tela seleciona grupo existente, mostra sessão e grupo, exige confirmação, reconsulta o contexto e chama operações específicas. Remoção com participações vinculadas continua bloqueada; integrantes e papéis não são excluídos automaticamente. Como o contrato não recebe revisão, a recarga não protege alterações ocorridas antes da gravação. Testes em SQLite temporário cobrem associação, duplicidade, cancelamento e bloqueio.

O CMD inclui ou remove participação de integrante do grupo na sessão selecionada, com seleção contextual e confirmação. Somente integrantes atuais do grupo são candidatos; a tela reconsulta formação e integrante antes da operação. Papéis efetivos bloqueiam remoção e não são excluídos automaticamente. Como o contrato não recebe revisão, a reconsulta não é atômica com a gravação. Testes com banco temporário cobrem escopo de grupo, duplicidade, cancelamento e bloqueio por papel.

O CMD atribui ou remove papel efetivo de participante na formação, com seleção contextual de participante e papel, confirmação e reconsulta antes de chamar os comandos específicos. Papel efetivo não altera função habitual nem permissão; a reconsulta não é transacional. Testes com banco temporário cobrem escopo da sessão, duplicidade, cancelamento e manutenção da função habitual.

Fase 4 do [plano](../../../plano-de-execucao.md): cadastrar grupos recorrentes, pessoas integrantes, papéis e funções habituais, associar grupos à sessão e registrar as participações e papéis efetivos para cada sessão. A mesma pessoa pode ter vários papéis e participar de grupos diferentes; o papel efetivo não precisa coincidir com sua função habitual. Duplicatas exatas, referências inexistentes, escalação de pessoa não integrante e participação de grupo não associado à sessão são recusadas atomicamente. Para evitar alterações silenciosas de formação, exclusões que deixariam participação sem membro ou grupo associado são bloqueadas; remover explicitamente cada participação primeiro. A formação é declaração do operador e não prova presença ou conexão física.

O terminal permite adicionar/listar grupos e papéis, incluir/remover/listar integrantes e funções habituais, associar/desassociar/listar grupos e adicionar/remover/listar participações por sessão. A passagem mostra formação por sessão junto aos demais vínculos. O serviço expõe a formação da sessão autenticada sem inferir que alguém da formação está falando; a revisão da formação integra o contexto das propostas e é revalidada após interpretação e antes da confirmação, recusando proposta antiga após alterações de formação. O dirigente ou qualquer papel jamais concede permissão de operação automaticamente. Sem sessão ativa permanece o fluxo legado. O serviço não envia dados da formação à LLM sem consentimento e autorização próprios.

SQLite v7 introduz tabelas relacionais com chaves estrangeiras e unicidade e preserva bases anteriores por migração transacional. A restauração valida estrutura canônica e invariantes e aceita versões anteriores suportadas. Testes com bancos temporários cobriram cadastro, múltiplos papéis, duplicatas, referências, remoções em conflito, persistência, migração, backup e alteração de formação por outra conexão antes da confirmação. A operação real e a conferência da formação permanecem pendentes. Programação ordenada de etapas e escalas de coral continuam fora desta entrega.
