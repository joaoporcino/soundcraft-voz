---
nome: "Segurança do repositório"
resumo: "Varredura de segredos nos arquivos do repositório e auditoria das dependências npm como portões do CI."
status: "em_construcao"
ultima_alteracao: "2027-01-01"
links_referencia: ["../../../AGENTS.md", "../../arquitetura.md", "../verificacao-documental.md"]
---
## Situação atual

- Entregas: INFRA-SEGURANCA

# Segurança do repositório

## Problema e objetivo

As regras do projeto proíbem credenciais no repositório, em fixtures e em logs. Nenhuma checagem automática confirmava isso. O objetivo é falhar o CI quando um arquivo versionado contém um segredo de formato conhecido ou quando uma dependência tem vulnerabilidade alta ou crítica conhecida.

## Escopo e fora de escopo

Entram os arquivos versionados e, na execução local, os arquivos novos não ignorados pelo Git. A análise de conteúdo inclui textos de até 16 MiB, em UTF-8 ou em UTF-16 com BOM. A regra de nome de arquivo de ambiente independe do tamanho e do tipo de conteúdo. Senhas sem formato reconhecível exigem revisão.

## Comportamento e integrações

`npm run segredos:check` executa [verificar-segredos.js](../../../scripts/verificar-segredos.js). O script lista os arquivos com `git ls-files` e procura os padrões abaixo linha a linha.

| Regra | Padrão reconhecido |
| --- | --- |
| `chave_privada` | bloco `-----BEGIN ... PRIVATE KEY-----` |
| `aws` | chave de acesso `AKIA` ou `ASIA` seguida de 16 caracteres |
| `github` | tokens `ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_` e `github_pat_` |
| `llm` | chaves `sk-` e `sk-ant-` com pelo menos 20 caracteres após o prefixo, `hf_` com 30 e `gsk_` com 40 |
| `npm` | token `npm_` seguido de 36 caracteres |
| `slack` | tokens `xoxb-`, `xoxa-`, `xoxp-`, `xoxr-` e `xoxs-` |
| `google` | chave `AIza` seguida de 35 caracteres |
| `jwt` | três partes separadas por ponto, as duas primeiras iniciadas por `eyJ` |
| `bearer` | `Bearer` seguido de um valor com pelo menos 20 caracteres e algum dígito |
| `url_com_senha` | URL com usuário e senha literais antes de `@` |
| `atribuicao` | nome terminado em `api_key`, `apikey`, `secret`, `token`, `password`, `passwd` ou `senha`, com prefixo livre e sufixo opcional `key` ou `access_key`, seguido de `=` ou `:` e de um texto literal entre aspas com pelo menos 16 caracteres, sem espaço, com letras e dígitos |
| `atribuicao_sem_aspas` | os mesmos nomes em `NOME=valor`, sem espaço em volta do `=`, ou em uma linha `nome: valor`, com valor de pelo menos 16 letras, dígitos ou `_ ~ + / = -`, com letra e dígito. Valor sem aspas com ponto ou outro símbolo fica fora, porque se confunde com código |
| `arquivo_env` | arquivo `.env` ou `.env.*` versionado, exceto `.env.example` |

Arquivos com byte nulo são tratados como binários, exceto texto UTF-16 com BOM, formato gravado pelo redirecionamento do Windows PowerShell 5.1. Um arquivo acima do limite é citado na saída como não verificado e não muda o código de saída. Um valor fictício necessário em teste fica na mesma linha do comentário `segredo-ficticio`, que libera somente essa linha. Cada achado informa arquivo, linha e regra. Caminhos com padrão de segredo são ocultados e caracteres de controle são escapados. O relatório omite os valores encontrados, o conteúdo das linhas e as mensagens brutas das operações.

Um caminho ausente na árvore de trabalho (`ENOENT`) é omitido, inclusive se desaparecer durante a leitura. Acesso negado e outros erros operacionais interrompem a checagem com diagnóstico seguro. O código de saída é 0 sem achados, 1 com achados e 2 quando a checagem não pôde ser concluída.

### Commits do envio

`node scripts/verificar-segredos.js --envio [REMOTO]` lê da entrada padrão as referências que o Git informa ao `pre-push` e aplica as mesmas regras a cada versão de arquivo introduzida pelos commits que o remoto ainda não tem. Uma chave acrescentada em um commit e apagada no seguinte também é acusada, porque continuaria pública no histórico. Exclusão de referência não exige leitura. Num envio por URL, vale o remoto configurado com a mesma URL. Para um destino que o clone não conhece, a varredura cobre o histórico inteiro do envio, e valores fictícios antigos podem ser acusados. Referência que não aponta para commit, entrada ou histórico ilegível retorna 2 e impede o envio. Mensagens de commit e tags ficam fora da varredura.

O [hook de envio](../../../README.md#hooks-opcionais) usa esse modo. Ele atua antes da publicação. O CI só enxerga a chave depois que ela está no GitHub.

O CI executa `npm audit --audit-level=high` depois de `npm ci`. Uma vulnerabilidade alta ou crítica em dependência de produção ou de desenvolvimento falha a execução.

## Critérios de aceite

- Detectar cada regra em repositório temporário e informar arquivo, linha e regra, sem o valor.
- Ignorar binário, arquivo ignorado pelo Git e linha marcada com `segredo-ficticio`.
- Verificar conteúdo no limite de 16 MiB e citar na saída o arquivo acima dele.
- Detectar segredo em texto UTF-16 com BOM.
- Bloquear o envio de um commit com segredo, inclusive quando um commit posterior o apaga, e liberar o envio limpo.
- Aceitar remoção na árvore de trabalho e recusar falha de leitura, sem reproduzir a mensagem bruta.
- Rodar a varredura e a auditoria no CI em Windows e Linux.

## Validação

Testes `node:test` com repositórios Git temporários. O resultado no repositório real e a execução do CI vão para `evidencias` da entrega.

## Questões abertas e decisões

A varredura do histórico já publicado e um scanner de terceiros, como o gitleaks, ficam para avaliação se surgir necessidade concreta.
