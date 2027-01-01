---
name: especificar-contrato
description: "Crie ou evolua um contrato de dados, operação ou integração do Soundcraft. Use quando mudar semântica ou compatibilidade. Dispense para corrigir documentação editorial ou implementar um contrato vigente sem mudá-lo."
---

# Especificar um contrato

Consulte [regras](../../../AGENTS.md), [estado](../../../docs/estado/estado.json) da entrega, com `npm run --silent estado -- --entrega ID`, e [pilares](../../../docs/arquitetura.md#quatro-pilares-do-desenvolvimento), o [modelo](../../../docs/especificacoes/modelo.md), o [formato versionado](../../../docs/especificacoes/dominio/formato.md) e as especificações dos consumidores.

1. Identifique propósito, entrega, vocabulário e pontos de entrada. Declare tipos, campos obrigatórios, identificadores, invariantes e proveniência. Para operações, cubra permissões, pré-condições, efeitos, erros e recuperação.
2. Compare consumidores e dados existentes. Registre o tratamento de versão anterior e mudança incompatível. Explicite diferenças entre valores ausentes, inválidos e desconhecidos quando afetarem decisões.
3. Defina exemplos válidos e de recusa, resultado observável e âncoras para os critérios. Se faltar decisão indispensável, documente a parte definida, registre a pendência e mantenha a parte afetada como proposta.
4. Quando a edição for solicitada, atualize a fonte contratual e regenere o mapa conforme as regras. Quando for uma análise, entregue a proposta e suas lacunas. A implementação depende do escopo pedido.

**Use** para evoluir um contrato de dados de forma incompatível. **Dispense** ao corrigir a implementação para voltar a cumprir o contrato vigente.
