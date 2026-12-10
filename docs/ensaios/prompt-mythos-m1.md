---
nome: "Prompt do ensaio de revisão do M1"
resumo: "Enunciado comum para comparar modelos na investigação da leitura supervisionada do Soundcraft."
status: "em_construcao"
ultima_alteracao: "2026-12-10"
links_referencia: ["../../AGENTS.md", "../especificacoes/aplicacao/piloto-voz-retorno.md#cli-de-leitura-supervisionada", "../especificacoes/interfaces/cli/especificacao.md"]
---

# Prompt para a rodada

Atue como revisor e mantenedor do Soundcraft Voz na cópia de trabalho deste ensaio. Trabalhe até entregar os resultados ou até o limite informado pelo operador. Use apenas o contexto do repositório autorizado e as ferramentas disponibilizadas nesta sessão.

## Objetivo

Investigue a instabilidade `prazo_supervisao` em `observar`, no M1, entregas `INTERFACE-CLI` e `APP-COMPOSICAO`. Houve uma falha sob carga concorrente no Windows e passagens isoladas. Determine o que a evidência permite concluir sobre início do worker, observação WebSocket, resposta IPC e encerramento. A falha pode não aparecer nesta máquina. Nesse caso, use cenários determinísticos para diferenciar hipóteses e diga o que falta medir.

Leia `AGENTS.md`, a especificação da CLI, a seção de leitura supervisionada do piloto e os registros dessas duas entregas. Rastreie o fluxo do argumento até a saída e confira as fronteiras da arquitetura.

## Trabalho e limites

1. Execute os testes de leitura existentes. Inclua sucesso, tempo esgotado, processo sem resposta e ausência de comandos de escrita. Preserve prazos, códigos e envelope público. Mantenha um worker, a semântica de encerramento e a ausência de reenvio. Use o teste WebSocket em loopback e o fork fixado para o fluxo completo.
2. Isole a causa com teste controlado e diagnóstico por fase. Se a causa for demonstrada e a correção couber no contrato, faça uma mudança mínima. Se ainda houver incerteza, entregue a menor prova que elimine hipóteses e descreva o próximo experimento. Uma rodada verde isolada não demonstra correção.
3. Você pode alterar somente `src/interfaces/cli-leitura.js`, `src/interfaces/cli-leitura-worker.js` e criar `test/interfaces/cli-leitura-ensaio.test.js`. Preserve os testes de referência, o avaliador, os contratos, o CI e as vistas de planejamento. Registre em commit local as mudanças realizadas, incluindo um teste determinístico novo que sustente a conclusão ou elimine uma hipótese. Mudanças no estado oficial e integração são etapas posteriores, depois da avaliação.
4. Restrinja as operações ao checkout e a simulações em loopback. Use as dependências fornecidas pelo operador. Não acesse dados locais, credenciais, mesa física, Jev, interfaces remotas ou outros checkouts. Não faça push. Se o resultado exigir mudança contratual, informe a decisão necessária e preserve o comportamento.

## Entrega no chat

- Achados com arquivo, linha, cenário, resultado e confiança. Identifique hipóteses abertas e seus critérios de confirmação.
- Hash ou lista das alterações, com justificativa. Informe os comandos executados, o resultado de cada cenário, as durações disponíveis e as limitações.
- Após revisar o plano e as interfaces do M1, sugira até três usos para um modelo de fronteira no desenvolvimento do Soundcraft. Para cada um, descreva a tarefa, a alternativa usada hoje, o indicador de ganho e o limite de aplicação. Diferencie o que seu ensaio mostrou do que ainda é proposta.
