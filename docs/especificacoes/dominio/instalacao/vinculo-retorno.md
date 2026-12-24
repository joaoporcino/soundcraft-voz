---
nome: "Vínculo de retorno"
resumo: "Ligação de um fone, transmissor ou caixa de retorno com o AUX da mesa que o alimenta."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["vinculo-entrada.md", "../acesso/gestao-acesso.md", "../eventos/uso-equipamento-evento.md"]
---
## Situação atual

- Entregas: ACL-UNICA

# Vínculo de retorno

Diz qual AUX da mesa chega a um equipamento de retorno. É o par do [vínculo de entrada](vinculo-entrada.md), que diz qual canal recebe um microfone. Com os dois e o [uso no evento](../eventos/uso-equipamento-evento.md), o sistema sabe o canal e o retorno de cada pessoa, e a [ACL](../acesso/gestao-acesso.md#alcance) resolve `proprio_retorno`.

## Regras

- Um vínculo é `{ equipamento, auxiliares }`. `auxiliares` tem um AUX, ou dois no retorno estéreo, de 1 a 10, sem repetição, em ordem crescente. A mesa é a do cadastro da instalação.
- Há no máximo um vínculo por equipamento. Definir de novo substitui os auxiliares.
- O equipamento precisa existir, estar ativo e receber áudio: tem ao menos uma porta com função de áudio `entrada` ou `ambas`, ou sem função cadastrada. Senão, `equipamento_invalido`.
- O mesmo AUX pode alimentar mais de um equipamento, como dois fones em um amplificador. As pessoas que os usam alcançam o mesmo retorno.
- Vincular é cadastro: nada é enviado à mesa e o sinal não é comprovado.
- Equipamento não é excluído, só inativado (PU-22). Inativo, conserva o vínculo, que deixa de valer para o alcance da pessoa.

## Operações

Revisão e recusas como no vínculo de entrada, com a mesma `revisaoVinculos`.

| Operação | CLI | Resultado |
| --- | --- | --- |
| `vinculo_retorno_consultar` | `instalacao retorno consultar --mesa ID` | `consultado`, com os vínculos e a revisão |
| `vinculo_retorno_definir` | `instalacao retorno definir --mesa ID --equipamento ID --auxiliar N [--auxiliar-direito N] --revisao N` | `vinculo_salvo` ou `inalterado` |
| `vinculo_retorno_remover` | `instalacao retorno remover --mesa ID --equipamento ID --revisao N` | `vinculo_removido` |

As três interfaces as oferecem. Por voz, o AUX é dito como "o fone verde está no auxiliar três".

## Alvos da pessoa

`alvosDaPessoa(evento, pessoa)` devolve `{ canais: [{ mesa, canal }], saidas: [{ mesa, saida }] }` a partir dos usos individuais da pessoa no evento, dos vínculos de entrada e dos de retorno. Só lê. Equipamento inativo, vínculo ausente e canal divergente do patch não entram no resultado.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.vinculo_retorno",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/instalacao/vinculo-retorno.md",
  "campos": [
    { "nome": "equipamento", "tipo": "referencia a modelo.equipamento", "restricoes": "Obrigatório e único na coleção. Persistido." },
    { "nome": "auxiliares", "tipo": "colecao de inteiros", "restricoes": "Obrigatória. Um ou dois valores distintos de 1 a 10. Persistida." }
  ],
  "referencias_entidades": ["modelo.equipamento"],
  "operacoes": "nao definidas",
  "limitacoes": "Não deriva o AUX das conexões entre portas nem do patch de saída da mesa. Não comprova sinal."
}
```
