---
nome: "Etapa do evento"
resumo: "Contrato proposto de etapa do evento."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["evento.md", "../mesa/configuracao-salva.md", "../acesso/gestao-acesso.md"]
---
## Situação atual

- Entregas: CADASTRO-EVENTOS, PERSIST-EVENTOS, EVENTO-ETAPA-ATUAL

# Etapa do evento

Etapa identificável de um evento, como passagem de som, coral ou banda convidada. O nome foi aprovado pelo usuário.

## Cadastro local da etapa

O cadastro inicial aprovado na PU-24 registra `id`, `evento` e `nome`. O ID é estável e único dentro do evento. O evento deve existir. ID e nome são textos não vazios. O nome pode ser alterado. As associações e os campos de ativação do modelo futuro abaixo seguem seus próprios contratos.

Na fachada da CLI, `evento etapa listar --evento ID` e `evento etapa consultar --evento ID --id ETAPA` informam a revisão do evento e os dados da etapa. `criar` e `renomear` exigem `--id`, `--nome`, `--encarnacao` e `--revisao`. `excluir` recebe os mesmos parâmetros sem `--nome`. Essas operações exigem o operador local configurado, que pode administrar etapas desde a criação do evento, inclusive com a escala vazia. Se `--evento` indicar um ID ausente, a CLI retorna `evento_nao_encontrado`. A lista sai por ID, para consulta. A ordenação de aplicação tem contrato próprio.

Criação, renomeação e exclusão comparam a encarnação e o contador do evento em uma transação. Uma alteração efetiva incrementa o contador. Revisão vencida, etapa de outro evento ou erro de persistência impedem a alteração. Excluir exige etapa sem vínculo ou uso. No cadastro inicial, toda etapa persistida contém apenas metadados e não tem referências nem marca de uso. A exclusão de um evento com etapas é recusada até que as etapas sejam removidas de forma explícita.

O [adapter JSON](../../aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json) guarda as etapas no evento e avança sua revisão na mesma escrita. Após reabrir, o cadastro da etapa e a revisão refletem a última gravação confirmada. A persistência experimental SQLite usa o schema v4 e migra v2 ou v3 na primeira escrita válida de etapa.

## Etapa inicial e acesso

**Decisão de 23/12/2026 (usuário):** todo evento começa na etapa de passagem de som, que permite o envio de comandos. As outras etapas podem ter acesso mais restrito. Esta regra substitui a anterior, em que a etapa nunca mudava o acesso. Ainda não está implementada (entrega EVENTO-ETAPA-ATUAL).

- O evento nasce com a etapa `passagem-de-som`, de nome "Passagem de som". Um evento sem etapa cadastrada vale como em passagem de som.
- Quando o evento passa a ser o atual, a etapa atual é a passagem de som. As demais só começam por pedido explícito de quem tem a permissão de trocar etapa.
- Cada etapa declara o acesso `liberado` ou `restrito`. A passagem de som é sempre `liberado`. Nas outras, o valor é informado ao criar a etapa, sem padrão presumido.
- A etapa restringe, mas não concede. O acesso efetivo exige a concessão da ACL e a permissão da etapa atual. As concessões não são reescritas, e voltar a uma etapa liberada devolve o alcance anterior.
- O que uma etapa restrita ainda permite está em aberto na PU-49. Até a decisão, só o operador de mesa (papel `administrador`) envia comandos em etapa restrita.
- Quem opera pela CLI ou pela TUI local age como administrador e não é limitado pela etapa.
- Sem evento atual vale o [evento padrão](../acesso/gestao-acesso.md), que não tem etapa.
- A etapa atual é reavaliada antes de cada efeito, junto com a ACL. Se a etapa não puder ser lida, o pedido é recusado.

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
      "restricoes": "Proposto, não implementado. liberado ou restrito. A passagem de som é liberado. Obrigatório ao criar as demais. Restringe o alcance das concessões e nunca concede. O alcance de restrito depende da PU-49."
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
  "limitacoes": "O cadastro inicial persiste ID, evento e nome. Transições, autorização para troca e associações continuam pendentes. As alterações de ACL passam por suas próprias operações autorizadas; o acesso da etapa apenas as limita."
}
```

## Persistência e ciclo de vida dos campos

A persistência proposta abrange os dados da etapa e suas associações, não os objetos referenciados nem efeitos sobre a mesa. A recuperação de vínculos após reinício é requisito proposto; transação, tratamento de referências ausentes e relação entre etapa ativa e “último evento” ainda precisam de decisão. Nenhuma associação implica ativação ou aplicação de configuração. No cadastro inicial, somente ID, evento e nome são persistidos.

## Campos

| Campo | Tipo | Regra |
| --- | --- | --- |
| `evento` | referencia a modelo.evento | ID obrigatório de evento existente |
| `id` | texto | ID estável e único dentro do evento |
| `nome` | texto | Nome obrigatório, alterável com revisão |
| `acesso` | enum | `liberado` ou `restrito`; proposto pela [decisão de 23/12/2026](#etapa-inicial-e-acesso) |
| `participantes` | colecao de referencias a modelo.participante_evento | proposta de participantes por etapa; cardinalidade, efeito e presenca pendentes |
| `configuracoesMesa` | colecao de referencias a modelo.configuracao_salva_mesa | configurações vinculadas para aplicação na troca explícita, com a posição e o comportamento de falha aprovados na PU-08 |

## Regras e pendências

A troca de etapa é solicitada explicitamente por pessoa autorizada e aciona a aplicação das configurações vinculadas, como cue ou snapshot quando a mesa e o adapter oferecerem suporte. A etapa pode não ter configuração vinculada; não escolher configuração por suposição. Não há confirmação posterior. A troca não reescreve concessões, mas o [acesso da etapa](#etapa-inicial-e-acesso) limita o que elas alcançam. A política de ordenação, falha e confirmação está definida na seção de simulação. A integração com configurações reais depende de capacidade e efeito observado no adapter. Ordenação de etapas e equipamentos por etapa também seguem pendentes.

A modelagem de participantes, configurações e transições continua em proposta. Ausência de informação não comprova estado, permissão ou ligação.

## Métodos de domínio propostos

`participanteEstaAssociado` é um predicado sobre a relação da etapa, não uma operação de inclusão. Permanece `proposto_incompleto`: identidade, representação da relação, semântica do resultado desconhecido, erros e assinatura executável não foram definidos. Não decide presença, autorização, transição de etapa ou aplicação de configuração da mesa. Não há implementação ou exposição decorrente deste registro.
