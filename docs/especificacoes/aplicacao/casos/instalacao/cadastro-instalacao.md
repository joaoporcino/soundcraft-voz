---
nome: "Cadastro da instalação"
resumo: "Registra, consulta e edita o levantamento da instalação em um repositório injetado."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../cadastro-instalacao.md"]
---
## Situação atual

- Entregas: CADASTRO-INSTALACAO-JSON

# Cadastro da instalação

Código: [cadastro-instalacao.js](../../../../../src/aplicacao/casos-de-uso/instalacao/cadastro-instalacao.js). IDs de catálogo: `registrar_instalacao`, `ler_instalacao`, `opcoes_retorno_instalacao`, `atualizar_porta_instalacao`, `atualizar_canais_fonte_instalacao` e `atualizar_retorno_instalacao`. O contrato está em [Operações locais](../../cadastro-instalacao.md#operações-locais), [Consulta da topologia](../../cadastro-instalacao.md#consulta-da-topologia) e [Edições pontuais pelo operador](../../cadastro-instalacao.md#edições-pontuais-pelo-operador).

## Objetivo

O operador registra o levantamento, consulta opções de retorno e topologia e corrige porta, canais ou mapeamento. Nível: básico.

## Entrada

Porta `repositorio` (`ler`, `lerSincrono`, `registrar`, `atualizar`) e, no registro, a porta `origem`. Os demais parâmetros são os das operações de catálogo. A composição escolhe os arquivos.

## Fluxo

1. Ler o documento e conferir o cadastro pelo domínio.
2. Na consulta, projetar opções ou topologia sem endereço de rede.
3. Na edição, conferir os parâmetros e, sob a atualização do repositório, o cadastro antes e depois da alteração.
4. Publicar o documento somente quando o resultado for `atualizado`.

## Autorização

O caso não decide acesso. A edição exige o terminal local na operação de catálogo que o chama.

## Resultado e falhas

`lido`, `registrado`, `atualizado`, `cadastro_invalido` com o campo, `alteracao_invalida`, `nao_encontrado`, `fonte_ambigua` e as falhas do repositório. `explicarFalhaCadastro` traduz a falha do arquivo em texto para a pessoa.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `REGISTRO-E-LEITURA-DA-INSTALACAO`: registro e leitura em processos distintos.
- `TOPOLOGIA-JSON-PELO-OPERADOR`: edição preserva o restante do JSON e a recusa não publica.
- `TOPOLOGIA-LEGIVEL-E-FALHA-DO-ARQUIVO`: resumo legível sem endereço de rede e falha do arquivo explicada.
