---
name: projetar-solucao
description: "Projete uma mudança relevante ou transversal no Soundcraft. Use para decidir responsabilidades, portas, invariantes e estratégia de teste. Dispense para correções localizadas ou perguntas informativas."
---

# Projetar uma solução

Consulte [regras](../../../AGENTS.md), [estado](../../../docs/estado/estado.json) da entrega, com `npm run --silent estado -- --entrega ID`, e [pilares](../../../docs/arquitetura.md#quatro-pilares-do-desenvolvimento) e os contratos das operações, portas e integrações tocadas.

1. Trace o fluxo observado da interface ao efeito. Liste registros, casos de uso e portas reutilizáveis. Identifique divergências com o contrato e consumidores afetados.
2. Proponha onde vivem as invariantes, o despacho, a autorização, a revalidação e a tradução. Indique o módulo de destino de cada arquivo novo conforme a [organização da aplicação](../../../docs/arquitetura.md#organização-da-camada-de-aplicação). Exponha compatibilidade de dados e de comportamento, efeitos parciais e recuperação quando aplicáveis.
3. Escolha uma propriedade observável por risco relevante e um par de sucesso e recusa. Indique seção, entrega, camada, efeito e evidência esperada.
4. Entregue desenho, decisões pendentes e critérios de aceite. Diante de uma decisão indispensável em aberto, registre as alternativas e continue o desenho independente. Implemente apenas com pedido de alteração e contrato suficiente.

**Use** para desenhar uma nova operação de mesa que cruza interface e aplicação. **Dispense** para corrigir um texto de ajuda já especificado.
