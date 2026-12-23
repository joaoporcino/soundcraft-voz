---
nome: "Mute da contribuição de canal"
resumo: "Operação de mute de um canal nas mixagens selecionadas, com efeito e autorização por destino."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../casos-uso-mesa-detalhados.md", "../executor-operacoes.md", "../../dominio/mesa/envio.md", "../../interfaces/cli/especificacao.md"]
---

## Situação atual

- Entregas: MESA-MUTE-CONTRIBUICOES

# Mute da contribuição de canal

## MESA-07 — Silenciar ou reativar a contribuição nas mixagens selecionadas

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-07, recorte de mute por contribuição. A entrega no estado do projeto registra o nível comprovado. |
| Objetivo e atores | Operador autorizado silencia ou reativa a contribuição de um canal em uma ou mais mixagens selecionadas. |
| Fonte e domínio | [Envio](../../dominio/mesa/envio.md), intenção de mute. A saída é a mixagem lógica. O adapter mapeia o controle e informa a capacidade e o escopo observados. |
| Entrada | Pedido tipado descrito abaixo. A composição de M2 recebe a referência da mesa explicitamente. |
| Pré-condições | Contexto confiável do operador, escopo observado e capacidade conhecida. Principal é a saída identificada por `principal`. Cada AUX tem seu próprio identificador. |
| Fluxo | Validar a lista inteira antes de ler a mesa. Para cada saída na ordem do pedido, o executor autoriza a leitura. O caso simples observa capacidade e revisão e usa o domínio para preparar a intenção. O executor revalida o acesso e chama a etapa de aplicação pela porta. |
| Autorização | O executor verifica antes da leitura e revalida antes de cada escrita. Usa a concessão de canal para `principal` e a concessão de envio com o par exato para os demais destinos. As entradas de compatibilidade usam essas mesmas concessões, e `mesa envio mute` [recusa a principal](../executor-operacoes.md#master-fora-das-operações-de-envio). |
| Resultado e falhas | O lote responde com `estado` e `resultados` na ordem, com `saida` e o resultado de cada destino alcançado. O estado do lote é o da primeira recusa, falha ou resultado incerto, ou `aplicado_simulado` quando todos concluem na composição de M2. Entrada inválida retorna lista vazia. |
| Concorrência e efeitos | Cada efeito usa a revisão do destino observado. O lote para na primeira recusa, falha, cancelamento ou resultado incerto e conserva efeitos anteriores. |
| Critérios de validação | Aplicar e reverter mute em principal e AUX pela fachada. Recusar lista vazia ou repetida antes da leitura. Verificar concessões independentes, revogação durante o lote, falha incerta e ausência de efeito em destinos não solicitados. |
| Pendências | Validar o alcance por destino no adapter físico, inclusive quando a mesa propaga mute para envios pós-fader. A composição só deve habilitar a escrita quando conseguir respeitar o escopo autorizado. |

### Fronteira da porta de mute

A preparação recebe somente a função de leitura, que fornece capacidade e revisão do destino. Um retrato inválido produz `indisponivel`. Depois da revalidação, a aplicação recebe a intenção e a função de escrita. A escrita fornece `aplicado_simulado` ou `conflito` no recorte de M2. Uma resposta inesperada, ou falha após a tentativa, produz `resultado_desconhecido`. Resultados de autorização e cancelamento vêm do executor.

## Operação de fachada

O registro `mute_contribuicoes_mesa` recebe os mesmos parâmetros tipados da CLI e de um consumidor em processo da fachada do harness. A projeção do Jev de retorno continua restrita ao nível do próprio retorno. A proposta de mute por linguagem natural depende de contexto autorizado de mesa e validação das referências da lista.

Os caminhos `mesa canal mute` e `mesa envio mute` conservam a resposta singular e chegam à mesma operação de um destino, o primeiro na principal e o segundo somente em AUX. O comando abaixo seleciona duas mixagens.

```text
soundcraft mesa mute --mesa mesa-1 --canal canal-4 --saidas principal,aux-2 --mute true
```

### Pedido tipado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.pedido_mute_contribuicoes",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/mesa/mute-contribuicoes.md",
  "campos": [
    {"nome": "mesa", "tipo": "identificador", "restricoes": "Obrigatório. Referência resolvida da mesa."},
    {"nome": "canal", "tipo": "identificador", "restricoes": "Obrigatório. Referência resolvida do canal na mesa."},
    {"nome": "saidas", "tipo": "lista de identificadores", "restricoes": "Obrigatória, ordenada, não vazia, sem duplicatas. Cada item identifica uma mixagem lógica na mesa."},
    {"nome": "mute", "tipo": "booleano", "restricoes": "Obrigatório. true silencia e false reativa."}
  ],
  "referencias_entidades": ["modelo.equipamento_mesa", "modelo.canal", "modelo.saida_digital", "modelo.envio"]
}
```
