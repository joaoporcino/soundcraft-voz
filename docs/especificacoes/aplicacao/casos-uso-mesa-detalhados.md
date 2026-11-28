---
nome: "Casos de uso da mesa — especificações detalhadas"
resumo: "Contratos propostos para os casos de uso da mesa, rastreados ao índice UI-V do adapter; sem implementação declarada."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["formato-caso-uso.md", "casos-uso-mesa.md", "matriz-funcoes-ui24r.md", "executor-operacoes.md", "../integracoes/capacidade-mesa.md", "../../referencias/Manual.pdf"]
---
## Situação atual

- Estado: cinquenta e seis especificações propostas e incompletas; nesta revisão os 56 casos foram associados às entradas UI-V disponíveis no índice do adapter; contratos tipados, lacunas e suporte executável permanecem pendentes.
- Integração: os casos coordenam entidades, executor e porta de mesa, sem dependência de protocolo específico nem autorização implícita.
- Validação: revisão documental dos 56 IDs contra o índice UI-V do adapter e referências da matriz, porta e capacidade; não houve execução física, acesso à rede da mesa ou validação funcional.

# Casos de uso detalhados

**Decisão posterior de operação:** não solicitar confirmação adicional para nenhuma ação entendida, completa e autorizada no modelo futuro. Validar alvos, parâmetros, ACL, capacidade e estado; pedido ambíguo ou incompleto não executa e a mensagem interativa de esclarecimento fica para evolução futura. As referências a solicitação, pendência ou teste de confirmação do usuário nas tabelas históricas abaixo estão substituídas por esta decisão e devem ser removidas ou atualizadas ao especificar cada variante. “Confirmação de capacidade”, observação ou confirmação de efeito da mesa é evidência técnica distinta e continua necessária quando aplicável. Isso não altera o código atual nem autoriza ensaio físico automático.

O [catálogo](casos-uso-mesa.md) identifica todos os candidatos e a [matriz](matriz-funcoes-ui24r.md) identifica a evidência. Os campos seguem o [formato de caso de uso](formato-caso-uso.md). As regras gerais do executor e os detalhes abaixo aplicam-se conjuntamente. Cada caso referencia somente os IDs UI-V atribuídos a ele no índice do adapter. Entradas, efeitos, resultados, proteções, concorrência e testes originais permanecem nas linhas de cada caso; a linha UI-V resume o estado e deriva o próximo passo das pendências específicas, sem copiar conteúdo da matriz. A associação documental não comprova implementação nem suporte. Suporte da mesa/firmware e do adapter é independente conforme [capacidade](../integracoes/capacidade-mesa.md); operação e observação obedecem à [porta](../integracoes/porta-mesa.md) e ao adapter [Soundcraft UI](../integracoes/adapters/soundcraft-ui.md).

## Comportamento comum observável

Todas as variantes identificam a operação e seus alvos sem inferir referências ambíguas; dados ausentes exigem esclarecimento. O executor aplica as concessões e o escopo atuais; na voz usa a atribuição persistida da origem, sem autenticar o falante. A consulta retorna somente campos autorizados. Nenhuma proposta da LLM concede permissão ou substitui validação e confirmação quando exigidas. Uma operação não suportada, capacidade desconhecida ou leitura indispensável indisponível não gera escrita por suposição.

Quando houver mudança de vínculo, autorização ou observação relevante antes do efeito, a solicitação deve ser reavaliada; caso a base necessária deixe de ser válida, não aplicar o valor calculado sobre ela. O tratamento de revisão, conflitos e atomicidade depende da variante. Resultado distingue erro, recusa, cancelamento, envio sem confirmação e efeito observado; envio não comprova aplicação. Para múltiplos efeitos, comunicar os resultados individuais conhecidos e não prometer reversão automática.

Essas regras não definem os parâmetros, confirmação, capacidades, faixas ou protocolo de cada mesa. As tabelas permanecem a fonte de lacunas específicas; quando exigirem evidência física ou decisão ainda ausente, a variante continua incompleta.

## Cenários complementares por família

| Casos | Comportamento observável e limites |
| --- | --- |
| MESA-01, 37 e 45 — consulta, análise e diagnóstico | Exibir somente observações acessíveis e disponíveis, distinguindo dado desconhecido de zero ou silêncio. Diagnóstico pode apontar lacunas, mas não comprova ligação física nem corrige roteamento automaticamente. |
| MESA-02 a 08, 25 a 27, 50, 53 a 56 — controles de entrada, envio e saída | Resolver cada controle e alvo, validar valor e unidade conforme capacidade conhecida; ajustes relativos dependem de observação atual. Mute explícito não autoriza inferir toggle ou estado. Canal, contribuição e fader geral de saída são controles distintos. |
| MESA-09 a 11, 28, 32 e 51 — processamento | Identificar alvo, processador, operação e parâmetros aplicáveis; parâmetro de outro processador ou algoritmo não deve ser aplicado. Capacidade, faixas, bypass e efeitos compartilhados dependem de mesa e adapter. |
| MESA-12, 13, 18, 43, 44 e 46 — rotas e vínculos | Resolver todos os alvos e apresentar efeitos conhecidos; referência incompleta ou elegibilidade desconhecida impede assumir a rota. Ao vincular ou desvincular, não presumir propagação ou restauração de valores sem evidência do modelo. |
| MESA-14 a 17, 35, 48, 49 e 52 — grupos, vistas e controles relacionados | Distinguir configuração de membros de ativação do controle; verificar alvos e efeitos abrangidos pela operação. Não presumir equivalência entre grupo mute, VCA, subgrupo e vista, nem suporte em outros modelos. |
| MESA-19 a 22, 29 a 31, 40 e 41 — configurações salvas | Consultar, salvar, copiar, renomear, excluir e aplicar são ações distintas. Identificar recurso e destino; gravar referência não aplica configuração. Uma aplicação pode ter efeito parcial ou desconhecido e deve informar o resultado sem prometer reversão. |
| MESA-23, 24, 38 e 39 — conexão e administração | Distinguir configuração local de alteração na mesa, backup de restauração e atualização de firmware. Conhecer alvo e efeito e aplicar proteções e confirmação quando definidas; falha ou entrega desconhecida não autoriza repetição automática. |
| MESA-33, 34 e 36 — mídia e procedimentos | Identificar operação, alvo e estado necessário antes de solicitar ação; gravação, reprodução e teste de feedback têm efeitos distintos. Regras de armazenamento, consentimento, equipamentos e interrupção permanecem dependentes de cada caso. |
| MESA-42 e 47 — preferências e inicialização | Alterar apenas a preferência ou configuração solicitada e suportada; não confundir valor de inicialização com estado atual. Efeitos e persistência específicos da mesa permanecem a confirmar. |

Os grupos acima facilitam a leitura e não substituem as tabelas e pendências de cada caso. Não abrangem uma declaração de suporte ou validação física.

## Revisão documental das operações de mesa — 27/11/2026

As 56 seções abaixo foram conferidas quanto a entrada, autorização, resultado, pendências e referência ao índice de variantes. O índice relaciona 167 linhas UI-V, algumas agrupadas ou compartilhadas entre casos; a existência de uma linha não demonstra que suas variantes tenham contrato completo. Os detalhes e próximos passos por linha continuam no [índice e investigação do adapter](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas). Nesta revisão, **negócio** indica política ou comportamento a decidir; **contrato** indica representação, erro, concorrência ou confirmação ainda sem formato suficiente; **evidência** indica dependência de modelo, firmware, adapter ou equipamento. A confirmação permanece conforme política específica, sem escolha automática pela LLM.

| Casos conferidos | Origem da lacuna, impacto e próximo passo |
| --- | --- |
| MESA-01, MESA-37, MESA-45 | Contrato: origem, frescor e dados parciais; negócio: uso de campos restritos em filtros e conclusões diagnósticas. Evidência: identificar o que mesa e adapter conseguem observar. Sem observação não inventar valor nem causa. |
| MESA-02, MESA-03, MESA-04, MESA-05, MESA-06, MESA-07, MESA-08 | Contrato: alvos, unidades e revisão para ajustes relativos; negócio: confirmação e impacto de vínculos. Evidência: faixa, estado e controles por mesa/adapter. Sem dado atual indispensável não calcular mudança relativa. |
| MESA-09, MESA-10, MESA-11, MESA-25, MESA-26, MESA-27, MESA-28, MESA-32 | Contrato: parâmetros por processador e controle de entrada; negócio: permissões, compatibilidade de fonte e confirmação de alterações compartilhadas. Evidência: faixas, algoritmos, phantom e leitura por firmware/adapter; não generalizar recursos de uma mesa. |
| MESA-12, MESA-13, MESA-18, MESA-43, MESA-44, MESA-46 | Contrato: pontos, vias, elegibilidade e atualização parcial; negócio: impacto e confirmação de rotas ou vínculos. Evidência: topologia e propagação por modelo/adapter; sem suporte não presumir ligação ou fluxo. |
| MESA-14, MESA-15, MESA-16, MESA-17, MESA-35, MESA-48, MESA-49, MESA-52 | Contrato: membros, escopo e estado; negócio: efeitos de ação em grupo, dispositivo, detecção ou saída. Evidência: limites, isolamento e comportamento de cada recurso por modelo; não confundir tipos de grupo. |
| MESA-19, MESA-20, MESA-21, MESA-22, MESA-29, MESA-30, MESA-31, MESA-40, MESA-41 | Negócio: sobrescrita, confirmação e dependências de recursos salvos; contrato: identidade, revisão, resultado parcial e formato. Evidência: alcance de recall, cópia, reset, proteção e importação por versão; não inferir equivalência entre recursos. |
| MESA-23, MESA-24, MESA-38, MESA-39 | Negócio: autorização, confirmação, recuperação e proteção de segredos; contrato: efeito local versus na mesa, interrupção e estado desconhecido. Evidência: credenciais, recuperação e suporte administrativo por fabricante; não realizar ações externas automaticamente. |
| MESA-33, MESA-34, MESA-36 | Negócio: consentimento, retenção, limites e interrupção; contrato: mídia, estados e resultado por etapa. Evidência: formatos, mídia disponível e efeito real por equipamento; não tratar envio como arquivo íntegro ou teste seguro. |
| MESA-42, MESA-47, MESA-50, MESA-51, MESA-53, MESA-54, MESA-55, MESA-56 | Negócio: escopo e confirmação de preferências, inicialização e controles; contrato: representação, unidades e efeitos. Evidência: suporte e valores específicos de cada mesa/adapter; não transferir limites da Ui24R para todas as mesas. |

Essa conferência documental não substitui a revisão de cada operação desdobrada em UI-V, contratos executáveis ou testes. Linhas UI-V agrupadas ainda precisam ser separadas quando comportamento, autorização, efeito ou evidência diferirem; o próximo passo de cada uma está no índice citado.

## MESA-02 — Ajustar contribuição para a mixagem principal

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-02; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada solicita nível de um canal na mixagem principal por interface integrada; nenhuma interface é presumida disponível. |
| Fonte e domínio | [Manual Ui24R local](../../referencias/Manual.pdf) §4.2 p.38; [canal](../dominio/mesa/canal.md) e [envio](../dominio/mesa/envio.md). Fader principal como envio ainda não decidido. |
| Entrada | Mesa e canal inequívocos; valor absoluto ou variação e unidade reconhecida; identidade e contexto confiáveis. Tipos, unidades, limites e identificador concreto pendentes. |
| Pré-condições | ACL, alvo, capacidade de escrita de mesa e adapter e conexão conhecida; variação requer leitura confiável e suficientemente atual. Não inferir silêncio ou valor ausente. |
| Fluxo | Executor autoriza; caso resolve o alvo e a capacidade, lê estado necessário, calcula proposta e valida invariantes do domínio; revalida e envia pela porta; observa resposta se possível. |
| Autorização e confirmação | Verificar operação, canal, campo e eventuais efeitos indiretos; sem confirmação adicional; revalidar ator e permissão antes do efeito. |
| Resultado e falhas | Recusa, parâmetro inválido, esclarecimento, confirmação pendente, cancelamento, conflito, indisponibilidade, envio ou observação; sem tratar envio como aplicação confirmada. |
| Concorrência e efeitos | Variação não usa valor desatualizado; mudança externa pode causar conflito. Envios pós-fader e vínculos podem ser afetados; se impacto exigido for desconhecido, não executar. Banco e mesa não são transação única. |
| Critérios de validação | Simular valor absoluto e relativo; entradas fora de faixa, silêncio/valor ausente, ACL negada, revisão alterada, cancelamento, falha antes/depois do envio e observação divergente. Teste físico apenas com autorização. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V002, UI-V003 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-02: resolver e registrar: Modelo de fader principal, representação de −∞, tipos e faixas por adapter, fidelidade de leitura e política de confirmação. |
| Pendências | Modelo de fader principal, representação de −∞, tipos e faixas por adapter, fidelidade de leitura e política de confirmação. |

## MESA-03 — Ajustar nível de envio

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-03; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada ajusta contribuição de um canal para uma mixagem suportada, independentemente do fader geral da saída. |
| Fonte e domínio | [Manual Ui24R local](../../referencias/Manual.pdf) §4.3 pp.41–42 e §5.5 p.62; [envio](../dominio/mesa/envio.md) `configurarNivel`, canal e saída. |
| Entrada | Mesa, canal, saída e via, se necessária para desambiguar, além de valor ou variação e unidade. Identificadores, representação numérica e limites pendentes. |
| Pré-condições | Identidade, permissão sobre envio/alvo e capacidade de escrita conhecidas; estado atual confiável para variação; alvos elegíveis e relação existente ou criação suportada verificada. |
| Fluxo | Executor autoriza; caso resolve relação, verifica capacidade e estado, chama comportamento de domínio para intenção, revalida e envia pela porta; observação é registrada separadamente. |
| Autorização e confirmação | Abrange canal, destino, campo e efeitos do vínculo; sem confirmação adicional; limite de impacto ainda indefinido. |
| Resultado e falhas | Resultado e observação por envio; alvo ausente, múltiplas vias, dados insuficientes, acesso negado, erro de adapter e efeito desconhecido são distintos. |
| Concorrência e efeitos | Revalidar relação e valor antes de operação relativa; mudança externa ou link pode afetar membros adicionais. Não afirmar atomicidade entre múltiplos envios. |
| Critérios de validação | Simular duas visões do mesmo envio, ajuste absoluto e relativo, destino ambíguo, ausência de permissão, cancelamento, conflito, desconexão e falha parcial em vínculo. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V004, UI-V083, UI-V101, UI-V119 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-03: resolver e registrar: Escala, representação de −∞, identidade de via e vínculo, leitura atual, efeitos indiretos e relação com master. |
| Pendências | Escala, representação de −∞, identidade de via e vínculo, leitura atual, efeitos indiretos e relação com master. |

**Cenários de referência:** para “diminuir o canal 3 no meu retorno”, resolver a pessoa atribuída e seu retorno no evento, o canal e a contribuição correspondente; faltando valor ou unidade, solicitá-los. Se houver mais de um retorno ou via possível, pedir esclarecimento. Com permissão, capacidade, observação atual e demais requisitos válidos, calcular a proposta relativa e enviá-la após revalidação e confirmação quando aplicável. Valor fora dos limites aceitos é inválido; não trocar automaticamente unidade ou alvo. Se a observação for desconhecida ou tiver mudado, não aplicar cálculo baseado em estado antigo; informar indisponibilidade ou conflito conforme a causa. Se o envio ocorrer mas seu efeito não for observado, informar envio não confirmado. Faixas, representação de silêncio, vínculos estéreo e política de confirmação continuam pendentes.

## MESA-25 — Controlar phantom power

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-25; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado altera a alimentação phantom de entrada física elegível quando necessário à fonte conectada. |
| Fonte e domínio | [Manual Ui24R local](../../referencias/Manual.pdf) §4.1 p.37; equipamento e porta de entrada, sem contrato específico de phantom. Biblioteca local declara `setPhantom`; isso não prova suporte do serviço ou efeito físico. |
| Entrada | Mesa, entrada física inequívoca e estado desejado; identidade/contexto confiáveis. Formato de referência, estado conhecido e informações necessárias sobre a fonte ainda indefinidos. |
| Pré-condições | Capacidade de leitura/escrita no hardware e adapter, entrada elegível, estado e efeitos conhecidos; checar as regras de operação e segurança pertinentes à fonte. Sem dados indispensáveis, pedir esclarecimento ou recusar. |
| Fluxo | Executor autoriza; caso resolve entrada física, verifica capacidade, conexão e impacto conhecido, revalida e solicita operação tipada ao adapter; observa estado quando possível. |
| Autorização e confirmação | Permissão específica para phantom e entrada; sem confirmação adicional. Nenhuma LLM ou associação de canal a pessoa concede acesso. |
| Resultado e falhas | Negação, parâmetro/entrada inválidos, confirmação pendente, cancelamento, falha, envio ou observação; a falta de confirmação da mesa gera estado desconhecido. |
| Concorrência e efeitos | Reavaliar entrada, fonte, vínculo e estado após espera; outro cliente pode mudar patch ou phantom. A edição local da Ui24R descreve silenciamento momentâneo da saída do canal ao ativar phantom, sem duração especificada; isso não comprova ausência de transientes ou segurança da fonte conectada. Não reemitir automaticamente após falha de resultado desconhecido. |
| Critérios de validação | Simular ativação/desativação, entrada inelegível, capacidade desconhecida, ACL negada, troca de fonte antes da execução, cancelamento, falha e divergência observada. Sem teste físico automático. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V027 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-25: resolver e registrar: Modelo de phantom e compatibilidade, regras de efeito sobre equipamentos conectados, confirmação e leitura de estado por firmware/adapter; não afirmar que são implementados. |
| Pendências | Modelo de phantom e compatibilidade, regras de efeito sobre equipamentos conectados, confirmação e leitura de estado por firmware/adapter; não afirmar que são implementados. |

## MESA-43 — Gerir patch alternativo para passagem

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-43; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado consulta, prepara ou ativa um conjunto alternativo de rotas para passagem de som, quando a mesa o suporta. |
| Fonte e domínio | [Ui24R User Guide v1.0 inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §5.6 pp.85–86; [roteamento](../dominio/mesa/roteamento-mesa.md). Soundcheck da mesa não é automaticamente etapa de evento. |
| Entrada | Mesa, conjunto identificado, ação tipada de consultar/configurar/ativar e, para configuração, origens/destinos elegíveis. Representação de coleção, número de conjuntos e tipos pendentes. |
| Pré-condições | Identidade, ACL de rotas e operação global, capacidades de leitura/escrita e impacto das alterações conhecidos; observar revisão e estado atuais quando necessário. |
| Fluxo | Executor autoriza; caso resolve conjunto e rotas, valida compatibilidade no domínio quando especificada, determina o impacto, revalida e invoca a porta. Relata cada resultado disponível. |
| Autorização e confirmação | Verificar autorização de cada alvo e campos afetados; sem confirmação adicional. Nenhuma etapa concede acesso automaticamente. |
| Resultado e falhas | Descrever conjunto selecionado e estado observado, ou recusa, ambiguidade, conflito, falha parcial ou efeito desconhecido; não presumir que ativação foi aplicada em todas as rotas. |
| Concorrência e efeitos | Roteamento pode mudar por outro cliente durante revisão; não há transação conjunta com hardware. Com resultado parcial, apresentar o conhecido e não presumir rollback. |
| Critérios de validação | Simular seleção e troca, rota inválida, ACL negada, suporte desconhecido, confirmação cancelada, alteração externa, desconexão e aplicação parcial. Teste físico apenas quando explicitamente autorizado. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V032, UI-V033 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-43: resolver e registrar: Identidade/versão de conjuntos, compatibilidade de rotas, leitura consistente, conteúdo do estado, política de confirmação e suporte do adapter. |
| Pendências | Identidade/versão de conjuntos, compatibilidade de rotas, leitura consistente, conteúdo do estado, política de confirmação e suporte do adapter. |

## MESA-04 — Ajustar fader geral de saída

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-04; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado ajusta o volume geral de uma mixagem ou saída que possua esse controle. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§4.3.1 e 4.6 pp.43 e 46; [saída digital](../dominio/mesa/saida-digital.md) `configurarFaderGeral`. |
| Entrada | Mesa, saída lógica inequívoca, nível absoluto ou variação e unidade; formato e faixas dependem de capacidade. |
| Pré-condições | Identidade, ACL, existência do fader, suporte de mesa e adapter; variação requer valor atual confiável. Nem toda via USB tem fader. |
| Fluxo | Executor autoriza; caso verifica destino, valor, capacidade e efeitos de vínculo, coordena intenção de domínio, revalidação; porta envia e leitura posterior é separada. |
| Autorização e confirmação | Operação, alvo, campo e membros afetados devem ser autorizados; sem confirmação adicional. |
| Resultado e falhas | Diferenciar rejeição, cancelamento, conflito, indisponibilidade, comando enviado, efeito observado e resultado desconhecido. |
| Concorrência e efeitos | Alteração de outro cliente ou link durante espera exige revalidação; não confundir fader geral com faders de contribuições. |
| Critérios de validação | Simular absoluto/relativo, saída sem fader, ACL negada, cancelamento, estado obsoleto, link e falha após envio. Validar nível e unidade inválidos. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V005, UI-V084, UI-V120 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-04: resolver e registrar: Faixas, −∞, conversões, política de confirmação, leitura confiável e efeitos de vínculo por adapter. |
| Pendências | Faixas, −∞, conversões, política de confirmação, leitura confiável e efeitos de vínculo por adapter. |

## MESA-05 — Ajustar ganho de entrada

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-05; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado ajusta o ganho disponível na via de entrada. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §4.1 p.37; [canal](../dominio/mesa/canal.md) `configurarGanho` e roteamento. |
| Entrada | Mesa, entrada/canal com referência inequívoca, valor ou variação e unidade; identidade do controle físico/digital depende da mesa. |
| Pré-condições | Capacidade conhecida, origem e controle corretamente resolvidos, ACL e estado atual para valor relativo. |
| Fluxo | Resolver relação entre canal e controle de ganho, autorizar, validar unidade e limites e revalidar; domínio propõe ajuste e adapter executa. |
| Autorização e confirmação | Aplicam-se à entrada e aos canais afetados; política para mudanças amplas ou perigosas ainda pendente. |
| Resultado e falhas | Erro, negação, conflito, cancelamento, enviado ou efeito observado; ganho não é fader. |
| Concorrência e efeitos | Ganho compartilhado ou link pode afetar outras vias; mudança de patch/entrada exige reavaliação. |
| Critérios de validação | Ajuste absoluto e relativo, origem incorreta, canal inelegível, parâmetros inválidos, negação, mudança de patch e falha de conexão. Simular cancelamento antes do envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V006, UI-V085 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-05: resolver e registrar: Localização do ganho, controle por hardware/DAW, valores, limites, conversão e mapeamento por firmware e adapter. O manual inglês §4.1 p.49 informa que, quando uma entrada DAW é selecionada, o controle aparece na seção de ganho DAW; não presumir que ajustar o ganho altere o pré-amplificador físico. |
| Pendências | Localização do ganho, controle por hardware/DAW, valores, limites, conversão e mapeamento por firmware e adapter. O manual inglês §4.1 p.49 informa que, quando uma entrada DAW é selecionada, o controle aparece na seção de ganho DAW; não presumir que ajustar o ganho altere o pré-amplificador físico. |

## MESA-06 — Ajustar pan ou balance

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-06; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada posiciona uma contribuição em mixagem estéreo ou ajusta seu equilíbrio quando o controle existe. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §4.2 p.39; [canal](../dominio/mesa/canal.md) `configurarPanOuEquilibrio`; [envio](../dominio/mesa/envio.md) tem proposta opcional de pan. |
| Entrada | Mesa, origem, destino e posição pretendida com tipo/unidade reconhecidos; seleção entre controle principal e envio requer capacidade. |
| Pré-condições | Tipo da origem, configuração e elegibilidade do destino conhecidos, ACL por alvo/campo e capacidade de leitura e escrita do controle no adapter. Canal mono pode ter pan para mixagem estéreo; não exigir que a origem seja estéreo. |
| Fluxo | Resolver um único controle, verificar modo mono/estéreo e vínculo, autorizar, validar e enviar intenção via porta após revalidação. |
| Autorização e confirmação | Permissões abrangem fonte, mixagem e controle, incluindo efeitos em par vinculado; política concreta pendente. |
| Resultado e falhas | Recusar apenas alvos ou combinações sem elegibilidade comprovada, posições inválidas e capacidade desconhecida; distinguir enviado de observado. |
| Concorrência e efeitos | Alteração de link ou destino invalida proposta; não duplicar controle se canal e envio principal forem visões do mesmo estado. |
| Critérios de validação | Simular pan de canal mono na master estéreo, balance de canal estéreo e pan de envio quando suportado; testar destino sem controle elegível, vínculo alterado, negação e estado desconhecido. Simular cancelamento antes do envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V007, UI-V011, UI-V086 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-06: resolver e registrar: Faixa, posição central, semântica de balance e independência do pan AUX na Ui24R. O campo pan do envio não possui método de alteração especificado; biblioteca local declara pan AUX vinculado, sem comprovação física. |
| Pendências | Faixa, posição central, semântica de balance e independência do pan AUX na Ui24R. O campo pan do envio não possui método de alteração especificado; biblioteca local declara pan AUX vinculado, sem comprovação física. |

## MESA-07 — Controlar mute e solo

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-07; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada silencia ou monitora um alvo, ou desfaz a ação, quando suportado. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §4.2 p.39 e §5.5 p.62 e [manual inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §10.0 p.102; [canal](../dominio/mesa/canal.md) `configurarMute` e [envio](../dominio/mesa/envio.md) `configurarMuteEnvio`; solo sem contrato próprio. |
| Entrada | Mesa, tipo e referência do alvo, operação explícita de mute/unmute, solo ou configuração de herança de mute, com estado desejado e escopo identificável; tipo de solo e interação pendentes. |
| Pré-condições | Capacidade específica, ACL e estado/roteamento necessários conhecidos; canal, envio e saída são alvos diferentes. |
| Fluxo | Executor autoriza; caso valida alvo, grupo e efeitos conhecidos, revalida e despacha porta tipada; lê resultado quando possível. |
| Autorização e confirmação | Verificar ação e alvo, inclusive efeitos de grupo, fone ou master; política global de herança requer autorização sobre os envios afetados. Sem confirmação adicional. |
| Resultado e falhas | Devolver negação, erro, cancelamento, conflito, enviado, observado ou desconhecido; não atribuir mute a todos os destinos sem evidência. |
| Concorrência e efeitos | Ações em grupos e PRE/POST podem alterar efeito; múltiplos clientes e solos concorrentes exigem revalidação. A opção de herança descrita na Ui24R aplica-se aos envios AUX pós-fader; não generalizar nem presumir mesmo alcance em outra versão. |
| Critérios de validação | Simular mute de canal e envio separados, solo único/múltiplo se suportado, ACL negada, grupo sobreposto, cancelamento e falha. Recusar alvo ou modo de solo incompatível. Simular herança global ligada/desligada com envios pré e pós-fader e autorização parcial. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V008, UI-V087, UI-V117 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-07: resolver e registrar: Contrato de solo, herança de mute, semântica de grupos, políticas de confirmação e fontes confiáveis de estado. |
| Pendências | Contrato de solo, herança de mute, semântica de grupos, políticas de confirmação e fontes confiáveis de estado. |

## MESA-08 — Configurar ponto de envio

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-08; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado seleciona o ponto de captação da contribuição para um destino disponível. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §5.5 p.62 e [manual inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §10.0 p.105; [envio](../dominio/mesa/envio.md) `configurarPrePosFader`. |
| Entrada | Mesa e variante explícita: canal e saída/via para pré/pós-fader, ou escopo global e ponto pré/pós-processamento dos AUX pré-fader quando suportado. O escopo global não pode ser tratado como um único envio. |
| Pré-condições | Referências inequívocas, capacidade para opção no par origem/destino ou no escopo global e ACL para todos os alvos afetados; configurações suportadas não são universais. |
| Fluxo | Resolver envio ou escopo global; verificar tipos, ponto e impacto; domínio valida intenção, executor revalida; adapter traduz e informa resultado. |
| Autorização e confirmação | Abrange campo e destinos impactados; política de alcance para ações em lote permanece pendente; sem confirmação adicional. |
| Resultado e falhas | Devolver recusa para valor inválido ou suporte desconhecido e distinguir envio da observação. |
| Concorrência e efeitos | Pré/pós-fader é distinto de pré/pós-processamento; mudança concorrente de fader, processamento ou rota pode alterar impacto. |
| Critérios de validação | Simular opções suportadas, mudança global com todos os alvos afetados autorizados, opção inválida, ACL parcial ou negada, cancelamento, configuração obsoleta, desconexão e ações em múltiplos canais com resultado parcial. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V009, UI-V012, UI-V088, UI-V102 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-08: resolver e registrar: Enum e ponto de sinal por mesa, herança de mute e efeitos, comportamento do adapter e política de confirmação. O domínio possui `pontoCaptacao`, mas ainda não especifica método para alterá-lo nem política global de múltiplos envios; `configurarPrePosFader` cobre apenas a relação com o fader. A biblioteca instalada declara `setPostProc` para AUX, o que não comprova integração ou efeito físico. |
| Pendências | Enum e ponto de sinal por mesa, herança de mute e efeitos, comportamento do adapter e política de confirmação. O domínio possui `pontoCaptacao`, mas ainda não especifica método para alterá-lo nem política global de múltiplos envios; `configurarPrePosFader` cobre apenas a relação com o fader. A biblioteca instalada declara `setPostProc` para AUX, o que não comprova integração ou efeito físico. |

## MESA-09 — Configurar equalização

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-09; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado ajusta bandas, ativação ou modo de equalização disponível em canal ou saída. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§5.2–5.3 pp.51–56; [EQ paramétrico](../dominio/mesa/processamentos/equalizador.md) `configurarBanda`/`alterarModo`, [banda](../dominio/mesa/processamentos/banda-equalizacao.md) `configurarParametros` e [EQ gráfico](../dominio/mesa/processamentos/equalizador-grafico.md) `configurarBanda`. |
| Entrada | Mesa, alvo, processador e operação tipada; para banda paramétrica, parâmetros suportados como frequência Hz, ganho dB e Q; para GEQ, banda e ganho. Formatos e faixas pendentes. |
| Pré-condições | Identidade, ACL de operação/alvo/campos, tipo de equalizador e capacidades de mesa/adapter conhecidos; estado atual e efeitos da operação disponíveis quando necessários. |
| Fluxo | Resolver processador e banda, validar parâmetros no domínio conforme capacidades, identificar efeitos, revalidar e executar pela porta; observar separadamente. |
| Autorização e confirmação | Verificar acesso a cada campo e ao alvo; mudança de modo Easy EQ pode substituir curva na Ui24R. Sem confirmação adicional. |
| Resultado e falhas | Retornar tentativa/observação, erro de parâmetro ou tipo, negação, conflito, cancelamento, indisponibilidade e efeito desconhecido. |
| Concorrência e efeitos | Mudança concorrente de modo ou banda pode invalidar proposta. Bypass paramétrico não implica bypass de HPF ou de-esser na versão documentada; não duplicar GEQ e curva paramétrica. |
| Critérios de validação | Simular EQ paramétrico e gráfico, modo com perda de ajustes, banda inexistente, faixa inválida, ACL por campo, cancelamento, concorrência e falha pós-envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V010, UI-V089, UI-V103, UI-V118, UI-V147, UI-V148, UI-V149, UI-V150 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-09: resolver e registrar: Tipos, escalas, número e propriedades de bandas por adapter, leitura confiável, regras de modo e confirmação; reset e presets são MESA-31/29. |
| Pendências | Tipos, escalas, número e propriedades de bandas por adapter, leitura confiável, regras de modo e confirmação; reset e presets são MESA-31/29. |

## MESA-10 — Configurar dinâmica e filtros

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-10; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado ajusta ou ativa um processador suportado de dinâmica, de-esser ou filtro em canal/saída. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§5.2 e 5.4 pp.51–54, 59–61; [gate](../dominio/mesa/processamentos/gate.md), [compressor](../dominio/mesa/processamentos/compressor.md), [de-esser](../dominio/mesa/processamentos/de-esser.md), [HPF](../dominio/mesa/processamentos/passa-altas.md) e [LPF](../dominio/mesa/processamentos/passa-baixas.md). Métodos `configurarParametros`/`configurarCorte` e `ativar`/`desativar` são propostos. |
| Entrada | Mesa, alvo, processador e operação tipada com parâmetros pertinentes, como threshold dB, tempo ms, frequência Hz ou ratio, somente quando suportados. |
| Pré-condições | ACL por alvo/processador/campo, capacidade e unidades conhecidas; somente parâmetros do processador e algoritmo selecionados. |
| Fluxo | Resolver processador, verificar capacidades e dados atuais necessários, validar comportamento de domínio, revalidar e enviar através da porta. |
| Autorização e confirmação | Não confundir permissão de EQ com dinâmica; efeitos de ativação/bypass são específicos e permanecem pendentes; sem confirmação adicional. |
| Resultado e falhas | Relatar erro de parâmetro, suporte desconhecido, negação, conflito, cancelamento, envio e observação; não presumir aplicação em cadeia inteira. |
| Concorrência e efeitos | Outro cliente pode trocar processador ou estado; mudanças de ganho e bypass podem afetar som e destinos. A edição inglesa conflita sobre unidade de attack e descreve release do gate de forma ambígua; a semântica de hold no compressor também está em conflito documental. |
| Critérios de validação | Simular cada família, limites e unidades, processador ausente, ACL/cancelamento, estado alterado, erro de adapter e ausência de confirmação observada. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V039, UI-V040, UI-V090, UI-V103, UI-V151, UI-V152, UI-V153, UI-V154, UI-V155, UI-V156 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-10: resolver e registrar: Esquema tipado por processador/mesa, faixas, conflito de hold, estado bypass, permissões e confirmações. |
| Pendências | Esquema tipado por processador/mesa, faixas, conflito de hold, estado bypass, permissões e confirmações. |

## MESA-11 — Configurar efeitos

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-11; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado configura processador compartilhado ou sua contribuição/retorno conforme recurso suportado. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§4.4 e 7 pp.44, 65–68; [processador de efeito](../dominio/mesa/processamentos/processador-efeito.md) `configurarParametros`/`alterarTipo`; [envio](../dominio/mesa/envio.md). |
| Entrada | Mesa, processador ou via identificada, operação específica, algoritmo e parâmetros tipados pertinentes; envio por canal e retorno são alvos distintos. Na Ui24R documentada: reverb inclui tempo em ms, amortecimento HF, graves, LPF e HPF; delay inclui tempo em ms, BPM/subdivisão, feedback e LPF; chorus inclui detune, densidade e LPF. Unidades, formatos e limites não explicitados continuam pendentes. |
| Pré-condições | Identidade, autorização sobre processador e efeitos indiretos, capacidade por slot/algoritmo e parâmetros atuais relevantes conhecidos. |
| Fluxo | Identificar se pedido altera envio, retorno ou processador; validar capacidades e domínio, estimar alcance conhecido, revalidar e executar via adapter. |
| Autorização e confirmação | Alterar algoritmo pode afetar todos os canais que usam o processador; permissões por alcance ainda precisam de definição; sem confirmação adicional. |
| Resultado e falhas | Recusar algoritmo/parâmetro incompatível ou alcance indispensável desconhecido; distinguir falha, cancelamento, envio e aplicação observada. |
| Concorrência e efeitos | Troca de algoritmo pode perder parâmetros; alterações de outros clientes ou de rota entre verificação e envio invalidam proposta quando necessário. Na Ui24R descrita, feedback máximo ativa Repeat Hold nos delays Studio, Mono e Pong: as repetições ficam em loop e não entra novo sinal no efeito. Não presumir esse modo ou seu término em outros algoritmos. |
| Critérios de validação | Simular cada família suportada por capacidade, unidades de tempo reconhecidas, parâmetro de outro algoritmo rejeitado, processador compartilhado, envio e retorno independentes, algoritmo não elegível, negação, cancelamento, mudança concorrente e falha parcial. Para capacidade Ui24R comprovada, simular o efeito de Repeat Hold nos tipos elegíveis e recusar inferência para os demais. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V013, UI-V091, UI-V101, UI-V105, UI-V106, UI-V107, UI-V141, UI-V142, UI-V143, UI-V144, UI-V145, UI-V146 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-11: resolver e registrar: Tipos específicos por efeito, identificação de slot, contratos de envio/retorno, alcance e perda de parâmetros ao trocar tipo, confirmação. |
| Pendências | Tipos específicos por efeito, identificação de slot, contratos de envio/retorno, alcance e perda de parâmetros ao trocar tipo, confirmação. |

## MESA-12 — Configurar roteamento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-12; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado altera uma rota de sinal permitida entre pontos da mesa. |
| Fonte e domínio | [Manual Ui24R inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §5.6 p.84 e §9.0.1 p.99 do PDF; [roteamento](../dominio/mesa/roteamento-mesa.md) `correspondeExtremos`. |
| Entrada | Mesa, origem, destino, via e ponto de captação quando aplicáveis; operação explícita de associar/desassociar e revisão conhecida. Tipos e identidade dos pontos pendentes. |
| Pré-condições | ACL para rota e seus extremos, capacidades de patch, direção e compatibilidade verificáveis; estado existente e impacto devem ser conhecidos quando necessários. |
| Fluxo | Resolver origem e destino sem inferir caminho físico, comparar registros no domínio, verificar elegibilidade, avaliar impacto conhecido, revalidar e solicitar alteração tipada à porta. |
| Autorização e confirmação | Acesso à origem não concede acesso ao destino; alcance de alterações em lote e substituição de rotas precisa ser definido; sem confirmação adicional. |
| Resultado e falhas | Retornar rotas tentadas/observadas, negação, incompatibilidade, ambiguidade, cancelamento, conflito ou resultado desconhecido. |
| Concorrência e efeitos | Duas alterações podem disputar destino; não pressupor cardinalidade 1:1 ou transação entre banco e mesa. Patch altera caminho, não prova conexão física nem vínculo estéreo. A edição Ui24R chama as alterações de patch na tela multitrack de universais; seu alcance exato não foi estabelecido nesse trecho e precisa ser conhecido antes da execução. |
| Critérios de validação | Simular patch compatível, incompatível, via ambígua, ACL de um extremo negada, revisão alterada, cancelamento, desconexão e aplicação parcial. Recusar alteração do patch multitrack quando o alcance necessário não for conhecido. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V041, UI-V092 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-12: resolver e registrar: `correspondeExtremos` consulta a relação existente e não configura rota; falta operação de domínio adequada para propor alteração. Modelo de ponto/via, compatibilidade, ciclos, impacto, transação, escopo e suporte de cada adapter. Reset 1:1 e soundcheck requerem variantes próprias. |
| Pendências | `correspondeExtremos` consulta a relação existente e não configura rota; falta operação de domínio adequada para propor alteração. Modelo de ponto/via, compatibilidade, ciclos, impacto, transação, escopo e suporte de cada adapter. Reset 1:1 e soundcheck requerem variantes próprias. |

## MESA-13 — Vincular ou desvincular par estéreo

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-13; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado liga ou separa dois canais ou duas saídas quando a mesa permite. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§4.2.1 e 4.3 pp.40–41; [vínculo estéreo](../dominio/mesa/vinculo-estereo.md) `proporVinculo`/`proporAlteracoesParaMembros`. |
| Entrada | Mesa, tipo, dois membros inequívocos e estado pretendido; lados quando conhecidos. Formato e regras de composição pendentes. |
| Pré-condições | Mesma mesa, par elegível e capacidade do adapter, estado atual, autorização e efeitos conhecidos suficientes para decisão. |
| Fluxo | Resolver membros, consultar elegibilidade, verificar efeitos, validar vínculo no domínio e revalidar antes de executar operação específica; observar par após envio se possível. |
| Autorização e confirmação | Autorizar ambos os membros e parâmetros afetados; sem confirmação adicional. |
| Resultado e falhas | Retornar erro para par inelegível, negação, conflito, cancelamento, envio, efeito observado ou desconhecido; não inferir propagação completa. |
| Concorrência e efeitos | Par ou parâmetros podem mudar na espera; não replicar arbitrariamente ajustes nem presumir restauração dos valores anteriores após desvincular. Na Ui24R descrita, vincular dois AUX também vincula os envios correspondentes; efeitos sobre parâmetros individuais e desvinculação continuam pendentes. |
| Critérios de validação | Simular canal e saída, ordem/lados, membros duplicados ou inelegíveis, acesso negado, mudança simultânea, cancelamento e falha após envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V042, UI-V093 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-13: resolver e registrar: Elegibilidade e propagação de cada mesa/firmware, efeitos de ativação e desvinculação, pan de AUX, confirmação e suporte no adapter. `proporVinculo` propõe ativação e `proporAlteracoesParaMembros` trata alterações em membros: falta especificar operação para propor desvinculação. |
| Pendências | Elegibilidade e propagação de cada mesa/firmware, efeitos de ativação e desvinculação, pan de AUX, confirmação e suporte no adapter. `proporVinculo` propõe ativação e `proporAlteracoesParaMembros` trata alterações em membros: falta especificar operação para propor desvinculação. |

## MESA-14 — Configurar membros de grupo

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-14; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado inclui ou remove membros de grupo existente, de tipo específico e suportado. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §6.1 p.63 e [manual Ui24R inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §4.2.2 p.54 para VCA; grupos [mute](../dominio/mesa/grupos/grupo-mute.md), [view](../dominio/mesa/grupos/grupo-view.md), [VCA](../dominio/mesa/grupos/grupo-vca.md), [subgrupo](../dominio/mesa/grupos/subgrupo.md) e [automix](../dominio/mesa/grupos/grupo-automix.md), com `adicionarMembro`/`removerMembro` propostos. |
| Entrada | Mesa, tipo, grupo e membros inequívocos; operação tipada de incluir ou remover. Identidade, cardinalidade e elegibilidade dependem da capacidade. |
| Pré-condições | ACL para grupo e membros; estado da composição e suporte de consulta/escrita conhecidos quando necessários. Criação ou exclusão do grupo não é presumida. |
| Fluxo | Resolver grupo e membros, verificar autorização e elegibilidade, validar regra de composição no domínio, revalidar e enviar pela porta; observar composição quando disponível. |
| Autorização e confirmação | Verificar operação e instâncias potencialmente afetadas; alcance e efeitos das alterações múltiplas permanecem pendentes; sem confirmação adicional. |
| Resultado e falhas | Retornar composição observada quando possível, ou negação, membro inválido, conflito, cancelamento, falha ou estado desconhecido por item. |
| Concorrência e efeitos | Outra interface pode alterar grupo antes da execução. View, mute, VCA, subgrupo e automix têm efeitos distintos; sobreposição e resultado parcial não são presumidos. |
| Critérios de validação | Simular inclusão e remoção de cada tipo, membro inelegível, duplicado, ACL parcial, conflito, cancelamento e falha parcial. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V014, UI-V094 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-14: resolver e registrar: Formatos de identificação, sobreposição, exclusividade, políticas de impacto, autorização e capacidade por mesa/adapter. |
| Pendências | Formatos de identificação, sobreposição, exclusividade, políticas de impacto, autorização e capacidade por mesa/adapter. |

## MESA-15 — Operar controles de grupo e globais

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-15; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado ajusta controle de grupo ou aciona uma função global explicitamente identificada. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§4.5–4.6 pp.45–46 e §6.1 p.63; [mute](../dominio/mesa/grupos/grupo-mute.md), [VCA](../dominio/mesa/grupos/grupo-vca.md) e [subgrupo](../dominio/mesa/grupos/subgrupo.md). Ações globais ainda sem contrato próprio. |
| Entrada | Mesa, operação específica (controle de grupo, Mute All, Mute FX ou Clear Solo), grupo/alvos quando pertinentes e estado ou nível desejado. |
| Pré-condições | Identidade, ACL para ação e efeitos conhecidos, estado e suporte de mesa/adapter; identificar alcance antes de uma ação coletiva. |
| Fluxo | Resolver ação tipada e composição, validar alcance, revalidar e executar operação suportada; relatar observações por alvo quando disponíveis. |
| Autorização e confirmação | Autorizar grupo e alcance; nenhum grupo ou chamada global concede acesso automático a membros. Sem confirmação adicional. |
| Resultado e falhas | Distinguir recusa, cancelamento, conflito, envio, observação, falha e efeito parcial/desconhecido. Não tratar ação global como grupo persistido. |
| Concorrência e efeitos | Sobreposição de grupos, mutes individuais e mudanças simultâneas podem modificar resultado; não presumir restauração ou atomicidade. |
| Critérios de validação | Simular Mute All, Mute FX, Clear Solo e controle de grupo em capacidade apropriada; testar exclusões, negação, composição alterada e falha parcial. Para Ui24R v3, simular solo de VCA com membro previamente em solo conforme complemento p.27, sem extrapolar para outras mesas. Recusar grupo inelegível e simular cancelamento antes do envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V015, UI-V016, UI-V095, UI-V121 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-15: resolver e registrar: Escopo dos comandos globais, precedência de mutes, desfazer, confirmação e suporte real do adapter. O [complemento Ui24R v3 p.27](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf) descreve que o solo de um VCA aciona membros, preservando o membro que já estava em solo; verificar firmware e sobreposições antes da aplicação. |
| Pendências | Escopo dos comandos globais, precedência de mutes, desfazer, confirmação e suporte real do adapter. O [complemento Ui24R v3 p.27](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf) descreve que o solo de um VCA aciona membros, preservando o membro que já estava em solo; verificar firmware e sobreposições antes da aplicação. |

## MESA-16 — Configurar Automix

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-16; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado configura membros, ativação e controles de automix existentes. |
| Fonte e domínio | [Pesquisa de agrupamentos](../dominio/mesa/recursos-agrupamento.md) e fonte oficial de Automix v2 ali citada; [grupo automix](../dominio/mesa/grupos/grupo-automix.md), com métodos de composição, ativação e peso propostos. |
| Entrada | Mesa, grupo, operação tipada e, conforme variante, canal, peso, ativação ou tempo de resposta; unidades e limites dependem da mesa. |
| Pré-condições | Grupo existente, capacidades por firmware e adapter, elegibilidade de membros, ACL de todos os alvos e escopo de tempo global/grupo conhecidos. |
| Fluxo | Resolver recurso, consultar composição e parâmetros, validar comportamento de domínio e alcance, revalidar e enviar; observar quando suportado. |
| Autorização e confirmação | Controle de peso e ativação podem afetar vários microfones; escopo e permissões pendentes; sem confirmação adicional. |
| Resultado e falhas | Devolver recusa, parâmetro inválido, cancelamento, conflito, envio ou estado observado/desconhecido; não confundir com fader individual. |
| Concorrência e efeitos | Adição ou remoção simultânea, pesos e tempo compartilhado podem afetar outros membros; não copiar estados nem garantir atomicidade. |
| Critérios de validação | Simular ativação, pesos e composição, tempo global, membros inválidos, ACL negada, alteração concorrente e falha após envio. Simular cancelamento antes do envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V017, UI-V018, UI-V019 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-16: resolver e registrar: Formato e limites por firmware, semântica de reset/ativação, efeito sobre processamento, confirmação e suporte do adapter. |
| Pendências | Formato e limites por firmware, semântica de reset/ativação, efeito sobre processamento, confirmação e suporte do adapter. |

## MESA-17 — Usar visualização ou monitoração personalizada

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-17; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada seleciona uma visualização ou configura canais próprios e uma mixagem para controle simplificado, quando disponível. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§6.1–6.2 pp.63–64; [grupo view](../dominio/mesa/grupos/grupo-view.md) e [pesquisa MoreMe](../dominio/mesa/recursos-agrupamento.md). Contrato MoreMe ainda ausente. |
| Entrada | Mesa, operação tipada de selecionar view, associar canais próprios, selecionar mixagem ou ajustar equilíbrio; ator/dispositivo quando necessário. |
| Pré-condições | Capacidade para a função e escopo por cliente conhecidos; ACL para view e, separadamente, para alterações de mixagem e canais; identidade confiável. |
| Fluxo | Resolver referências, consultar estado e escopo, autorizar cada ação e alvo, validar intenção e revalidar antes de alteração; selecionar view sem presumir efeito de áudio. |
| Autorização e confirmação | Associação a MoreMe ou view não concede permissão; ações com múltiplos canais dependem de política de acesso; sem confirmação adicional. |
| Resultado e falhas | Distinguir visualização aplicada no cliente de comando enviado à mesa e de estado observado; retornar ambiguidade, falha ou acesso negado. |
| Concorrência e efeitos | Alterações de seleção ou mix por outro cliente podem afetar resultado; escopo por dispositivo e persistência não estão comprovados. |
| Critérios de validação | Simular view sem alteração de áudio, seleção de múltiplos canais e AUX, acesso negado, outro cliente e origem de estado desconhecida. Simular cancelamento antes de alterar a mixagem. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V020, UI-V096, UI-V127, UI-V128, UI-V129, UI-V130 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-17: resolver e registrar: Modelo MoreMe, isolamento por usuário/dispositivo, mapeamento de controle, confirmação e suporte do adapter. |
| Pendências | Modelo MoreMe, isolamento por usuário/dispositivo, mapeamento de controle, confirmação e suporte do adapter. |

## MESA-18 — Configurar matriz

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-18; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado organiza contribuições de barramentos para uma matriz e controla níveis suportados. |
| Fonte e domínio | [Manual Ui24R inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §4.2.3 p.55; [roteamento](../dominio/mesa/roteamento-mesa.md); domínio próprio de matriz ainda não definido. |
| Entrada | Mesa, matriz/destino, barramento de origem, operação e nível ou ponto de captação quando suportados; identificadores e valores tipados pendentes. |
| Pré-condições | Matriz existente ou modo de criação comprovado, compatibilidade de origem/destino, capacidade e ACL conhecidas; não tratar como envio canal→AUX. |
| Fluxo | Resolver e validar topologia e efeito de eventual mudança de modo, revalidar, executar pela porta e observar estado se possível. |
| Autorização e confirmação | Autorizar saída, origem e campos afetados; mudança AUX→matriz pode alterar mixagem e requer política específica ainda pendente. |
| Resultado e falhas | Retornar tentativa e observações, ou incompatibilidade, negação, cancelamento, conflito, falha parcial e efeito desconhecido. |
| Concorrência e efeitos | Mudança de modo, fontes ou patch simultaneamente invalida pressupostos; não prometer transação ou restauração da configuração anterior. |
| Critérios de validação | Simular entradas de barramento elegíveis e inelegíveis, modo trocado concorrentemente, ACL parcial, cancelamento e falha de adapter. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V021, UI-V022, UI-V097, UI-V122 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-18: resolver e registrar: Contrato de matriz/contribuições, topologia e ciclos, faixas, impacto de conversão e capacidades de cada mesa/adapter. |
| Pendências | Contrato de matriz/contribuições, topologia e ciclos, faixas, impacto de conversão e capacidades de cada mesa/adapter. |

## MESA-19 — Consultar coleções e configurações salvas

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-19; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada consulta coleções/configurações e propriedades que a mesa disponibilizar. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §8 pp.69–70; [configuração salva](../dominio/mesa/configuracao-salva.md) `abrangeAlvo` e [coleção](../dominio/mesa/colecao-configuracoes.md) `contemConfiguracao`; métodos são propostos. |
| Entrada | Mesa, coleção ou configuração quando necessária, campos, filtros e paginação quando suportados; identidade confiável. |
| Pré-condições | ACL por consulta, instância e campo; suporte do adapter à leitura e origem/frescor identificados. Nomes ambíguos exigem esclarecimento. |
| Fluxo | Autorizar consulta e alvo, resolver mesa e escopo, consultar porta/repositório e devolver somente campos permitidos, com origem e tempo quando autorizados. |
| Autorização e confirmação | Consultar conteúdo e listar referências exige autorização própria; omitir campos não autorizados. A visibilidade de referências e existência ainda precisa de contrato sem vazamento. |
| Resultado e falhas | Lista ou item autorizado, ausente, ambíguo, negado, indisponível ou estado desconhecido; não inferir conteúdo de nome. |
| Concorrência e efeitos | Show atual e conteúdo podem mudar durante paginação; indicar frescor e não supor leitura atômica sem suporte. |
| Critérios de validação | Simular lista, busca com nomes duplicados, ACL por campo, referência removida, indisponibilidade e resultado parcial. Simular cancelamento da consulta. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V023, UI-V098, UI-V104, UI-V131, UI-V132, UI-V133 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-19: resolver e registrar: Identidade nativa, escopo de coleção, política de paginação, ACL e suporte de leitura por adapter. |
| Pendências | Identidade nativa, escopo de coleção, política de paginação, ACL e suporte de leitura por adapter. |

## MESA-20 — Salvar ou atualizar configuração

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-20; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado salva estado da mesa ou atualiza configuração existente quando essa operação é suportada. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §8 pp.69–70; [configuração salva](../dominio/mesa/configuracao-salva.md) `abrangeAlvo` e [coleção](../dominio/mesa/colecao-configuracoes.md) `contemConfiguracao`; métodos são propostos. |
| Entrada | Mesa, tipo e coleção, nome para criação ou referência/revisão para atualização, escopo conhecido e confirmação exigida quando aplicável. |
| Pré-condições | Capacidade por operação, autorização, configuração/coleção elegível, conteúdo e conflito de nomes ou sobrescrita conhecidos. |
| Fluxo | Resolver destino, obter estado ou escopo necessário, identificar substituição e impacto, revalidar e solicitar gravação pela porta. |
| Autorização e confirmação | Criar e sobrescrever exigem permissões separadas; validade da revisão permanece a definir; sem confirmação adicional. |
| Resultado e falhas | Retornar referência observada se a mesa fornecer, falha ou gravação desconhecida; não inventar ID nem confundir com persistência local. |
| Concorrência e efeitos | Alterações na mesa ou substituição de destino durante espera exigem revisão adequada; não prometer atomicidade entre mesa e repositório. |
| Critérios de validação | Simular criação, atualização, nome ambíguo, sobrescrita, ACL negada, cancelamento, revisão expirada e perda de resposta. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V024, UI-V104, UI-V123, UI-V134, UI-V135, UI-V136, UI-V137 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-20: resolver e registrar: Representação do estado, conflito de nomes, identificação nativa, captura coerente, confirmação e suporte do adapter. |
| Pendências | Representação do estado, conflito de nomes, identificação nativa, captura coerente, confirmação e suporte do adapter. |

## MESA-21 — Aplicar configuração salva

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-21; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado recupera uma configuração conhecida na mesa. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §8 pp.69–70; [configuração salva](../dominio/mesa/configuracao-salva.md) `abrangeAlvo` e [coleção](../dominio/mesa/colecao-configuracoes.md) `contemConfiguracao`; métodos são propostos. [Complemento oficial Ui24R v3](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf) p.13: cue tem conjunto limitado de controles e não recupera mudanças de tipo DSP ou roteamento. No [manual inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §8 p.96, AFS2 tem presets separados e channel safes protegem no recall. Regras restritas às edições citadas. |
| Entrada | Mesa, coleção/configuração identificadas, operação de recall e, quando exigidos, revisão/confirmação específicas. |
| Pré-condições | ACL por operação e alvos, compatibilidade do tipo/versão, suporte de recall e impacto suficiente para confirmação; safes devem ser considerados. |
| Fluxo | Resolver recurso, verificar escopo e alvos conhecidos, avaliar impacto, revalidar estado/permissão e enviar recall pela porta. |
| Autorização e confirmação | LLM não autoriza recall. Não solicitar confirmação adicional; não executar se impacto indispensável é desconhecido. |
| Resultado e falhas | Distinguir solicitação enviada de aplicação observada, resultado parcial e efeito desconhecido. Não afirmar que todos os canais mudaram. |
| Concorrência e efeitos | Safes, edição externa e mudança de show podem alterar resultado; ausência de resposta não justifica repetir automaticamente ou prometer rollback. |
| Critérios de validação | Simular cue Ui24R v3 sem alteração de roteamento/tipo DSP, preset AFS2 separado, safes, escopo parcial, ACL negada, versão incompatível, confirmação cancelada, revisão alterada e falha após envio; não assumir esses efeitos em outras mesas. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V025, UI-V104, UI-V108, UI-V138, UI-V139, UI-V140 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-21: resolver e registrar: Escopo legível, semântica de snapshot/cue por firmware, confirmação, verificação de efeito e relação com evento/equipe. |
| Pendências | Escopo legível, semântica de snapshot/cue por firmware, confirmação, verificação de efeito e relação com evento/equipe. |

## MESA-22 — Renomear ou excluir configuração salva

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-22; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado renomeia ou exclui recurso salvo, quando suportado. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §8 pp.69–70; [configuração salva](../dominio/mesa/configuracao-salva.md) `abrangeAlvo` e [coleção](../dominio/mesa/colecao-configuracoes.md) `contemConfiguracao`; métodos são propostos. |
| Entrada | Mesa, tipo, coleção e referência inequívoca; novo nome para renomear ou confirmação específica e revisão para excluir quando aplicável. |
| Pré-condições | Capacidade individual de renomear/excluir, autorização, dependências conhecidas, unicidade e estado da coleção atual quando exigidos. |
| Fluxo | Resolver recurso, validar nome ou dependências, avaliar impacto, revalidar e chamar operação tipada. |
| Autorização e confirmação | Operações e campos distintos; política de exclusão irreversível e referências em eventos permanecem pendentes; sem confirmação adicional. |
| Resultado e falhas | Retornar alteração observada, não encontrado, ambiguidade, negação, conflito, cancelamento, envio ou efeito desconhecido. |
| Concorrência e efeitos | Outro cliente pode remover ou renomear recurso; verificar escopo da coleção sem presumir cascata ou restauração. |
| Critérios de validação | Simular nomes duplicados, referência em uso, ACL negada, cancelamento, concorrência, resposta perdida e exclusão parcial. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V026 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-22: resolver e registrar: Regra de exclusão com dependências, identidade nativa, conflito, confirmação e suporte do adapter. |
| Pendências | Regra de exclusão com dependências, identidade nativa, conflito, confirmação e suporte do adapter. |

## MESA-23 — Gerir conexão e configuração da mesa

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-23; `proposto_incompleto`. |
| Objetivo e atores | Administrador autorizado consulta conexão ou configura separadamente endereço local da aplicação e parâmetros físicos da mesa. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §10.1 pp.75–79; [equipamento mesa](../dominio/mesa/equipamento-mesa.md) e [capacidade](../integracoes/capacidade-mesa.md). |
| Entrada | Referência verificada da mesa e operação explícita; configuração local de conexão ou parâmetros nativos de hotspot/Wi-Fi/LAN, incluindo credencial apenas em canal protegido. |
| Pré-condições | Identidade administrativa, ACL por operação e campo, versão, suporte por adapter, configuração atual e via de recuperação conhecida quando necessária. |
| Fluxo | Distinguir escrita no cadastro local de alteração física; validar endereços/segredos, avaliar perda de conexão, revalidar e aplicar pela porta apropriada. |
| Autorização e confirmação | Operações de rede e senha têm permissões distintas. Manuseio de segredo e recuperação ainda não foram definidos; sem confirmação adicional. |
| Resultado e falhas | Distinguir configuração local salva, solicitação enviada, configuração nativa salva e rede ativa observada. Na edição local Ui24R, hotspot, Wi-Fi e LAN requerem reiniciar fisicamente para efetivar; salvar não comprova ativação. Informar estado ou conectividade desconhecidos e não expor credenciais em retorno/log. |
| Concorrência e efeitos | Mudança de rede pode interromper controle; outro cliente pode trocar configuração e invalidar revisão. Não supor rollback pela aplicação. |
| Critérios de validação | Simular IPv4 inválido, segredo protegido, ACL negada, cancelamento, troca concorrente, perda da conexão e endereço de mesa divergente; separar configuração salva pendente de reinício da rede ativa observada. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V043, UI-V044, UI-V099, UI-V124, UI-V157, UI-V158, UI-V159 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-23: resolver e registrar: Autenticação da mesa, formato de segredos, proteção de logs, recuperação, reinício e suporte físico; IP cadastrado não configura a rede da mesa. |
| Pendências | Autenticação da mesa, formato de segredos, proteção de logs, recuperação, reinício e suporte físico; IP cadastrado não configura a rede da mesa. |

## MESA-24 — Backup, restauração e reset

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-24; `proposto_incompleto`. |
| Objetivo e atores | Administrador autorizado exporta/restaura dados ou redefine escopo claramente identificado, com contratos distintos por origem. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§3.0.2 e 8 pp.20 e 69–70; [backup atual](../../sistema-atual/especificacoes/backup-local.md) descreve aplicação existente, não backup físico. |
| Entrada | Operação tipada, origem/destino, escopo e revisão quando pertinente; confirmação específica conforme contrato a definir. |
| Pré-condições | ACL administrativa, capacidade, identidade e compatibilidade de arquivo/alvo; impacto e procedimento de recuperação conhecido antes de restauração ou reset. |
| Fluxo | Identificar armazenamento local versus mesa, validar integridade e escopo, mostrar impacto e revalidar; executar adaptador apropriado e relatar resultado. |
| Autorização e confirmação | Exportar, restaurar e resetar são permissões distintas. Sem confirmação adicional; validar escopo e autorização antes da operação. |
| Resultado e falhas | Arquivo produzido/validado ou alteração solicitada/observada, com conflitos, falhas e efeitos parciais; nunca declarar restauração física por backup local. |
| Concorrência e efeitos | Restaurar pode substituir dados. O manual local §3.0.2 distingue reset físico de rede/credenciais de reset total, que informa perda de configurações, snapshots, usuários, views e shows e retorno ao firmware de fábrica; isso não demonstra comando remoto. Ambos podem interromper o controle. Não prometer transação distribuída ou rollback. |
| Critérios de validação | Usar arquivos temporários para integridade, versão incompatível, destino ocupado, ACL negada, cancelamento, interrupção e resultado parcial; simular distinção entre reset de rede e total, sem executar ação física. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V045, UI-V100, UI-V125, UI-V160, UI-V161 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-24: resolver e registrar: Formatos, escopo e compatibilidade por tipo, confirmação, recuperação, segredos e testes autorizados em equipamento. |
| Pendências | Formatos, escopo e compatibilidade por tipo, confirmação, recuperação, segredos e testes autorizados em equipamento. |

## MESA-26 — Inverter polaridade de entrada

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-26; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado altera a inversão de polaridade numa entrada que ofereça o controle. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §4.1 p.37; canal/entrada digital; controle e método de polaridade ainda não definidos. |
| Entrada | Mesa, entrada/canal inequívoco e estado desejado; escopo e representação do controle pendentes. |
| Pré-condições | ACL, elegibilidade, capacidade de mesa e adapter e estado conhecido para operação pretendida. |
| Fluxo | Resolver controle e efeitos dos vínculos, autorizar, validar intenção, revalidar e executar pela porta. |
| Autorização e confirmação | Permissão específica sobre entrada e campo; sem confirmação adicional. |
| Resultado e falhas | Recusa, cancelamento, conflito, indisponibilidade, envio ou estado observado/desconhecido; polaridade não é fader nem delay. |
| Concorrência e efeitos | Mudança de patch ou vínculo pode alterar alvos; revalidar e não supor propagação. |
| Critérios de validação | Simular entrada elegível, tipo inválido, ACL negada, vínculo alterado, cancelamento e desconexão. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V046 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-26: resolver e registrar: Modelo de controle, efeitos compartilhados, representação, confirmação e suporte efetivo do adapter. |
| Pendências | Modelo de controle, efeitos compartilhados, representação, confirmação e suporte efetivo do adapter. |

## MESA-27 — Configurar alta impedância de entrada

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-27; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado escolhe o modo Hi-Z de uma entrada física compatível. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §5.1 p.49; equipamento/porta e entrada; contrato de Hi-Z ainda não definido. |
| Entrada | Mesa, porta física ou entrada identificada e estado solicitado; mapeamento para canal deve ser comprovado. |
| Pré-condições | ACL para controle físico, compatibilidade da entrada e fonte, capacidades de mesa/adapter e estado conhecidos. |
| Fluxo | Resolver entrada, verificar elegibilidade e efeitos, autorizar, revalidar e solicitar alteração tipada. |
| Autorização e confirmação | A permissão de ganho não libera automaticamente Hi-Z; identificação da fonte precisa de política própria; sem confirmação adicional. |
| Resultado e falhas | Informar inválido, negação, cancelamento, falha, envio ou observação. Hi-Z é distinto da simulação de amplificador. |
| Concorrência e efeitos | Alteração de patch ou equipamento durante espera invalida pressupostos; efeitos sobre fontes conectadas requerem avaliação. |
| Critérios de validação | Simular entrada elegível/incompatível, fonte desconhecida, ACL negada, alteração concorrente e falha sem confirmação. Simular cancelamento antes do envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V047 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-27: resolver e registrar: Modelo de entrada física, regras de compatibilidade, estado, confirmação e suporte por firmware e adapter. |
| Pendências | Modelo de entrada física, regras de compatibilidade, estado, confirmação e suporte por firmware e adapter. |

## MESA-28 — Configurar modelagem de amplificador

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-28; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado seleciona modelo de amplificador/gabinete, parâmetros ou ativação de processamento suportado. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §5.1 pp.49–50; canal e processador de entrada; contrato de modelagem ainda ausente. |
| Entrada | Mesa, entrada elegível, operação, modelo/gabinete e parâmetros específicos; tipos e faixas por algoritmo pendentes. |
| Pré-condições | ACL, capacidade por entrada/modelo/versão e estado suficiente para conhecer efeito de troca. |
| Fluxo | Resolver processador, validar algoritmo e parâmetros de domínio, avaliar perda de ajustes, revalidar e invocar porta. |
| Autorização e confirmação | Permissão para tipo e parâmetros; efeitos ao substituir modelo ainda precisam de definição; sem confirmação adicional. |
| Resultado e falhas | Distinguir erro de modelo, parâmetro incompatível, cancelamento, conflito, envio e estado observado/desconhecido. |
| Concorrência e efeitos | Mudança simultânea de modelo pode invalidar parâmetros; não interpretar modelagem como sintetizador. |
| Critérios de validação | Simular modelos elegíveis e inelegíveis, troca com parâmetros prévios, ACL negada, cancelamento e erro de adapter. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V048 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-28: resolver e registrar: Entidade/tipo de algoritmo, limites e unidades, perda de parâmetros, presets e mapeamento específico do adapter. |
| Pendências | Entidade/tipo de algoritmo, limites e unidades, perda de parâmetros, presets e mapeamento específico do adapter. |

## MESA-29 — Gerir preset de componente

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-29; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado lista, salva, recupera, renomeia ou exclui presets de componente identificado, conforme capacidades. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§5.1–5.4 pp.50–61 e [manual inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §5.3.1 p.77 para presets AFS2; [preset](../dominio/mesa/preset.md), [referência externa](../dominio/mesa/referencia-preset-externo.md) e [configuração salva](../dominio/mesa/configuracao-salva.md); capturas da demonstração distinguem gerenciadores de EQ de canal, gate, dinâmica no compressor, DigiTech e canal, sem comprovar efeitos independentes. |
| Entrada | Mesa, componente, tipo e referência, ação de listar/salvar/carregar/renomear/excluir e nome ou revisão quando aplicável; operações disponíveis dependem do tipo de preset. |
| Pré-condições | ACL de leitura/gravação/recall, tipo compatível, capacidade, destino e escopo conhecidos; nomes ambíguos exigem esclarecimento. |
| Fluxo | Resolver componente/preset, consultar conteúdo ou escopo possível, validar compatibilidade e impacto, revalidar e executar. |
| Autorização e confirmação | Salvar, sobrescrever, carregar, renomear e excluir são operações distintas; autorizar campos e alvos afetados; sem confirmação adicional. |
| Resultado e falhas | Lista autorizada, erro, conflito, cancelamento, envio ou efeito observado/desconhecido; não inventar ID ou conteúdo. |
| Concorrência e efeitos | Outro cliente pode alterar ou renomear preset ou componente; nome não é identidade confiável. Efeito compartilhado pode atingir vários canais; não presumir que presets AFS2 sejam incluídos em snapshot. |
| Critérios de validação | Simular listagem por escopo e banco, nomes ambíguos, criação, sobrescrita, renomeação externa, exclusão, referência indisponível, recall incompatível, ACL negada, cancelamento, revisão expirada e falha parcial; comparar parâmetros afetados com estado anterior em ensaio separado e autorizado. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V049, UI-V068, UI-V126 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-29: resolver e registrar: Identidade externa, escopo e parâmetros afetados por recurso, independência entre gate e compressor, conteúdo do preset de canal, formatos, compatibilidade, acesso, confirmação e suporte do adapter e firmware. |
| Pendências | Identidade externa, escopo e parâmetros afetados por recurso, independência entre gate e compressor, conteúdo do preset de canal, formatos, compatibilidade, acesso, confirmação e suporte do adapter e firmware. |

## MESA-30 — Copiar configurações entre alvos

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-30; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado copia configuração conhecida entre componentes compatíveis. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§4.2.1 e 4.3 pp.40, 42; canal, saída e processadores; operação de cópia específica não definida no domínio. |
| Entrada | Mesa, origem, destinos inequívocos e seleção tipada de parâmetros quando a mesa oferecer controle; não inventar seleção parcial. |
| Pré-condições | Permissão de leitura da origem e escrita em cada destino/campo, compatibilidade e conteúdo ou impacto conhecido. |
| Fluxo | Resolver alvos, verificar escopo efetivo da cópia, comparar elegibilidade, revalidar estados e solicitar operação tipada. |
| Autorização e confirmação | A autorização da origem não concede escrita no destino; o sistema não solicita confirmação adicional. A interface nativa Ui24R descrita na p.42 apresenta confirmação para COPY MIX; sua relevância para o protocolo e o tratamento de destinos parcialmente autorizados permanecem pendentes. |
| Resultado e falhas | Relatar cada destino autorizado, recusado, enviado, observado ou desconhecido; não presumir aplicação atômica. |
| Concorrência e efeitos | Origem, patch ou destino podem mudar na espera; cópia pode substituir ajustes; não prometer rollback. |
| Critérios de validação | Simular cópia master→AUX e cancelamento da confirmação exigida pela política aplicável, origem ausente, alvos mistos, campo negado, incompatibilidade, alteração simultânea, cancelamento e falha parcial. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V050, UI-V069 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-30: resolver e registrar: Escopo real copiado por recurso, compatibilidade, integridade, confirmação e observação por adapter. |
| Pendências | Escopo real copiado por recurso, compatibilidade, integridade, confirmação e observação por adapter. |

## MESA-31 — Restaurar padrão de canal ou processador

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-31; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado redefine um canal, banda, processador ou patch no escopo identificado. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§4.2.1, 5.2–5.4 pp.40, 52–61; [manual inglês Ui24R v1.0](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §3.1.1 pp.26–27; [roteamento](../dominio/mesa/roteamento-mesa.md); reset global é MESA-24. |
| Entrada | Mesa, alvo e operação específica de reset; revisão e escopo observados quando necessários. |
| Pré-condições | Capacidade exata, valor padrão/alcance suficientemente conhecidos, identidade e ACL por alvo/efeitos. |
| Fluxo | Resolver operação tipada, obter e mostrar impacto, revalidar e enviar; consultar resultado quando suportado. |
| Autorização e confirmação | Reset não é habilitado por permissão genérica de leitura ou ajuste; sem confirmação adicional; impacto dos parâmetros permanece pendente. |
| Resultado e falhas | Distinguir negação, conflito, cancelamento, envio e efeito observado/desconhecido; não substituir valores não incluídos. |
| Concorrência e efeitos | Alteração de ajustes ou alvo durante espera deve invalidar avaliação; valores padrão variam por modelo. Na Ui24R, o atalho documentado de uma banda PEQ restaura ganho a 0 dB e frequência padrão; para uma banda GEQ restaura ganho a 0 dB. O texto citado não define o efeito sobre Q no reset PEQ. A edição local também descreve reset do de-esser, mas não informa nesse trecho quais parâmetros ou valores são restaurados. |
| Critérios de validação | Simular reset de banda versus canal, de-esser com escopo desconhecido, ACL negada, cancelamento, conflito e falha parcial. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V051, UI-V070 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-31: resolver e registrar: Conjunto de valores afetados, política de confirmação, revisão, distinção reset/1:1 e suporte por adapter. |
| Pendências | Conjunto de valores afetados, política de confirmação, revisão, distinção reset/1:1 e suporte por adapter. |

## MESA-32 — Configurar supressão de feedback

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-32; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado configura, desvia ou limpa filtros de processador de supressão de feedback existente. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §5.3.1 pp.57–58; saída digital e processador AFS2 específico; não há domínio genérico de supressão definido. |
| Entrada | Mesa, saída/processador e operação tipada de modo, sensibilidade, bypass ou limpeza com escopo de filtros; formatos dependem de capacidade. |
| Pré-condições | ACL e capacidade por operação, estado e alvos afetados conhecidos; confirmar pré-condições de segurança específicas da instalação. |
| Fluxo | Resolver processador e escopo, validar operação, identificar mudanças e impacto, revalidar e executar via porta. |
| Autorização e confirmação | Mudança de modo/bypass/limpeza e seus efeitos em saída requerem permissões específicas; sem confirmação adicional. |
| Resultado e falhas | Retornar negação, escopo inválido, cancelamento, conflito, envio ou estado observado/desconhecido, sem garantir eliminação de feedback. |
| Concorrência e efeitos | Filtros podem mudar automaticamente ou por outro cliente; não tratar bypass como limpeza nem supor restauração do estado anterior. |
| Critérios de validação | Simular modos e filtros elegíveis, escopo ambíguo, ACL negada, cancelamento, mudança automática e perda de conexão. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V052, UI-V071, UI-V114, UI-V115 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-32: resolver e registrar: Modelo de supressão, estados e limites por firmware, impacto acústico, proteção, confirmação e teste físico autorizado. |
| Pendências | Modelo de supressão, estados e limites por firmware, impacto acústico, proteção, confirmação e teste físico autorizado. |

## MESA-01 — Consultar estado e capacidades

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-01; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada consulta dados atuais e suporte das operações por mesa e adapter. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §§4.1–4.2 pp.37–39; [capacidade](../integracoes/capacidade-mesa.md) e [canal](../dominio/mesa/canal.md). |
| Entrada | Mesa, alvos, campos e filtros permitidos; identidade e contexto confiáveis. |
| Pré-condições | ACL de leitura, fonte e suporte de consulta conhecidos; não deduzir escrita a partir de leitura. |
| Fluxo | Autorizar, resolver referências e consultar porta e repositório conforme origem; omitir campos sem permissão de leitura. |
| Autorização e confirmação | Permissões de operação, instância e campos; acesso negado à operação ou alvo impede a consulta. |
| Resultado e falhas | Retornar somente campos permitidos com origem/frescor e valores conhecidos; dado ausente é desconhecido. |
| Concorrência e efeitos | Atualizações externas e observação parcial não são foto transacional do equipamento. |
| Critérios de validação | Simular alvo ambíguo, ACL de campo negada, observação obsoleta e desconexão. Simular cancelamento da consulta. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V001, UI-V082, UI-V116 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-01: resolver e registrar: Tipos de leitura, filtragem, validade temporal, evidência de capacidade e reconciliação de dados. |
| Pendências | Tipos de leitura, tratamento de filtros sobre campos não autorizados, validade temporal, evidência de capacidade e reconciliação de dados; campos sem permissão são omitidos. |

## MESA-33 — Gerir e controlar reprodução de mídia

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-33; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado seleciona e controla reprodução suportada pela mesa. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §9 pp.71–72 e [complemento oficial v3](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf) pp.24–25; recursos de mídia e sessões multitrack ainda sem domínio próprio. |
| Entrada | Mesa, dispositivo, arquivo/lista e ação explícita de consulta, seleção, reprodução, parada, avanço, modo ou renomeação de sessão multitrack, quando suportados; novo nome e referência inequívoca para renomear. |
| Pré-condições | ACL de mídia, capacidade de operação, armazenamento e referências inequívocas; sem inventar arquivos. |
| Fluxo | Listar somente conteúdo autorizado, resolver seleção, verificar estado e executar ação tipada; observar quando disponível. |
| Autorização e confirmação | Permissões para listar, reproduzir e renomear são distintas; acesso ao arquivo e colisões dependem de política; sem confirmação adicional. |
| Resultado e falhas | Retornar seleção/estado conhecido, negação, arquivo ausente, cancelamento, falha ou estado desconhecido. |
| Concorrência e efeitos | Arquivo pode desaparecer, outro cliente controlar player e mídia desconectar; cue de faixa não é cue de mixagem. |
| Critérios de validação | Simular lista/arquivo, renomeação com nomes ambíguos ou colisão, negação, modo inválido, retirada de mídia, concorrência e perda de resposta. Simular cancelamento antes da alteração. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V028, UI-V029, UI-V072 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-33: resolver e registrar: Modelo de arquivo/lista, transições, formatos por equipamento, privacidade e suporte de adapter. |
| Pendências | Modelo de arquivo/lista, transições, formatos por equipamento, privacidade e suporte de adapter. |

## MESA-34 — Controlar gravação de áudio

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-34; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado inicia ou interrompe gravação em destino apropriado. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §9 pp.71–72 e manual inglês §9 pp.98–100; [HARMAN: trilhas multitrack](https://help.harmanpro.com/UI24R-Record-Track-Labels) e [ganho de gravação](https://help.harmanpro.com/proper-gain-structure-to-insure-highest-levels-in-recordings); gravação e mídia sem domínio próprio. |
| Entrada | Mesa, fontes, modo estéreo ou multitrack, dispositivo e operação explícita de iniciar, parar ou configurar formato reconhecido; dados e unidades ainda pendentes. |
| Pré-condições | ACL para fontes e gravação, dispositivo e capacidade de armazenamento, disponibilidade e compatibilidade conhecidos. |
| Fluxo | Verificar origem/destino e impacto, revalidar, iniciar ou parar e acompanhar estado conhecido. |
| Autorização e confirmação | Permissões de captar, configurar formato, gravar e acessar arquivos são distintas; política de privacidade pendente; sem confirmação adicional. |
| Resultado e falhas | Informar tentativa e estado de gravação observado; não garantir integridade do arquivo com base só no envio. |
| Concorrência e efeitos | Dispositivo cheio, lento ou desconectado pode interromper ou degradar gravação; o manual local p.84 alerta para amostras perdidas e estalos ao reproduzir e gravar na mesma mídia lenta. Espaço disponível e indicador de buffer não comprovam integridade acústica. Resultado parcial e processo externo precisam ser relatados. Segundo a HARMAN, na Ui24R a gravação multitrack interna usa sinais dos pré-amplificadores físicos mesmo que o canal seja renomeado ou repatcheado; a gravação da mixagem estéreo é posterior ao fader master. Conferir versão e configuração; não inferir identidade da fonte por rótulo nem generalizar a outras mesas. |
| Critérios de validação | Simular dispositivo ausente ou lento, ACL negada, modo inválido, cancelamento, espaço insuficiente e falha durante gravação; não indicar arquivo íntegro apenas por haver espaço ou envio. Para a capacidade Ui24R documentada, testar que nome/patch do canal não muda a identificação da entrada física gravada; não afirmar validação física. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V030, UI-V073, UI-V109 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-34: resolver e registrar: Formato e disponibilidade de alterá-lo durante a gravação, semântica do controle 16/24/32 bits em conflito com o texto do manual, retenção, tratamento de arquivos incompletos e capacidades. O [guia HARMAN para DAW](https://help.harmanpro.com/ui24r-multitrack-recording-with-a-daw) cita amostragem de 48 kHz nesse fluxo, mas não esclarece sozinho o controle da gravação interna. |
| Pendências | Formato e disponibilidade de alterá-lo durante a gravação, semântica do controle 16/24/32 bits em conflito com o texto do manual, retenção, tratamento de arquivos incompletos e capacidades. O [guia HARMAN para DAW](https://help.harmanpro.com/ui24r-multitrack-recording-with-a-daw) cita amostragem de 48 kHz nesse fluxo, mas não esclarece sozinho o controle da gravação interna. |

## MESA-35 — Configurar monitoração e comportamento de solo

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-35; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado altera fonte de monitoração e modos de solo quando suportados. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §10 p.73; saída digital e roteamento; contrato de solo ainda pendente. |
| Entrada | Mesa, saída/fone e operação específica de fonte, roteamento, AFL/PFL ou solo único/múltiplo. |
| Pré-condições | ACL de saída e ação, modos e suporte conhecidos, com informação de alvos afetados. |
| Fluxo | Resolver escopo, validar opções por capacidade, apresentar impacto, revalidar e solicitar mudança. |
| Autorização e confirmação | Autorização para monitor não concede controle da master; sem confirmação adicional. |
| Resultado e falhas | Distinguir opção inválida, negação, cancelamento, conflito, envio ou estado observado. |
| Concorrência e efeitos | Mudanças de rota, solo e outro cliente afetam monitoração; não pressupor equivalência entre saídas de fone. Na edição local Ui24R §4.2 p.39, selecionar AUX como fonte dos fones impede ouvir a seleção de solo nesses fones; isso depende da configuração e não deve ser generalizado. |
| Critérios de validação | Simular modos, roteamento inválido, acesso negado, alteração simultânea e perda de resposta. Simular cancelamento antes do envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V031, UI-V074, UI-V110 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-35: resolver e registrar: Identidade das saídas, interações com master, limites de monitoramento, confirmação e suporte de adapter. |
| Pendências | Identidade das saídas, interações com master, limites de monitoramento, confirmação e suporte de adapter. |

## MESA-36 — Coordenar procedimento de teste de feedback

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-36; `proposto_incompleto`. |
| Objetivo e atores | Operador conduz procedimento de teste de realimentação com etapas autorizadas e supervisionadas. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §5.3.1 pp.57–58; saída e supressão de feedback ainda sem contrato completo. |
| Entrada | Mesa, saída, condições e parâmetros acordados por etapa; nenhum valor é presumido seguro. |
| Pré-condições | Equipamento disponível, instalação e alcance verificados, operador presente e autorização explícita para cada alteração. |
| Fluxo | Exibir e validar estado, aguardar decisão do operador por etapa, executar somente ação autorizada e permitir interrupção; procedimento ainda não é automático. |
| Autorização e confirmação | ACL aplicável a cada ação do procedimento, sem confirmação adicional; etapas do procedimento não alteram automaticamente os perfis do evento. Permissões de software não substituem autorização do operador. |
| Resultado e falhas | Relatar apenas as etapas tentadas e observadas, erro ou interrupção; não afirmar ausência de risco ou feedback. |
| Concorrência e efeitos | Ruído e ajustes são externos; interrupção e estado do áudio não garantem restauração automática. |
| Critérios de validação | Em simulação, exercitar interrupção, etapa negada, mudança de estado e falha; nenhum teste físico automático. Recusar etapa com alvo ou parâmetros incompatíveis. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V053 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-36: resolver e registrar: Sequência detalhada, critérios de segurança, limites e confirmação exigem decisão e equipamento. |
| Pendências | Sequência detalhada, critérios de segurança, limites e confirmação exigem decisão e equipamento. |

## MESA-37 — Consultar analisador em tempo real

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-37; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada observa espectro ou ativa/desativa o analisador suportado. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §5.2 p.51 e manual inglês §5.2 p.70; analisador sem contrato próprio. |
| Entrada | Mesa, canal e ação tipada de observar/ativar/desativar, com instante ou política de frescor. |
| Pré-condições | ACL de leitura/alteração, capacidade de analisador e efeitos de ativação conhecidos. |
| Fluxo | Resolver alvo, autorizar consulta ou comando, verificar conflito com outros clientes e obter observação. |
| Autorização e confirmação | Leitura não autoriza mudar analisador; visibilidade de canais ainda pendente; sem confirmação adicional. |
| Resultado e falhas | Retornar dados disponíveis com tempo, erro, negação ou estado desconhecido; não inventar medições. |
| Concorrência e efeitos | Na Ui24R documentada pode haver um RTA ativo por vez, inclusive para outros clientes; estado pode mudar durante a leitura. |
| Critérios de validação | Simular leitura parcial, ACL negada, mudança por outro cliente, conflito e desconexão. Simular cancelamento antes de ativar o analisador. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V054, UI-V075 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-37: resolver e registrar: Formato temporal, escopo por firmware, autorização e suporte do adapter. |
| Pendências | Formato temporal, escopo por firmware, autorização e suporte do adapter. |

## MESA-38 — Configurar permissões nativas da mesa

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-38; `proposto_incompleto`. |
| Objetivo e atores | Administrador autorizado consulta ou altera uma política oferecida pela mesa. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §10 p.75 e [manual inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §10.1.4 p.113; [gestão de acesso](../dominio/acesso/gestao-acesso.md) é distinta da política nativa. |
| Entrada | Mesa, política nativa e operação tipada, alvos e campos elegíveis, credencial por canal protegido se necessária. Na Ui24R documentada, proteção master, categorias de acesso de clientes e seleção local de AUX são controles distintos. |
| Pré-condições | Identidade administrativa verificável, ACL do sistema e capacidade nativa; segurança efetiva do mecanismo deve ser conhecida. |
| Fluxo | Resolver política nativa, validar alterações e impacto, revalidar e solicitar via adapter. |
| Autorização e confirmação | Política da mesa não substitui ACL ou autenticação da aplicação; proteção contra bloqueio administrativo pendente; sem confirmação adicional. |
| Resultado e falhas | Retornar dados autorizados sem segredos, falha, negação, envio ou observação. |
| Concorrência e efeitos | Outra sessão pode modificar política; mudanças podem remover acesso e não garantem recuperação automática. O manual descreve recuperação física separada da senha master; não tratá-la como reset remoto comprovado. |
| Critérios de validação | Simular segredo oculto, ACL negada, perda de privilégio, cancelamento e desconexão após envio. Recusar política nativa ou alvo incompatível. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V055, UI-V111, UI-V162, UI-V163 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-38: resolver e registrar: Modelo nativo, autenticação, força da proteção, confirmação e recuperação por modelo. |
| Pendências | Modelo nativo, autenticação, força da proteção, confirmação e recuperação por modelo. |

## MESA-39 — Atualizar firmware ou software da mesa

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-39; `proposto_incompleto`. |
| Objetivo e atores | Administrador autorizado atualiza versão do equipamento mediante pacote compatível e processo apropriado. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §3.0.1 p.19; equipamento e capacidade; procedimento de atualização sem domínio completo. |
| Entrada | Mesa identificada, versão e pacote de origem verificável, com ação de preparação ou atualização explicitamente distinta. |
| Pré-condições | ACL, compatibilidade, integridade, energia, recuperação e processo verificados antes da operação; não baixar ou aplicar automaticamente. A edição local Ui24R informa que outros arquivos ZIP na mídia impedem a atualização; verificar a regra aplicável à versão, sem presumir que se aplique a outras mesas. |
| Fluxo | Identificar versão, validar pacote e impacto, revalidar e executar por integração suportada; verificar versão após reinício quando possível. |
| Autorização e confirmação | Atualização requer autorização específica sem confirmação adicional; compatibilidade, integridade e recuperação precisam de definição. |
| Resultado e falhas | Relatar preparação, envio, interrupção, reinício e versão observada separadamente; não tratar transferência como atualização concluída. |
| Concorrência e efeitos | Falha de energia ou conexão pode deixar resultado desconhecido; não repetir automaticamente e não presumir rollback. |
| Critérios de validação | Simular pacote incorreto, ACL negada, cancelamento, interrupção, versão divergente e recuperação; quando a capacidade exigir mídia sem outro ZIP, recusar mídia não compatível antes de iniciar. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V056, UI-V076, UI-V164, UI-V167 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-39: resolver e registrar: Origem, assinatura/integridade, compatibilidade, processo de recuperação e suporte por fabricante. |
| Pendências | Origem, assinatura/integridade, compatibilidade, processo de recuperação e suporte por fabricante. |

## MESA-40 — Configurar proteções de recall

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-40; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado configura exclusões de alvos no carregamento de configurações. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §8 pp.69–70; configuração salva e coleção; contrato de channel safe pendente. |
| Entrada | Mesa, coleção/configuração, alvos e estado de proteção pretendido conforme capacidade. |
| Pré-condições | ACL dos alvos, capacidade por coleção, estado e consequência sobre recall conhecidos. |
| Fluxo | Resolver referências e escopo, validar regra, avaliar impacto; revalidar e executar via porta. |
| Autorização e confirmação | A proteção nativa não concede acesso nem substitui ACL; sem confirmação adicional. |
| Resultado e falhas | Informar proteção observada ou falha, conflito, cancelamento, envio ou desconhecido. |
| Concorrência e efeitos | Outro cliente pode alterar safe ou show; alteração afeta execução posterior, sem presumir que tudo será protegido. |
| Critérios de validação | Simular recall com alvos protegidos, ACL parcial, mudança de coleção, cancelamento e leitura indisponível. Recusar alvo protegido inexistente ou inelegível. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V057, UI-V080 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-40: resolver e registrar: O [manual oficial inglês §8 p.96](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) descreve proteção no recall e salvamento dos safes no show; confirmar extensão exata, identidade, precedência e efeitos no firmware/adapter antes de executar. O manual inglês §4.1 p.50 também descreve ISOLATE por canal; equivalência e precedência entre ele e channel safes permanecem por confirmar. |
| Pendências | O [manual oficial inglês §8 p.96](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) descreve proteção no recall e salvamento dos safes no show; confirmar extensão exata, identidade, precedência e efeitos no firmware/adapter antes de executar. O manual inglês §4.1 p.50 também descreve ISOLATE por canal; equivalência e precedência entre ele e channel safes permanecem por confirmar. |

## MESA-41 — Importar ou exportar configuração da mesa

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-41; `proposto_incompleto`. |
| Objetivo e atores | Administrador autorizado transfere configuração nativa da mesa de ou para arquivo compatível. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §8 p.70 e [complemento oficial v3](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf) p.31; coleção/configuração salva; transferência de show e de estado offline diferem de backup local. |
| Entrada | Mesa, operação importar/exportar, arquivo/dispositivo e variante explícita: show identificado ou estado offline, com escopo aplicável; formato e destino validados. Estado offline não exige inventar coleção nativa. |
| Pré-condições | ACL de arquivo e mesa, integridade, capacidade, compatibilidade e impacto de substituição conhecidos. |
| Fluxo | Resolver arquivo e coleção, validar conteúdo e destino, revalidar e executar via porta adequada. |
| Autorização e confirmação | Importar e exportar são permissões distintas; política de sobrescrita e acesso ao arquivo pendente. |
| Resultado e falhas | Relatar arquivo produzido ou solicitação aplicada/observada; distinguir erro, cancelamento, falha parcial e desconhecido. |
| Concorrência e efeitos | Arquivo, destino ou conteúdo podem mudar; não supor operação atômica, rollback ou exportação de AFS2 no show. No v3, importar estado offline não significa salvá-lo automaticamente em show/snapshot. |
| Critérios de validação | Simular importação/exportação de show e estado offline, arquivo corrompido, destino incompatível, ACL negada, substituição, cancelamento e falha de transferência. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V058, UI-V165, UI-V166 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-41: resolver e registrar: Formato, integridade, versão, dependências de coleção e proteção de arquivos e credenciais. |
| Pendências | Formato, integridade, versão, dependências de coleção e proteção de arquivos e credenciais. |

## MESA-42 — Consultar e alterar preferências da interface

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-42; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada consulta ou altera preferências que o sistema decida gerenciar. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §10 pp.73–75 e [manual inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §10 p.106; não há entidade de preferência definida. |
| Entrada | Ator, dispositivo/escopo conhecido e operação tipada de consultar, alterar ou redefinir preferências locais quando suportada; preferência e valor permitidos conforme variante. |
| Pré-condições | Política de escopo e identidade, ACL e capacidade da interface conhecidos. |
| Fluxo | Resolver escopo, autorizar campo, validar valor e persistir pela porta responsável; interface aplica apenas resultado autorizado. |
| Autorização e confirmação | Preferências locais não concedem acesso a mesa nem definem identidade; política de compartilhamento pendente. |
| Resultado e falhas | Valor aplicado ou observado, negação, erro ou estado desconhecido; não presumir efeito em outros dispositivos. |
| Concorrência e efeitos | Concorrência e isolamento dependem de armazenamento e escopo; evitar duplicação de preferências compartilhadas. O reset local descrito na Ui24R reinicia a interface e não é reset global da mesa. |
| Critérios de validação | Simular dois clientes, reset apenas no escopo permitido, escopos distintos, ACL negada, valor inválido e falha de persistência. Simular cancelamento antes da gravação da preferência. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V059 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-42: resolver e registrar: Modelo local/compartilhado, identidade, resolução de conflitos e campos que o sistema suportará. |
| Pendências | Modelo local/compartilhado, identidade, resolução de conflitos e campos que o sistema suportará. |

## MESA-44 — Configurar insert externo por via digital

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-44; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado configura ida e retorno de processamento externo de canal quando houver suporte. |
| Fonte e domínio | [Manual Ui24R inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §9.0.2 p.101; roteamento e processador de insert ainda não definidos. |
| Entrada | Mesa, canal, ponto de inserção, rotas de ida/retorno e níveis reconhecidos, quando suportados. |
| Pré-condições | ACL de canal e rotas, compatibilidade dos extremos, capacidade do adapter e impacto conhecido; processamento externo não é garantido. |
| Fluxo | Resolver e validar ida/retorno, avaliar efeito de ausência ou latência, revalidar e configurar via porta. |
| Autorização e confirmação | Autorizar todos os extremos e impacto; recuperação ainda pendente; sem confirmação adicional. |
| Resultado e falhas | Indicar rotas solicitadas/observadas e erro ou efeito desconhecido; patch não prova passagem de áudio. |
| Concorrência e efeitos | DAW ou conexão podem falhar durante uso; alterações parciais não são transação comum nem rollback garantido. |
| Critérios de validação | Simular retorno ausente, loop, ACL negada, conflito, cancelamento e falha parcial de conexão. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V060, UI-V112 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-44: resolver e registrar: Modelo de insert, compatibilidade, latência, ciclos, recuperação e suporte de cada adapter. |
| Pendências | Modelo de insert, compatibilidade, latência, ciclos, recuperação e suporte de cada adapter. |

## MESA-45 — Investigar ausência de sinal

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-45; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado investiga por que um sinal não chega a um destino, com apoio de observações verificáveis. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf), apêndice 1 pp.80–81; [roteamento](../dominio/mesa/roteamento-mesa.md), canal, envio, saída e conexões. |
| Entrada | Mesa, origem/destino identificados, sintoma e caminho ou pontos conhecidos; escopo e referência das observações ainda precisam de tipo. |
| Pré-condições | Identidade, ACL para cada consulta e campos, leitura disponível e indicadores com origem e frescor conhecidos; conexões físicas desconhecidas permanecem desconhecidas. |
| Fluxo | Resolver caminho sem inventar patch, verificar autorização por trecho, consultar medidores/estados permitidos e apresentar evidências e incertezas; qualquer correção é pedido separado ao caso de alteração próprio. |
| Autorização e confirmação | Leitura não autoriza alterar fader, polaridade, gate, mute, solo ou patch; propostas de alteração seguem ACL e validações próprias, sem confirmação adicional. |
| Resultado e falhas | Relatório com observações, lacunas e hipóteses explicitamente identificadas, ou erro/negação; não declarar causa, conexão física ou ausência de áudio como comprovada apenas por indicador. |
| Concorrência e efeitos | Leituras podem ocorrer em momentos distintos; outro cliente pode alterar caminho. A consulta não deve produzir efeitos na mesa. |
| Critérios de validação | Simular caminhos completos e parciais, dados obsoletos, ACL de campo negada, indicadores contraditórios, múltiplas causas e desconexão; verificar que nenhuma alteração foi enviada. Recusar alvo não identificado e simular cancelamento da consulta. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V061 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-45: resolver e registrar: Tipos de observação, representação de caminho e incerteza, granularidade de medidores, privacidade e decisão de quais hipóteses a aplicação oferecerá. |
| Pendências | Tipos de observação, representação de caminho e incerteza, granularidade de medidores, privacidade e decisão de quais hipóteses a aplicação oferecerá. |

## MESA-46 — Configurar conexão entre mesas

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-46; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado configura ou observa uma conexão suportada entre mesas para transportar áudio ou sincronizar controles. |
| Fonte e domínio | [Guia oficial HARMAN de cascade](https://help.harmanpro.com/Documents/3761/Cascade%20Mode%20on%20the%20Ui24R.pdf), p.1; [equipamento mesa](../dominio/mesa/equipamento-mesa.md), [roteamento](../dominio/mesa/roteamento-mesa.md) e [conexão de portas](../dominio/instalacao/conexao-portas.md); contrato de cascade pendente. |
| Entrada | Referências inequívocas aos equipamentos, papéis, portas/vias e operação tipada de consulta/configuração, somente conforme capacidade. |
| Pré-condições | Identidade e ACL para ambas as mesas e alvos, compatibilidade de versões e portas, estado da conexão e efeitos conhecidos; conexão física registrada não prova instalação efetiva. |
| Fluxo | Resolver as mesas, conferir capacidades, topologia, papéis e efeitos, apresentar impacto, revalidar cada alvo e executar pela porta; relatar observações separadamente. |
| Autorização e confirmação | Acesso a uma mesa não autoriza controle da outra; sincronização de grupos e configurações requer autorizações próprias ainda pendentes; sem confirmação adicional. |
| Resultado e falhas | Distinguir configuração local, comando enviado, estado observado em cada mesa, falha parcial e estado desconhecido; não inferir áudio fluindo. |
| Concorrência e efeitos | Falha de uma mesa, alteração de papel ou desconexão pode gerar estados divergentes; não presumir transação conjunta, rollback ou repetição automática. |
| Critérios de validação | Simular duas mesas, versão incompatível, ACL negada em uma ponta, topologia inválida, cancelamento, alteração concorrente, desconexão e sincronização parcial. Nenhum teste físico automático. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V062, UI-V077 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-46: resolver e registrar: Modelo genérico de interconexão, protocolos/capacidades por fabricante, elegibilidade, regras de sincronização, resolução de conflitos e confirmação. |
| Pendências | Modelo genérico de interconexão, protocolos/capacidades por fabricante, elegibilidade, regras de sincronização, resolução de conflitos e confirmação. |

## MESA-47 — Configurar phantom na inicialização

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-47; `proposto_incompleto`. |
| Objetivo e atores | Administrador autorizado configura política de alimentação na inicialização quando suportada. |
| Fonte e domínio | p.29 do complemento v3; equipamento mesa e entrada física, sem modelo específico de política de inicialização. |
| Entrada | Mesa e política conhecida de reset de phantom na inicialização. |
| Pré-condições | ACL administrativa, capacidade por firmware, estados e impacto em entradas conhecidas. |
| Fluxo | Consultar política, validar impacto, revalidar e aplicar pela porta. |
| Autorização e confirmação | Autorizar política global e entradas afetadas; sem confirmação adicional. |
| Resultado e falhas | Retornar estado configurado/observado ou negação, conflito, cancelamento, envio ou desconhecido. |
| Concorrência e efeitos | Uma alteração de política não comprova mudança imediata do phantom; reinício é ação física separada. |
| Critérios de validação | Simular ACL negada, opções inválidas, alteração concorrente, cancelamento e efeito não observado. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V063 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-47: resolver e registrar: Modelo, valores, impactos por versão, confirmação, leitura e tratamento de reinício. |
| Pendências | Modelo, valores, impactos por versão, confirmação, leitura e tratamento de reinício. |

## MESA-48 — Configurar função de pedal

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-48; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado atribui função suportada a um pedal e, quando aplicável, a um grupo. |
| Fonte e domínio | [manual inglês §10.0 p.105](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) e complemento v3 p.19; grupo mute e equipamento; contrato de entrada de pedal ausente. |
| Entrada | Mesa, pedal identificado, função e grupo elegíveis, quando necessários. A Ui24R documenta variantes como mute FX/todos, play, record, tap tempo e ações multitrack; a disponibilidade depende da versão. |
| Pré-condições | ACL, capacidade por pedal e função, grupo existente e estado conhecido. |
| Fluxo | Resolver pedal e grupo, validar elegibilidade, avaliar efeitos, revalidar e executar. |
| Autorização e confirmação | Permissão de configurar pedal não concede automaticamente permissão de executar qualquer ação; política pendente. |
| Resultado e falhas | Retornar atribuição observada ou erro, negação, conflito, cancelamento, envio ou desconhecido. |
| Concorrência e efeitos | Mudança de grupo ou desconexão física pode invalidar pressupostos; não simular pedal como pessoa identificada. |
| Critérios de validação | Simular atribuição, grupo inválido, ACL negada, alteração concorrente e pedal ausente. Simular cancelamento antes da atribuição. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V064, UI-V078 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-48: resolver e registrar: Representação de pedal, eventos, escopo de ação, confirmação e capacidade do adapter. |
| Pendências | Representação de pedal, eventos, escopo de ação, confirmação e capacidade do adapter. |

## MESA-49 — Consultar ou configurar detecção de equipamento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-49; `proposto_incompleto`. |
| Objetivo e atores | Pessoa autorizada consulta identificação de dispositivo detectável em entrada ou configura separadamente a detecção quando suportada. |
| Fonte e domínio | [complemento oficial v3](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf) p.27; equipamento de entrada, canal e capacidade; contrato de detecção ausente. |
| Entrada | Mesa, entrada, ação tipada de consultar detecção ou, separadamente, configurar recurso quando suportado. |
| Pré-condições | ACL por operação e campo, capacidade por firmware, origem e frescor do dado conhecidos; ativação não é implícita e tem escopo próprio. |
| Fluxo | Para consulta, autorizar, resolver entrada, consultar identificação observada e retornar seus limites. Para configurar, autorizar operação e escopo próprios, validar estado, revalidar e enviar pela porta. |
| Autorização e confirmação | Leitura não autoriza ativação ou desativação; identificar dispositivo não autentica pessoa nem autoriza comandos ou phantom. |
| Resultado e falhas | Para consulta, retornar identificação observada, indisponibilidade, negação ou desconhecido; para configuração, distinguir envio de estado observado, falha e cancelamento. Não inventar marca/modelo. |
| Concorrência e efeitos | Troca física e estado de alimentação podem tornar identificação obsoleta; não inferir desconexão a partir de silêncio. |
| Critérios de validação | Simular consulta e ativação/desativação como operações distintas, identificações ausentes/ambíguas, dados obsoletos, ACL negada e troca da fonte; testar cancelamento antes de alterar a configuração. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V065 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-49: resolver e registrar: Modelo, privacidade, escopo de configuração, política de persistência, associação à entrada e suporte do adapter. |
| Pendências | Modelo, privacidade, escopo de configuração, política de persistência, associação à entrada e suporte do adapter. |

## MESA-50 — Configurar delay de saída

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-50; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado ajusta atraso de saída disponível para alinhamento de sinal. |
| Fonte e domínio | [FAQ HARMAN](https://help.harmanpro.com/en_US/sc-ui-series/ui-series-digital-mixers-faq), seção sobre delay AUX/master; saída digital, sem contrato de delay próprio. |
| Entrada | Mesa, saída elegível, tempo e unidade suportados; conversões e precisão precisam de capacidade específica. |
| Pré-condições | ACL, capacidade de escrita, unidade e estado necessários conhecidos. |
| Fluxo | Resolver controle, validar unidade/faixa por domínio/capacidade, avaliar efeitos, revalidar e solicitar pela porta. |
| Autorização e confirmação | Autorizar saída e campo; valores compatíveis de alinhamento pendentes; sem confirmação adicional. |
| Resultado e falhas | Retornar erro, negação, cancelamento, conflito, envio ou resultado observado/desconhecido. |
| Concorrência e efeitos | Mudanças de patch, delay ou saída por outro cliente podem invalidar proposta; distinguir atraso de alinhamento da saída do processador de efeito delay. |
| Critérios de validação | Simular tempo e unidade inválidos, saída incompatível, ACL negada, cancelamento, concorrência e falha após envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V034 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-50: resolver e registrar: Contrato de delay, conversões físicas e resolução por mesa/adapter, confirmação e observação. |
| Pendências | Contrato de delay, conversões físicas e resolução por mesa/adapter, confirmação e observação. |

## MESA-51 — Configurar sidechain ou ducker

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-51; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado define a fonte de controle de um processador compatível e seus parâmetros. |
| Fonte e domínio | [Guia oficial HARMAN](https://help.harmanpro.com/using-the-sidechain-compressors-with-the-ui24r); compressor e subgrupo, sem contrato de relação de sidechain. |
| Entrada | Mesa, processador de destino, fonte elegível e parâmetros suportados ou operação de desassociar. |
| Pré-condições | ACL para fonte, destino e campos; capacidade, topologia e impacto conhecidos. |
| Fluxo | Resolver fonte/destino, validar compatibilidade e condições de ciclo, apresentar impacto, revalidar e enviar. |
| Autorização e confirmação | Permissão para editar compressor não concede acesso à fonte; efeitos indiretos pendentes; sem confirmação adicional. |
| Resultado e falhas | Distinguir recusa, incompatibilidade, cancelamento, conflito, envio e estado observado/desconhecido. |
| Concorrência e efeitos | Mudança de grupo/fonte simultânea ou falha parcial pode alterar compressão; não assumir topologia universal ou rollback. |
| Critérios de validação | Simular fonte elegível/inválida, ACL parcial, ciclo, cancelamento, conflito e desconexão. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V066, UI-V079 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-51: resolver e registrar: Modelo de sidechain, limites e elegibilidade por equipamento, capacidade, semântica e confirmação. |
| Pendências | Modelo de sidechain, limites e elegibilidade por equipamento, capacidade, semântica e confirmação. |

## MESA-52 — Vincular controle de saída ao master

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-52; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado configura acompanhamento do fader master por uma saída compatível. |
| Fonte e domínio | [Soundcraft complemento v1.07 em francês](https://www.soundcraft.com/en/product_documents/user_guide_addendum_v1-07xx_french-pdf), p.5; saída digital; contrato de vínculo de nível ainda não existe. |
| Entrada | Mesa, saída, master e operação explícita de vincular/desvincular; tipo e escopo dependem de capacidade. |
| Pré-condições | ACL nas saídas e controles, relação elegível, estado atual e efeito conhecidos para decisão. |
| Fluxo | Resolver controles, validar vínculo e efeitos, revalidar e enviar pela porta; observar o resultado quando disponível. |
| Autorização e confirmação | Permissões específicas em ambos os alvos; política para alterações coletivas ainda pendente. |
| Resultado e falhas | Informar tentativa, erro, negação, cancelamento, conflito, enviado ou estado observado/desconhecido. |
| Concorrência e efeitos | Fader master e saída podem mudar durante espera; vínculo de nível não é vínculo estéreo e desfazer não implica restaurar nível anterior. |
| Critérios de validação | Simular vincular/desvincular, alvos inválidos, ACL parcial, conflito, cancelamento e falha após envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V067 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-52: resolver e registrar: Semântica de acompanhamento, limites, estado ao desvincular, capacidade e confirmação por mesa/adapter. |
| Pendências | Semântica de acompanhamento, limites, estado ao desvincular, capacidade e confirmação por mesa/adapter. |

## MESA-53 — Nomear ou identificar visualmente canal

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-53; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado altera nome ou cor de um canal elegível. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §4.2.1 p.40 e complemento v1.7110 inglês de terceiro p.8; [canal](../dominio/mesa/canal.md). |
| Entrada | Mesa, canal e ação tipada de renomear ou alterar cor; nome e cor têm tipos e limites pendentes. |
| Pré-condições | ACL por campo e canal, capacidade para operação e referência inequívoca conhecidas. |
| Fluxo | Resolver alvo, validar nome/cor e política de duplicidade, revalidar e solicitar via porta. |
| Autorização e confirmação | Autorizar campo alterado; nome exibido não é identidade segura de pessoa ou equipamento. |
| Resultado e falhas | Informar validação, negação, conflito, cancelamento, envio ou observação; não inferir sucesso por entrada local. |
| Concorrência e efeitos | Mudança externa do nome/cor pode invalidar referência; identificadores estáveis não devem depender de nomes editáveis. |
| Critérios de validação | Simular nome duplicado, paleta incompatível, ACL negada, alteração concorrente, cancelamento e desconexão. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V035, UI-V081 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-53: resolver e registrar: Paleta, comprimento, duplicidade, codificação, observação e suporte do adapter. |
| Pendências | Paleta, comprimento, duplicidade, codificação, observação e suporte do adapter. |

## MESA-54 — Ajustar equilíbrio geral de saída estéreo

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-54; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado ajusta o equilíbrio entre os lados de uma saída estéreo compatível. |
| Fonte e domínio | [Manual local](../../referencias/Manual.pdf) §4.6 p.46 e [manual oficial em inglês](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) §4.6 p.65 do PDF; [saída digital](../dominio/mesa/saida-digital.md) `configurarEquilibrioGeral`. |
| Entrada | Mesa, saída estéreo inequívoca e posição de equilíbrio desejada; unidade e representação pendentes. |
| Pré-condições | Identidade, ACL por saída/campo, suporte do controle na mesa e no adapter e relação entre os lados conhecida. |
| Fluxo | Resolver a saída e a capacidade, validar posição no domínio, avaliar efeitos; revalidar e enviar à porta, observando o resultado quando suportado. |
| Autorização e confirmação | Autorizar os lados e destinos afetados; sem confirmação adicional. |
| Resultado e falhas | Retornar recusa, parâmetro inválido, cancelamento, conflito, envio, observação ou efeito desconhecido. |
| Concorrência e efeitos | Outro cliente pode alterar balance ou patch; é controle geral e não substitui o pan dos canais nem o fader geral. |
| Critérios de validação | Simular saída elegível, controle indisponível, posições inválidas, ACL negada, cancelamento, revisão alterada e desconexão após envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V036 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-54: resolver e registrar: Representação, ponto central, limites, efeitos, suporte por modelo/firmware e adapter e política de confirmação. |
| Pendências | Representação, ponto central, limites, efeitos, suporte por modelo/firmware e adapter e política de confirmação. |

## MESA-55 — Ajustar delay de entrada

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-55; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado altera o atraso de uma entrada para alinhamento, quando o controle existe. |
| Fonte e domínio | [Manual oficial Ui24R v1.0](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf), §4.1 p.50 do PDF; canal/entrada, sem contrato de atraso de entrada definido. |
| Entrada | Mesa, entrada ou canal inequivocamente identificado, valor e unidade suportados; escopo, representação e conversões dependem da capacidade. |
| Pré-condições | ACL sobre entrada e controle, identidade do ponto de aplicação, capacidade de escrita e unidade conhecidos. |
| Fluxo | Resolver alvo e capacidade, validar unidade e faixa conhecida, consultar estado necessário, revalidar e solicitar alteração ao adapter por porta tipada. |
| Autorização e confirmação | Verificar entrada e impactos conhecidos; sem confirmação adicional. |
| Resultado e falhas | Retornar recusa, valor inválido, cancelamento, conflito, indisponibilidade, comando enviado ou efeito observado/desconhecido. |
| Concorrência e efeitos | Patch, vínculo ou valor podem mudar; não confundir atraso de entrada com delay de saída ou efeito. Não presumir conversão universal entre distância e tempo. |
| Critérios de validação | Simular entrada elegível, unidade inválida, ACL negada, mudança de patch, cancelamento e falha após envio. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V037 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-55: resolver e registrar: Modelo de atraso, mapeamento físico/digital, conversões, limites por mesa e adapter e confirmação. |
| Pendências | Modelo de atraso, mapeamento físico/digital, conversões, limites por mesa e adapter e confirmação. |

## MESA-56 — Controlar atenuação DIM de saída

| Campo | Especificação |
| --- | --- |
| Identificador e estado | MESA-56; `proposto_incompleto`. |
| Objetivo e atores | Operador autorizado ativa ou desativa atenuação de uma saída quando o controle é suportado. |
| Fonte e domínio | [Manual oficial Ui24R v1.0](https://www.harmanaudio.com/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf), §4.6 p.65; saída digital. Controle DIM e método de domínio ainda não especificados. |
| Entrada | Mesa, saída identificada e estado explícito de DIM; opção de nível apenas se a capacidade documentar esse parâmetro. |
| Pré-condições | Identidade, ACL da saída e controle, capacidade de leitura/escrita e alcance conhecido; não assumir suporte pelo nome da mesa. |
| Fluxo | Resolver saída, verificar estado, capacidade e efeitos, validar intenção de domínio, revalidar e enviar pela porta; observar resultado quando possível. |
| Autorização e confirmação | Autorizar saída e destinos afetados; impacto ao desativar permanece pendente; sem confirmação adicional. |
| Resultado e falhas | Distinguir indisponível, parâmetro inválido, negação, conflito, cancelamento, envio e estado observado/desconhecido; não inferir efeito físico. |
| Concorrência e efeitos | Mudanças em fader, roteamento ou outro controle DIM podem modificar o resultado; não presumir restauração de nível anterior nem transação com outros comandos. |
| Critérios de validação | Simular ativação/desativação, estado já pretendido, saída inelegível, ACL negada, cancelamento, alteração concorrente e resposta perdida; confirmar que não altera diretamente o fader ou mute sem capacidade que o descreva. |
| Variantes UI-V, estado e próximo passo | Índice do adapter: UI-V038, UI-V113 ([detalhes](../integracoes/adapters/soundcraft-ui.md#índice-de-casos-e-variantes-investigadas)). Estado: todas permanecem pendentes de contrato tipado, confirmação de capacidade do equipamento/firmware e adapter, e teste simulado específico. Próximo passo de MESA-56: resolver e registrar: Escopo da atenuação, efeito da mudança de fader durante DIM, valor de redução, leitura, vínculo estéreo, autorização, confirmação e tradução por adapter. O manual descreve −20 dB para esta edição Ui24R, não uma regra universal. |
| Pendências | Escopo da atenuação, efeito da mudança de fader durante DIM, valor de redução, leitura, vínculo estéreo, autorização, confirmação e tradução por adapter. O manual descreve −20 dB para esta edição Ui24R, não uma regra universal. |
