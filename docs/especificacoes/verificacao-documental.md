---
nome: "Verificação documental"
resumo: "Os arquivos README, AGENTS e Markdown em docs devem iniciar com cabeçalho YAML no formato definido em docs/especificacoes/dominio/formato.md. A verificação deve validar os campos, estados, data e refe"
status: "nao_avaliado"
ultima_alteracao: "2026-11-23"
links_referencia: ["../plano-de-execucao.md"]
---
## Situação atual

- Estado: implementada para a base de qualidade do [plano](../plano-de-execucao.md), incluindo a ordem inicial das especificações.
- Integração: comando local `npm run docs:check` e etapa configurada no GitHub Actions.
- Validação: comando, testes positivos e negativos e ESLint passaram localmente; o CI do commit `588a2e5` foi confirmado posteriormente conforme o [plano](../plano-de-execucao.md).

# Verificação documental

## Cabeçalho YAML

Os arquivos README, AGENTS e Markdown em docs iniciam com cabeçalho YAML no formato definido em `docs/especificacoes/dominio/formato.md`. O verificador valida campos, estados, data e referências locais antes de examinar o corpo, preservando as verificações existentes. A classificação inicial `nao_avaliado` não afirma implementação nem validação. Em 23/11/2026, quatro testes direcionados, verificação documental, ESLint e a suíte Node completa (718 testes) passaram localmente; o CI remoto não foi executado nesta alteração. A conferência de significado, atualização e aderência ao código permanece manual.

## Objetivo e escopo

Detectar erros objetivos na documentação do repositório sem depender de rede: exigir cabeçalho YAML e, nas especificações atuais e do sistema anterior, `## Situação atual` como primeira seção após o cabeçalho, além de verificar destinos locais de referências YAML e links Markdown inline em README, AGENTS e arquivos Markdown de docs. Excluir exemplos em blocos de código; URLs e âncoras internas não verificam conteúdo remoto ou nomes de seção. Links por referência ou HTML não são analisados; o modelo está isento da ordem e dos campos de situação atual.

## Critérios de aceite

- [x] Falhar com nome do arquivo quando faltar campo obrigatório ou destino local inline não existir; aceitar arquivos existentes, links externos e exemplos em bloco de código.
- [x] A suíte inclui casos positivos e negativos isolados em diretórios temporários.
- [x] Recusar título ou outra seção antes de `## Situação atual`, preservando a exceção do modelo.
- [x] `npm run docs:check` está configurado no CI e documentado; execução remota pendente.
- [x] Plano registra evidência local e distingue validação remota do CI.

## Limites

O verificador reconhece links inline simples; caminhos com espaços devem usar `<...>`, e caminhos com parênteses devem ser codificados como `%28` e `%29`. Não compreende significado, validade de âncoras, integração, atualização de evidências ou fidelidade com equipamentos. Revisão de comportamento continua obrigatória na entrega.


Após a organização de 24/11/2026, o verificador aplica a mesma exigência a `docs/sistema-atual/especificacoes/`, preservando a exceção do modelo em `docs/especificacoes/modelo.md`. O teste direcionado verifica a nova localização.
