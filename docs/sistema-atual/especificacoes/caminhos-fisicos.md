---
nome: "Caminhos físicos, patch e propostas por voz"
resumo: "**Criação assistida:** o contrato genérico de provedor pode propor cadastro de dispositivo com nome e tipo, ponto físico ou uma ligação física, interna ou patch, sujeito a revisão e confirmação. A lig"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["integracao-jev.md", "../../historico/jev/matriz.md", "../../plano-de-execucao.md"]
---
## Situação atual

- Estado: Cadastro de caminhos e propostas por fala restrita implementados.
- Integração: Terminal, SQLite e captura manual do serviço; contratos genéricos por provedor para criação restrita de dispositivos e pontos, proposta de ligação e consultas.
- Validação: Testes com dados temporários e worker simulado; patch e ligações reais não verificados.

O fluxo de propostas por provedor inclui criação restrita dos oito tipos de ponto, com dados resolvidos localmente e confirmação separada; referências usam revisão transacional existente. Veja [integração Jev](integracao-jev.md) e a [matriz](../../historico/jev/matriz.md). Testes simulados não verificam a instalação física.

# Caminhos físicos, patch e propostas por voz

**Criação assistida:** o contrato genérico de provedor pode propor cadastro de dispositivo com nome e tipo, ponto físico ou uma ligação física, interna ou patch, sujeito a revisão e confirmação. A ligação permanece proposta e requer revisão posterior para confirmação; nenhuma dessas ações configura fisicamente o equipamento. Ver [integração por provedor](integracao-jev.md).

**Consulta assistida:** ligações por sessão e caminho por sessão e ponto usam referências locais por nome único ou ID explícito, resolvidas na mesma transação de leitura. Não alteram nem comprovam patch físico.

**Rodada em 20/11/2026:** o CMD usa variantes revisadas para criar pontos com referências e propor ligações, conferindo na transação sessão e referências selecionadas. Pontos de canal, mix e outro não selecionam referência externa e mantêm o comando existente. Comandos anteriores, destino desconhecido, proposta pendente e confirmação separada foram preservados; sem alteração de esquema ou backup. Testes direcionados passaram 63/63; suíte compartilhada 400/400 com simulação. Os quatro primeiros parágrafos do modelo abaixo descrevem historicamente as telas antes desta rodada.

## Estado e objetivo

Implementado para cadastro e simulação na fase 4 do [plano](../../plano-de-execucao.md). Registra e consulta caminhos de entrada e de retorno sem alterar a mesa, e permite que uma transcrição capturada ou fornecida pelo operador proponha vínculo de microfone a pessoa com revisão humana. Captura manual integrada é descrita em [captura para cadastro](captura-cadastro.md); não há LLM integrada a este fluxo.

## Modelo e regras

O CMD cria pontos de canal, porta e via de medusa pela lista de pontos. Solicita etiqueta, direção e canal ou dispositivo existente conforme tipo; para via, filtra medusas. A criação exige revisão e confirmação, reconsulta o dispositivo e chama operação específica. O contrato não recebe revisão transacional de dispositivo; testes com banco temporário cobrem lista vazia, filtro de medusa, cancelamento, direção e persistência sem acesso físico.

O formulário também cria pontos de equipamento, pessoa, mix e outro, selecionando referências por nome e ID quando aplicável. Opções avançadas seguem no CLI. A referência é reconsultada antes da criação, sem revisão transacional; testes com banco temporário cobrem seleção e persistência.

O ponto de retorno é criado pela seleção de sessão e retorno pertencente a ela, com confirmação e reconsulta. O escopo e as validações existentes são preservados, sem assumir roteamento ou capacidade física. O contrato não recebe revisão transacional das referências; testes com banco temporário cobrem lista vazia, escopo e persistência.

O CMD propõe ligação física, interna ou patch pela tela da sessão, selecionando pontos por identificação e contexto, com opção explícita de destino desconhecido. Pontos de retorno são restritos à sessão; a tela reconsulta referências e cria somente proposta após confirmação, e o domínio valida escopo e regras de confirmação posteriores. A reconsulta não é transacional. Testes com banco temporário cobrem escopo, cancelamento, destino desconhecido e ausência de confirmação automática.

No detalhe da ligação, o CMD permite confirmação revisada com origem informada, rejeição de proposta e revogação de ligação confirmada, usando operações específicas. As ações usam revisão da passagem verificada transacionalmente, sem cobrir dados relacionados. Testes com banco temporário cobrem destino desconhecido, conflito, revisão antiga e histórico sem operar a mesa.

- SQLite versionado, migração transacional e compatibilidade de backup; mesa, medusa e outros dispositivos são configuráveis, sem quantidades fixas. Pontos representam portas, vias, equipamento, canais, AUX, pessoas e demais extremidades; números de entrada, via e canal são distintos.
- Ligações direcionadas por sessão têm origem, destino quando conhecido e estado proposto, confirmado, rejeitado ou revogado; confirmar requer extremidades válidas, ausência de conflito e origem/data. Corrigir é revogar explicitamente a ligação confirmada e propor outra, preservando histórico. Um ponto de destino físico não pode receber ligações confirmadas conflitantes; ramificações e mistura devem ser representadas explicitamente. Destinos desconhecidos permanecem propostos.
- Consulta apresenta caminhos e lacunas, sem percorrer ciclos indefinidamente. Apenas trechos confirmados constituem caminho confirmado. Patch físico é uma ligação própria, não inferir que entrada e canal coincidam. Não tratar cadastro como leitura ou prova de patch real.
- Expor no terminal criação e consulta de dispositivos/pontos, proposta/consulta/confirmar/rejeitar/revogar ligações e visualização de caminho de entrada e retorno. Acesso por IDs explícitos, validação e erros compreensíveis.
- Interpretar transcrição local simulada como dado, preservar frase e origem, buscar pessoa e microfone por critérios explícitos; candidatos duplicados ou pessoa inexistente geram esclarecimento. Canal só é inferido de caminho e patch confirmados, sem adivinhar; se ausente, manter pendente e solicitar esclarecimento. Oferecer revisão, correção, confirmação e rejeição pelo terminal. Propostas nunca executam comandos de mesa nem se tornam definitivas sem confirmação.

## Validação e limites

- [x] Testes Node usam bancos temporários e cobrem migração e backups anteriores/atuais, concorrência, referências e integridade.
- [x] Testes cobrem caminhos diretos e pela medusa nos dois sentidos, destino desconhecido, conflito, correção, ciclos, consulta e persistência em novo processo.
- [x] Testes de texto de voz incluem frase clara, duplicidade de cor, sem fio desconhecido, patch ausente, revisão, rejeição, permissão e nenhum comando ou integração externa.
- [ ] UI física, patch e equipamentos reais não são alterados nem considerados validados; conferência posterior com o técnico permanece registrada nas pendências.

**Resultado:** os caminhos são declarações do operador e a confirmação guarda origem e data, sem comprovar estado da mesa. A revisão de fala aceita transcrição textual em formato restrito; campos parciais e origem são preservados. O terminal confirma somente após revalidar caminho/patch. Testes automatizados incluem banco temporário, subprocessos, dispositivo e mesa simulados; não houve teste físico.
