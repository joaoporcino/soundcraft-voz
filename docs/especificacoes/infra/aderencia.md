---
nome: "Verificação de aderência por mudança"
resumo: "Relaciona critérios de aceite, código e cenários de teste e permite revisão consultiva com Jev em loopback."
status: "em_construcao"
ultima_alteracao: "2026-12-08"
links_referencia: ["../../estado/README.md", "../interfaces/indice.md", "../integracoes/adapters/jev.md"]
---

## Situação atual

- Entregas: INFRA-ADERENCIA

# Verificação de aderência por mudança

## Problema e objetivo

Relacionar os critérios alterados às implementações e aos testes e identificar código alterado cuja entrega ainda carece de vínculo com o contrato. O texto do critério permanece na especificação. O estado guarda as referências e as evidências já registradas.

## Comportamento e integrações

`npm run aderencia:check -- [--base REV] [--jev-local PORTA] [--json]` compara uma revisão Git local com a árvore de trabalho, incluindo alterações preparadas e arquivos novos não ignorados. A base padrão é `HEAD`. A revisão é resolvida para um commit. Os testes sempre usam a árvore de trabalho. `--help` mostra as opções sem executar Git, testes ou rede.

As entregas que optam pela checagem têm `rastreabilidade` em `docs/estado/estado.json`. Cada critério possui `id`, `secao` (`caminho.md#ancora`), `codigo` (lista de caminhos) e `testes` (lista de `{arquivo, cenario}`). O cenário é o nome exato de um teste `node:test`. O formato e as referências de arquivos são verificados por `estado:check`.

O script seleciona critérios cuja seção, código ou arquivo de teste foi afetado, ou todos os critérios registrados quando o arquivo de estado muda. Verifica a existência da seção e do código vinculado e executa os cenários nomeados. Cenário ausente, pulado, marcado como pendente ou que falha deixa evidência insuficiente. No sentido inverso, código alterado de uma entrega com rastreabilidade que não aparece em nenhum critério dessa entrega é reportado como `sem_rastro`. Código de outras entregas permanece fora da checagem desta fatia.

Código de saída 0 indica checagem local sem pendências, 1 indica lacuna de evidência ou código sem vínculo e 2 indica erro de uso ou operação. Por padrão, apresentar texto legível. Para receber somente o relatório JSON em `stdout`, use `npm run --silent aderencia:check -- --json`.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.relatorio_aderencia",
  "estado": "proposto",
  "fonte": "scripts/verificar-aderencia.js",
  "campos": [
    { "nome": "formato", "tipo": "texto", "restricoes": "Obrigatório. Valor soundcraft.aderencia.v1." },
    { "nome": "base", "tipo": "texto", "restricoes": "Obrigatório. SHA do commit Git usado para a comparação." },
    { "nome": "estado", "tipo": "enum", "restricoes": "Obrigatório. ok ou pendencias, segundo as checagens locais." },
    { "nome": "criterios", "tipo": "lista de objetos", "restricoes": "Obrigatória. Critérios afetados, na ordem do estado do projeto.", "campos": [
      { "nome": "entrega", "tipo": "texto", "restricoes": "Obrigatório. ID da entrega no estado." },
      { "nome": "id", "tipo": "texto", "restricoes": "Obrigatório. ID do critério na entrega." },
      { "nome": "secao", "tipo": "texto", "restricoes": "Obrigatório. Caminho relativo e âncora da seção Markdown." },
      { "nome": "codigo", "tipo": "lista de textos", "restricoes": "Obrigatória. Caminhos de código vinculados ao critério." },
      { "nome": "testes", "tipo": "lista de objetos", "restricoes": "Obrigatória. Cada teste informa arquivo, cenario e estado: passou, falhou ou ausente." },
      { "nome": "estado", "tipo": "enum", "restricoes": "Obrigatório. verificado quando seção e código foram localizados e todos os cenários passaram; evidencia_insuficiente nos demais casos." },
      { "nome": "revisao_jev", "tipo": "enum", "restricoes": "Presente quando solicitada. aderente, divergente, evidencia_insuficiente ou indisponivel." }
    ] },
    { "nome": "sem_rastro", "tipo": "lista de objetos", "restricoes": "Obrigatória. Entradas com entrega e arquivo para código alterado sem vínculo de critério." }
  ]
}
```

## Revisão consultiva

`--jev-local PORTA` usa o transporte Choice existente para um simulador em `http://127.0.0.1:PORTA/v1/systemone`, sem credencial, redirecionamento ou chamada externa. Para cada critério selecionado, envia sua seção, os diffs dos arquivos vinculados ou o fonte atual quando não houver diff, e os resultados dos cenários. A pergunta tem opções `aderente`, `divergente` e `evidencia_insuficiente`. Quando faltarem evidências locais, o parecer fica `evidencia_insuficiente` sem chamada. Falha de transporte, resposta incompatível ou contexto acima de 65.536 bytes retorna `indisponivel`. `revisao_jev` fica no relatório como parecer e não altera o código de saída das checagens locais.

## Critérios de aceite

- Demonstrar em repositórios de teste as três situações da fachada. Um catálogo próprio contradiz o critério, um registro compartilhado tem teste comprobatório e um registro sem cenário executado fica sem evidência. O simulador oferece respostas rotuladas para conferir o transporte e o tratamento do parecer.
- Detectar código alterado sem vínculo e cenário inexistente. Uma checagem bem-sucedida registra quais testes rodaram. Falha de chamada local não altera o resultado das checagens locais.
- Associar ao primeiro critério do projeto o despacho de `nivel_envio` pelo mesmo registro a partir da CLI e do harness.

## Questões abertas

O uso em CI e o envio de trechos reais a um provedor externo dependem da avaliação com corpus rotulado e da definição de escopo de dados.
