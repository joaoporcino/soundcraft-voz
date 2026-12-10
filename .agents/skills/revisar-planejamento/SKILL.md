---
name: revisar-planejamento
description: Revise o plano do Soundcraft, priorize o marco atual e confira dependências, pendências e critérios de saída. Use para replanejar entregas ou avaliar a prontidão de um marco.
---

# Revisar o planejamento

Leia [as regras](../../../AGENTS.md) e o [contrato de estado](../../../docs/estado/README.md). Execute `npm run planejamento`. Consulte o JSON e a especificação de saída do primeiro marco aberto por número.

1. Parta do primeiro resultado utilizável pendente. Diferencie falta de integração, falta de evidência e decisão do usuário. Verifique o efeito no código e em um cenário de teste.
2. Separe o próximo passo local da validação que depende do operador. Vincule as PU pertinentes. Uma PU pode impedir o ensaio e ainda permitir simulação. Preserve a ordem das fases e mantenha condicionais as alternativas em avaliação.
3. Revise cada frente ativa. Conclua com evidência, registre o bloqueio ou pause com condição de retomada. Fora do marco, documente o pedido ou o impedimento. Evite abrir frentes só para preencher o limite.
4. Compare cada critério de saída com evidências datadas. Associe IDs após conferir versão e cenário. Mantenha o aceite pendente quando o resultado for parcial. Diferencie implementação, conclusão, liberação e aceite.

Em análise somente de leitura, apresente prioridades e lacunas. Em atualização, altere a fonte, execute `npm run estado` e revise o plano e as pendências gerados. Siga a definição de pronto.
