---
nome: "Pendências do usuário até 30/11/2026"
resumo: "Lista anterior de pendências do usuário, que misturava sistema anterior e reconstrução; substituída pelas pendências geradas de docs/estado/estado.json."
status: "substituido"
ultima_alteracao: "2026-11-28"
links_referencia: ["plano-execucao-2026-11-28-a-30.md", "./analises-anteriores.md#analise-tecnica-2026-11-17", "sistema-anterior/especificacoes/poc-jev.md"]
---
# Suas pendências

> Registro histórico, substituído em 30/11/2026 pelo [estado estruturado](../estado/README.md), pelo [plano gerado](../plano-de-execucao.md) e pelas [pendências geradas](../suas-pendencias.md). Expressões de andamento descrevem a data original.

Lista do que depende de você, da sua decisão ou de acesso ao equipamento. O [plano de execução](plano-execucao-2026-11-28-a-30.md) mantém o detalhamento técnico. Os itens abaixo são pendentes até você confirmar o resultado; não é necessário resolver tudo antes de começarmos.

## Para continuar a implementação

**Não é necessário resolver todos os itens abaixo para iniciar trabalho independente e testes simulados.** Serviço, worker, cadastros e simuladores parciais pertencem ao sistema anterior, agora isolado em `sistema-anterior/`, e não são implementação da reconstrução. Identidade administrativa e demais decisões abertas podem bloquear partes específicas. Medições com voz e validações físicas permanecem separadas. Cada implementação deve seguir o [plano de execução](plano-execucao-2026-11-28-a-30.md).

## Necessário para validar no ambiente real

**Disponibilidade informada em 28/11:** a mesa poderá estar disponível amanhã. A preparação não autoriza alterações automáticas. Quando estiver disponível, identificar modelo e firmware e observar os controles antes de qualquer ação; combinar previamente com o operador o alvo e cada valor, registrar estado anterior e confirmar como restaurá-lo. Parar se a restauração não puder ser verificada. Os valores históricos do canal 17/AUX 5 não são o estado atual. O adapter da reconstrução ainda não foi validado nem deve ser tratado como pronto para a mesa.

A [auditoria de 17/11/2026](./analises-anteriores.md#analise-tecnica-2026-11-17) aprovou testes simulados daquela rodada, mas não validou equipamento real. Na auditoria, o `.venv` padrão usava Python 3.14.7 sem dependências de áudio e o modo de voz falhou antes de gravar. Posteriormente foi preparado um ambiente separado, descrito abaixo; nenhum item físico foi concluído por essa preparação.

As correções A1–A7 foram implementadas e testadas em simulação após a auditoria; isso não conclui os testes reais abaixo. A seleção e a validação do dispositivo de áudio ainda são necessárias.

Um ambiente isolado `.venv/voice312` foi preparado com Python 3.12 e dependências de voz; o diagnóstico e `pip check` passaram. O ambiente padrão anterior continua sem essas dependências; o serviço precisa ser configurado para usar o executável desejado. Importações aprovadas não validam o microfone nem o modelo reais. O serviço integra captura manual e confirmação de comandos, com testes simulados; isso não substitui os testes reais.

- [ ] **Disponibilizar o computador e a Ui24R.** Precisaremos ligá-los por rede e, para testar o áudio multicanal, por USB. Os testes devem ocorrer fora de uma apresentação, em um canal apropriado.
- [ ] **Identificar a montagem usada no teste.** Juntos vamos registrar o firmware da mesa, o driver e ao menos um microfone com sua entrada física e canal. Não é preciso descobrir tudo antecipadamente.
- [ ] **Conferir os caminhos cadastrados com o técnico.** A implementação permite registrar mesa, medusa, pontos, conexões e patch declarado; ainda será preciso conferir ligações, direção, entradas, saídas e retornos na montagem real antes de confiar nos registros.
- [ ] **Falar frases de teste e avaliar a espera.** Vamos medir o tempo e comparar modelos; você nos ajuda a decidir se o atraso e o reconhecimento são aceitáveis.
- [ ] **Conferir o áudio USB.** Acompanhar o teste de uma e depois duas fontes, inclusive com um canal mutado, para validar números de entrada e comportamento real.
- [ ] **Validar conexão e recuperação.** Reiniciar o computador, ligar a mesa depois e acompanhar os testes de queda e retorno da rede e da USB.
- [ ] **Experimentar inicialização após o login.** A instalação no Agendador foi preparada e testada apenas por simulação; será necessário instalá-la explicitamente, reiniciar e verificar processo, eventual janela e disponibilidade do áudio.
- [ ] **Conferir cadastro e recuperação.** Com dados de exemplo, conferir os vínculos e restaurar um backup para pasta separada antes de depender deles no uso real.
- [ ] **Experimentar o menu no computador da igreja.** As telas de cadastro, relações e operação já têm cobertura parcial; percorrer os fluxos disponíveis com dados de exemplo e avaliar nomes, mensagens, navegação e cancelamento. Isso valida usabilidade no ambiente, não a ligação física ou os comandos na mesa. A expansão do catálogo e outras ações seguem no plano.
- [ ] **Conferir as funções da mesa.** Com o técnico, validar gradualmente canais, auxiliares, grupos de mute, roteamento e cues/snapshots que a integração conseguir oferecer.
- [ ] **Avaliar a escala de fader.** Em canal apropriado, conferir com o técnico a conversão provisória de 0 a 100, o limite de −60 a 0 dB e os ajustes absolutos e relativos; os testes atuais são simulados.
- [ ] **Validar os caminhos de resposta falada.** Identificar o canal digital mapeado ao RCA do computador, conferir cada AUX e quem o compartilha, e testar o isolamento dos retornos e das caixas principais com o técnico.
- [ ] **Conferir a quantidade de AUX da instalação.** A quantidade agora é configurada no SQLite pelo terminal; sua montagem foi informada como oito saídas de retorno. Verificar com o técnico a capacidade e o mapeamento efetivos antes de confirmar a configuração para uso real.
- [ ] **Definir e medir limite de volume do PA.** Escolher com o técnico um limite seguro para os testes em ensaio/passagem; o comportamento audível depende de toda a cadeia, e um número isolado não comprova volume seguro.

Essas atividades podem ser preparadas e parcialmente testadas por simulação antes; só a validação real fica pendente até termos o equipamento e sua participação.

## Decisões posteriores de diagnóstico e instalação

- [ ] Antes de implementar diagnóstico persistente, decidir se será necessário, quais dados de voz, transcrição e interpretação serão guardados, quem pode acessá-los e a retenção; não gravar áudio automaticamente por esta proposta.
- [ ] Perto da reconstrução, definir entradas e tratamento seguro de credenciais do instalador futuro e dados iniciais comprovados por modelo; a decisão é iniciar com banco novo vazio, sem migração automática. Não apagar o banco atual nesta etapa.

## Decidir quando chegarmos à etapa

- [ ] **Detalhar falhas na troca de etapa.** Foi decidido que o pedido explícito de mudança aciona as configurações de mesa vinculadas. Ainda falta definir ordem para múltiplos vínculos e o estado da etapa quando houver falha ou aplicação parcial, além de validar suporte da mesa e adapter.
- [ ] **Detalhar acesso configurável.** A instalação deverá oferecer perfis iniciais; será possível criar perfis e alterar concessões. Próprio retorno para músico e retorno individual para dirigente são exemplos configuráveis. Hierarquia de perfis, escopos, composição e mecanismo de acesso administrativo pelas interfaces ainda precisam de contrato.
- [ ] **Comprovar mapeamento para voz.** Usa-se a atribuição persistida do microfone sem autenticar quem fala; qualquer pessoa nesse microfone pode usar os acessos associados. Falta validar o caminho entre microfone, mesa, driver e canal. Comando entendido executa sem confirmação adicional após autorização e validações; ambiguidade não executa, e esclarecimento interativo é futuro.
- [x] **Definir listas de papéis e equipamentos da pessoa.** O usuário decidiu que são opções que ela pode assumir ou usar; há múltiplas opções e o evento também pode atribuir vários papéis e equipamentos à mesma pessoa.
- [x] **Definir exclusão de vínculos.** Ao excluir pessoa, equipamento ou evento, remover vínculos e deixar referências afetadas vazias; não excluir as demais entidades relacionadas. Forma de vazio, objetos subordinados e transação ainda precisam de contrato.
- [x] **Definir recuperação por interface.** O usuário deseja acesso administrativo para corrigir os dados via CMD e futuramente interface gráfica; autenticação e procedimento quando o acesso administrativo falhar ainda exigem definição.
- [x] **Informar como o Windows inicia.** O usuário confirmou que o desktop abre automaticamente. A instalação e o teste de reinício e acesso ao áudio ainda estão pendentes.
- [ ] **Definir o microfone master e o dirigente.** Informar as entradas que serão usadas e quem pode mudar entre passagem e culto.
- [x] **Escolher o modo após reinício.** Em 27/11/2026, o usuário decidiu recuperar o último evento e vínculos. A implementação e os testes de recuperação ainda estão pendentes; não reaplicar controles da mesa automaticamente.
- [ ] **Definir concessões iniciais.** Detalhar os perfis iniciais e seus acessos a retornos, master, roteamento e configurações; serão editáveis. Não haverá confirmação adicional de comandos no modelo futuro.
- [ ] **Validar os cadastros da equipe.** Conferir integrantes, fontes, microfones, medusa e retornos quando a funcionalidade estiver disponível.
- [ ] **Definir a política do contexto enviado à LLM.** Escolher se IP da mesa e dados pessoais poderão ser enviados, condições de consentimento, retenção e orçamento. Até haver decisão, essas informações não ficam liberadas para envio; o planejamento e os testes simulados podem prosseguir. Veja o [harness](../especificacoes/harness-interpretacao.md).
- [ ] **Concluir configuração da LLM real.** Gemini, OpenAI e Anthropic foram integrados com transporte simulado; seleção persistente e limite diário local de tentativas não estabelecem limite financeiro. Ainda é necessário definir modelos, autenticação, privacidade, limites de custo no provedor e credenciais para testes reais; o painel segue pendente. Não enviar chave pelo chat nem incluí-la no repositório.
- [ ] **Avaliar Jev real.** Uma execução da [PoC](sistema-anterior/especificacoes/poc-jev.md) foi feita com sua credencial: 14/15 resultados esperados, com uma reativação bloqueada; os tempos foram registrados no plano. Para decidir adoção, faltam repetições, avaliação dos erros e registro de condições e custos. Novas chamadas exigem execução explícita com aceite de custos; não enviar credencial pelo chat.
- [ ] **Testar o Holyrics.** Disponibilizar uma programação e um gatilho de teste e confirmar se o evento acontece no momento esperado, inicialmente sem alterar a mesa.
- [ ] **Decidir sobre acesso do painel pela rede.** O painel inicial é restrito ao computador local; informar quais pessoas e dispositivos precisariam acessá-lo antes de definir autenticação, permissões e proteção da conexão. A apresentação em navegador real ainda precisa ser conferida.

## Histórico de respostas e testes

Registre aqui decisões ou resultados curtos, com data, e coloque detalhes técnicos e evidências no plano. Não inclua senhas, chaves, tokens ou outros dados sensíveis: o repositório é público.

| Data | Decisão ou resultado | Detalhes |
| --- | --- | --- |
| 16/11/2026 | Voz e execução de comandos na mesa foram validadas pelo usuário no protótipo. | A medição de latência e os testes multicanal ainda estão pendentes. |
| 17/11/2026 | Auditoria local executada, sem novo teste físico. | Testes automatizados aprovados não substituem a validação de mesa, voz, USB e reinício. O modo de voz não iniciou no ambiente virtual atual por ausência de dependências; preparação e correções técnicas estão no plano. |
| 17/11/2026 | Resposta falada individual desejada; alternativa no PA automática e limitada em ensaio/passagem. | No culto, se o retorno individual não estiver disponível, mostrar a resposta no terminal. Implementação e validação física pendentes. |

- Jev: antes de qualquer uso real, definir e aceitar privacidade e orçamento, disponibilizar `TYPESAFE_API_KEY` no ambiente do serviço e escolher modelo e limite diário. A rodada de comandos segue incompleta; testes pagos, captura real e mesa física exigem execução separada explícita após revisão do operador. Ver [plano](./jev/plano.md) e [matriz provisória](./jev/matriz.md).
- Lote misto: após decidir privacidade e orçamento, avaliar em modo controlado se o Whisper transcreve corretamente os nomes entre aspas e cada ação completa; só depois combinar teste físico com o técnico. O fluxo atual foi validado apenas com captura, transporte e mesa simulados; envio à mesa não comprova o estado físico.


## Casos de uso da mesa: validação futura

- [ ] Quando a Ui24R estiver disponível, registrar modelo e versão do firmware e, com o operador, selecionar canal e saídas sem uso para verificar pan de envio em AUX estéreo: comparar o ajuste do AUX com o pan da master, observar ambos os lados e restaurar os estados. Combinar previamente cada valor e interromper se o estado anterior não puder ser recuperado.
- [ ] Em momento controlado e com recursos adequados, verificar quais parâmetros dos vínculos de entrada e saída são compartilhados e o que ocorre ao desvincular. Registrar configuração inicial e final, sem presumir restauração automática.
- [ ] Antes de qualquer ensaio físico de presets, recall, phantom, AFS2, patch, rede ou reset, escolher operação, alvo e valores com o operador e preparar recuperação proporcional ao efeito. A documentação atual não autoriza executar esses testes nem confirma suporte do adapter.

- [ ] **Validar presets na Ui24R.** Com o operador, escolher operação, canal e valores em ambiente controlado; registrar modelo e firmware, comparar estado antes e depois de carregar presets de canal, EQ, gate e dinâmica do compressor e verificar campos afetados, independência e identificação. Preservar estado anterior e preparar recuperação. As capturas da demonstração não substituem o teste físico.

## Modelo de mesa: confirmação com equipamento

- [ ] Quando houver mesa e DAW disponíveis e autorização para os valores de cada alteração, confirmar o mapeamento das vias USB, a influência dos faders nas vias individuais, master e auxiliares, os parâmetros efetivamente afetados pelos vínculos estéreo e o motivo da diferença entre dez abas AUX nas imagens e oito buses no manual Ui24R v1.0. Registrar modelo, firmware, configuração, estado anterior e resultado; restaurar os valores alterados conforme combinado. Estes testes não foram executados na pesquisa documental.
