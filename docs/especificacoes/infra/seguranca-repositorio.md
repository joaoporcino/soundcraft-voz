---
nome: "Segurança do repositório"
resumo: "Varredura de segredos nos arquivos do repositório e auditoria das dependências npm como portões do CI."
status: "em_construcao"
ultima_alteracao: "2026-12-17"
links_referencia: ["../../../AGENTS.md", "../../arquitetura.md", "../verificacao-documental.md"]
---
## Situação atual

- Entregas: INFRA-SEGURANCA

# Segurança do repositório

## Problema e objetivo

As regras do projeto proíbem credenciais no repositório, em fixtures e em logs. Nenhuma checagem automática confirmava isso. O objetivo é falhar o CI quando um arquivo versionado contém um segredo de formato conhecido ou quando uma dependência tem vulnerabilidade alta ou crítica conhecida.

## Escopo e fora de escopo

Entram os arquivos versionados e, na execução local, os arquivos novos não ignorados pelo Git. A análise de conteúdo inclui textos de até 1 MiB. A regra de nome de arquivo de ambiente independe do tamanho e do tipo de conteúdo. Senhas sem formato reconhecível exigem revisão.

## Comportamento e integrações

`npm run segredos:check` executa [verificar-segredos.js](../../../scripts/verificar-segredos.js). O script lista os arquivos com `git ls-files` e procura os padrões abaixo linha a linha.

| Regra | Padrão reconhecido |
| --- | --- |
| `chave_privada` | bloco `-----BEGIN ... PRIVATE KEY-----` |
| `aws` | chave de acesso `AKIA` seguida de 16 caracteres |
| `github` | tokens `ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_` e `github_pat_` |
| `llm` | chaves `sk-` e `sk-ant-` com pelo menos 20 caracteres após o prefixo |
| `slack` | tokens `xoxb-`, `xoxa-`, `xoxp-`, `xoxr-` e `xoxs-` |
| `google` | chave `AIza` seguida de 35 caracteres |
| `atribuicao` | `api_key`, `apikey`, `secret`, `token`, `password` ou `senha` seguido de `=` ou `:` e de um texto literal entre aspas com pelo menos 16 caracteres, sem espaço, com letras e dígitos |
| `arquivo_env` | arquivo `.env` ou `.env.*` versionado, exceto `.env.example` |

Arquivos com byte nulo são tratados como binários. Um valor fictício necessário em teste fica na mesma linha do comentário `segredo-ficticio`, que libera somente essa linha. Cada achado informa arquivo, linha e regra. Caminhos com padrão de segredo são ocultados e caracteres de controle são escapados. O relatório omite os valores encontrados, o conteúdo das linhas e as mensagens brutas das operações.

Um caminho ausente na árvore de trabalho (`ENOENT`) é omitido, inclusive se desaparecer durante a leitura. Acesso negado e outros erros operacionais interrompem a checagem com diagnóstico seguro. O código de saída é 0 sem achados, 1 com achados e 2 quando a checagem não pôde ser concluída.

O CI executa `npm audit --audit-level=high` depois de `npm ci`. Uma vulnerabilidade alta ou crítica em dependência de produção ou de desenvolvimento falha a execução.

## Critérios de aceite

- Detectar cada regra em repositório temporário e informar arquivo, linha e regra, sem o valor.
- Ignorar binário, arquivo ignorado pelo Git e linha marcada com `segredo-ficticio`.
- Verificar conteúdo no limite de 1 MiB e omitir a análise de conteúdo acima desse limite.
- Aceitar remoção na árvore de trabalho e recusar falha de leitura, sem reproduzir a mensagem bruta.
- Rodar a varredura e a auditoria no CI em Windows e Linux.

## Validação

Testes `node:test` com repositórios Git temporários. O resultado no repositório real e a execução do CI vão para `evidencias` da entrega.

## Questões abertas e decisões

A varredura do histórico de commits e um scanner de terceiros, como o gitleaks, ficam para avaliação se surgir necessidade concreta.
