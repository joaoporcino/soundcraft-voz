---
nome: "Formato de especificação de caso de uso"
resumo: "Convenção documental proposta para casos de uso de aplicação, preservando o padrão existente de entidades."
status: "em_construcao"
ultima_alteracao: "2026-11-25"
links_referencia: ["../modelo.md", "../dominio/formato.md", "executor-operacoes.md", "casos-uso-mesa.md"]
---
## Situação atual

- Estado: convenção documental proposta para casos de uso; ainda não é schema executável nem validador automático.
- Integração: complementa o [formato de entidade](../dominio/formato.md) sem substituir ou redefinir `soundcraft.entidade.v1`; aplica-se aos detalhes de aplicação, não a tabelas e entidades.
- Validação: revisão documental; não existe verificação automática dos campos ou da aderência ao código.

# Formato de caso de uso

Cada especificação detalhada tem cabeçalho YAML do projeto e situação atual. Pode agrupar casos relacionados em um mesmo documento. Cada caso tem seção com ID estável e tabela com os campos abaixo, nesta ordem. O índice de casos é uma visão resumida; não substitui os detalhes. Consultas, ações e variantes que tenham diferentes efeitos ou alvos devem ser explicitamente identificadas, sem operação aberta de escrita arbitrária.

| Campo obrigatório | Conteúdo |
| --- | --- |
| Identificador e estado | ID estável, `proposto_incompleto`, `implementado` ou `validado` com evidência; versão de contrato executável permanece pendente. |
| Objetivo e atores | Resultado que o usuário busca e atores/interfaces elegíveis; não pressupor que toda interface já existe. |
| Fonte e domínio | Manual com edição, seção e página, contratos de entidade e métodos; marcar referências não definidas. |
| Entrada | Alvos, parâmetros, unidades, obrigatoriedade e origem confiável quando conhecidos; listar explicitamente o que está pendente. |
| Pré-condições | Identidade, capacidade mesa/adapter, estado, revisão, requisitos de domínio e conexão aplicáveis; estados desconhecidos não são valores padrão. |
| Fluxo | Ordem de coordenação: resolução, autorização, entidades, persistência/porta e observação; separar responsabilidades sem prometer transação distribuída. |
| Autorização e confirmação | Operação, alvo, campos, efeitos indiretos e momento da revalidação; exigências específicas pendentes devem constar explicitamente, sem inventar política. |
| Resultado e falhas | Resultado esperado e distinção entre intenção, persistência, envio, observação, erro, cancelamento ou efeito desconhecido. |
| Concorrência e efeitos | Revisão, leitura de valores relativos, alteração externa, efeitos indiretos, resultado parcial e recuperação, quando aplicáveis. |
| Critérios de validação | Casos verificáveis: sucesso, entradas inválidas, acesso negado, confirmação quando exigida, falha e casos específicos de concorrência ou segurança. São testes futuros até executados. |
| Pendências | Requisitos indispensáveis sem decisão, suporte ou evidência necessários antes de liberar. |

O [executor](executor-operacoes.md) concentra verificações transversais nas fronteiras, mas cada caso documenta suas necessidades e riscos específicos. O domínio mantém invariantes; o caso coordena os recursos; o adapter traduz operações tipadas e não decide autorização. Estados físico, desejado e local não são automaticamente idênticos.

Essas tabelas são um padrão textual, não um segundo contrato de entidade nem JSON Schema. Para conferência automática futura, será necessário formalizar representações estruturadas e migração compatível com o padrão do projeto; a tabela por si só não prova aderência nem obriga o gerador de mapa a tratá-la como entidade. Mudanças de ID exigem reconciliação do catálogo e da matriz. Não marcar casos como implementados ou validados sem código e evidência apropriados.
