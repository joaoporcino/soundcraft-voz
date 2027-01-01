---
name: verificar-entrega
description: "Audite aderência, promoção ou falha intermitente de uma entrega Soundcraft. Use para conferir o caminho da entrada ao efeito e a prova por revisão. Dispense para definir um contrato novo ou implementar um pedido."
---

# Verificar entrega

Consulte [regras](../../../AGENTS.md), [estado](../../../docs/estado/estado.json) da entrega, com `npm run --silent estado -- --entrega ID`, e [pilares](../../../docs/arquitetura.md#quatro-pilares-do-desenvolvimento), a [escala de evidência](../../../docs/estado/README.md#escala-de-evidência-nivel), a [checagem de aderência](../../../docs/especificacoes/infra/aderencia.md) e o contrato da entrega.

1. Delimite base, revisão candidata e arquivos. A partir do diff, siga a entrada até o efeito e confira no sentido inverso se cada arquivo crítico pertence ao critério que o justifica. Use `npm run aderencia:check -- --base REV` para o impacto e `npm run aderencia:check -- --todos` para conferir todos os critérios registrados. Em checkout limpo, `--todos` sozinho não inventaria o diff já commitado.
2. Verifique direção dos imports e porta substituível, localização dos invariantes, autorização e revalidação. Para cada teste, identifique a regressão que faria falhar e confira sucesso, recusa, ausência de efeito e recuperação quando aplicáveis.
3. Confira versão, cenário, resultado e nível. Um teste intermitente exige preservar o primeiro erro, carga e prazo e isolar a reprodução em sequência. Um reteste verde não resolve a causa.
4. Entregue achados com trecho, contrato, impacto, reprodução e nível sustentado. Pare a promoção na primeira prova indispensável ausente. Atualize o estado somente a pedido.

**Use** para avaliar promoção após um teste simulado. **Dispense** ao escrever o contrato de uma operação futura.
