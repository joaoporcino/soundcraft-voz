---
nome: "Verificação documental"
resumo: "Regras de verificação de cabeçalhos, links, âncoras e referências a entregas na documentação."
status: "nao_avaliado"
ultima_alteracao: "2026-12-10"
links_referencia: ["../plano-de-execucao.md"]
---
## Situação atual

- Entregas: INFRA-CI, INFRA-DOCS-CHECK, INFRA-ANCORAS

# Verificação documental

## Cabeçalho YAML

`npm run docs:check` executa [check-docs.js](../../scripts/check-docs.js). O comando exige cabeçalho YAML em README.md, AGENTS.md e arquivos Markdown de `docs/`. Valida campos, estado, data e referências locais conforme o [formato documental](dominio/formato.md#cabeçalho-yaml-dos-documentos).

## Objetivo e escopo

O comando verifica destinos locais em referências YAML e links Markdown inline. Nas especificações sob `docs/especificacoes/`, exige `## Situação atual` após o cabeçalho e confere os IDs de entrega no estado. A checagem ainda aceita os campos legados e isenta o modelo da seção. A leitura ignora exemplos em blocos de código, links por referência e HTML. URLs externas dispensam acesso à rede.

## Âncoras

Um link para `#ancora` ou para `arquivo.md#ancora` exige um título com essa âncora no Markdown de destino. A mesma regra vale para referências YAML locais. A âncora segue a geração do GitHub: o texto do título em minúsculas, sem caracteres que não sejam letra, número, espaço, `-` ou `_`, com cada espaço trocado por `-`. Títulos repetidos recebem `-1`, `-2` e assim por diante. Antes da conversão, link inline e tag HTML do título viram só o texto exibido. Um elemento HTML `<a id="...">` ou `<a name="...">` também define âncora. Títulos e elementos dentro de blocos de código são ignorados. A falha informa o arquivo de origem e o link. Destinos que não são Markdown e URLs externas não têm a âncora verificada.

A leitura de títulos, âncoras e blocos de código fica em [markdown.js](../../scripts/markdown.js). Também atende à [verificação de aderência](infra/aderencia.md#comportamento-e-integrações) e ao verificador de estado.

## Critérios de aceite

- Informar o arquivo quando faltar campo obrigatório, destino local ou âncora Markdown.
- Aceitar destinos existentes, links externos e exemplos em blocos de código.
- Recusar outra seção antes de `## Situação atual` e preservar a exceção do modelo.
- Executar `npm run docs:check` no CI.

## Limites

O verificador reconhece links inline simples; caminhos com espaços devem usar `<...>`, e caminhos com parênteses devem ser codificados como `%28` e `%29`. Não compreende significado, integração, atualização de evidências ou fidelidade com equipamentos. Revisão de comportamento continua obrigatória na entrega.
