---
nome: "Verificação documental"
resumo: "Os arquivos README, AGENTS e Markdown em docs devem iniciar com cabeçalho YAML no formato definido em docs/especificacoes/dominio/formato.md. A verificação deve validar os campos, estados, data e refe"
status: "nao_avaliado"
ultima_alteracao: "2026-12-09"
links_referencia: ["../plano-de-execucao.md"]
---
## Situação atual

- Entregas: INFRA-CI, INFRA-DOCS-CHECK, INFRA-ANCORAS

# Verificação documental

## Cabeçalho YAML

Os arquivos README, AGENTS e Markdown em docs iniciam com cabeçalho YAML no formato definido em `docs/especificacoes/dominio/formato.md`. O verificador valida campos, estados, data e referências locais antes de examinar o corpo, preservando as verificações existentes. A classificação inicial `nao_avaliado` não afirma implementação nem validação. Em 23/11/2026, quatro testes direcionados, verificação documental, ESLint e a suíte Node completa (718 testes) passaram localmente; o CI remoto não foi executado nesta alteração. A conferência de significado, atualização e aderência ao código permanece manual.

## Objetivo e escopo

Detectar erros objetivos na documentação do repositório sem depender de rede: exigir cabeçalho YAML e, nas especificações atuais e do sistema anterior, `## Situação atual` como primeira seção após o cabeçalho, além de verificar destinos locais de referências YAML e links Markdown inline em README, AGENTS e arquivos Markdown de docs. Excluir exemplos em blocos de código. URLs não verificam conteúdo remoto. Links por referência ou HTML não são analisados; o modelo está isento da ordem e dos campos de situação atual.

## Âncoras

Um link para `#ancora` ou para `arquivo.md#ancora` exige um título com essa âncora no Markdown de destino. A mesma regra vale para referências YAML locais. A âncora segue a geração do GitHub: o texto do título em minúsculas, sem caracteres que não sejam letra, número, espaço, `-` ou `_`, com cada espaço trocado por `-`. Títulos repetidos recebem `-1`, `-2` e assim por diante. Antes da conversão, link inline e tag HTML do título viram só o texto exibido. Um elemento HTML `<a id="...">` ou `<a name="...">` também define âncora. Títulos e elementos dentro de blocos de código são ignorados. A falha informa o arquivo de origem e o link. Destinos que não são Markdown e URLs externas não têm a âncora verificada.

A leitura de títulos, âncoras e blocos de código fica num módulo comum, usado também pela [verificação de aderência](infra/aderencia.md#comportamento-e-integrações) e pelo verificador de estado para a âncora da `rastreabilidade`.

## Critérios de aceite

- [x] Falhar com nome do arquivo quando faltar campo obrigatório ou destino local inline não existir; aceitar arquivos existentes, links externos e exemplos em bloco de código.
- [x] A suíte inclui casos positivos e negativos isolados em diretórios temporários.
- [x] Recusar título ou outra seção antes de `## Situação atual`, preservando a exceção do modelo.
- [x] `npm run docs:check` está configurado no CI e documentado; execução remota pendente.
- [x] Plano registra evidência local e distingue validação remota do CI.

## Limites

O verificador reconhece links inline simples; caminhos com espaços devem usar `<...>`, e caminhos com parênteses devem ser codificados como `%28` e `%29`. Não compreende significado, integração, atualização de evidências ou fidelidade com equipamentos. Revisão de comportamento continua obrigatória na entrega.


Após a organização de 24/11/2026, o verificador aplica a mesma exigência a `docs/sistema-atual/especificacoes/`, preservando a exceção do modelo em `docs/especificacoes/modelo.md`. O teste direcionado verifica a nova localização.
