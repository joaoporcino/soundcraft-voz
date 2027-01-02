---
nome: "Guia da documentação"
resumo: "Organização das especificações, do estado, do histórico e das referências."
status: "em_construcao"
ultima_alteracao: "2026-12-15"
links_referencia: ["arquitetura.md", "estado/README.md", "plano-de-execucao.md", "especificacoes/dominio/indice.md"]
---
# Guia da documentação

Para iniciar uma tarefa, localize o marco e a entrega no plano gerado. Confira o contrato indicado pela entrega e a origem das decisões que orientam o trabalho conforme as [regras do projeto](../AGENTS.md).

- [Especificações](especificacoes/): comportamento e modelo desejados, incluindo contratos de domínio propostos e o padrão do harness. Alguns documentos de domínio preservam lado a lado um contrato proposto e o SQLite atual; consulte o estado de cada contrato.
- [Casos de uso de pessoas, equipes e eventos](especificacoes/aplicacao/casos-uso-pessoas-eventos.md): cadastros, escala, etapas, acesso e origens de voz propostos.
- [Casos de uso de equipamentos](especificacoes/aplicacao/casos-uso-equipamentos.md): cadastro, portas, instalação e uso no evento, como propostas incompletas.
- [Casos de uso da mesa](especificacoes/aplicacao/casos-uso-mesa.md): catálogo proposto de objetivos, dependências e validações pendentes.
- [Interfaces de operação](especificacoes/interfaces/indice.md): evolução da CLI, terminal administrativo em Ink, interface web futura e fronteiras de API e MCP.
- [Adapters](especificacoes/integracoes/adapters/README.md): índice para especificações de integrações concretas e referências aos contratos compartilhados.
- [Documentação do sistema anterior](historico/sistema-anterior/): especificações, diagramas e procedimentos do protótipo substituído pela reconstrução. Evidência histórica, não requisito.
- [Código do sistema anterior](https://github.com/joaoporcino/soundcraft-voz/tree/sistema-anterior-final/sistema-anterior): fonte histórica isolada; o guia, scripts e testes preservados podem exigir adaptação após a movimentação. Não determinam os contratos do sistema novo.
- [Histórico](historico/): registros datados de rodadas e análises. Inclui a rodada Jev, o plano em prosa e a EAP anteriores a 30/11/2026; pendências abertas estão no estado.
- [Referências](referencias/): manual disponibilizado pelo usuário e fontes de apoio.
- [Quatro pilares da arquitetura](arquitetura.md#quatro-pilares-do-desenvolvimento), [plano de regras no CI](estado/regras-arquitetura-ci.md) e [melhorias dos scripts](estado/melhorias-scripts.md).
- [Governança de regras, agentes e skills](especificacoes/infra/governanca-agentes.md) e [plano de implementação por prioridade](estado/governanca-agentes.md).
- [Estado da implementação](estado/README.md): `estado.json` é a fonte única de entregas, marcos, evidências e pendências do usuário.
- [Manual do terminal (TUI)](manual-tui.md) e [manual da linha de comando (CLI)](manual-cli.md): uso do sistema no dia a dia.
- [Roteiro do dia do teste](roteiro-dia-do-teste.md): testes na mesa real, do mais seguro ao mais arriscado, para quem opera.
- [Plano de execução](plano-de-execucao.md) e [suas pendências](suas-pendencias.md): vistas geradas a partir do estado; não editar à mão.
- [Mapa gerado](especificacoes/dominio/mapa-gerado.md): campos e referências declaradas nos contratos; não prova implementação ou cardinalidade.

A organização não confirma que todas as especificações já estejam completas nem que o projeto tenha sido reiniciado.

## EAP de implementação por documento

<!-- inicio:eap-documentacao -->

**Total em docs/** — 77,6% (97/125) · 517 critérios declarados

O percentual conta entregas vinculadas no nível `simulado` ou superior. A contagem de critérios indica onde há rastreabilidade declarada.

Gerado por `npm run estado`. [Como o progresso é calculado](estado/README.md#eap-de-implementação-por-documento).

- [AGENTS.md](AGENTS.md) — 100% (1/1) · 0 critérios declarados
- [README.md](README.md) — Sem entrega vinculada
- [arquitetura.md](arquitetura.md) — 85,7% (6/7) · 1 critério declarado
- [avaliacoes.md](avaliacoes.md) — 66,7% (2/3) · 0 critérios declarados
- [manual-cli.md](manual-cli.md) — Sem entrega vinculada
- [manual-tui.md](manual-tui.md) — Sem entrega vinculada
- [plano-de-execucao.md](plano-de-execucao.md) — Sem entrega vinculada
- [roteiro-dia-do-teste.md](roteiro-dia-do-teste.md) — Sem entrega vinculada
- [suas-pendencias.md](suas-pendencias.md) — Sem entrega vinculada

<details>
<summary>especificacoes/ — 78,9% (97/123) · 509 critérios declarados</summary>

- [harness-interpretacao.md](especificacoes/harness-interpretacao.md) — 80,8% (21/26) · 64 critérios declarados
- [modelo.md](especificacoes/modelo.md) — Sem entrega vinculada
- [verificacao-documental.md](especificacoes/verificacao-documental.md) — 100% (4/4) · 4 critérios declarados
- **aplicacao/** — 84,8% (56/66) · 183 critérios declarados
  - [avaliacao-comandos-voz.md](especificacoes/aplicacao/avaliacao-comandos-voz.md) — 100% (2/2) · 24 critérios declarados
  - [cadastro-instalacao.md](especificacoes/aplicacao/cadastro-instalacao.md) — 100% (4/4) · 6 critérios declarados
  - [casos-uso-equipamentos.md](especificacoes/aplicacao/casos-uso-equipamentos.md) — 100% (1/1) · 0 critérios declarados
  - [casos-uso-mesa-detalhados.md](especificacoes/aplicacao/casos-uso-mesa-detalhados.md) — 100% (4/4) · 3 critérios declarados
  - [casos-uso-mesa.md](especificacoes/aplicacao/casos-uso-mesa.md) — 100% (1/1) · 0 critérios declarados
  - [casos-uso-pessoas-eventos.md](especificacoes/aplicacao/casos-uso-pessoas-eventos.md) — 100% (2/2) · 0 critérios declarados
  - [confronto-codigo-mesa.md](especificacoes/aplicacao/confronto-codigo-mesa.md) — Sem entrega vinculada
  - [escolha-retorno-local.md](especificacoes/aplicacao/escolha-retorno-local.md) — 100% (1/1) · 0 critérios declarados
  - [executor-operacoes.md](especificacoes/aplicacao/executor-operacoes.md) — 100% (9/9) · 16 critérios declarados
  - [formato-caso-uso.md](especificacoes/aplicacao/formato-caso-uso.md) — Sem entrega vinculada
  - [identificacao-cadastro.md](especificacoes/aplicacao/identificacao-cadastro.md) — 0% (0/1) · 0 critérios declarados
  - [leitura-mesa-voz.md](especificacoes/aplicacao/leitura-mesa-voz.md) — 100% (1/1) · 8 critérios declarados
  - [matriz-funcoes-ui24r.md](especificacoes/aplicacao/matriz-funcoes-ui24r.md) — Sem entrega vinculada
  - [piloto-voz-retorno.md](especificacoes/aplicacao/piloto-voz-retorno.md) — 73,9% (17/23) · 52 critérios declarados
  - [retorno-texto-acl.md](especificacoes/aplicacao/retorno-texto-acl.md) — 100% (2/2) · 1 critério declarado
  - [vinculos-cadastro.md](especificacoes/aplicacao/vinculos-cadastro.md) — 100% (2/2) · 4 critérios declarados
  - **casos/** — 89,7% (35/39) · 68 critérios declarados
    - [MODELO.md](especificacoes/aplicacao/casos/MODELO.md) — 100% (1/1) · 0 critérios declarados
    - **acesso/** — 80% (4/5) · 11 critérios declarados
      - [alvos-da-pessoa.md](especificacoes/aplicacao/casos/acesso/alvos-da-pessoa.md) — 100% (1/1) · 0 critérios declarados
      - [atribuir-perfil-administrador.md](especificacoes/aplicacao/casos/acesso/atribuir-perfil-administrador.md) — 100% (1/1) · 1 critério declarado
      - [avaliar-acesso-pelo-evento-atual.md](especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md) — 66,7% (2/3) · 10 critérios declarados
      - [identificar-terminal-local.md](especificacoes/aplicacao/casos/acesso/identificar-terminal-local.md) — 100% (1/1) · 0 critérios declarados
      - [permitir-restauracao-local.md](especificacoes/aplicacao/casos/acesso/permitir-restauracao-local.md) — 100% (1/1) · 0 critérios declarados
    - **equipamentos/** — 100% (2/2) · 3 critérios declarados
      - [cadastrar-patch-observado.md](especificacoes/aplicacao/casos/equipamentos/cadastrar-patch-observado.md) — 100% (1/1) · 0 critérios declarados
      - [conectar-portas.md](especificacoes/aplicacao/casos/equipamentos/conectar-portas.md) — 100% (1/1) · 2 critérios declarados
      - [consultar-conexoes-portas.md](especificacoes/aplicacao/casos/equipamentos/consultar-conexoes-portas.md) — 100% (1/1) · 1 critério declarado
    - **eventos/** — 100% (5/5) · 3 critérios declarados
      - [consultar-evento-atual.md](especificacoes/aplicacao/casos/eventos/consultar-evento-atual.md) — 100% (1/1) · 0 critérios declarados
      - [definir-papeis.md](especificacoes/aplicacao/casos/eventos/definir-papeis.md) — 100% (1/1) · 1 critério declarado
      - [registrar-trocas-evento.md](especificacoes/aplicacao/casos/eventos/registrar-trocas-evento.md) — 100% (1/1) · 0 critérios declarados
      - [simular-troca-etapa.md](especificacoes/aplicacao/casos/eventos/simular-troca-etapa.md) — 100% (1/1) · 0 critérios declarados
      - [trocar-etapa-com-configuracoes.md](especificacoes/aplicacao/casos/eventos/trocar-etapa-com-configuracoes.md) — 100% (1/1) · 1 critério declarado
      - [vincular-participantes.md](especificacoes/aplicacao/casos/eventos/vincular-participantes.md) — 100% (1/1) · 1 critério declarado
    - **instalacao/** — 100% (5/5) · 9 critérios declarados
      - [cadastro-instalacao.md](especificacoes/aplicacao/casos/instalacao/cadastro-instalacao.md) — 100% (1/1) · 0 critérios declarados
      - [consultar-vinculos.md](especificacoes/aplicacao/casos/instalacao/consultar-vinculos.md) — 100% (1/1) · 1 critério declarado
      - [credencial-jev.md](especificacoes/aplicacao/casos/instalacao/credencial-jev.md) — 100% (2/2) · 1 critério declarado
      - [escolha-retorno-local.md](especificacoes/aplicacao/casos/instalacao/escolha-retorno-local.md) — 100% (1/1) · 0 critérios declarados
      - [passos-instalacao.md](especificacoes/aplicacao/casos/instalacao/passos-instalacao.md) — 100% (1/1) · 7 critérios declarados
    - **mesa/** — 100% (10/10) · 0 critérios declarados
      - [ajustar-controle.md](especificacoes/aplicacao/casos/mesa/ajustar-controle.md) — 100% (2/2) · 0 critérios declarados
      - [ajustar-processamento.md](especificacoes/aplicacao/casos/mesa/ajustar-processamento.md) — 100% (1/1) · 0 critérios declarados
      - [ajustar-retorno-simulado.md](especificacoes/aplicacao/casos/mesa/ajustar-retorno-simulado.md) — 100% (1/1) · 0 critérios declarados
      - [comissionar-envio.md](especificacoes/aplicacao/casos/mesa/comissionar-envio.md) — 100% (1/1) · 0 critérios declarados
      - [conferir-capacidade-envio.md](especificacoes/aplicacao/casos/mesa/conferir-capacidade-envio.md) — 100% (1/1) · 0 critérios declarados
      - [conferir-patch-salvo.md](especificacoes/aplicacao/casos/mesa/conferir-patch-salvo.md) — 100% (1/1) · 0 critérios declarados
      - [consulta-limitada-mesa.md](especificacoes/aplicacao/casos/mesa/consulta-limitada-mesa.md) — 100% (1/1) · 0 critérios declarados
      - [consultar-controles.md](especificacoes/aplicacao/casos/mesa/consultar-controles.md) — 100% (2/2) · 0 critérios declarados
      - [consultar-nivel.md](especificacoes/aplicacao/casos/mesa/consultar-nivel.md) — 100% (1/1) · 0 critérios declarados
      - [consultar-processamentos.md](especificacoes/aplicacao/casos/mesa/consultar-processamentos.md) — 100% (1/1) · 0 critérios declarados
      - [definir-mute-contribuicao.md](especificacoes/aplicacao/casos/mesa/definir-mute-contribuicao.md) — 100% (1/1) · 0 critérios declarados
      - [executar-ajustes-supervisionados.md](especificacoes/aplicacao/casos/mesa/executar-ajustes-supervisionados.md) — 100% (1/1) · 0 critérios declarados
      - [fader-envio-simulado.md](especificacoes/aplicacao/casos/mesa/fader-envio-simulado.md) — 100% (1/1) · 0 critérios declarados
      - [sessao-controle-retorno.md](especificacoes/aplicacao/casos/mesa/sessao-controle-retorno.md) — 100% (1/1) · 0 critérios declarados
      - [sessao-estado-mesa.md](especificacoes/aplicacao/casos/mesa/sessao-estado-mesa.md) — 100% (1/1) · 0 critérios declarados
      - [sessao-retorno-simulado.md](especificacoes/aplicacao/casos/mesa/sessao-retorno-simulado.md) — 100% (1/1) · 0 critérios declarados
      - [sessao-retorno.md](especificacoes/aplicacao/casos/mesa/sessao-retorno.md) — 100% (1/1) · 0 critérios declarados
    - **pessoas/** — 100% (1/1) · 3 critérios declarados
      - [vincular-equipamentos.md](especificacoes/aplicacao/casos/pessoas/vincular-equipamentos.md) — 100% (1/1) · 1 critério declarado
      - [vincular-equipes.md](especificacoes/aplicacao/casos/pessoas/vincular-equipes.md) — 100% (1/1) · 1 critério declarado
      - [vincular-papeis.md](especificacoes/aplicacao/casos/pessoas/vincular-papeis.md) — 100% (1/1) · 1 critério declarado
    - **voz/** — 81,3% (13/16) · 39 critérios declarados
      - [avaliar-gravacoes.md](especificacoes/aplicacao/casos/voz/avaliar-gravacoes.md) — Sem entrega vinculada
      - [consultar-entrada-usb-mesa.md](especificacoes/aplicacao/casos/voz/consultar-entrada-usb-mesa.md) — 100% (1/1) · 0 critérios declarados
      - [consultar-entradas-computador.md](especificacoes/aplicacao/casos/voz/consultar-entradas-computador.md) — 100% (1/1) · 1 critério declarado
      - [consultar-mesa-por-voz.md](especificacoes/aplicacao/casos/voz/consultar-mesa-por-voz.md) — 100% (1/1) · 0 critérios declarados
      - [escolher-comando-pessoa.md](especificacoes/aplicacao/casos/voz/escolher-comando-pessoa.md) — 100% (1/1) · 0 critérios declarados
      - [escutar-palavra-de-aviso.md](especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md) — 75% (3/4) · 25 critérios declarados
      - [executar-acao-cadastro.md](especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md) — 100% (1/1) · 4 critérios declarados
      - [executar-cadastro-voz.md](especificacoes/aplicacao/casos/voz/executar-cadastro-voz.md) — 50% (1/2) · 0 critérios declarados
      - [executar-pedido-pelo-laco.md](especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md) — 66,7% (2/3) · 6 critérios declarados
      - [gravar-escuta.md](especificacoes/aplicacao/casos/voz/gravar-escuta.md) — Sem entrega vinculada
      - [limpar-registros-voz.md](especificacoes/aplicacao/casos/voz/limpar-registros-voz.md) — Sem entrega vinculada
      - [listar-candidatos-cadastro.md](especificacoes/aplicacao/casos/voz/listar-candidatos-cadastro.md) — 100% (1/1) · 0 critérios declarados
      - [listar-entradas-computador.md](especificacoes/aplicacao/casos/voz/listar-entradas-computador.md) — 100% (1/1) · 2 critérios declarados
      - [piloto-retorno-simulado.md](especificacoes/aplicacao/casos/voz/piloto-retorno-simulado.md) — 100% (1/1) · 0 critérios declarados
      - [registrar-desfecho-piloto.md](especificacoes/aplicacao/casos/voz/registrar-desfecho-piloto.md) — 100% (1/1) · 0 critérios declarados
      - [registrar-pedido-simulado.md](especificacoes/aplicacao/casos/voz/registrar-pedido-simulado.md) — 100% (1/1) · 0 critérios declarados
      - [resolver-entrada-da-pessoa.md](especificacoes/aplicacao/casos/voz/resolver-entrada-da-pessoa.md) — 100% (1/1) · 0 critérios declarados
      - [rotear-pedido-por-tipo.md](especificacoes/aplicacao/casos/voz/rotear-pedido-por-tipo.md) — 100% (2/2) · 1 critério declarado
      - [selecionar-candidatos-cadastro.md](especificacoes/aplicacao/casos/voz/selecionar-candidatos-cadastro.md) — 100% (1/1) · 0 critérios declarados
      - [sessao-piloto-voz.md](especificacoes/aplicacao/casos/voz/sessao-piloto-voz.md) — 100% (1/1) · 0 critérios declarados
      - [testar-voz-piloto.md](especificacoes/aplicacao/casos/voz/testar-voz-piloto.md) — 100% (1/1) · 0 critérios declarados
      - [transcrever-arquivo-local.md](especificacoes/aplicacao/casos/voz/transcrever-arquivo-local.md) — 100% (1/1) · 0 critérios declarados
  - **mesa/** — 100% (1/1) · 1 critério declarado
    - [mute-contribuicoes.md](especificacoes/aplicacao/mesa/mute-contribuicoes.md) — 100% (1/1) · 1 critério declarado
- **dominio/** — 85,7% (42/49) · 118 critérios declarados
  - [formato.md](especificacoes/dominio/formato.md) — 100% (1/1) · 0 critérios declarados
  - [indice.md](especificacoes/dominio/indice.md) — Sem entrega vinculada
  - [inventario-metodos.md](especificacoes/dominio/inventario-metodos.md) — Sem entrega vinculada
  - [mapa-gerado.md](especificacoes/dominio/mapa-gerado.md) — Sem entrega vinculada
  - **acesso/** — 81,8% (9/11) · 24 critérios declarados
    - [gestao-acesso.md](especificacoes/dominio/acesso/gestao-acesso.md) — 81,8% (9/11) · 22 critérios declarados
    - [permissao.md](especificacoes/dominio/acesso/permissao.md) — 100% (2/2) · 0 critérios declarados
    - [regra-acesso.md](especificacoes/dominio/acesso/regra-acesso.md) — 100% (2/2) · 2 critérios declarados
  - **analise/** — 100% (10/10) · 17 critérios declarados
    - [aviso-microfonia.md](especificacoes/dominio/analise/aviso-microfonia.md) — 100% (1/1) · 3 critérios declarados
    - [registro-operacional.md](especificacoes/dominio/analise/registro-operacional.md) — 100% (8/8) · 11 critérios declarados
    - [sugestao-equalizacao.md](especificacoes/dominio/analise/sugestao-equalizacao.md) — 100% (1/1) · 3 critérios declarados
  - **equipamentos/** — 80% (4/5) · 4 critérios declarados
    - [conjunto-equipamentos.md](especificacoes/dominio/equipamentos/conjunto-equipamentos.md) — 0% (0/1) · 0 critérios declarados
    - [equipamento-conector.md](especificacoes/dominio/equipamentos/equipamento-conector.md) — 100% (2/2) · 0 critérios declarados
    - [equipamento-entrada.md](especificacoes/dominio/equipamentos/equipamento-entrada.md) — 100% (1/1) · 0 critérios declarados
    - [equipamento-saida.md](especificacoes/dominio/equipamentos/equipamento-saida.md) — 100% (1/1) · 0 critérios declarados
    - [equipamento.md](especificacoes/dominio/equipamentos/equipamento.md) — 80% (4/5) · 4 critérios declarados
  - **eventos/** — 92,9% (13/14) · 39 critérios declarados
    - [calendario.md](especificacoes/dominio/eventos/calendario.md) — 100% (2/2) · 9 critérios declarados
    - [etapa.md](especificacoes/dominio/eventos/etapa.md) — 90,9% (10/11) · 22 critérios declarados
    - [evento.md](especificacoes/dominio/eventos/evento.md) — 100% (7/7) · 7 critérios declarados
    - [participante-evento.md](especificacoes/dominio/eventos/participante-evento.md) — 100% (2/2) · 0 critérios declarados
    - [uso-equipamento-evento.md](especificacoes/dominio/eventos/uso-equipamento-evento.md) — 100% (2/2) · 1 critério declarado
  - **instalacao/** — 100% (8/8) · 11 critérios declarados
    - [conexao-mesa.md](especificacoes/dominio/instalacao/conexao-mesa.md) — 100% (1/1) · 1 critério declarado
    - [conexao-portas.md](especificacoes/dominio/instalacao/conexao-portas.md) — 100% (2/2) · 3 critérios declarados
    - [configuracoes-instalacao.md](especificacoes/dominio/instalacao/configuracoes-instalacao.md) — 100% (2/2) · 0 critérios declarados
    - [via-interna.md](especificacoes/dominio/instalacao/via-interna.md) — Sem entrega vinculada
    - [vinculo-entrada.md](especificacoes/dominio/instalacao/vinculo-entrada.md) — 100% (3/3) · 5 critérios declarados
    - [vinculo-retorno.md](especificacoes/dominio/instalacao/vinculo-retorno.md) — 100% (1/1) · 2 critérios declarados
  - **mesa/** — 69,2% (9/13) · 6 critérios declarados
    - [canal.md](especificacoes/dominio/mesa/canal.md) — Sem entrega vinculada
    - [colecao-configuracoes.md](especificacoes/dominio/mesa/colecao-configuracoes.md) — Sem entrega vinculada
    - [configuracao-salva.md](especificacoes/dominio/mesa/configuracao-salva.md) — 100% (1/1) · 0 critérios declarados
    - [entrada-digital.md](especificacoes/dominio/mesa/entrada-digital.md) — Sem entrega vinculada
    - [envio.md](especificacoes/dominio/mesa/envio.md) — 75% (3/4) · 0 critérios declarados
    - [equipamento-mesa.md](especificacoes/dominio/mesa/equipamento-mesa.md) — 100% (1/1) · 0 critérios declarados
    - [preset.md](especificacoes/dominio/mesa/preset.md) — 0% (0/2) · 0 critérios declarados
    - [recursos-agrupamento.md](especificacoes/dominio/mesa/recursos-agrupamento.md) — Sem entrega vinculada
    - [referencia-preset-externo.md](especificacoes/dominio/mesa/referencia-preset-externo.md) — 0% (0/1) · 0 critérios declarados
    - [roteamento-mesa.md](especificacoes/dominio/mesa/roteamento-mesa.md) — 75% (3/4) · 6 critérios declarados
    - [saida-digital.md](especificacoes/dominio/mesa/saida-digital.md) — Sem entrega vinculada
    - [vinculo-estereo.md](especificacoes/dominio/mesa/vinculo-estereo.md) — Sem entrega vinculada
    - **grupos/** — Sem entrega vinculada
      - [grupo-automix.md](especificacoes/dominio/mesa/grupos/grupo-automix.md) — Sem entrega vinculada
      - [grupo-mute.md](especificacoes/dominio/mesa/grupos/grupo-mute.md) — Sem entrega vinculada
      - [grupo-vca.md](especificacoes/dominio/mesa/grupos/grupo-vca.md) — Sem entrega vinculada
      - [grupo-view.md](especificacoes/dominio/mesa/grupos/grupo-view.md) — Sem entrega vinculada
      - [subgrupo.md](especificacoes/dominio/mesa/grupos/subgrupo.md) — Sem entrega vinculada
    - **processamentos/** — 100% (1/1) · 0 critérios declarados
      - [banda-equalizacao.md](especificacoes/dominio/mesa/processamentos/banda-equalizacao.md) — Sem entrega vinculada
      - [compressor.md](especificacoes/dominio/mesa/processamentos/compressor.md) — 100% (1/1) · 0 critérios declarados
      - [de-esser.md](especificacoes/dominio/mesa/processamentos/de-esser.md) — 100% (1/1) · 0 critérios declarados
      - [equalizador-grafico.md](especificacoes/dominio/mesa/processamentos/equalizador-grafico.md) — Sem entrega vinculada
      - [equalizador.md](especificacoes/dominio/mesa/processamentos/equalizador.md) — 100% (1/1) · 0 critérios declarados
      - [gate.md](especificacoes/dominio/mesa/processamentos/gate.md) — 100% (1/1) · 0 critérios declarados
      - [passa-altas.md](especificacoes/dominio/mesa/processamentos/passa-altas.md) — 100% (1/1) · 0 critérios declarados
      - [passa-baixas.md](especificacoes/dominio/mesa/processamentos/passa-baixas.md) — 100% (1/1) · 0 critérios declarados
      - [processador-efeito.md](especificacoes/dominio/mesa/processamentos/processador-efeito.md) — Sem entrega vinculada
  - **pessoas/** — 60% (3/5) · 0 critérios declarados
    - [equipe.md](especificacoes/dominio/pessoas/equipe.md) — 100% (2/2) · 0 critérios declarados
    - [papel.md](especificacoes/dominio/pessoas/papel.md) — 100% (2/2) · 0 critérios declarados
    - [pessoa.md](especificacoes/dominio/pessoas/pessoa.md) — 66,7% (2/3) · 0 critérios declarados
    - [vinculo-pessoa-preset.md](especificacoes/dominio/pessoas/vinculo-pessoa-preset.md) — 0% (0/1) · 0 critérios declarados
  - **voz/** — 100% (9/9) · 17 critérios declarados
    - [canal-captura.md](especificacoes/dominio/voz/canal-captura.md) — 100% (1/1) · 0 critérios declarados
    - [configuracao-servico-voz.md](especificacoes/dominio/voz/configuracao-servico-voz.md) — 100% (2/2) · 1 critério declarado
    - [entrada-audio.md](especificacoes/dominio/voz/entrada-audio.md) — 100% (1/1) · 0 critérios declarados
    - [entrada-usb-mesa.md](especificacoes/dominio/voz/entrada-usb-mesa.md) — 100% (2/2) · 2 critérios declarados
    - [origem-microfone-mesa.md](especificacoes/dominio/voz/origem-microfone-mesa.md) — 100% (1/1) · 3 critérios declarados
    - [origem-voz.md](especificacoes/dominio/voz/origem-voz.md) — 100% (2/2) · 3 critérios declarados
    - [vinculo-entrada-computador.md](especificacoes/dominio/voz/vinculo-entrada-computador.md) — 100% (4/4) · 8 critérios declarados
- **infra/** — 76,9% (10/13) · 39 critérios declarados
  - [aderencia.md](especificacoes/infra/aderencia.md) — 100% (5/5) · 33 critérios declarados
  - [governanca-agentes.md](especificacoes/infra/governanca-agentes.md) — 62,5% (5/8) · 5 critérios declarados
  - [revisao-de-metas.md](especificacoes/infra/revisao-de-metas.md) — 100% (1/1) · 0 critérios declarados
  - [seguranca-repositorio.md](especificacoes/infra/seguranca-repositorio.md) — 100% (1/1) · 1 critério declarado
- **integracoes/** — 73,2% (30/41) · 56 critérios declarados
  - [analisador-espectral.md](especificacoes/integracoes/analisador-espectral.md) — 100% (2/2) · 6 critérios declarados
  - [capacidade-mesa.md](especificacoes/integracoes/capacidade-mesa.md) — 100% (1/1) · 1 critério declarado
  - [capturador-audio.md](especificacoes/integracoes/capturador-audio.md) — 75% (3/4) · 12 critérios declarados
  - [porta-mesa.md](especificacoes/integracoes/porta-mesa.md) — 100% (3/3) · 1 critério declarado
  - [transcritor-audio.md](especificacoes/integracoes/transcritor-audio.md) — 100% (2/2) · 1 critério declarado
  - **adapters/** — 67,6% (23/34) · 35 critérios declarados
    - [README.md](especificacoes/integracoes/adapters/README.md) — Sem entrega vinculada
    - [jev.md](especificacoes/integracoes/adapters/jev.md) — 71,4% (5/7) · 7 critérios declarados
    - [parakeet.md](especificacoes/integracoes/adapters/parakeet.md) — 100% (3/3) · 3 critérios declarados
    - [soundcraft-ui-ferramentas.md](especificacoes/integracoes/adapters/soundcraft-ui-ferramentas.md) — 50% (1/2) · 2 critérios declarados
    - [soundcraft-ui.md](especificacoes/integracoes/adapters/soundcraft-ui.md) — 59,1% (13/22) · 22 critérios declarados
    - [whisper.md](especificacoes/integracoes/adapters/whisper.md) — 100% (2/2) · 1 critério declarado
- **interfaces/** — 87,5% (21/24) · 45 critérios declarados
  - [indice.md](especificacoes/interfaces/indice.md) — 75% (3/4) · 2 critérios declarados
  - [instalador.md](especificacoes/interfaces/instalador.md) — 100% (2/2) · 3 critérios declarados
  - **api-local/** — 0% (0/2) · 0 critérios declarados
    - [especificacao.md](especificacoes/interfaces/api-local/especificacao.md) — 0% (0/2) · 0 critérios declarados
  - **cli/** — 100% (17/17) · 12 critérios declarados
    - [especificacao.md](especificacoes/interfaces/cli/especificacao.md) — 100% (17/17) · 12 critérios declarados
  - **tui/** — 100% (6/6) · 28 critérios declarados
    - [especificacao.md](especificacoes/interfaces/tui/especificacao.md) — 100% (6/6) · 28 critérios declarados

</details>

<details>
<summary>estado/ — 62,5% (5/8) · 7 critérios declarados</summary>

- [README.md](estado/README.md) — 100% (2/2) · 7 critérios declarados
- [entregas.md](estado/entregas.md) — Sem entrega vinculada
- [governanca-agentes.md](estado/governanca-agentes.md) — 50% (3/6) · 0 critérios declarados
- [melhorias-scripts.md](estado/melhorias-scripts.md) — 0% (0/1) · 0 critérios declarados
- [regras-arquitetura-ci.md](estado/regras-arquitetura-ci.md) — 0% (0/1) · 0 critérios declarados

</details>

<details>
<summary>historico/ — Sem entrega vinculada</summary>

- [README.md](historico/README.md) — Sem entrega vinculada
- [analises-anteriores.md](historico/analises-anteriores.md) — Sem entrega vinculada
- [arquitetura-anterior.md](historico/arquitetura-anterior.md) — Sem entrega vinculada
- [eap-reconstrucao-ate-2026-11-30.md](historico/eap-reconstrucao-ate-2026-11-30.md) — Sem entrega vinculada
- [plano-execucao-2026-11-28-a-30.md](historico/plano-execucao-2026-11-28-a-30.md) — Sem entrega vinculada
- [plano-execucao-ate-2026-11-27.md](historico/plano-execucao-ate-2026-11-27.md) — Sem entrega vinculada
- [suas-pendencias-ate-2026-11-30.md](historico/suas-pendencias-ate-2026-11-30.md) — Sem entrega vinculada
- **jev/** — Sem entrega vinculada
  - [inventario.md](historico/jev/inventario.md) — Sem entrega vinculada
  - [matriz.md](historico/jev/matriz.md) — Sem entrega vinculada
  - [plano.md](historico/jev/plano.md) — Sem entrega vinculada
- **sistema-anterior/** — Sem entrega vinculada
  - [README.md](historico/sistema-anterior/README.md) — Sem entrega vinculada
  - [diagramas.md](historico/sistema-anterior/diagramas.md) — Sem entrega vinculada
  - [mapa-dados-sqlite.md](historico/sistema-anterior/mapa-dados-sqlite.md) — Sem entrega vinculada
  - [medicao-de-voz.md](historico/sistema-anterior/medicao-de-voz.md) — Sem entrega vinculada
  - [roteiro-piloto-local.md](historico/sistema-anterior/roteiro-piloto-local.md) — Sem entrega vinculada
  - **dominio/** — Sem entrega vinculada
    - [README.md](historico/sistema-anterior/dominio/README.md) — Sem entrega vinculada
    - **instalacao/** — Sem entrega vinculada
      - [dispositivo-fisico.md](historico/sistema-anterior/dominio/instalacao/dispositivo-fisico.md) — Sem entrega vinculada
      - [ligacao-sinal.md](historico/sistema-anterior/dominio/instalacao/ligacao-sinal.md) — Sem entrega vinculada
      - [ponto-sinal.md](historico/sistema-anterior/dominio/instalacao/ponto-sinal.md) — Sem entrega vinculada
    - **pessoas/** — Sem entrega vinculada
      - [equipe.md](historico/sistema-anterior/dominio/pessoas/equipe.md) — Sem entrega vinculada
      - [integrante-equipe.md](historico/sistema-anterior/dominio/pessoas/integrante-equipe.md) — Sem entrega vinculada
      - [papel-integrante.md](historico/sistema-anterior/dominio/pessoas/papel-integrante.md) — Sem entrega vinculada
      - [papel.md](historico/sistema-anterior/dominio/pessoas/papel.md) — Sem entrega vinculada
      - [pessoa.md](historico/sistema-anterior/dominio/pessoas/pessoa.md) — Sem entrega vinculada
    - **retornos/** — Sem entrega vinculada
      - [configuracao-aux.md](historico/sistema-anterior/dominio/retornos/configuracao-aux.md) — Sem entrega vinculada
      - [retorno.md](historico/sistema-anterior/dominio/retornos/retorno.md) — Sem entrega vinculada
      - [vinculo-retorno.md](historico/sistema-anterior/dominio/retornos/vinculo-retorno.md) — Sem entrega vinculada
    - **sessoes/** — Sem entrega vinculada
      - [entrada-fonte.md](historico/sistema-anterior/dominio/sessoes/entrada-fonte.md) — Sem entrega vinculada
      - [equipe-sessao.md](historico/sistema-anterior/dominio/sessoes/equipe-sessao.md) — Sem entrega vinculada
      - [papel-sessao.md](historico/sistema-anterior/dominio/sessoes/papel-sessao.md) — Sem entrega vinculada
      - [participante-sessao.md](historico/sistema-anterior/dominio/sessoes/participante-sessao.md) — Sem entrega vinculada
      - [proposta-voz.md](historico/sistema-anterior/dominio/sessoes/proposta-voz.md) — Sem entrega vinculada
      - [sessao.md](historico/sistema-anterior/dominio/sessoes/sessao.md) — Sem entrega vinculada
      - [vinculo-fonte.md](historico/sistema-anterior/dominio/sessoes/vinculo-fonte.md) — Sem entrega vinculada
  - **especificacoes/** — Sem entrega vinculada
    - [anthropic.md](historico/sistema-anterior/especificacoes/anthropic.md) — Sem entrega vinculada
    - [ativacao-textual.md](historico/sistema-anterior/especificacoes/ativacao-textual.md) — Sem entrega vinculada
    - [backup-local.md](historico/sistema-anterior/especificacoes/backup-local.md) — Sem entrega vinculada
    - [cadastro-retornos.md](historico/sistema-anterior/especificacoes/cadastro-retornos.md) — Sem entrega vinculada
    - [cadastro-sessao.md](historico/sistema-anterior/especificacoes/cadastro-sessao.md) — Sem entrega vinculada
    - [caminhos-fisicos.md](historico/sistema-anterior/especificacoes/caminhos-fisicos.md) — Sem entrega vinculada
    - [captura-cadastro.md](historico/sistema-anterior/especificacoes/captura-cadastro.md) — Sem entrega vinculada
    - [comandos-servico-local.md](historico/sistema-anterior/especificacoes/comandos-servico-local.md) — Sem entrega vinculada
    - [conexao-configuracao.md](historico/sistema-anterior/especificacoes/conexao-configuracao.md) — Sem entrega vinculada
    - [configuracao-voz-servico.md](historico/sistema-anterior/especificacoes/configuracao-voz-servico.md) — Sem entrega vinculada
    - [diagnostico-voz.md](historico/sistema-anterior/especificacoes/diagnostico-voz.md) — Sem entrega vinculada
    - [equipes-sessoes.md](historico/sistema-anterior/especificacoes/equipes-sessoes.md) — Sem entrega vinculada
    - [escala-fader.md](historico/sistema-anterior/especificacoes/escala-fader.md) — Sem entrega vinculada
    - [evolucao-interface-cadastros.md](historico/sistema-anterior/especificacoes/evolucao-interface-cadastros.md) — Sem entrega vinculada
    - [fim-de-fala.md](historico/sistema-anterior/especificacoes/fim-de-fala.md) — Sem entrega vinculada
    - [fluxo-simulado.md](historico/sistema-anterior/especificacoes/fluxo-simulado.md) — Sem entrega vinculada
    - [gemini.md](historico/sistema-anterior/especificacoes/gemini.md) — Sem entrega vinculada
    - [inicializacao-windows.md](historico/sistema-anterior/especificacoes/inicializacao-windows.md) — Sem entrega vinculada
    - [integracao-jev.md](historico/sistema-anterior/especificacoes/integracao-jev.md) — Sem entrega vinculada
    - [llm-configuracao-limites.md](historico/sistema-anterior/especificacoes/llm-configuracao-limites.md) — Sem entrega vinculada
    - [llm-servico.md](historico/sistema-anterior/especificacoes/llm-servico.md) — Sem entrega vinculada
    - [menu-terminal.md](historico/sistema-anterior/especificacoes/menu-terminal.md) — Sem entrega vinculada
    - [mesa-simulada.md](historico/sistema-anterior/especificacoes/mesa-simulada.md) — Sem entrega vinculada
    - [multiplas-entradas.md](historico/sistema-anterior/especificacoes/multiplas-entradas.md) — Sem entrega vinculada
    - [observacao-parcial-mesa.md](historico/sistema-anterior/especificacoes/observacao-parcial-mesa.md) — Sem entrega vinculada
    - [openai.md](historico/sistema-anterior/especificacoes/openai.md) — Sem entrega vinculada
    - [orquestracao-voz.md](historico/sistema-anterior/especificacoes/orquestracao-voz.md) — Sem entrega vinculada
    - [painel-local.md](historico/sistema-anterior/especificacoes/painel-local.md) — Sem entrega vinculada
    - [passagem-guiada.md](historico/sistema-anterior/especificacoes/passagem-guiada.md) — Sem entrega vinculada
    - [poc-jev.md](historico/sistema-anterior/especificacoes/poc-jev.md) — Sem entrega vinculada
    - [politica-modos.md](historico/sistema-anterior/especificacoes/politica-modos.md) — Sem entrega vinculada
    - [provedores-llm.md](historico/sistema-anterior/especificacoes/provedores-llm.md) — Sem entrega vinculada
    - [recuperacao-servico.md](historico/sistema-anterior/especificacoes/recuperacao-servico.md) — Sem entrega vinculada
    - [respostas-individuais.md](historico/sistema-anterior/especificacoes/respostas-individuais.md) — Sem entrega vinculada
    - [servico-local.md](historico/sistema-anterior/especificacoes/servico-local.md) — Sem entrega vinculada
    - [validacao-ferramentas.md](historico/sistema-anterior/especificacoes/validacao-ferramentas.md) — Sem entrega vinculada
    - [voz-no-servico.md](historico/sistema-anterior/especificacoes/voz-no-servico.md) — Sem entrega vinculada
    - [voz-persistente.md](historico/sistema-anterior/especificacoes/voz-persistente.md) — Sem entrega vinculada

</details>

<details>
<summary>referencias/ — 25% (2/8) · 0 critérios declarados</summary>

- [Manual.pdf](referencias/Manual.pdf) — Sem entrega vinculada
- [README.md](referencias/README.md) — Sem entrega vinculada
- [pesquisa-eq-assistida.md](referencias/pesquisa-eq-assistida.md) — 25% (2/8) · 0 critérios declarados
- [soundcraft-ui-biblioteca-7.0.3.md](referencias/soundcraft-ui-biblioteca-7.0.3.md) — Sem entrega vinculada

</details>

<!-- fim:eap-documentacao -->
