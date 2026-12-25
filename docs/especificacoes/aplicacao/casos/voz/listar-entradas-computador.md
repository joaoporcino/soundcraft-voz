---
nome: "Listar entradas de áudio do computador"
resumo: "Informa os dispositivos de entrada observados agora, sem abrir nenhum."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["../../../dominio/voz/vinculo-entrada-computador.md", "../../../integracoes/capturador-audio.md"]
---
## Situação atual

- Entregas: VOZ-VINCULO-ENTRADA-COMPUTADOR

# Listar entradas de áudio do computador

Código: [listar-entradas-computador.js](../../../../../src/aplicacao/casos-de-uso/voz/listar-entradas-computador.js). ID de catálogo: `entrada_computador_listar`.

## Objetivo

Mostrar ao administrador os nomes e APIs que podem ser [vinculados a uma pessoa](../../../dominio/voz/vinculo-entrada-computador.md). Nível: básico.

## Entrada

Nenhum parâmetro. Porta `descoberta`, com `listar()`, montada pela composição sobre a [porta de captura](../../../integracoes/capturador-audio.md#porta-comum-de-captura).

## Fluxo

1. Pede a enumeração à porta, sem abrir fluxo.
2. Retira o identificador, que contém o índice.
3. Marca `ambigua` quando nome e API se repetem.
4. Põe primeiro as entradas padrão do Windows, com `padrao: true`.
5. Marca `indisponivel: "taxa_nao_suportada"` na entrada que recusou todas as taxas da [escuta](escutar-palavra-de-aviso.md#fluxo).

## Autorização

Terminal local, conferido pelo catálogo.

## Resultado e falhas

`lido` com `entradas`, inclusive vazia. `falha` com `motivo` (`python_nao_configurado`, `backend_indisponivel` ou o da porta) e `orientacao`. Nos dois primeiros motivos, a orientação traz em linhas próprias os `comandos` de instalação que a porta informar; sem eles, o comando genérico de instalação.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `CAPTURA-TAXA`: a entrada padrão do Windows vem primeiro e marcada, a que a escuta não abre aparece como indisponível com o motivo e nenhum fluxo é aberto na consulta.
- `ENTRADA-COMPUTADOR-DESCOBERTA`: lista sem índice, marca repetidos e orienta quando o backend não responde, com o comando de instalação pronto para copiar.
