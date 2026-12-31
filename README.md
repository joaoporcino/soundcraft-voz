---
nome: "Soundcraft por voz — reconstrução"
resumo: "Entrada para especificações da reconstrução e referência ao sistema anterior."
status: "em_construcao"
ultima_alteracao: "2026-12-31"
links_referencia: ["AGENTS.md", "docs/arquitetura.md", "docs/plano-de-execucao.md", "docs/README.md", "https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/README.md"]
---
# Soundcraft por voz

O sistema será reconstruído a partir das decisões vigentes e das [especificações](docs/especificacoes/). O código da reconstrução está em `src/`, com testes em `test/`. O estado de cada entrega, os marcos e o que depende de você estão no [plano](docs/plano-de-execucao.md) e em [suas pendências](docs/suas-pendencias.md), gerados a partir de [`docs/estado/estado.json`](docs/estado/README.md). As decisões ficam na [arquitetura](docs/arquitetura.md) e as regras de trabalho em [AGENTS.md](AGENTS.md).

O [sistema anterior](https://github.com/joaoporcino/soundcraft-voz/tree/sistema-anterior-final/sistema-anterior) está preservado somente como referência e não define requisitos da reconstrução. Seu [guia original](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/README.md), scripts e caminhos refletem a organização antiga e podem precisar de adaptação; não execute operações físicas ou pagas sem autorização específica. Dados locais e bancos não são apagados ou migrados por esta reorganização.

## Começar localmente

Use Node.js 22.13 ou superior e rode `npm ci`. Consulte a CLI com `npm run soundcraft -- --help`. O terminal administrativo abre com `npm run soundcraft -- tui`, com o banco e o operador da CLI ([contrato](docs/especificacoes/interfaces/tui/especificacao.md)). Para exercitar o controle com a mesa simulada, rode `node --test test/interfaces/cli-controle-e2e.test.js`. Os cenários usam loopback e cobrem ajuste, restauração e queda da conexão.

Consulte `npm run planejamento` para identificar o marco atual, os aceites e as lacunas de rastreabilidade. Depois de alterar o estado, execute `npm run estado`. Para mudanças de contrato em especificações, execute `npm run docs:map`.

## Comandos por voz

Abra o terminal administrativo com `npm run soundcraft -- tui`. Antes da primeira escuta, cadastre em "Áudio e voz" o microfone de cada pessoa e o serviço de voz, e salve a chave do Jev. Para conferir o microfone sem enviar nada ao intérprete, rode `npm run soundcraft -- voz testar`.

| Onde | Tecla | O que faz |
| --- | --- | --- |
| Início | `v` | inicia a escuta e abre o painel |
| Início | `x` | para a escuta |
| Painel | `a` | mostra ou esconde as etapas de cada pedido |
| Painel | `u` | escolhe o áudio da próxima escuta: não grava, só os pedidos ou sessão de 20 minutos |
| Painel | `k` | para a gravação de áudio; a escuta continua |
| Painel | `o` | abre "Dados da voz", com a escuta parada |

O painel acompanha escuta, transcrição, análise local, envio ao Jev, resposta, conferência e execução, com tempos e códigos, sem a frase nem nomes. Pela CLI, a escuta começa com `npm run soundcraft -- voz escutar`.

### O que a voz guarda

- **Resultado dos pedidos:** ligado. Desfecho, ações, tempos, tokens e motivo da falha, sem o que foi dito.
- **Frase, contexto do Jev e áudio:** desligados. Só são guardados de pessoa maior de idade com consentimento registrado, por 30 dias e até 2 GB, neste computador e sem criptografia própria. Revogar o consentimento apaga as gravações da pessoa.

As escolhas, os consentimentos, as gravações e a limpeza ficam em "Dados da voz". A limpeza mostra o que sairia antes de apagar. Na CLI, use `registro escolhas`, `registro limpar` e `voz gravacoes`, com `--help`. Os detalhes estão no [contrato do registro](docs/especificacoes/aplicacao/avaliacao-comandos-voz.md) e na [especificação da TUI](docs/especificacoes/interfaces/tui/especificacao.md#dados-da-voz).

A gravação e a avaliação foram testadas só com áudio sintético, intérprete falso e mesa simulada. Consentimento, prazo e espaço ainda dependem da sua confirmação em [suas pendências](docs/suas-pendencias.md).

## Qualidade

- `npm run qualidade:rapida` verifica segredos, estado, documentação e mapa sem reescrever arquivos.
- `npm run qualidade -- --impacto --base main` executa a checagem rápida, lint, organização e os cenários registrados selecionados pelo [impacto da mudança](docs/especificacoes/infra/aderencia.md#seleção-experimental-por-impacto). Use durante a edição. O fechamento exige a qualidade completa.
- `npm run qualidade` executa em sequência a checagem rápida, lint, organização, testes Node e aderência de todos os critérios. A aderência roda até 4 cenários por vez. Ajuste com `SOUNDCRAFT_ADERENCIA_CONCORRENCIA`, de 1 a 8, conforme a memória livre. Evite executar outra suíte ao mesmo tempo, pois há testes com prazo de supervisão.
- Em ambiente virtual Python 3.12 ativado, rode `python -m pip install -r requirements-dev.txt` e `npm run qualidade:python`. O comando verifica o código com Ruff e executa os testes Python com entradas sintéticas. O relatório informa quais [cenários declarados](docs/especificacoes/infra/aderencia.md#cenários-por-linguagem) foram comprovados.
- O [CI](.github/workflows/ci.yml) executa os dois fluxos em Linux e Windows, com instalação limpa e `npm audit --audit-level=high` no fluxo Node.

### Hooks opcionais

Consulte `git config --show-origin --get core.hooksPath` e preserve hooks existentes. Para ativar somente neste clone sem configuração anterior, rode `git config --local core.hooksPath .githooks`. Para reverter essa ativação, use `git config --local --unset core.hooksPath`.

Os dois hooks usam o mesmo inventário de insumos Node e Python. Ele abrange fontes, testes, scripts, documentação, dependências versionadas e configurações operacionais. O pre-commit roda a verificação rápida e recusa insumos fora do índice. O pre-push exige a revisão de HEAD e insumos limpos antes da qualidade Node. `npm run qualidade:python` roda separadamente. O CI valida as mudanças independentemente da ativação dos hooks.
