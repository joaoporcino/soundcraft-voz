---
name: modelar-metas
description: Formule ou revise objetivos persistentes do Codex quando o usuário pedir uma meta, /goal ou avaliação da qualidade de uma meta; não use para tarefas simples sem pedido de meta.
---

# Modelar metas do Codex

Formule ou revise um objetivo persistente com base no resultado solicitado e no contexto verificável. Consulte `AGENTS.md` e as regras aplicáveis do repositório; respeite instruções explícitas e autorizações existentes. Não inicie meta quando o pedido for apenas redigir ou revisar um prompt. Não acrescente orçamento em tokens, chamadas pagas ou ações externas sem solicitação apropriada.

Antes de propor ou criar a meta, confira semanticamente, adaptando a profundidade à tarefa:

1. Resultado concreto e escopo, inclusive exclusões relevantes. Cite os IDs de entrega ou marco de `docs/estado/estado.json` que a meta avança e o `nivel` que pretende atingir em cada um; trabalho sem entrega começa criando-a como `proposto`. Respeite `limite_em_andamento`.
2. Critérios de aceite verificáveis e evidências: testes, fontes, comandos ou artefatos específicos; distinga evidência simulada, real e documental quando aplicável.
3. Restrições e limites de atuação, incluindo privacidade, custo e efeitos externos quando pertinentes.
4. Regra para escolher o próximo passo, evitar repetições sem nova evidência e tratar falhas, bloqueios e decisões indispensáveis.
5. Critérios de parada, separando sucesso comprovado de bloqueio ou interrupção; não declarar concluído com requisitos pendentes.
6. Relato final de resultados, evidências e limitações. O registro durável é a atualização de `estado.json` (nível, evidências, `criterio_promocao`, `proximo_passo`) seguida de `npm run estado`, não um texto novo no plano, que é gerado.

Não conte palavras-chave como prova de qualidade: um objetivo curto pode ser suficiente e títulos vazios não são critérios. Repare lacunas com informações já disponíveis; não invente escopo nem peça autorização desnecessária. Se a decisão indispensável depender do usuário, faça antes o trabalho independente e pergunte o que falta. A instrução explícita do usuário prevalece sobre sugestões da skill.

Se a solicitação for criar e executar uma meta, revise o texto antes da criação e só então use o mecanismo de goal disponível, sem duplicar metas existentes. Se for apenas uma proposta, apresente o texto para revisão e não a inicie. As preferências específicas de delegação e parada de falhas vêm de `AGENTS.md` ou do pedido concreto, não são regras universais da skill.

O hook local do projeto pode identificar sinais textuais e lembrar esta revisão. Seus alertas são heurísticos: não medem qualidade semântica, não garantem cobertura de todos os caminhos de criação de meta e dependem do suporte e da confiança no hook. Consulte o [guia oficial de Goals](https://developers.openai.com/cookbook/examples/codex/using_goals_in_codex).
