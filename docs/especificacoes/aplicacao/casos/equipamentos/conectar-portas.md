---
nome: "Conectar e desconectar portas"
resumo: "Registra e remove a conexão entre duas portas de equipamentos."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/instalacao/conexao-portas.md"]
---
## Situação atual

- Entregas: INSTALACAO-CONEXAO-PORTAS

# Conectar e desconectar portas

Código: [conectar-portas.js](../../../../../src/aplicacao/casos-de-uso/equipamentos/conectar-portas.js). IDs de catálogo: `conexao_portas_conectar`, `conexao_portas_desconectar`.

## Objetivo

O terminal local registra ou remove uma ligação da instalação. Nível: básico.

## Entrada

`extremidadeA` e `extremidadeB` (`equipamento`, `porta`) e, ao conectar, `sentidoSinal` opcional. Porta `topologia.alterar(transformar)`: entrega equipamentos, inativos e conexões e grava a nova lista numa só escrita. Um callback opcional de autorização é síncrono e chamado dentro de `alterar`; quando fornecido, somente `true` permite prosseguir. Retorno diferente, promessa, valor inválido ou exceção recusa sem gravação.

## Fluxo

1. Ao conectar, exigir em cada extremidade equipamento cadastrado e ativo e porta dele.
2. Aplicar a regra de domínio: extremidades diferentes, par não repetido e portas livres.
3. Gravar a nova lista.
4. Ao desconectar, localizar o par em qualquer ordem e removê-lo, mesmo com equipamento inativo.

## Autorização

Catálogo de gestão: o [terminal local](../acesso/identificar-terminal-local.md) ou o ator de voz autorizado pelo catálogo e pela ACL, sujeito ao [contrato proposto](../voz/executar-acao-cadastro.md#conexão-entre-portas-por-voz--proposta). O callback de voz revalida a origem e as concessões sob a trava JSON; o caso de uso não atribui perfil nem toma identidade do intérprete.

## Resultado e falhas

`portas_conectadas`, `portas_desconectadas` ou `recusado` com os motivos do [contrato](../../../dominio/instalacao/conexao-portas.md#operações). Recusa não grava; nenhum efeito na mesa.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `CONEXAO-PORTAS-REGRAS`: portas de equipamentos ativos, par único, porta livre e sentido `desconhecido` quando omitido; a recusa não altera o arquivo.
- `CONEXAO-PORTAS-ACL`: callback fornecido revalida autorização síncrona dentro da alteração; decisão diferente de `true` ou erro não grava. A chamada sem callback preserva a compatibilidade das portas internas já existentes.
- `CONEXAO-PORTAS-DESCONECTAR`: remove o par em qualquer ordem, também com equipamento inativo.
