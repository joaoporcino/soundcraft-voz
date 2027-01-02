---
nome: "Soundcraft por voz"
resumo: "O que o sistema faz, como abrir, como usar por voz e onde estão os manuais."
status: "em_construcao"
ultima_alteracao: "2026-12-31"
links_referencia: ["AGENTS.md", "docs/manual-tui.md", "docs/manual-cli.md", "docs/arquitetura.md", "docs/README.md"]
---
# Soundcraft por voz

Controle da mesa Soundcraft Ui24R por comando de voz, com cadastro de pessoas, equipamentos e eventos.

**Hoje:** na mesa real, a voz só consulta. Os ajustes funcionam apenas na mesa simulada.

## Começar

1. Dê dois cliques em `instalar.cmd`. Ele confere o que falta, conduz a instalação e, no fim, abre o terminal administrativo. Para atualizar, feche antes o terminal e a escuta. É preciso ter o Node.js 22.13 ou mais novo.
2. Nas próximas vezes, abra o terminal administrativo:

```powershell
npm run soundcraft -- tui
```

3. Na tela inicial, escolha **Iniciar escuta**. No painel que abre, o mesmo item liga o microfone, e **Parar escuta** desliga.

## Manuais

- [Manual do terminal (TUI)](docs/manual-tui.md): telas, teclas, escuta e dados da voz.
- [Manual da linha de comando (CLI)](docs/manual-cli.md): receitas e todos os comandos.
- [Roteiro do teste na mesa real](docs/roteiro-dia-do-teste.md): o que testar, em que ordem e quando parar.
- [Suas pendências](docs/suas-pendencias.md): o que depende de você.

## Para quem desenvolve

Leia as [regras de trabalho](AGENTS.md), a [arquitetura](docs/arquitetura.md) e o [guia da documentação](docs/README.md). O andamento está no [plano](docs/plano-de-execucao.md). O código fica em `src/` e os testes em `test/`.

### Qualidade

Instale as dependências com `npm ci`.

| Comando | Quando usar |
| --- | --- |
| `npm run qualidade:rapida` | conferir segredos, estado e documentação |
| `npm run qualidade -- --impacto --base main` | durante a edição, só o que a mudança afeta |
| `npm run qualidade` | antes de concluir; rode sozinho, porque há testes com prazo |
| `npm run qualidade:python` | ao mudar Python, no ambiente virtual 3.12 com `requirements-dev.txt` instalado |

O [CI](.github/workflows/ci.yml) roda os fluxos Node e Python em Linux e Windows. A aderência usa até 4 cenários por vez; ajuste com `SOUNDCRAFT_ADERENCIA_CONCORRENCIA`, de 1 a 8.

### Hooks opcionais

Confira antes se já existe um hook com `git config --show-origin --get core.hooksPath`. Para ativar os do projeto neste clone, rode `git config --local core.hooksPath .githooks`. Para desfazer, `git config --local --unset core.hooksPath`. O pre-commit roda a verificação rápida. O pre-push procura segredos nos commits que vão sair, em poucos segundos, e bloqueia o envio se achar algum.

### Sistema anterior

O [protótipo antigo](https://github.com/joaoporcino/soundcraft-voz/tree/sistema-anterior-final/sistema-anterior) fica só como referência.
