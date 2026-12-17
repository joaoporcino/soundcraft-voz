---
nome: "Verificação documental"
resumo: "Regras de verificação de cabeçalhos, links, âncoras e referências a entregas na documentação."
status: "nao_avaliado"
ultima_alteracao: "2026-12-16"
links_referencia: ["../plano-de-execucao.md"]
---
## Situação atual

- Entregas: INFRA-CI, INFRA-DOCS-CHECK, INFRA-ANCORAS, INFRA-EAP-DOCS

# Verificação documental

## Cabeçalho YAML

`npm run docs:check` executa [check-docs.js](../../scripts/check-docs.js). O comando exige cabeçalho YAML em README.md, AGENTS.md e arquivos Markdown de `docs/`. Valida campos, estado, data e referências locais conforme o [formato documental](dominio/formato.md#cabeçalho-yaml-dos-documentos).

## Objetivo e escopo

O comando verifica destinos locais em referências YAML e links Markdown inline. Nas especificações sob `docs/especificacoes/`, exige `## Situação atual` após o cabeçalho e confere os IDs de entrega no estado. O modelo e o mapa gerado são isentos dessa seção. A leitura ignora exemplos cercados, links por referência e HTML. URLs externas são tratadas como referências textuais, sem consulta.

### Vínculos contratuais

A lista `- Entregas: ID, ID` da seção, com IDs opcionalmente em código inline, declara vínculos contratuais. Menções em outras seções descrevem contexto. O verificador compara os pares com `entregas[].spec` nos dois sentidos. ID desconhecido, item vazio ou duplicado na lista de uma especificação são erros. ID conhecido sem o par em `spec` e caminho de `spec` sem o ID na lista entram inicialmente em diagnóstico. Documentos com os campos legados válidos são identificados como pendentes de migração. Migre a seção para `Entregas` ao revisar o contrato do documento.

A verificação lê o estado novamente a cada execução. Quando o estado está ausente, verifica a forma das listas e os demais requisitos locais. Um estado presente e ilegível ou inválido interrompe a verificação.

### Vistas documentais

O mapa e a EAP usam a descoberta de documentação compartilhada. O [mapa](dominio/mapa-gerado.md) reúne os blocos JSON de contrato nas especificações, com a data mais recente dos cabeçalhos dos documentos que contribuíram com contratos. Exemplos que contêm cercas JSON dentro de outro bloco e datas no corpo não entram no mapa. A [EAP](../estado/README.md#eap-de-implementação-por-documento) usa os vínculos do estado para apresentar progresso por entrega e contagem distinta de critérios por documento e pasta.

As duas vistas têm ordem determinística. A regeneração com os mesmos insumos produz o mesmo conteúdo. Os modos `estado:check` e `docs:map:check` aceitam LF e CRLF equivalentes, sem escrita nem rede.

## Âncoras

Um link para `#ancora` ou para `arquivo.md#ancora` exige um título com essa âncora no Markdown de destino. A mesma regra vale para referências YAML locais. A âncora segue a geração do GitHub: o texto do título em minúsculas, sem caracteres que não sejam letra, número, espaço, `-` ou `_`, com cada espaço trocado por `-`. Títulos repetidos recebem `-1`, `-2` e assim por diante. Antes da conversão, link inline e tag HTML do título viram só o texto exibido. Um elemento HTML `<a id="...">` ou `<a name="...">` também define âncora. Títulos e elementos dentro de blocos de código são ignorados. A falha informa o arquivo de origem e o link. Destinos que não são Markdown e URLs externas não têm a âncora verificada.

A leitura de títulos, âncoras e blocos de código fica em [markdown.js](../../scripts/markdown.js). Também atende à [verificação de aderência](infra/aderencia.md#comportamento-e-integrações) e ao verificador de estado.

## Critérios de aceite

- Informar o arquivo quando faltar campo obrigatório, destino local ou âncora Markdown.
- Aceitar destinos existentes, links externos e exemplos em blocos de código.
- Recusar outra seção antes de `## Situação atual` e preservar a exceção do modelo.
- Executar `npm run docs:check` no CI.
- Distinguir ID conhecido no documento errado, vínculo ausente no documento, menção contextual e seção legada. Ignorar listas e títulos de exemplo em cercas.
- Gerar duas vezes as mesmas vistas, incluindo entradas LF e CRLF. Mostrar documento sem entrega e contar uma entrega compartilhada uma vez por pasta, com os respectivos critérios associados.

## Limites

O verificador reconhece links inline simples; caminhos com espaços devem usar `<...>`, e caminhos com parênteses devem ser codificados como `%28` e `%29`. Não compreende significado, integração, atualização de evidências ou fidelidade com equipamentos. Revisão de comportamento continua obrigatória na entrega.
