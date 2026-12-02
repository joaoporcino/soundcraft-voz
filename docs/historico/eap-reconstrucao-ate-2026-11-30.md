---
nome: "EAP da reconstrução até 30/11/2026"
resumo: "Entregas, precedências e sequência ilustrativa da reconstrução."
status: "substituido"
ultima_alteracao: "2026-11-28"
links_referencia: ["plano-execucao-2026-11-28-a-30.md","../arquitetura.md"]
---
# EAP da reconstrução e precedências

> Registro histórico, substituído em 30/11/2026 pelo [estado estruturado](../estado/README.md), pelo [plano gerado](../plano-de-execucao.md) e pelas [pendências geradas](../suas-pendencias.md). Expressões de andamento descrevem a data original.

Esta EAP organiza a reconstrução por entregas, não comprova que os contratos propostos estejam completos nem atribui automaticamente funcionalidades do `sistema-anterior/` ao novo sistema. As dependências são propostas e devem ser refinadas por variante; entregas independentes podem avançar em paralelo. O [plano de execução](plano-execucao-2026-11-28-a-30.md) e as especificações vinculadas são as fontes de estado e evidência; atualizar esta visão quando uma entrega mudar, sem inferir conclusão de uma especificação escrita.

| ID | Entrega / escopo | Precedências propostas | Estado da reconstrução | Referências e critérios de avanço |
| --- | --- | --- | --- | --- |
| EAP-01 | Piloto documental de fader e mute: formato, rastreabilidade e cenários | Nenhuma | Em construção | [Formato](../especificacoes/dominio/formato.md), [arquitetura](../arquitetura.md#evolução-proposta-da-matriz-e-da-automação). Comparar fontes de verdade e identificar lacunas antes do código. |
| EAP-02 | Fundação do novo código e verificações compartilhadas | EAP-01 para decisões aplicáveis ao piloto | Em construção | Definir organização e ferramentas proporcionais; CI e testes devem distinguir reconstrução do sistema anterior. |
| EAP-03 | Contratos, entidades e persistência necessários ao piloto | EAP-01, EAP-02 | Em construção | [Envio](../especificacoes/dominio/mesa/envio.md), [canal](../especificacoes/dominio/mesa/canal.md), [saída](../especificacoes/dominio/mesa/saida-digital.md); completar somente o necessário e validar regras e ciclo de estado. |
| EAP-04 | Autorização e executor mínimos para o piloto | EAP-01, EAP-02 | Em construção | [Acesso](../especificacoes/dominio/acesso/gestao-acesso.md), [executor](../especificacoes/aplicacao/executor-operacoes.md); experimento usa avaliador fictício, não ACL real. |
| EAP-05 | Porta da mesa e implementação simulada para o piloto | EAP-01, EAP-02 | Em construção | [Porta da mesa](../especificacoes/integracoes/porta-mesa.md), [capacidade](../especificacoes/integracoes/capacidade-mesa.md); duplo restrito de mute não implementa a porta completa. |
| EAP-06 | Fluxos integrados simulados de fader e mute | EAP-03, EAP-04, EAP-05 | Em construção | Mute integrado a fila e SQLite temporário; fader absoluto em simulador com ACL SQLite. Faltam integração completa entre operações, contratos de produção e componentes reais. |
| EAP-07 | Avaliar padrão documental, automação e eventual skill após o piloto | EAP-06 | Pendente | Comparar custo, cobertura e fontes de verdade; definir migração progressiva, verificações no CI e eventual hook local. |
| EAP-08 | Cadastros e vínculos de equipamentos, pessoas, equipes, eventos e etapas | EAP-02; EAP-04 para exposição autorizada | Em construção | [Equipamentos](../especificacoes/aplicacao/casos-uso-equipamentos.md), [pessoas e eventos](../especificacoes/aplicacao/casos-uso-pessoas-eventos.md). Recortes locais de portas, pessoa, equipe, participante e uso iniciados; persistência e vínculos completos pendentes. |
| EAP-09 | Demais recursos da mesa, por família e capacidade | EAP-03, EAP-04, EAP-05 | Em construção | [Casos da mesa](../especificacoes/aplicacao/casos-uso-mesa-detalhados.md); pré/pós-fader de envio possui recorte simulado com ACL e revisão, sem adapter real. Cada variante requer contrato, autorização, capacidade e testes próprios. Não depende de completar todos os cadastros. |
| EAP-10 | Adapter Soundcraft e validação de integração simulada | EAP-05; EAP-06 como referência do primeiro fluxo | Em construção | [Adapter Soundcraft](../especificacoes/integracoes/adapters/soundcraft-ui.md); mapeamento experimental de mute de canal com fachada injetada e testes fake, sem conexão nem suporte físico comprovados. |
| EAP-11 | Interfaces administrativas, API e MCP | EAP-02, EAP-04; casos de uso correspondentes | Em construção | [Interfaces](../especificacoes/aplicacao/interfaces.md); dispatcher experimental com ACL injetada, sem HTTP, MCP ou TUI implementados. |
| EAP-12 | Harness e adapters de LLM, incluindo Jev | EAP-04 e contratos das operações a expor | Em construção | [Harness](../especificacoes/harness-interpretacao.md), [Jev](../especificacoes/integracoes/adapters/jev.md); porta comum e transporte Jev restrito testados com fetch fake, sem chamada real; tradução Jev Choice bloqueada por contrato e evidência. |
| EAP-13 | Captura e transcrição de voz | EAP-02; EAP-08 e EAP-12 para fluxo completo por voz | Em construção | [Captura](../especificacoes/integracoes/capturador-audio.md), [transcrição](../especificacoes/integracoes/transcritor-audio.md); somente validação mínima, sem captura ou transcrição implementadas. |
| EAP-14 | Instalação, configuração e recuperação | EAP-02; persistência e componentes que cada etapa configurar | Pendente | Banco inicial vazio e recuperação conforme [arquitetura](../arquitetura.md#persistência-e-estado-operacional-da-mesa); detalhar contratos e segredos antes da implementação. |
| EAP-15 | Validação com equipamentos e provedores reais | Fluxo simulado e adapter pertinentes; disponibilidade e autorização explícita | Pendente externo | Preparar protocolos por variante; não executar automaticamente mesa física, chamadas pagas ou alterações externas. Registrar modelo, versão, condições, resultados e limites. |

## Sequência visual de referência

O gráfico abaixo usa **datas artificiais e duração unitária** apenas para mostrar ordem e atividades paralelas. Não representa previsão, prazo, esforço, porcentagem concluída ou bloqueio de todo um módulo. Dependências específicas prevalecem na tabela; por exemplo, a instalação pode ser entregue progressivamente e a validação real ocorre por fluxo, sem esperar todas as famílias.

```mermaid
gantt
    title Sequência ilustrativa — sem calendário real
    dateFormat YYYY-MM-DD
    axisFormat %d
    section Piloto
    Contratos e rastreabilidade           :eap01, 2000-01-01, 1d
    Fundação do novo código               :eap02, after eap01, 1d
    Domínio e persistência do piloto      :eap03, after eap02, 1d
    Autorização e executor mínimos        :eap04, after eap02, 1d
    Porta e mesa simulada                :eap05, after eap02, 1d
    Fluxo integrado de fader e mute       :eap06, after eap03 eap04 eap05, 1d
    Avaliação do padrão                  :eap07, after eap06, 1d
    section Frentes evolutivas
    Cadastros e vínculos                 :eap08, after eap04, 2d
    Demais recursos da mesa              :eap09, after eap06, 2d
    Adapter Soundcraft simulado          :eap10, after eap06, 2d
    Interfaces                           :eap11, after eap04, 2d
    Harness e adapters de LLM            :eap12, after eap04, 2d
    Captura e transcrição                :eap13, after eap02, 2d
    Instalação e recuperação             :eap14, after eap02, 2d
    Validações reais por fluxo           :eap15, after eap10, 1d
```

Os comprimentos de barras não são estimativas; os agrupamentos são apenas ilustrativos e não substituem as precedências por operação. Um cronograma com datas e progresso requer definição de marcos, estimativas, capacidade e atualização de evidências. A documentação existente e verificações documentais aparecem no plano de execução e no histórico; não são marcadas como implementação concluída nesta EAP.

Verificação documental da EAP: `npm run docs:check`, `npm run docs:map:check` e `git diff --check` passaram. Essa verificação estrutural não valida o comportamento do sistema; o gráfico não foi validado em todos os renderizadores Mermaid.

