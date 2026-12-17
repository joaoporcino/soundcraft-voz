---
nome: "Plano de verificação das decisões de arquitetura no CI"
resumo: "Propriedades observáveis, casos de violação, critérios para bloquear mudanças e limites da automação."
status: "em_construcao"
ultima_alteracao: "2026-12-17"
links_referencia: ["../arquitetura.md", "README.md", "melhorias-scripts.md", "../especificacoes/infra/aderencia.md", "../../.github/workflows/ci.yml"]
---
# Das decisões de arquitetura às verificações no CI

Proposta de execução de [INFRA-GOVERNANCA](entregas.md#infra-governanca). Os [quatro pilares](../arquitetura.md#quatro-pilares-do-desenvolvimento) definem o objetivo. A [especificação de aderência](../especificacoes/infra/aderencia.md) descreve a checagem vigente. O [plano dos scripts](melhorias-scripts.md) detalha como ampliá-la. A ordem dos marcos e os aceites continuam no [estado](README.md).

## Como converter uma decisão

1. Localizar a decisão datada e a seção do contrato da entrega. Distinguir obrigações, alternativas em avaliação e questões abertas. Só a primeira categoria pode bloquear a integração.
2. Escrever o fato observável e o ponto de observação. Para dependências, inspecionar o import resolvido. Para efeitos, exercitar o caminho real da aplicação com a porta simulada e observar as chamadas.
3. Preparar um exemplo válido e um contraexemplo controlado. Verificar que a regra acusa o motivo certo. Um teste que espera a recusa passa quando a recusa acontece. Testar também se uma violação introduzida em uma cópia de teste faria o verificador falhar.
4. Usar o ID do critério em `rastreabilidade` da entrega dona do arquivo. Ligar seção, código e cenários exatos. Se a decisão atravessar entregas, cada uma referencia seu próprio código e pode compartilhar o cenário de integração. Preservar os IDs existentes.
5. Conferir o resultado em Windows e Linux e registrar revisão, execução e escopo em `evidencias`. Reexaminar o par de exemplos quando o contrato mudar. Remover uma verificação exige revisar o critério que ela protegia.

## Matriz de decisões e testes

Cada linha indica o comportamento a preservar ou completar. Os IDs em destaque identificam entregas, não novas chaves no estado. Os comandos indicam onde a verificação deve rodar após a implantação.

| Pilar e fonte | Entrega e verificação | Caso que deve passar | Violação que deve ser detectada |
| --- | --- | --- | --- |
| P1 · [Direção das dependências](../arquitetura.md#verificação-executável-das-fronteiras) | **INFRA-FRONTEIRAS**, `lint` e `npm test` | Caso de uso importa domínio e recebe porta | Importar SQLite no domínio, reexportar integração em caso de uso ou importar interface no harness |
| P1 · [Escolha de adapters](../arquitetura.md#seleção-de-adapters-por-configuração) | **APP-COMPOSICAO**, teste de contrato | Trocar a implementação injetada conserva o pedido da consulta | Abrir conexão com configuração incompatível ou vincular a consulta ao fork |
| P1 · [Catálogo comum](../especificacoes/interfaces/indice.md#critério-de-aceite-da-integração-com-o-catálogo) | **INTERFACE-DISPATCH**, ampliar `DESPACHO-COMUM` | CLI e harness entregam o mesmo ID e parâmetros ao registro compartilhado | Uma operação privada aparece na ajuda ou chega ao executor por outra interface |
| P2 · [Modelo de domínio](../arquitetura.md#modelo-de-domínio-em-construção) | **DOMINIO-ENVIO**, testes de intenção | Limites inclusivos e unidade da capacidade produzem intenção válida | Unidade diferente, valor não finito ou capacidade desconhecida gera intenção |
| P2 · [Executor](../especificacoes/aplicacao/executor-operacoes.md#autorização-do-mute-por-destino) | **EXECUTOR-MUTE-ENVIO**, teste de ordem das chamadas | Autorizar leitura, preparar, revalidar e aplicar uma vez no destino correto | Revogar após a leitura e ainda assim emitir ou transferir a decisão de ACL ao adapter |
| P2 · [Capacidade](../especificacoes/aplicacao/piloto-voz-retorno.md#verificação-de-capacidade-com-mesa-simulada) | **SOUNDCRAFT-FADER-ENVIO**, **PILOTO-TRAVAS**, WebSocket simulado | Confirmar um ajuste pela observação e restaurar o valor anterior | Emitir após perda de capacidade ou revisão, ou repetir um envio sem confirmação |
| P2 · [Interpretação](../arquitetura.md#interpretação-por-llm) | **PILOTO-INTERPRETADOR**, **PILOTO-VOZ-CLI**, HTTP injetado | Opção válida resolve pessoa, fonte e AUX pela configuração | Chamar o provedor sem consentimento ou ajustar após silêncio, dúvida, opção desconhecida ou cancelamento |
| P2 · [Persistência e recuperação](../arquitetura.md#persistência-e-estado-operacional-da-mesa) | **MESA-PATCH-CADASTRO**, **MESA-SESSAO-CONTINUA**, banco temporário | Confirmar o patch revisado com conexão e observação atuais | Persistir proposta obsoleta, aceitar geração anterior ou deixar migração parcial após falha |
| P3 · [Exceções e escrita](../especificacoes/infra/aderencia.md#dependências-entre-camadas) | **INFRA-FRONTEIRAS**, testes do próprio lint | Retirar uma tolerância junto do import antigo | Ampliar uma lista de tolerâncias, ocultar um setter ou permitir import direto de escrita pela CLI |
| P3 · [Credenciais](../arquitetura.md#credenciais-de-administração-da-mesa) | **INFRA-SEGURANCA**, varredura e testes de saída | Informar caminho, linha e regra para dado fictício em repositório temporário | Reproduzir o valor no diagnóstico, relatório ou contexto de revisão |
| P4 · [Rastreabilidade](README.md#estrutura) | **INFRA-ADERENCIA**, **INFRA-ESTADO**, checagem por diferença e completa | Uma alteração já commitada encontra seção, arquivo e cenário único | Aceitar arquivo novo sem vínculo, apagar o último critério ou aprovar cenário ausente, pulado ou pendente |
| P4 · [Evidência e aceite](README.md#planejamento-e-aceite-de-marcos) | **INFRA-CI**, **INFRA-ESTADO**, validação e revisão | Relacionar o cenário à revisão testada e aos tipos de evidência exigidos | Usar execução de outra revisão como prova da mudança ou aceitar ensaio físico somente com CI |

## Ordem de implantação e bloqueio

| Etapa | Pré-requisito e entrega | Condição de saída |
| --- | --- | --- |
| 1. Tornar a mudança visível | Comparar revisões e inventariar lacunas com [S1 e S2](melhorias-scripts.md#s1--revisões-e-arquivos-alterados) | Dois commits em checkout limpo revelam uma alteração sem vínculo. A mesma árvore sem mudanças não cria alerta novo. O relatório completo continua disponível. |
| 2. Evitar regressões | Exercitar as regras estruturais com S3 e S4 e os testes das regras | Bloquear novas lacunas e violações comprovadas. Exibir dívida anterior separadamente. Uma correção parcial pode reduzir a dívida sem precisar zerá-la. |
| 3. Cobrir efeitos | Aplicar S5 na ordem das [fases do piloto](../especificacoes/aplicacao/piloto-voz-retorno.md#sequência-de-execução) | Cada fluxo selecionado tem cenário de sucesso e recusa com efeito observado ou ausência de chamadas. Testes das próprias verificações detectam a regressão correspondente. |
| 4. Exigir o resultado antes de integrar | Conferir S6 em uma PR de teste e só então configurar a proteção da branch | Uma PR com violação controlada fica impedida de integrar. A correção passa nos quatro resultados exigidos para a revisão candidata. |
| 5. Avaliar custo e qualidade da revisão | Comparar S7 com a execução de referência | Otimizações preservam todos os resultados. Pareceres do Jev continuam separados da decisão determinística. |

**Política proposta.** Manter os bloqueios vigentes. Para cada regra nova, primeiro publicar o diagnóstico, revisar falsos alertas, testar a violação e só então exigir a regra no escopo declarado. Falha operacional numa verificação obrigatória deixa a validação incompleta e impede a integração. Se uma regra nova produzir falso bloqueio, preservar o caso de teste e voltar apenas essa regra à fase de diagnóstico até corrigir o erro.

**Revisão humana.** Conferir a pertinência das asserções e a divisão de responsabilidades. Por exemplo, o lint permite que uma composição importe adapters. Só a leitura do fluxo distingue montagem de dependências de uma decisão de negócio colocada ali. A revisão de uma entrega também confere se a execução citada testou o cenário e a versão relevantes. O percentual da EAP não decide aceite.

A suíte padrão usa dependências locais simuladas. Validações físicas, áudio real e serviços pagos seguem as [autorizações do projeto](../../AGENTS.md#segurança-e-ações-externas) e ficam fora do CI.

### Proposta de proteção da main

Depois de validar uma PR de teste, exigir PR para a `main` e selecionar os resultados do GitHub Actions para **Testes, lint, documentação e estado** e **Qualidade Python**, cada um em `ubuntu-latest` e `windows-latest`. Conferir os nomes exibidos na execução antes de configurar a regra. Usar como aceite quatro sucessos explícitos da mesma revisão, conforme a [conferência de evidência](README.md#conferência-de-nova-evidência-de-ci).

Verificar na PR de teste os casos de resultado ausente, pulado, falho e corrigido. Se a configuração do GitHub aceitar um resultado pulado como suficiente, exigir uma verificação agregada que recuse a ausência de sucesso explícito em qualquer combinação. A ativação depende da prova na PR e da configuração no repositório remoto. [Regras de proteção do GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches#require-status-checks-before-merging)
