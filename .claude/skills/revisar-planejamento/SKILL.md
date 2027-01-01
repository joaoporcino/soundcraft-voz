---
name: revisar-planejamento
description: "Priorize entregas ou revise dependências, riscos e aceite de marco do Soundcraft. Use para replanejamento ou diagnóstico de prontidão. Dispense em dúvidas pontuais sobre um teste ou contrato."
---

# Revisar planejamento

Consulte [regras](../../../AGENTS.md), [estado](../../../docs/estado/estado.json) da entrega, com `npm run --silent estado -- --entrega ID`, e [pilares](../../../docs/arquitetura.md#quatro-pilares-do-desenvolvimento), o [aceite de marcos](../../../docs/estado/README.md#planejamento-e-aceite-de-marcos) e a especificação de saída do marco atual.

1. Rode `npm run planejamento` e confira o primeiro resultado utilizável que falta. Separe impedimento, lacuna de integração e ausência de evidência. Vincule as pendências relevantes.
2. Em cada frente ativa, confira onde a mudança cruza camadas, se a porta pode ser simulada, que invariante corre risco e onde faltam relações entre seção, entrega, código e cenário. Mantenha a ordem das dependências.
3. Compare os cenários e versões observados com os tipos de prova requeridos para cada saída. Quando faltarem, indique a menor ação que consegue produzir a evidência.
4. Em diagnóstico, termine com prioridades, lacunas e evidências. Atualize a fonte e gere as vistas somente quando o pedido incluir replanejamento. Suspenda a decisão afetada por contrato ou evidência indisponível.

**Use** para revisar se M1 pode fechar. **Dispense** ao localizar o comando que gera as vistas.
