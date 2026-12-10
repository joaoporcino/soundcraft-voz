---
name: verificar-entrega
description: Audite uma entrega Soundcraft para promoção de nível, revisão de aderência ou investigação de teste intermitente. Use para confrontar o contrato com o caminho executado e a evidência disponível.
---

# Verificar uma entrega

Localize o ID em [estado.json](../../../docs/estado/estado.json). Confira a escala de [evidência](../../../docs/estado/README.md) e as [regras do projeto](../../../AGENTS.md).

- Siga a entrada até o efeito observado. Confira as dependências concretas e simuladas. Em escrita, examine capacidade, alvo, autorização, revisão e recuperação após perda de confirmação. Em voz, confira opção, parâmetros e casos sem efeito.
- Vincule cada risco alterado à seção do contrato e ao cenário correspondente. Rode `npm run aderencia:check -- --todos` para revisar o conjunto, inclusive em árvore limpa. Confira à parte os arquivos sem vínculo e os testes Python aplicáveis.
- Em falha intermitente local, guarde o primeiro erro, versão, carga concorrente e prazos. Isole o cenário simulado e compare com a suíte em sequência. Uma repetição verde não identifica a causa. Registre a divergência e como investigar a hipótese.
- Antes de promover, identifique commit, execução e escopo verificado. Leitura física não atesta escrita. Testes físicos e pagos seguem as autorizações das regras do projeto.

Relate o resultado observado, nível sustentado, riscos e próximo passo. Atualize o estado apenas se o pedido incluir alteração do projeto.
