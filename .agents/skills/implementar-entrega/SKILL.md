---
name: implementar-entrega
description: "Implemente uma mudança Soundcraft solicitada e vinculada a uma entrega com contrato suficiente. Use quando o usuário pedir alteração. Dispense para análise, desenho ou revisão exclusivamente em leitura."
---

# Implementar uma entrega

Consulte [regras](../../../AGENTS.md), [estado](../../../docs/estado/estado.json) da entrega, com `npm run --silent estado -- --entrega ID`, e [pilares](../../../docs/arquitetura.md#quatro-pilares-do-desenvolvimento), os contratos tocados e a [definição de pronto](../../../AGENTS.md#definição-de-pronto). A regra da CLI se aplica desde o planejamento.

1. Defina o menor recorte que satisfaz o pedido. Reuse catálogo, porta, caso de uso e simuladores compatíveis. Se o comportamento aprovado mudou, atualize o contrato correspondente antes do código. Antes do código, defina o módulo de destino de cada arquivo novo conforme a [organização da aplicação](../../../docs/arquitetura.md#organização-da-camada-de-aplicação).
2. Trace a entrada ao efeito preservando camadas, invariantes e chamadas de consumidores existentes. Verifique a mudança pelo caminho normal. Se criou, moveu ou removeu arquivo em `src/`, rode `npm run organizacao:check`. Para efeitos críticos, cubra recusa, falha parcial ou recuperação conforme o contrato e observe a ausência de chamadas indevidas.
3. Relacione seção, critério, código e teste. Rode a definição de pronto. Relate efeitos testados, primeira falha relevante e nível comprovado.
4. Conclua com o commit e as evidências pedidas. Se faltar uma decisão indispensável ou autorização, pare a parte afetada e avance na parte independente.

**Use** para implementar uma operação já especificada. **Dispense** quando o pedido for apenas indicar onde ela caberia.
