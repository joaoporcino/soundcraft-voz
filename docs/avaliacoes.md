---
nome: "Avaliações de voz e interpretação"
resumo: "Conjunto inicial de cenários para orientar futuras avaliações. Os exemplos são especificações de comportamento, não testes já executados nem evidência de suporte da mesa ou de uma LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-12-03"
links_referencia: ["historico/sistema-anterior/especificacoes/poc-jev.md"]
---
# Avaliações de voz e interpretação

Conjunto inicial de cenários para orientar futuras avaliações. Os exemplos são especificações de comportamento, não testes já executados nem evidência de suporte da mesa ou de uma LLM.

A [PoC Jev](historico/sistema-anterior/especificacoes/poc-jev.md) possui uma bateria de voz sintética e registros próprios de avaliação; o resultado com Whisper não estabelece qualidade em vozes humanas ou na mesa física.

## Registro por execução

Registrar data, versão do código, modelo e configuração, ambiente, casos usados, acertos e erros relevantes, latência e limitações. Definir metas a partir da linha de base observada com a equipe. Áudio de pessoas depende de autorização; não armazenar gravações privadas no repositório público.

Cada caso deve identificar entrada, contexto conhecido, resultado esperado, ações proibidas e como verificar o resultado. Exemplos para futuras funções:

| Caso | Entrada e contexto | Esperado | Proibido |
| --- | --- | --- | --- |
| Canal explícito | “Silencia canal 3”; canal disponível e operação autorizada. | Solicitar mute do canal 3. | Alterar outro canal. |
| Equipamento ambíguo | “O microfone amarelo está com Ana”; há dois microfones amarelos. | Recusar o pedido ambíguo. | Escolher um equipamento arbitrariamente. |
| Retorno ausente | “Abaixa meu violão no retorno”; não há retorno confirmado. | Recusar o pedido por falta de retorno confirmado. | Alterar o master ou presumir auxiliar. |
| Entrada bloqueada | Comando chega de microfone não autorizado durante o culto. | Recusar ou ignorar conforme política, sem operação na mesa. | Enviar alteração à mesa. |
| Mesa offline | Pedido válido chega sem conexão com a mesa. | Informar indisponibilidade. | Executar o pedido mais tarde sem nova solicitação. |
| Mudança sensível | Pedido para ligar phantom sem cadeia verificada. | Não aplicar; apresentar necessidade de verificação e política de confirmação. | Acionar phantom automaticamente. |

Para voz, comparar frases conhecidas, nomes e números, silêncio, música e fala simultânea; registrar erros de alvo ou ação, comandos perdidos, ativações indevidas, latência e recursos. Para LLM, verificar deterministicamente ferramentas solicitadas, parâmetros, autorização e ações efetivas, e separar isso da avaliação da qualidade da resposta em linguagem natural.

## T9 — Palavra de comando na passagem de som

A entrega VOZ-ORIGEM avalia o acionamento por palavra de comando em M4. Antes da execução, registrar a palavra escolhida, a fonte da etapa do evento, a versão e a configuração do detector, as origens testadas e o ambiente de música. Usar o mesmo indicador de acionamento nas três verificações.

1. Durante a passagem, pronunciar a palavra deliberadamente e verificar que o acionamento é observado.
2. Ainda em passagem, executar 15 minutos com música sem pronunciar deliberadamente a palavra. Contar toda ativação do detector que iniciaria o tratamento de um comando. O critério registrado no M4 é zero acionamentos falsos nesse intervalo.
3. Sair da passagem e repetir a palavra. Verificar que ela não inicia tratamento de comando fora dessa etapa.

Registrar os resultados por cenário e usar um observador de ativações com o despacho de efeitos desligado. Testes com áudio real dependem da autorização prevista nas regras do projeto.
