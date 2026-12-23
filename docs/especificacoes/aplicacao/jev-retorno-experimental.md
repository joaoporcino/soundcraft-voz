---
nome: "Ensaio experimental de retorno com Jev"
resumo: "Comando de texto restrito a um envio de retorno em mesa simulada por WebSocket local."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["piloto-voz-retorno.md", "../integracoes/adapters/jev.md", "../interfaces/cli/especificacao.md", "../../arquitetura.md"]
---

## Situação atual

- Entregas: JEV-RETORNO-EXPERIMENTAL

# Ensaio experimental de retorno com Jev

## Objetivo e escopo

Ensaiar uma decisão de `Choice` até a leitura do ajuste em um único envio de retorno. Esta operação experimental do M3 reaproveita o controle supervisionado da CLI. O M1 usa o mesmo transporte para interpretar as frases do piloto, com o catálogo descrito nos [comandos do piloto](piloto-voz-retorno.md#comandos).

## Entrada e execução

`node src/interfaces/cli-leitura.js testar-jev-retorno --config ARQUIVO --texto-pedido FRASE --prazo-ms N --autorizar-jev true`

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "experimento.jev_retorno_entrada",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/jev-retorno-experimental.md",
  "campos": [
    {"nome": "config", "tipo": "texto", "restricoes": "Obrigatório. Caminho local de piloto.configuracao com fork-fixado, endereço 127.0.0.1:PORTA (1–65535), uma pessoa e uma fonte identificada como violão na lista de nomes."},
    {"nome": "texto-pedido", "tipo": "texto", "restricoes": "Obrigatório. Texto fictício de uma única linha de até 200 caracteres."},
    {"nome": "prazo-ms", "tipo": "inteiro", "restricoes": "Obrigatório. De 250 a 60000 ms. Prazo aplicado separadamente à interpretação, à espera do nível inicial e à espera do efeito."},
    {"nome": "autorizar-jev", "tipo": "booleano", "restricoes": "Obrigatório. true autoriza uma chamada Jev com o texto fornecido nesta invocação. false recusa o processamento."}
  ],
  "referencias_entidades": ["piloto.configuracao"]
}
```

A operação usa o endpoint fixo do [transporte Jev](../integracoes/adapters/jev.md), o modelo `jev-latest` e `TYPESAFE_API_KEY` do ambiente. Envia apenas a frase fictícia e a pergunta `intencao`, com as opções `ajustar_violao_55` e `sem_comando`. Faz uma tentativa, sem reenvio nem troca de provedor. Formato inválido, falta de chave e falhas do provedor resultam em `falha_provedor`. Configuração recusada ou falta de autorização são verificadas antes da chamada.

`sem_comando` encerra a operação sem conectar à mesa. Para `ajustar_violao_55`, o caso de uso confere localmente a frase **Ajuste o violão para 55 no meu retorno**, ignorando caixa, espaços entre palavras e acentos. Qualquer outra frase gera `pedido_fora_do_escopo`, o que inclui negação e pedido composto; a [guarda local da frase](piloto-voz-retorno.md#guarda-local-da-frase) não é necessária neste ensaio. Uma vez aprovada, a operação inicia a sessão, aguarda topologia e nível atuais e solicita um único ajuste absoluto para 55. Pessoa, canal e AUX vêm do arquivo. A sessão aplica as travas do piloto e exige nova revisão inbound para confirmar o nível. A ausência de leitura inicial até o prazo retorna `observacao_indisponivel`. A sessão é encerrada mesmo após recusa, falha ou cancelamento.

## Saída

A CLI publica um resultado em texto ou JSON (`--json`). O resultado tem `estado` e, quando houve uma sessão, `encerramento` (`confirmado` ou `incerto`). Um ajuste observado usa o resultado da sessão com `destino`, `anterior` e `posterior`. Sem sessão, a saída contém apenas `estado`. Configuração e autorização recusadas produzem `configuracao_invalida` e `provedor_nao_autorizado`, respectivamente. Saída 0 indica `sem_comando` ou ajuste `observado` com encerramento confirmado. Erro de argumentos retorna 2 e os demais resultados retornam 1.

## Critérios de aceite

- Com nível inicial 50, a frase autorizada e a escolha correspondente emitem uma escrita e só retornam sucesso após observar 55.
- Comentários, frases ambíguas, alvo ou nível fora do escopo, resposta inválida e falha do provedor causam zero escritas. Uma escolha válida por si só não libera pedido incompatível.
- A validação percorre o catálogo, o despachante, o adapter Jev com HTTP simulado e o controle de retorno com um peer WebSocket local.
