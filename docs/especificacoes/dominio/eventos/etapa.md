---
nome: "Etapa do evento"
resumo: "Contrato da etapa do evento: cadastro, etapa atual e acesso."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["evento.md", "../mesa/configuracao-salva.md", "../acesso/gestao-acesso.md"]
---
## Situação atual

- Entregas: CADASTRO-EVENTOS, PERSIST-EVENTOS, EVENTO-ETAPA-ATUAL, VOZ-EVENTO-PADRAO, ACL-CONCESSOES, GESTAO-CADASTROS-CLI, CADASTRO-INSTALACAO-JSON

# Etapa do evento

Etapa identificável de um evento, como passagem de som, coral ou banda convidada. O nome foi aprovado pelo usuário.

## Cadastro local da etapa

O cadastro inicial aprovado na PU-24 registra `id`, `evento` e `nome`. O ID é estável e único dentro do evento. O evento deve existir. ID e nome são textos não vazios. O nome pode ser alterado. A etapa é embutida no evento. Os perfis referenciam papéis e as configurações referenciam mesas.

Na fachada da CLI, `evento etapa listar --evento ID` e `evento etapa consultar --evento ID --id ETAPA` informam a revisão do evento e os dados da etapa. `criar` exige `--nome`, `--acesso`, `--encarnacao` e `--revisao`. O `--id` é opcional na criação. Sem ele, o [ID sai do nome](../../aplicacao/vinculos-cadastro.md#identificador-derivado-do-nome) e a colisão dentro do evento retorna `id_duplicado`. Com ID explícito, a colisão retorna `etapa_ja_existe`. `renomear` não recebe `--acesso`, e `excluir` também não recebe `--nome`. Essas operações exigem o operador local configurado, que pode administrar etapas desde a criação do evento, inclusive com a escala vazia. Se `--evento` indicar um ID ausente, a CLI retorna `evento_nao_encontrado`. A lista sai por ID, para consulta. A ordenação de aplicação tem contrato próprio.

Criação, renomeação e exclusão comparam a encarnação e o contador do evento em uma transação. Uma alteração efetiva incrementa o contador. Revisão vencida, etapa de outro evento ou erro de persistência impedem a alteração. Excluir exige etapa sem vínculo ou uso. Com perfis ou configurações, a recusa é `etapa_com_vinculos`, com as quantidades em `perfis` e `configuracoes`, sem gravar. A exclusão de um evento com etapas é recusada até que as etapas sejam removidas de forma explícita.

O [adapter JSON](../../aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json) guarda as etapas no evento e avança sua revisão na mesma escrita. Após reabrir, o cadastro da etapa e a revisão refletem a última gravação confirmada. A persistência experimental SQLite guarda o cadastro no schema v4 e o acesso e a etapa atual em tabelas do v6, e migra na primeira escrita válida que precise delas.

## Etapa inicial e acesso

**Decisão de 23/12/2026 (usuário):** todo evento começa na etapa de passagem de som, que permite o envio de comandos. As outras etapas podem ter acesso mais restrito. Esta regra substitui a anterior, em que a etapa nunca mudava o acesso. Implementada em simulação (entrega EVENTO-ETAPA-ATUAL).

- O evento nasce com a etapa `passagem-de-som`, de nome "Passagem de som". Ela faz parte de todo evento e **não é gravada enquanto não tiver nada próprio** ([perfis por etapa](#perfil-por-etapa) ou [configurações da mesa](#configurações-da-mesa-na-etapa)): aparece na lista e evento gravado antes vale como em passagem de som, sem reescrita do arquivo. Retirado o último item próprio, deixa de ser gravada, e ela nunca impede excluir o evento. É sempre `liberado`, não é criada de novo (`etapa_ja_existe` com ID explícito, `id_duplicado` com ID derivado), renomeada nem excluída (`etapa_inicial_fixa`) e não aceita restrição (`passagem_sempre_liberada`).
- Cada etapa declara o acesso `liberado` ou `restrito`, informado ao criar, sem padrão presumido. Etapa gravada antes, sem acesso, vale como `restrito` até `definir-acesso`.
- A etapa atual é a do evento atual. Quando um evento passa a ser o atual, começa em passagem de som; as demais só por pedido explícito. Selecionar de novo o evento atual, ou a ocorrência dele assumir a seleção manual, não muda a etapa. Depois de o evento deixar de ser o atual (seleção de outro, encerramento, fim de ocorrência ou inatividade), a troca anterior não volta, mesmo sem pedido nesse intervalo.
- A etapa não concede: ela diz qual perfil vale, e o que o perfil pode continua só na ACL do evento. O acesso efetivo exige a concessão da ACL para um [papel efetivo na etapa atual](#perfil-por-etapa). As concessões não são reescritas, e voltar de etapa devolve o alcance anterior.
- **Mudança de 24/12/2026:** a regra anterior era "a etapa restringe, mas não concede". Com o perfil indicado por etapa, uma etapa pode indicar um perfil **mais amplo** que o papel de base; o alcance continua limitado pelas concessões desse perfil.
- O que cada pessoa pode numa etapa restrita vem do perfil indicado nela (direção dada pelo usuário; o conteúdo dos perfis iniciais de cantor segue na PU-49). Sem perfil indicado, só o operador de mesa (participante com o papel `administrador`) tem efeito pela voz em etapa restrita. Isso alcança os comandos de mesa e, por ser a opção mais restritiva, também a gestão por voz, inclusive trocar de etapa.
- Quem opera pela CLI ou pela TUI local age como administrador e não é limitado pela etapa.
- Sem evento atual vale o [evento padrão](../acesso/gestao-acesso.md), que não tem etapa.
- A etapa atual é reavaliada antes de cada efeito, junto com a ACL, no [acesso pelo evento atual](../../aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md). Se a etapa não puder ser lida, o pedido é recusado, inclusive o do operador.
- Recusa causada pela etapa tem o motivo `etapa_restrita` e uma explicação em linguagem simples.
- O `efeito` devolvido pelas consultas só diz que apenas o operador de mesa comanda quando a etapa restrita não tem perfil indicado; com perfil, diz que comandam o operador e quem tem perfil indicado.

### Perfil por etapa

**Pedido do usuário (24/12/2026):** ter, por exemplo, um perfil de cantor para a passagem de som e um perfil só de cantor, mais restrito, para o restante.

- A etapa pode ter `perfis`: lista de `{ papel, perfil }`, ambos IDs de papéis cadastrados. Lê-se "quem está no evento como `papel` vale como `perfil` nesta etapa". Há no máximo um por papel.
- Papéis efetivos na etapa atual: com troca definida, o perfil; sem troca, em etapa liberada, o próprio papel; sem troca, em etapa restrita, nada, salvo o operador de mesa, que mantém os seus. A participação e as concessões não mudam.
- A passagem de som aceita `perfis`.
- Recusas, todas sem gravar: `privilegio_protegido` (`administrador` como papel trocado ou como perfil), `papel_nao_encontrado`, `perfil_igual_ao_papel`, `perfil_nao_encontrado` ao remover o que não existe. `evento_etapa_definir_perfil` substitui o perfil anterior do papel na mesma gravação, com a revisão conferida. Responde `alterada` com o novo perfil e avança a revisão uma vez. Repetir a indicação responde `inalterada` sem gravar.
- `papel_excluir` recusa o uso como papel ou perfil com `{ estado: "recusado", motivo: "papel_em_uso_na_etapa", etapas: [{ evento, etapa }] }`. A lista traz os IDs do evento e da etapa uma vez por etapa, sem gravar.
- Os papéis efetivos são lidos a cada efeito, junto com a etapa. Falha de leitura recusa.
- O SQLite experimental não grava perfis por etapa: as duas operações respondem `armazenamento_sem_suporte`.

`evento_etapa_consultar` mantém os IDs em `etapa.perfis` e `etapa.configuracoes` para gravação. Na raiz, devolve sempre `perfis: [{ papel: link, perfil: link }]` e `configuracoes: [{ posicao, mesa: link, tipo, show, nome }]`, vazias quando ausentes. As configurações seguem a ordem das posições. Cada `link` é `{ id, rotulo, ativo }` como nas [fichas](../../aplicacao/vinculos-cadastro.md#consultas-de-ficha).

`evento etapa consultar` devolve também `pessoas`: `{ pessoa: link, nome, papeis: [link], perfis: [link], alcance }` para cada pessoa da escala, com os papéis da participação, os que valem nesta etapa e o resumo do que alcança pela voz. `alcance` é lista de dados, sem texto pronto: `{ operadorDeMesa: true }` para o operador de mesa; para os demais, um item por alvo sem o canal (por exemplo `{ mesa, saida: "aux-3", permissoes: ["nivel_envio_mesa"], canais: 24 }` ou `{ cadastro: "evento", permissoes: [...] }`), só com o que a voz alcança. Sem concessão ou com a pessoa inativa, a lista é vazia.

### Configurações da mesa na etapa

- A etapa pode ter `configuracoes`: `{ posicao, mesa, tipo, show, nome }`, na ordem das posições (PU-08), que são inteiras, positivas e únicas na etapa. `tipo` é `cue` ou `snapshot`; `mesa` é o ID de uma mesa cadastrada e ativa; `show` e `nome` são os nomes na mesa. A lista pode ser vazia.
- Vincular é cadastro: não carrega nada e não comprova que o show ou o item existem na mesa.
- Recusas sem gravar: `mesa_nao_encontrada_ou_inativa`, `posicao_ocupada` (outra configuração na posição; desvincule antes), `configuracao_nao_encontrada` ao desvincular. Repetir o mesmo vínculo responde `inalterada`.
- A passagem de som aceita `configuracoes`.
- **Limite:** preset fica fora. O fork não tem método de carregar um preset identificado ([soundcraft-ui.md](../../integracoes/adapters/soundcraft-ui.md), UI-V049).
- O que cada tipo recupera está em [configuração salva](../mesa/configuracao-salva.md#o-que-a-ui24r-recupera-em-cue-e-snapshot).
- **Consequência:** durante a etapa, cada pessoa ajusta o que o perfil dela permite, sem precisar de cue. O ajuste vale até o próximo carregamento que cubra aquele parâmetro: a cue da etapa seguinte sobrescreve inclusive os volumes de retorno. O sistema não reaplica ajustes sozinho (PU-63).
- O SQLite experimental não grava configurações por etapa: as duas operações respondem `armazenamento_sem_suporte`.
- **Carregamento na troca (somente simulação em loopback):** trocar para uma etapa com configurações as carrega na ordem das posições, pela mesma porta e permissão de `carregar_cue_mesa` e `carregar_snapshot_mesa`, pelo caso de uso [trocar etapa com configurações](../../aplicacao/casos/eventos/trocar-etapa-com-configuracoes.md). Segue a PU-08: tenta os demais após uma falha, preserva o que entrou e mantém a última etapa confirmada se algum item ficar sem confirmação. Nunca há reenvio. Etapa sem configurações, ou que já é a atual, não usa a mesa. Na gravação, a lista do destino deve coincidir com a lida, inclusive se vazia. Mudança na lista gera `conflito_revisao` e mantém a etapa anterior. Mudança só na escala não impede a troca.
- Quem troca precisa também da permissão de carregar; sem ela, `negado` antes de qualquer envio.
- **Por voz** (`retorno testar-voz --cadastro true` e residente com `--cadastro true`): a mesma troca, na mesa cadastrada em cada configuração, pela conexão de rede cadastrada dela. O ator é a pessoa da entrada de áudio; a permissão vem da ACL do evento, e quem participa como operador de mesa alcança cada mesa cadastrada inteira pelo perfil em memória. A conexão só é aberta quando a etapa carrega configurações; o residente reusa a que já tiver com o mesmo endereço, e todas fecham ao fim do teste ou do residente.
- Desfechos por voz de uma `nao_confirmada`: se alguma tentativa foi observada ou ficou indeterminada, a ação é `falha` com `troca_nao_confirmada` (parte pode ter sido aplicada), a etapa anterior vale, nada é reenviado e as ações seguintes do pedido não rodam. Se todas falharam sem efeito, é `recusado` com o motivo da primeira, como `mesa_fora_da_simulacao`.
- Carregar a etapa descarta o último ajuste guardado para o "desfaz" de quem trocou, também entre o cadastro e o pedido de som no residente. O dos demais segue a conferência de revisão do [executor](../../aplicacao/executor-operacoes.md#o-que-encerra-o-desfazer).
- A [TUI](../../interfaces/tui/especificacao.md#tui-04-equipes-e-eventos) mostra a etapa confirmada e o resultado de cada tentativa em `nao_confirmada`.

### Operações

As três interfaces usam as operações do catálogo comum. A voz tem somente `evento_etapa_trocar`; o acesso de uma etapa não muda por voz.

| Operação | CLI | Resultado |
| --- | --- | --- |
| `evento_etapa_atual` | `evento etapa atual [--evento ID]` | etapa atual, acesso e efeito |
| `evento_etapa_trocar` | `evento etapa trocar --id ETAPA [--evento ID]` | `etapa_trocada` ou `inalterada`; com [configurações](#configurações-da-mesa-na-etapa), também `nao_confirmada` |
| `evento_etapa_definir_acesso` | `evento etapa definir-acesso --evento ID --id ETAPA --acesso liberado\|restrito --encarnacao N --revisao N` | `alterada` ou `inalterada` |
| `evento_etapa_definir_perfil` | `evento etapa definir-perfil --evento ID --id ETAPA --papel ID --perfil ID --encarnacao N --revisao N` | `alterada` ou `inalterada` |
| `evento_etapa_remover_perfil` | `evento etapa remover-perfil --evento ID --id ETAPA --papel ID --encarnacao N --revisao N` | `alterada` |
| `evento_etapa_vincular_configuracao` | `evento etapa vincular-configuracao --evento ID --id ETAPA --posicao N --mesa ID --tipo cue\|snapshot --show NOME --nome NOME --encarnacao N --revisao N` | `alterada` ou `inalterada` |
| `evento_etapa_desvincular_configuracao` | `evento etapa desvincular-configuracao --evento ID --id ETAPA --posicao N --encarnacao N --revisao N` | `alterada` |

`--evento` em `atual` e `trocar` é o evento que se espera ser o atual: outro resulta em `evento_nao_e_o_atual`, e sem evento atual, em `sem_evento_atual`. A etapa atual não pode ser excluída (`etapa_atual_em_uso`). Trocar a etapa atual não muda a revisão do evento; definir o acesso muda. `listar` devolve `etapaAtual` no evento atual.

## Troca de etapa em simulação

Conforme PU-08, cada vínculo tem uma posição positiva e única dentro da etapa. A sequência usa a menor posição primeiro. A troca tenta as configurações seguintes quando uma aplicação falha ou fica sem confirmação. Efeitos observados são preservados. Se qualquer resultado ficar sem confirmação, a etapa confirmada permanece a anterior. Uma etapa sem vínculos ou com todos os vínculos observados é confirmada em simulação.

Use `evento etapa simular-troca --evento ID --id DESTINO --arquivo CENARIO`. Use `--anterior ID` para representar a última etapa confirmada quando existir. As duas etapas devem pertencer ao mesmo evento. O comando valida o operador administrador e usa a revisão observada no cadastro. O cenário JSON tem formato `soundcraft.simulacao_troca_etapa.v1` e campo `configuracoes`, que pode ser uma lista vazia. Cada item exige `posicao` (inteiro positivo), `mesa` (ID textual fictício), `tipo` (`cue` ou `snapshot`), `referencia` (ID textual fictício) e `resultado` (`observado`, `falhou` ou `indeterminado`). Posição repetida ou item inválido recusa o cenário antes de tentar qualquer aplicação.

A saída contém `tentativas` na ordem executada, `etapaConfirmada` e `efeitosObservados`. A alteração confirmada sai com `estado: simulada`. Qualquer falha ou resultado indeterminado publica `estado: nao_confirmada` com a etapa anterior e código de saída 1. O simulador mantém o resultado apenas durante a invocação. Os vínculos do cenário e a etapa simulada ficam fora do banco e nenhum comando é enviado à mesa.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.etapa_evento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/eventos/etapa.md",
  "campos": [
    {
      "nome": "id",
      "tipo": "texto",
      "restricoes": "Obrigatório no cadastro inicial. Estável e único por evento."
    },
    {
      "nome": "evento",
      "tipo": "referencia a modelo.evento",
      "restricoes": "Obrigatório no cadastro inicial. Identificador de evento existente. O evento mantém seu próprio ciclo de vida."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "Obrigatório no cadastro inicial. Texto não vazio; pode ser alterado com revisão."
    },
    {
      "nome": "acesso",
      "tipo": "enum",
      "restricoes": "Persistido. liberado ou restrito. A passagem de som é liberado. Obrigatório ao criar as demais. Em etapa restrita, papel sem perfil indicado não vale, salvo o operador de mesa. Não concede."
    },
    {
      "nome": "perfis",
      "tipo": "colecao de pares de referencias a modelo.papel",
      "restricoes": "Persistido no JSON. { papel, perfil }: quem está no evento como papel vale como perfil nesta etapa. No máximo um por papel, papel e perfil diferentes, nenhum administrador. Pode estar vazia. Não concede."
    },
    {
      "nome": "participantes",
      "tipo": "colecao de referencias a modelo.participante_evento",
      "restricoes": "proposta de participantes por etapa; cardinalidade, efeito e presenca pendentes; Classificação: persistido (proposto), associação configurada; não altera os participantes referenciados."
    },
    {
      "nome": "configuracoesMesa",
      "tipo": "colecao de referencias a modelo.configuracao_salva_mesa",
      "restricoes": "referencias configuradas para aplicacao ao ativar explicitamente a etapa; cue ou snapshot conforme suporte da mesa; colecao pode estar vazia; a posição explícita e a política de falha foram definidas na PU-08; cardinalidade da integração real em aberto; Classificação: vínculo persistido proposto; nao inclui conteudo da configuracao."
    }
  ],
  "referencias_entidades": [
    "modelo.evento",
    "modelo.participante_evento",
    "modelo.configuracao_salva_mesa"
  ],
  "operacoes": [
    {
      "nome": "participanteEstaAssociado",
      "estado": "proposto_incompleto",
      "entrada": "referência de participante",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Predicado sobre a associação registrada na etapa; não adiciona participante, não infere presença, acesso ou aplicação de configuração da mesa. A identidade do participante e a relação de participantes por etapa ainda precisam ser definidas."
    }
  ],
  "limitacoes": "O JSON persiste acesso, perfis e configurações no evento. Participantes por etapa e aplicação na mesa real continuam pendentes. As alterações de ACL passam por suas próprias operações autorizadas."
}
```

## Persistência e ciclo de vida dos campos

O JSON grava os dados da etapa e seus vínculos sob a revisão do evento. A persistência de participantes por etapa continua em proposta.

## Campos

| Campo | Tipo | Regra |
| --- | --- | --- |
| `evento` | referencia a modelo.evento | ID obrigatório de evento existente |
| `id` | texto | ID estável e único dentro do evento |
| `nome` | texto | Nome obrigatório, alterável com revisão |
| `acesso` | enum | `liberado` ou `restrito`, pela [decisão de 23/12/2026](#etapa-inicial-e-acesso) |
| `perfis` | lista de `{ papel, perfil }` | [perfil por etapa](#perfil-por-etapa); pode estar vazia |
| `configuracoes` | lista de `{ posicao, mesa, tipo, show, nome }` | [configurações da mesa](#configurações-da-mesa-na-etapa); pode estar vazia |
| `participantes` | colecao de referencias a modelo.participante_evento | proposta de participantes por etapa; cardinalidade, efeito e presenca pendentes |
| `configuracoesMesa` | colecao de referencias a modelo.configuracao_salva_mesa | configurações vinculadas para aplicação na troca explícita, com a posição e o comportamento de falha aprovados na PU-08 |

## Regras e pendências

A troca de etapa é solicitada explicitamente por pessoa autorizada e aciona a aplicação das configurações vinculadas, como cue ou snapshot quando a mesa e o adapter oferecerem suporte. A etapa pode não ter configuração vinculada; não escolher configuração por suposição. Não há confirmação posterior. A troca não reescreve concessões; o [acesso da etapa](#etapa-inicial-e-acesso) e os [perfis](#perfil-por-etapa) dizem quais delas valem. A política de ordenação, falha e confirmação está definida na seção de simulação. A integração com configurações reais depende de capacidade e efeito observado no adapter. Ordenação de etapas e equipamentos por etapa também seguem pendentes.

A modelagem de participantes e transições continua em proposta. Ausência de informação não comprova estado, permissão ou ligação.

## Métodos de domínio propostos

`participanteEstaAssociado` é um predicado sobre a relação da etapa, não uma operação de inclusão. Permanece `proposto_incompleto`: identidade, representação da relação, semântica do resultado desconhecido, erros e assinatura executável não foram definidos. Não decide presença, autorização, transição de etapa ou aplicação de configuração da mesa. Não há implementação ou exposição decorrente deste registro.
