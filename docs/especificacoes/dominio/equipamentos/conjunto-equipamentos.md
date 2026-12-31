---
nome: "Conjunto de equipamentos"
resumo: "Equipamentos usados juntos, como um microfone e seu retorno ou as peças de uma bateria, para sugerir o que falta sem gravar sozinho."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["equipamento.md", "../eventos/uso-equipamento-evento.md", "../instalacao/vinculo-retorno.md", "../../aplicacao/identificacao-cadastro.md"]
---
## Situação atual

- Entregas: CADASTRO-APELIDOS-CONJUNTOS

# Conjunto de equipamentos

Contrato a implementar. Diz quais equipamentos costumam ser usados juntos, como "Microfone verde" e "Retorno verde", ou os microfones da bateria e o retorno do baterista. É cadastro: não descreve cabos, não envia nada à mesa, não concede acesso e não registra uso.

## Regras

- Um conjunto é `{ id, nome, itens, revisao }`. Cada item é `{ equipamento, funcao }`, com `funcao` igual a `fonte` (microfone ou instrumento) ou `retorno` (fone ou caixa).
- O nome tem de 1 a 40 caracteres e segue a unicidade dos [apelidos](../../aplicacao/identificacao-cadastro.md#apelidos) no grupo dos equipamentos. Nome igual ao de um equipamento ou de outro conjunto é `nome_em_uso`; igual a um apelido, `apelido_em_uso`. Cadastrar ou renomear equipamento com o nome de um conjunto também é `nome_em_uso`.
- `itens` tem de 0 a 24 equipamentos, sem repetição, e no máximo um `retorno`. O conjunto pode nascer vazio; sem fonte ou sem retorno, não sugere retorno.
- Um equipamento é `fonte` em no máximo um conjunto, para que a sugestão seja única. O mesmo retorno pode estar em vários.
- `fonte` precisa de porta com função de áudio `saida` ou `ambas`; `retorno`, de `entrada` ou `ambas`. Porta sem função informada é aceita, como no [vínculo de retorno](../instalacao/vinculo-retorno.md#regras). A mesa não pode ser item.
- Só equipamento ativo entra. Inativado depois, conserva o lugar e deixa de ser sugerido.
- Alterar ou excluir o conjunto não muda usos já registrados em eventos.

## Operações

| Operação | CLI | Resultado |
| --- | --- | --- |
| `conjunto_criar` | `conjunto criar --nome NOME [--id ID]` | `conjunto_criado` |
| `conjunto_consultar` | `conjunto consultar --id ID` | `lido`, com itens e revisão |
| `conjunto_listar` | `conjunto listar` | `lido` |
| `conjunto_renomear` | `conjunto renomear --id ID --nome NOME --revisao N` | `conjunto_salvo` ou `inalterado` |
| `conjunto_adicionar_item` | `conjunto adicionar-item --id ID --equipamento ID --funcao fonte\|retorno --revisao N` | `conjunto_salvo` ou `inalterado` |
| `conjunto_remover_item` | `conjunto remover-item --id ID --equipamento ID --revisao N` | `conjunto_salvo` |
| `conjunto_excluir` | `conjunto excluir --id ID --revisao N` | `conjunto_excluido` |

O ID segue a [derivação do nome](../../aplicacao/vinculos-cadastro.md#identificador-derivado-do-nome). A revisão começa em 0 e aumenta a cada alteração efetiva. CLI e terminal oferecem as operações, com permissão `gestao_<id>` no escopo do cadastro `conjunto`. Por voz, criar e editar ficam fora deste recorte.

Recusas sem gravar: `conjunto_nao_encontrado`, `conflito_revisao`, `equipamento_invalido`, `equipamento_inativo`, `equipamento_em_conjunto` (já é fonte em outro), `retorno_ja_definido`, `item_nao_encontrado`, `limite_itens`, além das de nome. Adicionar o mesmo item com outra função é `alteracao_invalida`: remova antes.

## Sugestão do retorno

**Decisão do usuário em 30/12/2026 (PU-66): perguntar sempre.** O retorno do conjunto nunca é incluído sem uma resposta afirmativa.

`sugerirRetorno({ equipamento, pessoa, citados, usos, conjuntos })` é uma regra pura. Devolve o retorno a perguntar ou nenhum, sem gravar. Não há sugestão quando:

- o equipamento não é `fonte` de um conjunto com retorno ativo;
- o pedido já cita algum retorno para a mesma pessoa;
- a pessoa já usa um retorno no evento;
- outra pessoa já usa aquele retorno no evento.

| Interface | Ao registrar o uso de uma fonte |
| --- | --- |
| Terminal | Depois de gravar o uso, pergunta se o retorno também será usado. Só a resposta afirmativa grava um segundo uso, pela mesma operação e com a mesma pessoa. |
| CLI | Grava só o uso pedido e devolve `sugestao: { equipamento, conjunto }`. Não pergunta nem grava o retorno. |
| Voz | Grava só o uso pedido. A resposta diz que o retorno faz par e não foi incluído. A pergunta por voz, individual ou reunida com as demais pendências, pertence à entrega VOZ-COMANDO-LONGO. |

Sem resposta, com recusa ou com falha na pergunta, o uso da fonte permanece e nada mais é gravado. A resposta afirmativa confere de novo a permissão, o evento e o uso do retorno antes de gravar. A sugestão só identifica o retorno a quem pode ler nome de equipamento e conjunto; sem isso, é omitida.

Dizer o nome do conjunto ("estou na bateria") cita todos os itens, inclusive o retorno, e por isso não gera a pergunta do par. Usar o conjunto inteiro em um pedido também fica para VOZ-COMANDO-LONGO.

## Persistência

Coleção `conjuntos` no banco JSON, ao lado dos demais cadastros. Banco sem a coleção equivale a nenhum conjunto, sem migração. Referência a equipamento inexistente é ignorada na sugestão e aparece na consulta como não encontrada. O SQLite experimental responde `armazenamento_sem_suporte`.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.conjunto_equipamentos",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/equipamentos/conjunto-equipamentos.md",
  "campos": [
    { "nome": "id", "tipo": "texto", "restricoes": "Obrigatório, único e estável. Persistido." },
    { "nome": "nome", "tipo": "texto", "restricoes": "Obrigatório; 1 a 40 caracteres; único entre nomes de equipamentos e conjuntos e seus apelidos. Persistido." },
    { "nome": "itens", "tipo": "colecao de objetos", "restricoes": "0 a 24 itens com equipamento, referência a modelo.equipamento sem repetição, e funcao, fonte ou retorno; no máximo um retorno. Persistida." },
    { "nome": "revisao", "tipo": "inteiro", "restricoes": "Obrigatória; começa em 0 e aumenta a cada alteração efetiva. Persistida." }
  ],
  "referencias_entidades": ["modelo.equipamento"],
  "operacoes": [
    {
      "nome": "sugerirRetorno",
      "estado": "proposto",
      "entrada": "equipamento usado, pessoa, retornos citados no pedido, usos do evento e conjuntos",
      "saida": "retorno a perguntar ou nenhum",
      "regras": "Regra pura; não grava, não escolhe pela pessoa e não concede acesso."
    }
  ],
  "limitacoes": ["Não comprova ligação física nem o AUX que alimenta o retorno."]
}
```

## Critérios de aceite

- `CONJUNTO-REGRAS`: cada recusa ocorre sem gravar; revisão vencida não altera; retorno compartilhado é aceito e fonte em dois conjuntos, não.
- `CONJUNTO-SUGESTAO`: cada condição da lista impede a sugestão; fora delas, o retorno do conjunto é sugerido.
- `CONJUNTO-PERGUNTA`: no terminal, só a resposta afirmativa grava o segundo uso; recusa, cancelamento, permissão retirada e retorno ocupado durante a pergunta não gravam. CLI e voz gravam somente o uso pedido.
- `CONJUNTO-SEM-EFEITO`: criar, alterar ou excluir conjunto não muda usos, vínculos, acessos nem a mesa.
