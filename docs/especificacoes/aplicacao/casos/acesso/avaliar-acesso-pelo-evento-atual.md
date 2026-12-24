---
nome: "Acesso pelo evento atual"
resumo: "Decide cada acesso de um pedido pela ACL do evento atual ou, sem evento definido, pelo perfil de operador de mesa mantido em memória."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/acesso/gestao-acesso.md", "../../../dominio/eventos/calendario.md", "../../executor-operacoes.md", "../voz/executar-pedido-pelo-laco.md"]
---
## Situação atual

- Entregas: VOZ-EVENTO-PADRAO, EVENTO-ETAPA-ATUAL
- Estado: código composto somente no pedido de voz pelo laço, com mesa e transporte Jev simulados. CLI, TUI, catálogo da pessoa e `comissionar-voz` não mudam.

# Acesso pelo evento atual

Código: [avaliar-acesso-pelo-evento-atual.js](../../../../../src/aplicacao/casos-de-uso/acesso/avaliar-acesso-pelo-evento-atual.js).

## Objetivo

Aplicar o [evento padrão](../../../dominio/acesso/gestao-acesso.md#evento-padrão-sem-evento-definido) sem gravar nada e sem deixar que uma falha caia nele. Nível: básico.

## Entrada

Portas injetadas pela composição:

- `eventoAtual()`: a [resolução única](../../../dominio/eventos/calendario.md#resolução-do-evento-atual). Devolve o ID, devolve `undefined` somente no evento padrão lido com sucesso e lança em falha de leitura, documento ausente ou inválido.
- `acessoDoEvento()`: a fábrica da ACL persistida.
- `papeisNoEvento(evento, ator)`: os papéis do ator na participação do evento; vazio para pessoa inativa, ausente ou fora dele.
- `etapaAtual(evento)`: a [etapa atual](../../../dominio/eventos/etapa.md#etapa-inicial-e-acesso) `{ nome, acesso, perfis }`; lança quando não dá para afirmá-la, inclusive se o evento deixou de ser o atual.
- O acesso de `acessoDoEvento()` aceita `permite(solicitacao, { vigentes })`, que troca os papéis da participação pelos que valem na etapa sob a mesma revisão da ACL.
- `exigeEventoDefinido(operacao)`: opcional; marca o que o evento padrão não concede. Na voz, são as [operações que exigem evento definido](../../../harness-interpretacao.md#operações-que-exigem-evento-definido), pela declaração `exigeEvento` da exposição ao harness.
- `concessoesPadrao(contexto)`: o [perfil de operador de mesa](../../../dominio/acesso/gestao-acesso.md#perfis-iniciais-pu-05) sobre os alvos candidatos do pedido. Na voz, são as `fontes` da configuração nos AUX das pessoas configuradas e na principal; no carregamento da troca de etapa, os alvos da mesa inteira de cada mesa cadastrada.

## Fluxo

1. Cada consulta de acesso resolve o evento atual de novo.
2. Com evento, lê a etapa atual. Os papéis que valem são os [efetivos na etapa](../../../dominio/eventos/etapa.md#perfil-por-etapa): o perfil indicado para o papel; sem ele, o próprio papel em etapa liberada ou para o operador de mesa, e nada em etapa restrita.
3. Responde a ACL persistida do evento para esses papéis. Quem participa com o papel `administrador` recebe também o [perfil Administrador](../../../dominio/acesso/gestao-acesso.md#perfil-administrador-de-pessoas), avaliado em memória no contexto do evento. Evento não encontrado não tem papéis e nega. A etapa nunca concede.
4. No evento padrão, avalia o alvo contra as concessões em memória, no contexto reservado `evento-padrao`, sem olhar a pessoa: a origem é o canal. O que `exigeEventoDefinido` marca é negado.
5. As revisões do contexto interpretado identificam o evento. Antes de cada efeito, no mesmo contexto elas precisam ser iguais; se o evento mudou, a ação segue para o executor, que a avalia pela ACL do contexto novo.

## Autorização

A consulta usa a permissão e o alvo que o [executor](../../executor-operacoes.md) informa, antes de ler e antes de escrever na mesa. Uma ação que o contexto novo não concede termina em `negado`.

## Resultado e falhas

`permite` devolve booleano. `recusaPelaEtapa()` da fábrica devolve `etapa_restrita` e a explicação quando a etapa negou algo que os papéis da participação teriam, por acesso restrito ou por perfil indicado, para o chamador explicar a recusa. Qualquer falha de porta devolve `false`. Uma ação que já concluiu permanece: não há rollback.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `ETAPA-RESTRITA-VOZ`: etapa restrita nega a música, aceita o operador, voltar libera sem mudar a ACL, a troca no meio do pedido nega e a falha de leitura recusa.
- `ETAPA-PERFIL-VOZ`: o perfil indicado na etapa amplia ou restringe o alcance, e voltar de etapa o devolve.
- `EVENTO-PADRAO-OPERADOR`: sem seleção, a via com e sem pessoa vinculada ajusta o envio e a master, e o arquivo da instalação não muda.
- `EVENTO-PADRAO-ACL-DO-EVENTO`: com evento, vale só a ACL dele, e a via sem vínculo é negada sem escrita.
- `EVENTO-PADRAO-FALHA-FECHADA`: falha de leitura, documento ausente e evento não encontrado negam sem escrita.
- `PERFIL-ADMIN-VOZ`: o papel `administrador` da participação vale sem concessão semeada; a [atribuição](atribuir-perfil-administrador.md) é do terminal.
- `EVENTO-PADRAO-TROCA`: a troca de evento entre a interpretação e o efeito nega o que o evento novo não concede.
