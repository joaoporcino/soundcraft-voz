---
nome: "Acesso pelo evento atual"
resumo: "Decide cada acesso de um pedido só pela ACL, com os perfis do evento e da etapa atuais e os alvos próprios da pessoa."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/acesso/gestao-acesso.md", "../../../dominio/eventos/calendario.md", "../../executor-operacoes.md", "../voz/executar-pedido-pelo-laco.md"]
---
## Situação atual

- Entregas: ACL-UNICA, VOZ-EVENTO-PADRAO, EVENTO-ETAPA-ATUAL
- Estado: código composto somente no pedido de voz pelo laço, com mesa e transporte Jev simulados. CLI, TUI, catálogo da pessoa e `comissionar-voz` não mudam.

# Acesso pelo evento atual

Código: [avaliar-acesso-pelo-evento-atual.js](../../../../../src/aplicacao/casos-de-uso/acesso/avaliar-acesso-pelo-evento-atual.js).

## Objetivo

Responder se a pessoa pode executar uma operação em um alvo, pela [ACL única](../../../dominio/acesso/gestao-acesso.md#acl-única), sem gravar nada. Nível: básico.

## Entrada

Portas injetadas pela composição:

- `eventoAtual()`: a [resolução única](../../../dominio/eventos/calendario.md#resolução-do-evento-atual). Devolve sempre um ID, o do [evento padrão](../../../dominio/acesso/gestao-acesso.md#evento-padrão-sem-evento-definido) quando não há evento definido, e lança em falha de leitura, documento ausente ou inválido.
- `papeisDaPessoa(evento, ator)`: os papéis da participação; no evento padrão, somados aos habituais. Vazio para pessoa inativa, ausente ou fora do evento.
- `etapaAtual(evento)`: a [etapa atual](../../../dominio/eventos/etapa.md#etapa-inicial-e-acesso) `{ nome, perfis }`; lança quando não dá para afirmá-la, inclusive se o evento deixou de ser o atual.
- `regras({ papeis, evento })`: as [regras](../../../dominio/acesso/regra-acesso.md) dos perfis, gerais e do evento, com a revisão da ACL.
- `alvosDaPessoa(evento, ator)`: os [canais e retornos próprios](../../../dominio/instalacao/vinculo-retorno.md#alvos-da-pessoa).

## Fluxo

1. Cada consulta resolve o evento atual e a etapa de novo.
2. Os perfis que valem são os [da etapa](../../../dominio/eventos/etapa.md#perfil-por-etapa): o indicado para a pessoa ou, sem ele, os papéis dela trocados pelos perfis indicados.
3. A [avaliação](../../../dominio/acesso/regra-acesso.md#avaliação) decide com as regras, o alvo pedido e os alvos próprios. Nenhum papel tem tratamento à parte.
4. As revisões do contexto interpretado identificam o evento. Antes de cada efeito, no mesmo contexto elas precisam ser iguais; se o evento mudou, a ação segue para o executor, que a avalia pela ACL do contexto novo.

## Autorização

A consulta usa a permissão e o alvo que o [executor](../../executor-operacoes.md) informa, antes de ler e antes de escrever na mesa. Uma ação que o contexto novo não concede termina em `negado`.

## Resultado e falhas

`permite` devolve booleano. `motivoDaRecusa()` da fábrica devolve, para explicar a última recusa, `perfil_da_etapa` quando os papéis da participação teriam o acesso que o perfil da etapa não tem, ou `retorno_nao_vinculado` e `canal_nao_vinculado` quando uma regra de alcance próprio só não valeu por falta de vínculo. Qualquer falha de porta devolve `false`. Uma ação que já concluiu permanece: não há rollback.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `ACL-SO-REGRAS`: cada acesso muda somente pela regra gravada; retirar a regra nega, e nenhum papel tem acesso sem regra.
- `ACL-RETRATO-UNICO`: a projeção lê o cadastro um número fixo de vezes, que não cresce com operações, canais ou regras; cada efeito lê um retrato novo, e a retirada no meio do pedido vale no efeito seguinte.
- `ACL-VOZ-MESA`: o alcance próprio de um vínculo não vale para o pedido identificado por outra mesa.
- `ACL-ALCANCE-PROPRIO`: duas pessoas com o mesmo perfil ajustam cada uma só o próprio retorno; trocar o fone muda o alcance no pedido seguinte; sem vínculo, nega e diz o que falta.
- `ETAPA-PERFIL-VOZ`: o perfil indicado na etapa, para o papel ou para a pessoa, amplia ou restringe o alcance; voltar de etapa o devolve; a troca no meio do pedido nega e a falha de leitura recusa.
- `EVENTO-PADRAO-PERFIS`: sem evento definido, comanda quem tem perfil habitual ou está na escala do evento padrão; quem não tem perfil e a via sem vínculo são negados sem escrita.
- `EVENTO-PADRAO-ACL-DO-EVENTO`: com evento, valem os papéis da participação nele.
- `EVENTO-PADRAO-FALHA-FECHADA`: falha de leitura, documento ausente e evento não encontrado negam sem escrita.
- `EVENTO-PADRAO-TROCA`: a troca de evento entre a interpretação e o efeito nega o que o evento novo não concede.
