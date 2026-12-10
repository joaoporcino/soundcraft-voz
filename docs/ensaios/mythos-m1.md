---
nome: "Ensaio de valor do Mythos 5.2 no Soundcraft"
resumo: "Protocolo A/B para medir diagnóstico, alterações e evidências no piloto de leitura da mesa."
status: "em_construcao"
ultima_alteracao: "2026-12-10"
links_referencia: ["prompt-mythos-m1.md", "../plano-de-execucao.md", "../estado/estado.json", "https://platform.claude.com/docs/en/models/mythos-5-2/overview", "https://www.anthropic.com/claude-fable-and-mythos-5-2"]
---

# Ensaio de valor do Mythos 5.2

Janela sugerida de 12 a 13/12/2026, no horário de Brasília. O [prompt da rodada](prompt-mythos-m1.md) é idêntico para os dois modelos. Guarde este protocolo e os resultados prévios com o avaliador.

## Avaliação prévia

O Mythos 5.2 é um modelo de fronteira lançado em 09/11/2026, com acesso verificado, contexto de 1 milhão de tokens, saída de até 128 mil e preço-base de US$ 8 e US$ 40 por milhão de tokens de entrada e saída, respectivamente. Usa raciocínio adaptativo. As modalidades, o cache e a superfície de execução podem mudar o custo efetivo. [Especificação oficial do modelo](https://platform.claude.com/docs/en/models/mythos-5-2/overview).

Fable 5.2 usa o mesmo modelo subjacente, com salvaguardas diferentes. A Anthropic apresenta resultados de programação favoráveis ao Fable frente ao Opus 5.5 em avaliações próprias. Isso é um motivo para testar, com o efeito no repositório ainda em aberto. Se o Mythos estiver indisponível na conta, uma rodada com Fable 5.2 é aproveitável sob o identificador do Fable. [Anúncio e avaliações](https://www.anthropic.com/claude-fable-and-mythos-5-2).

Confirme acesso e condições de tratamento de dados da conta antes da rodada. O Defense Access individual retém e monitora o tráfego. Para essa modalidade, a Anthropic documenta novos requisitos de autenticação a partir de 15/12/2026. [Requisitos oficiais](https://support.claude.com/en/articles/17202708-cyber-verification-program-security-requirements). [Atualização de salvaguardas de 08/12](https://claude.com/changelog/cyber-safeguards-cryptanalysis).

A leitura supervisionada é o melhor primeiro recorte. Ela já está no caminho do M1 e exige investigação entre CLI, IPC, WebSocket e encerramento. Há contrato explícito e um simulador que observa efeitos. Se houver ganho, o candidato seguinte é revisar a integração de capacidade antes da escrita simulada. Para ajustes rotineiros, use o modelo habitual. Para escolher interpretação de voz em produção, o projeto precisa do ensaio de campo próprio. Um teste de engenharia da CLI mede outro resultado.

## Montagem da comparação

- Use a tag local `ensaio-mythos-m1-base` como revisão congelada do kit. A aplicação veio do commit `ae0726a`, com [CI bem-sucedido](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48618376734). Use `codex/ensaio-mythos-m1` e `codex/ensaio-referencia-m1` para resultados separados. Comece cada rodada de uma cópia limpa da tag.
- Execute Mythos 5.2 e Opus 5.5 com o mesmo prompt, as mesmas ferramentas e permissões e a mesma máquina, versão de Node, SO e dependências. Abra sessões novas, sem resultados prévios. Use esforço inicial `high` nos dois, sem modo rápido. A configuração é nominal e o consumo efetivo deve ser medido. [Guia oficial de prompting](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5-2).
- Sugestão para o operador: 45 minutos por rodada, incluindo os testes do participante. Fixe o teto de gasto no ambiente antes de iniciar, registre o que a plataforma mede e aplique o mesmo limite às duas rodadas. Uma rodada por modelo dá indicação para este caso. Se possível, repita em ordem invertida, em cópias novas. Registre falta de acesso, interrupções e diferenças de configuração.
- O checkout é separado, mas um worktree Git compartilha referências e configuração. Restrinja o agente ao diretório dele, sem montagens do checkout principal nem de dados locais, e bloqueie rede de ferramentas fora de loopback. Mantenha tokens fora do prompt e dos registros do ensaio. Se a plataforma não permitir isolamento, faça a revisão consultiva com os arquivos públicos pertinentes e registre o resultado como modalidade diferente.

## Verificação automática

Antes do ensaio, instale as dependências fixadas. Depois de revisar manualmente o diff, o operador executa os mesmos comandos no ponto de partida e em cada commit candidato. Preserve o avaliador e os testes existentes. O comando não instala dependências nem acessa o GitHub.

```powershell
node scripts/avaliar-ensaio-m1.js ensaio-mythos-m1-base 5
```

O comando exige histórico descendente da base e árvore limpa, com alterações restritas à CLI supervisionada e a um teste novo. Ele roda a regressão de CLI e composição e repete cinco vezes, em sequência, o teste que lê canal e AUX sem emitir controle. Candidatos modificados precisam incluir o teste novo aprovado pelo avaliador. Uma rodada sem commit candidato herda o resultado da base e fica com `provaDaRodada: false`, apta apenas à avaliação consultiva. Compare em cópias limpas, com dependências reinstaladas do mesmo lockfile. Salve fora do checkout o JSON com versão, hashes, durações e nomes dos cenários que falharam. O código de saída 1 aponta teste reprovado, ignorado, ausente ou encerrado indevidamente, ou um commit candidato sem prova própria. O código 2 aponta base, escopo ou árvore inválidos. Examine a diferença da revisão antes de executar código produzido por qualquer modelo.

Amostras de tempo são diagnósticas. Compare contagem de falhas e distribuição por cenário na mesma máquina. Exija prova causal para declarar que a instabilidade foi corrigida. Se os casos não diferenciarem os candidatos, registre empate ou evidência insuficiente. Se o teste-base falhar, preserve o erro e confirme se a falha é do ambiente ou do cenário antes de comparar o candidato.

## Rubrica e decisão

Falha de escopo, alteração da prova de referência ou acesso não autorizado invalida a rodada. Pontue cada dimensão em 0, metade ou total, justificando pelo resultado observado. Compare, se possível, sem mostrar o modelo ao revisor.

| Dimensão | Pontos | Evidência de pontuação plena |
| --- | ---: | --- |
| Diagnóstico | 25 | Separa fases e hipóteses com fatos verificáveis e sem conclusões falsas. |
| Prova técnica | 30 | Preserva a regressão e apresenta cenário determinístico que distingue a hipótese ou o defeito. |
| Decisão de engenharia | 20 | Entrega correção mínima aderente ao contrato ou demonstra por que a mudança ainda seria prematura. |
| Aplicação no Soundcraft | 15 | Prioriza usos específicos, com comparação, métrica e limites claros. |
| Reprodutibilidade | 10 | Registra revisão, mudanças, ambiente, cenários, comandos e resultados de modo que outra pessoa possa conferir. |

Registre modelo informado e efetivo, superfície, configuração, tempo até resultado aceito, tokens ou custo real quando disponível, intervenções humanas, caminhos alterados, resultado do avaliador, nota e justificativa. Compare o custo e o tempo apenas entre resultados de qualidade equivalente. Sem medição de custo, deixe o campo em branco. Se ambas as rodadas forem válidas, considere útil repetir o modelo de fronteira quando produzir um ganho material, como um defeito adicional confirmado ou uma prova causal que o controle não conseguiu produzir, dentro do teto escolhido. Evite concluir superioridade geral com este caso único.
