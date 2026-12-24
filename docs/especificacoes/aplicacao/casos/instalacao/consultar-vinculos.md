---
nome: "Consultar a ficha com os vínculos"
resumo: "Devolve um cadastro com os vínculos dos dois sentidos, com nomes."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../vinculos-cadastro.md"]
---
## Situação atual

- Entregas: CADASTRO-VINCULOS

# Consultar a ficha com os vínculos

Código: [consultar-vinculos.js](../../../../../src/aplicacao/casos-de-uso/instalacao/consultar-vinculos.js). IDs de catálogo: `pessoa_vinculos_consultar`, `equipamento_vinculos_consultar`, `evento_vinculos_consultar`, `papel_vinculos_consultar` e `equipe_vinculos_consultar`.

## Objetivo

Ver, em uma consulta, a que um cadastro está ligado. Nível: básico.

## Entrada

`tipo` e `id`. Portas: `retrato.ler(consultar)`, `eventoAtual()` e, para o evento, `etapas(evento)`, todas somente leitura. `ler` entrega o retrato a `consultar`, e o que este lê pelas outras portas sai do mesmo documento: evento atual, revisão, etapas e seções não misturam dois momentos.

## Fluxo

1. Ler o retrato e recusar registro inexistente.
2. Ler cada relação do tipo pela [tabela](../../vinculos-cadastro.md#tabela-de-relações), no sentido direto ou inverso.
3. Formar cada link pela identidade, com situação e evento atual, e montar as coleções, as coleções embutidas e `secoes`. Nos papéis exercidos num evento, o link do administrador leva `protegido`.

## Autorização

Catálogo de gestão: somente o [terminal local](../acesso/identificar-terminal-local.md).

## Resultado e falhas

`lido` conforme o [contrato](../../vinculos-cadastro.md#consultas-de-ficha); `undefined` para registro inexistente, publicado como `nao_encontrado`. Não grava.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VINCULOS-FICHAS`: as fichas mostram os dois sentidos com o link de identidade, a Passagem de som e o evento atual, sem gravar. Cada etapa mostra perfis e configurações em ordem de posição. As fichas dos papéis e da mesa identificam o evento e a etapa de cada vínculo.
