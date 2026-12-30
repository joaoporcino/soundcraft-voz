---
nome: "Acesso pelo evento atual"
resumo: "Decide cada acesso de um pedido só pela ACL, com os perfis do evento e da etapa atuais e os alvos próprios da pessoa."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/acesso/gestao-acesso.md", "../../../dominio/eventos/calendario.md", "../../executor-operacoes.md", "../voz/executar-pedido-pelo-laco.md"]
---
## Situação atual

- Entregas: ACL-UNICA, VOZ-EVENTO-PADRAO, EVENTO-ETAPA-ATUAL
- Estado: código composto no pedido de voz pelo laço, com mesa e transporte Jev simulados. A entrada administrativa exige seleção explícita e papel da ACL em qualquer evento; os cenários de dispositivos, voz e mesa usam simulação. CLI e instalador expõem a configuração local.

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

Para uma entrada administrativa explicitamente selecionada, as portas comprovam a origem e a configuração, com evento resolvido e ID igual ao evento atual, tanto no padrão quanto em evento ativo; a revisão muda em transições, inclusive ida e volta. A conferência abrange a via capturada, o papel cadastrado e a seleção explícita de dispositivo, API e via; seleção ausente ou vazia não concede. As leituras, verificação da seleção e existência do papel ocorrem no mesmo retrato. Não se presume seleção a partir de dados antigos, nome do dispositivo ou presença de microfone. Nenhum papel tem tratamento embutido, não se usa pessoa fictícia nem identidade do terminal.

A composição de acesso de mesa aceita o ator tipado somente quando também recebe uma porta confiável `conferirEntrada`. Ela obtém a política do repositório ACL e a revisão da origem do calendário no mesmo retrato. O residente fornece essa porta pela via capturada; uma identidade fornecida pelo texto ou pela LLM não a constitui. A integração foi exercitada com áudio e mesa simulados, não com captura física.

O ator de entrada é um objeto local com `tipo: "entrada"`, `dispositivo`, `api` e `via` positivos/válidos, e pode manter `microfone`, `mesa` e `pessoa` quando conhecidos. É criado somente pela origem confiável, não pelo pedido nem pelo modelo. A confirmação de origem rejeita vias repetidas, pessoas ambíguas, patch ou dispositivo divergentes. A pessoa real, se houver, permanece disponível para auditoria; nenhum papel é gravado nela. Sem pessoa, os alvos próprios são vazios. A entrada administrativa usa o papel configurado, sem substituição pelos perfis da etapa; as regras da ACL do evento continuam aplicáveis.

## Fluxo

1. Cada consulta resolve o evento atual e a etapa de novo.
2. Os perfis que valem são os [da etapa](../../../dominio/eventos/etapa.md#perfil-por-etapa): o indicado para a pessoa ou, sem ele, os papéis dela trocados pelos perfis indicados.
3. A [avaliação](../../../dominio/acesso/regra-acesso.md#avaliação) decide com as regras, o alvo pedido e os alvos próprios. Nenhum papel tem tratamento à parte.
4. As revisões do contexto interpretado identificam o evento. Antes de cada efeito, no mesmo contexto elas precisam ser iguais; se o evento mudou, a ação segue para o executor, que a avalia pela ACL do contexto novo.
5. Para ator de entrada, o retrato inclui as revisões da origem, do evento e da política e as revalida estritamente. A política JSON guarda papel e seleção explícita; dados anteriores sem seleção não autorizam entradas. O início do residente não cria nem restaura a política.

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
- `EVENTO-PADRAO-PERFIS`: para um ator pessoa, sem evento definido, valem os perfis habituais e os da escala do evento padrão; sem perfil, nega sem escrita. Para uma entrada explicitamente selecionada, aplica-se a política configurada, inclusive sem pessoa vinculada e em evento ativo; outras entradas não recebem a política.
- `EVENTO-PADRAO-ACL-DO-EVENTO`: com evento, valem os papéis da participação nele.
- `EVENTO-PADRAO-FALHA-FECHADA`: falha de leitura, documento ausente e evento não encontrado negam sem escrita.
- `EVENTO-PADRAO-TROCA`: a troca de evento entre a interpretação e o efeito nega o que o evento novo não concede.
