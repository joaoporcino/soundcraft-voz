---
nome: "Histórico do plano de execução de 28 a 30/11/2026"
resumo: "Rodadas, evidências e matriz de variantes registradas no plano até a adoção do estado estruturado em 30/11/2026."
status: "substituido"
ultima_alteracao: "2026-11-29"
links_referencia: ["../arquitetura.md","eap-reconstrucao-ate-2026-11-30.md","suas-pendencias-ate-2026-11-30.md","./plano-execucao-ate-2026-11-27.md"]
---
# Controle de execução

> Registro histórico, substituído em 30/11/2026 pelo [estado estruturado](../estado/README.md), pelo [plano gerado](../plano-de-execucao.md) e pelas [pendências geradas](../suas-pendencias.md). Expressões de andamento descrevem a data original.

## Correção da conferência do mapa no CI Windows — 28/11/2026

Após publicar a rodada simulada, o CI do commit `4a4100b` passou no Linux e falhou em `docs:map:check` no Windows; os testes de Windows não foram executados naquela rodada. Investigar a causa com os logs, corrigir preservando a detecção de divergências reais e conferir em ambos os sistemas via CI. Limite de duas correções distintas para essa causa; se persistir, registrar evidências e impacto.

- [x] Investigar a falha e testar uma primeira correção de diferença de finais de linha; o log não identifica a causa e a hipótese ainda depende do CI Windows.
- [x] Executar testes e verificações locais, publicar a correção e conferir o CI das duas plataformas.

Primeira correção: comparar mapa existente após normalizar apenas CRLF para LF; teste temporário cobre equivalência de finais de linha e rejeição de conteúdo efetivamente diferente. O CI do commit `1f83d88` passou em Windows e Linux ([execução](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46153844268)); o log anterior informava apenas mapa ausente ou desatualizado, sem diagnóstico específico. Foram executados 205 testes locais com sucesso.

## Reconstrução autônoma coordenada — 28/11/2026

Objetivo: avançar a reconstrução em frentes paralelas, integrando por contratos explícitos e mantendo pendências por capacidade ou decisão. Esta rodada não presume que todas as especificações estejam completas. A EAP contém o escopo amplo; nenhuma entrega será marcada concluída apenas porque uma parte foi implementada.

### Meta: adapter Soundcraft com fork e validação incremental — 29/11/2026

Inventariar por variante, preservar os dois worktrees e evoluir a biblioteca de protocolo independente e seu adapter separado. Começar pelas operações de canal e envio com evidências, depois processamento e roteamento; nenhuma linha abaixo constitui liberação para aplicação. Para cada incremento definir contrato e capacidade, testar com transporte simulado e distinguir a observação física, resultado de envio e autorização. Utilizar somente alvos físicos já autorizados, uma mudança por vez com leitura inicial e restauração observadas por outra conexão ou interface. Não repetir automaticamente teste físico malsucedido. Integração fixa do fork depende de build, licença, empacotamento e compatibilidade demonstrados. A falha de cancelamento da conexão já recebeu duas abordagens; não repetir correções da mesma causa nesta meta.

- [ ] Completar e manter matriz de variantes, fontes, casos de uso, limitações e evidências físicas verificáveis.
- [ ] Verificar build, empacotamento, licença e composição por commit fixo do fork sem incorporar a alteração local de conexão ainda bloqueada.
- [ ] Implementar e testar incrementalmente as variantes de canal/envio e processamentos com lacunas identificadas, mantendo ACL e capacidades na aplicação.
- [ ] Preparar e realizar apenas testes físicos autorizados com restauração observada; registrar falhas, ausência de eco e efeitos desconhecidos.
- [ ] Validar e sincronizar cada entrega via SSH e CI, sem incluir revisão de evento ou outras alterações incompletas.

Incremento em desenvolvimento: duas traduções experimentais distintas para pré/pós-fader e pré/pós-processamento de envio AUX, precedidas por verificação confiável injetada de capacidade, conexão e escopo completo dos efeitos de vínculos. Testar enums e autorização externa negada, parâmetros inválidos, callbacks, falhas e comportamento via biblioteca fake; não integrar a operação como controle real enquanto não houver resolução e ACL reais para todos os alvos.

Próximo incremento: tornar obrigatória também no fader absoluto de envio a verificação injetada de escopo completo, antes de acessar a fachada e imediatamente antes de emitir. Revalidar capacidade e conexão, recusar escopo ausente, desconhecido, revogado ou inválido, e testar transporte simulado inclusive com o fork fixado. A função de verificação será uma dependência experimental: sem resolução de topologia e ACL reais para todos os afetados, o controle continua bloqueado para uso real; não promete atomicidade nem entrega.

O incremento foi implementado e passou em 15 testes focados com fachadas simuladas e fork fixado em WebSocket falso. A suíte completa passou em 488 testes na árvore compartilhada, que também contém mudanças não liberadas da revisão de evento; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram. A função injetada ainda não resolve a topologia nem aplica ACL real; não houve teste físico deste adapter. CI deste incremento permanece pendente.

O commit `888f0c9` foi enviado por SSH sem as alterações de evento e passou no [CI em Windows e Linux](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296144393). A evidência de CI não resolve as limitações de topologia e autorização.

Próxima etapa de topologia: implementar resolução pura e experimental do conjunto de envios afetados pela fachada AUX do fork, a partir de observações explicitamente fornecidas de uma única geração ativa, com índices e valores de vínculo e modo de cada slot verificados. Validar pares recíprocos, limites, modo AUX e ausência de duplicações; recusar dados ausentes, inválidos ou desatualizados. Testar vínculos em ambos os eixos, inconsistência, reconexão e matriz. A origem real de observações e ACL para todos os alvos ainda devem ser integradas; o cálculo isolado não libera escrita nem elimina corrida com a mesa.

O resolvedor puro foi implementado e passou em sete testes focados, incluindo comparação de quatro destinos com mensagens da fachada do fork fixado sobre WebSocket simulado. A suíte completa passou em 495 testes na árvore compartilhada, ainda com alterações não liberadas de evento; `docs:map`, `docs:map:check` e `docs:check` passaram. Essa comparação alimentou o estado da biblioteca apenas na simulação e não prova a origem das observações, nem que o store usado pela fachada reflita a mesma geração da mesa. Não houve teste físico deste incremento; CI pendente.

O commit `6a5f8a7` passou no [CI em Windows e Linux](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306). Esse resultado não conecta o resolvedor à origem real de topologia ou à ACL.

Próximo incremento: observar exclusivamente `inbound$` da biblioteca para os vínculos de canais de entrada e AUX e o modo matriz de AUX, vinculando cada leitura à geração de transporte. A fonte deve invalidar todos os dados em qualquer transição fora de OPEN, em parada, erro ou conclusão; não aceitar mensagens inválidas ou de assinaturas antigas. Expor snapshot defensivo para alimentar o resolvedor apenas enquanto conectada; testar alterações, desconexão, reconexão, dados incompletos e callbacks tardios com streams simulados. A observação de chaves específicas não comprova sincronização completa, igualdade com o store otimista ou ACL; a escrita real permanece bloqueada.

A fonte experimental foi implementada e passou em oito testes focados com streams simulados, inclusive composição com o resolvedor, mudança de geração e status reentrante. `npm test` passou em 503 testes na árvore compartilhada, com alterações não liberadas de evento; `docs:map`, `docs:map:check` e `docs:check` passaram. Não houve teste da fonte com biblioteca ou mesa reais neste incremento; a ligação entre observação, ACL, store e envio continua pendente. CI pendente.

As duas traduções experimentais foram implementadas com revalidação de escopo, capacidade e conexão e passaram em 15 testes focados, inclusive biblioteca 7.0.3 com WebSocket falso. As dependências de escopo/ACL são callbacks injetados, não uma política de produção; persiste corrida com alterações externas e nenhuma operação está liberada para controle real.

Empacotamento: inspecionar o bundle gerado por Nx e o conteúdo do tarball; a configuração do fork copia README e manifesto, mas não declara cópia do arquivo `LICENSE` da raiz. Acrescentar cópia do aviso MIT ao artefato e verificar com build e `npm pack --dry-run`, sem publicar pacote nem presumir que um build da árvore com correção de conexão incompleta seja release. O monorepo tem pacote em subdiretório, portanto URL Git da raiz não comprova instalação da biblioteca por commit; decidir distribuição reproduzível após evidência.

Na worktree atual do fork, a configuração foi alterada para copiar `LICENSE`; build Nx e `npm pack --dry-run` apresentaram o arquivo no pacote. Como a árvore contém alteração de conexão não liberada e a distribuição ainda não foi fixada, esse artefato não é release nem valida o commit limpo.

Conferência adicional em exportação temporária do commit limpo `f86b214`, com apenas a configuração de cópia de licença sobreposta e dependências compartilhadas por junction: Nx retornou sucesso e `npm pack --dry-run` incluiu `LICENSE`, mas a geração de declarações imprimiu erros TypeScript `TS2883` em `mock-websocket.ts` referindo-se ao caminho externo de `@vitest/spy`. O exit code zero não valida os tipos nem uma instalação independente; investigar causa e escopo antes de considerar o pacote pronto. A conexão incompleta não foi incluída nessa exportação e nada foi publicado.

Inspeção adicional: o build normal não imprimiu `TS2883`, mas inclui no artefato declarações de `mock-websocket.ts` e `test.utils.ts`, auxiliares usados somente por testes; a declaração do mock referencia dependências Vitest ausentes no manifesto publicado. Ajustar o escopo de declarações de produção sem remover os auxiliares dos testes e validar build limpo, conteúdo do tarball e suíte Nx. Não alterar a correção de conexão bloqueada nem declarar release por build de árvore suja.

Após excluir esses dois auxiliares do `tsconfig.lib`, build Nx em nova exportação do commit `f86b214` com somente alterações de empacotamento sobrepostas terminou sem os diagnósticos `TS2883`; o pacote de teste incluiu `LICENSE`, sem os dois `.d.ts` nem referências a Vitest nas declarações. A suíte Nx da worktree passou com 673 testes. As dependências do build isolado vieram de junction para a worktree, e nenhum consumidor isolado ou versão distribuível foi validado; o diretório de saída não é limpo automaticamente e pode conter resíduos em builds repetidos. A correção de conexão continua fora desse artefato de base.

Teste posterior com tarball instalado em diretório temporário de consumidor TypeScript reproduziu `TS2307` para `rxjs`: as declarações públicas referenciam RxJS, mas o manifesto do pacote não o declara. Definir e declarar a dependência compatível com o workspace e testar instalação/compilação do pacote em consumidor isolado, sem `skipLibCheck`, além da suíte do fork. O bundle e a identidade de objetos RxJS devem ser avaliados; não declarar o pacote pronto somente pela instalação.

Decisão para o fork: declarar RxJS `~7.8.0` como peer obrigatório e externalizar `rxjs` e subcaminhos do bundle, coerente com os tipos públicos e a versão do workspace. Testar consumidor isolado com instalação real das dependências, TypeScript estrito, carregamento nos dois formatos e observável; testar ausência ou versão incompatível conforme política npm. Não publicar como parte desse teste. Verificar licenças das dependências restantes antes da distribuição.

Na worktree atual do fork, build Nx e suíte de 673 testes passaram com RxJS externalizado; um consumidor temporário, instalado offline com cópias próprias de RxJS/tslib, compilou TypeScript estrito sem `skipLibCheck`, carregou ESM e CommonJS e observou identidade compatível de `Observable`. O tarball de teste incluiu a licença MIT. A suíte registrou erro transitório do daemon Nx antes de concluir; a árvore continua com alterações incompletas de conexão, portanto falta repetir a conferência do pacote sobre base limpa e não há release nem integração automática.

Repetição em exportação limpa de `f86b214` com somente os três arquivos de empacotamento sobrepostos: build sem diagnósticos `TS2883`; tarball instalado offline em consumidor temporário resolveu RxJS, compilou TypeScript estrito e carregou ESM e CommonJS usando o mesmo `Observable` externo. O destino fixo `dist/packages/mixer-connection` não é esvaziado automaticamente por Vite: builds repetidos podem manter declarações antigas. Ajustar e testar a limpeza do diretório de saída gerado, sem tocar em código-fonte ou outros diretórios, antes de declarar empacotamento confiável.

O build foi configurado para esvaziar somente `dist/packages/mixer-connection`; uma nova execução em exportação de `f86b214` com alterações de empacotamento sobrepostas removeu um arquivo sentinela e preservou a licença, os bundles e as declarações corretas. A limpeza apaga qualquer arquivo manual nesse diretório de saída. As três alterações de empacotamento foram commitadas no fork como `2943073` e enviadas por SSH, separadas do diff de conexão; o [CI do fork](https://github.com/joaoporcino/soundcraft-ui/actions/runs/46290631684) concluiu com sucesso. Não houve publicação de pacote, fixação como dependência do projeto principal ou validação de resolução do cancelamento.

Próximo incremento: gerar tarball do subpacote a partir da exportação limpa do commit integral `2943073`, registrar commit, SHA-512, Node/npm e processo de geração e incluí-lo como dependência de desenvolvimento local fixada para testes do adapter. Manter a 7.0.3 em paralelo durante a comparação, verificar instalação offline, licença e peer RxJS no lock, e executar testes com WebSocket falso e CI. A cópia não publica versão npm nem libera o fork para produção: o cancelamento da conexão continua bloqueado, e código local não commitado do fork não entra no artefato.

O tarball local de teste foi gerado de exportação limpa do commit `2943073f7a4847b29a703ca2c97c458962b28b3a` via build Nx, Node 24.21.0 e npm 12.1.0, usando dependências da worktree por junction. SHA-256: `0520de191b0d88a8e0caf12c906a9c5dc28b91f1366b90325aaabbac082932d2`; o lock do npm também registra integridade. Alias `soundcraft-ui-fork` foi instalado ao lado da 7.0.3 apenas para teste. Pendente validar os adapters contra o alias, instalação limpa, licenças de dependências e CI; nenhuma publicação ou liberação real decorre do tarball.

Uma instalação `npm ci --offline` em diretório temporário separado concluiu usando o tarball e o lock, com 7.0.3, alias 7.1.0 e RxJS 7.8.2. Testes de hash e mapeamentos dos adapters de fader de canal, fader de envio e pontos de envio contra o fork com WebSocket falso passaram. `npm test` passou com 487 testes na árvore compartilhada, ainda com alterações de evento não liberadas; `docs:check`, `docs:map:check` e `git diff --check` passaram. A auditoria de imports do bundle local identificou RxJS externo e licença MIT incluída, sem substituir uma avaliação completa das licenças da cadeia de build; CI do incremento está pendente. Os testes não demonstram conexão confiável ou efeitos físicos.

O commit `95f528d`, com a dependência de desenvolvimento fixada e as traduções experimentais de pontos de envio, passou no [CI em Windows e Linux](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46295079990). Isso não libera os controles físicos nem comprova cancelamento da conexão.

Nova leitura física, sem escrita: o diagnóstico abriu e encerrou a conexão e recebeu mute e fader do índice 16. Após encerramento, a projeção corretamente marcou os valores como desatualizados; não houve efeito físico testado. Na inspeção do fork, o mesmo store atravessa reconexões e combina mensagens recebidas e enviadas; o vínculo inicial pode representar somente o próprio canal. Portanto, conexão aberta e store preenchido não provam topologia atualizada. A suíte focada do fork na worktree com alterações locais passou em 116 testes, sem demonstrar isolamento por geração nem confirmação da mesa.

Matriz inicial de trabalho: `2943073` é o commit atual do fork, sobre a base upstream `f86b214`; o código local da correção de conexão e o teste de roteamento estão não commitados. Os testes Nx em outra sessão cobriram 673 cenários após recuperação da instalação, mas não tornam a árvore atual um release nem comprovam efeito acústico. Evidências físicas abaixo referem-se à Ui24R disponível e são pontuais; o adapter completo e a ACL de produção não estão integrados.

Manual Ui24R v1.0, seções 4.2, 4.3 e 5.2, consultado na versão oficial: o mute de envio AUX é separado do mute principal, canais vinculados na mixagem principal também se vinculam na visão AUX, e ativar Easy EQ pode redefinir a curva; bypass paramétrico não desativa HPF nem de-esser. Esses fatos orientam escopo e cuidados; o manual não comprova mensagens WebSocket, efeito em firmware específico ou autorização da aplicação. [Fonte](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf).

| Variante | Fork 7.1.0 / adapter | Evidência de teste e mesa | Limitação / próximo passo |
| --- | --- | --- | --- |
| Conectar e encerrar | `mixer-connection.ts`; ponte experimental só acompanha status | Simulação histórica e observação física de abertura/fechamento | Cancelamento de `connect()` e retry têm correção local não liberada após duas abordagens; manter bloqueado. |
| Observar mute/fader principal | `inbound$` e `soundcraft-ui-observacoes.js` | Simuladores, biblioteca 7.0.3 fake e leitura física de índice 16 | Sem sincronização completa, ACL de leitura ou liberação. |
| Mute principal | `Channel.setMute`; `soundcraft-ui-mute.js` | Adapter fake; em outra sessão mute do canal 17 alterado e restaurado com outra conexão | Não equivale a testar adapter/fork 7.1.0 na mesa; resultado do setter é desconhecido. |
| Fader principal | `Channel.setFaderLevel`; adapter experimental `soundcraft-ui-fader-canal.js` | 12 testes fake, incluindo biblioteca 7.0.3 com WebSocket falso; em outra sessão canal 17 alterado e restaurado por protocolo direto | Falta capacidade e ACL de produção, resolver vínculos e teste integrado do adapter/fork. |
| Pan principal | `MasterChannel` pan; adapter pendente | Testes da biblioteca; em outra sessão canal 17 alterado e restaurado | Falta tradução, capacidade e teste integrado. |
| Fader envio AUX | `aux(n).input(n).setFaderLevel`; `soundcraft-ui-fader-envio.js` com confirmação de escopo injetada | Adapter fake e bibliotecas 7.0.3 e fork 7.1.0 com WebSocket falso; canal 17/AUX 03 alterado e restaurado por fachada, observado de outra conexão | Não testa adapter ou fork físico; faltam topologia confiável, ACL e capacidade reais. |
| Mute envio AUX | `SendChannel.setMute`; adapter pendente | Canal 17/AUX 03 alterado e restaurado por fachada, observado de outra conexão | Não valida adapter nem todas as variantes. |
| Pré/pós-fader envio AUX | `SendChannel.setPost`; `soundcraft-ui-pontos-envio.js` experimental | Em 29/11, pacote construído do commit `f86b214` com licença sobreposta: canal 17/AUX 03 passou de PRE a POST e voltou a PRE; outra conexão observou ambas as alterações. Antes da emissão, ambas as conexões receberam canal e AUX sem vínculo estéreo e AUX fora de modo matriz | Teste pontual de fachada e protocolo; não prova efeito acústico, validade de outros alvos ou ACL real do adapter. |
| Pré/pós-processamento envio AUX | `AuxChannel.setPostProc`; `soundcraft-ui-pontos-envio.js` experimental | Em 29/11, bundle de `f86b214` com licença sobreposta: canal 17/AUX 03 passou de POSTPROC a PREPROC e voltou a POSTPROC, observados por outra conexão; vínculos estéreo ausentes e modo AUX confirmados nas duas conexões | Evidência pontual de fachada e protocolo, sem validação acústica ou ACL real do adapter. |
| Pan envio AUX | `AuxChannel.setPan`; adapter pendente | Teste de roteamento local não commitado | Funcionalidade depende de AUX estéreo; não validar num AUX mono nem criar vínculo automaticamente. |
| EQ paramétrico/HPF/LPF | `facade/eq`; adapter pendente | Testes da biblioteca; histórico pontual de EQ | Faixas, unidade, modelo e firmware exigem confirmação por variante. |
| Gate e compressor | Não encontrada fachada tipada; adapter pendente | Fixtures de protocolo não comprovam conversão ou suporte | Especificar parâmetros e testes antes de implementar ou testar. |
| Envios/retornos de efeitos | `fx-bus`, `fx-channel`; adapter pendente | Testes existentes da biblioteca | Parâmetros e algoritmos dependem do efeito, sem extrapolação. |
| Roteamento físico/patch | Sem fachada geral identificada; adapter pendente | Manual e referências históricas | Não inferir protocolo ou alterar patch até contrato e observação próprios. |
| AUX como matriz / contribuições | `mtx-*`, mudança de modo; adapter pendente | Testes da biblioteca | Mudança de modo pode afetar outros sinais; não executar como teste de canal sem autorização específica. |

O adapter experimental de fader principal recebeu revisão independente e 12 testes direcionados, incluindo biblioteca 7.0.3 com WebSocket falso. `npm test` passou com 470 testes na árvore compartilhada, incluindo alterações anteriores de evento ainda não liberadas; `docs:check`, `docs:map:check` e `git diff --check` passaram. O valor de capacidade é injetado e não prova autorização de canais vinculados. O adapter e o fork físico ainda não compõem um fluxo operacional completo.

O commit `889bb42` contendo a matriz e o adapter de fader experimental foi enviado via SSH; o CI passou em Windows e Linux ([execução](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46289908423)). As provas físicas de PRE/POST e PREPROC/POSTPROC usaram a fachada do fork, não o novo adapter de fader.

### Rodada física autorizada: observação Soundcraft somente leitura — 29/11/2026

Com a mesa disponível e endereço fornecido pelo usuário, investigar a conexão da biblioteca e observações de canal sem alterar controles. Criar meio explícito de diagnóstico de leitura usando a ponte existente, com endereço informado pelo operador, prazo, encerramento e saída restrita; manter sua execução fora da suíte automática e não disponibilizar envio arbitrário. A biblioteca pode emitir suas consultas e mensagens de manutenção. Testar automaticamente com transporte simulado e registrar separadamente evidência de equipamento real, limites de sincronização e ausência de autorização/controle operacional. As alterações locais anteriores relativas à revisão de evento pertencem a outra rodada e devem ser preservadas.

- [x] Definir e implementar diagnóstico de leitura e testes sem equipamento.
- [x] Executar o diagnóstico físico explicitamente autorizado, registrar observações e limitações.
- [ ] Executar verificações aplicáveis e reconciliar documentação e estado de entrega.

Primeira observação: a interface HTTP respondeu e a biblioteca 7.0.3 conectou e desconectou; durante quatro segundos foram recebidas mensagens de `mute` e `mix` no índice 16. Ainda não foi verificada sua correspondência independente com o canal 17 nem o efeito físico de qualquer operação; nenhuma alteração de controle foi enviada pelo diagnóstico.

O [fork independente](https://github.com/joaoporcino/soundcraft-ui) foi criado a partir do upstream `f86b214d91b6010c75fccc4ef27ee342efa421d1` (manifesto 7.1.0). O pacote original 7.0.3 permanece como dependência de desenvolvimento para testes; o fork ainda não foi integrado. Investigar e corrigir nele a promessa de desconexão pendente, verificando a versão do fork com transporte simulado, e avaliar o aviso MIT no pacote distribuído antes de publicar.

No fork, a segunda tentativa de correção da desconexão passou em 29 testes de um ambiente isolado e na verificação TypeScript dos arquivos afetados. Revisão independente apontou que cancelar durante `OPENING` deixa a promessa de `connect()` pendente no caminho normal e pode resolvê-la sem conexão no caminho reentrante. Pela regra de duas correções distintas para a mesma causa, interromper essa parte; o diff permanece local, sem commit ou liberação. Duas tentativas de `npm ci --ignore-scripts` no fork falharam com `ENOTEMPTY`; Nx não foi executado. Próximo passo requer revisar o contrato de cancelamento e resolver a instalação antes de retomar; nenhuma dessas verificações ocorreu na mesa.

Inventário estático do fork 7.1.0: há fachada de EQ paramétrico de canal com bandas e filtros; não foram encontradas fachadas tipadas para gate ou compressor, Easy EQ ou GEQ. Caminhos existentes em fixtures não comprovam suporte físico, unidades nem conversões. A conferência do manual nesta rodada usou sínteses versionadas, não leitura visual das páginas; essas lacunas continuam pendentes de contrato e evidência.

Teste autorizado adicional de envio do canal 17 para AUX 03: usando a fachada `aux(3).input(17).setFaderLevel`, o valor observado inicialmente foi 0 na escala interna, ajustado temporariamente para 0,02 e restaurado para 0; uma segunda conexão observou ambas as mudanças. A emissão de mute do canal e sua restauração foram feitas separadamente; o cliente emissor não recebeu eco e uma nova conexão leu mute desligado após a restauração, sem prova de que a alteração intermediária ocorreu. Não há evidência de efeito acústico nem validação geral de escalas. Implementar adapter tipado experimental para nível absoluto de envio, com referências explícitas, capacidade e conexão injetadas, faixa linear 0..1, resultado desconhecido após invocação, e testes com fachada simulada; não expor comando real pela aplicação sem ACL, resolução e capacidade verificadas.

O mute do envio canal 17/AUX 03 foi alterado de desligado para ligado e restaurado para desligado; outra conexão observou ambas as mudanças. O diagnóstico de leitura separado também conectou, observou mute e nível do índice 16 e encerrou, marcando os valores como desatualizados após a desconexão. Esses testes não comprovam todos os casos de uso ou efeito acústico.

O diagnóstico foi executado manualmente na mesa disponível e produziu observações de mute e nível do índice 16, com fechamento reportado. O adapter de nível absoluto foi testado com doubles e com `SoundcraftUI` 7.0.3 e WebSocket falso, não foi usado para o teste físico acima, que empregou diretamente a fachada da biblioteca. Na árvore atual, `npm test` passou com 458 testes e as verificações documentais e de diff passaram; há alterações anteriores não concluídas em revisão de evento na mesma árvore, que não devem ser consideradas liberadas por essa suíte. A integração do fork e a autorização de operação real seguem pendentes.

### Próxima rodada: revisão durável do agregado de evento

Substituir revisões fictícias por token local verificável do evento experimental e de seus vínculos persistidos. Definir antes do código escopo, token resistente a exclusão/recriação, versão de schema e comportamento para banco v1; não migrar automaticamente banco anterior ou dados reais. Cobrir mutações de participante, papel e uso, incluindo remoção indireta por exclusão de equipamento e rollback na mesma transação. Leitura do agregado e token deve compartilhar snapshot; acesso sem token ou com token obsoleto não deve ser tratado como autorizado. Testar com SQLite em memória e arquivos exclusivamente temporários, inclusive reabertura, ABA, alterações indiretas, concorrência e corrupção. A revisão de evento não cria transação com ACL ou mesa, nem comprova identidade, exclusão externa de equipamento ou restauração de backup. Integrar ao retrato apenas se a origem e a revisão de ACL forem reais e os limites estiverem explícitos.

- [ ] Definir contrato e evolução de schema sem migração implícita; identificar todas as escritas afetadas.
- [ ] Implementar revisão e teste de consistência transacional e reabertura em bases temporárias.
- [ ] Integrar consumidor aplicável, revisar falhas e documentação, executar verificações e CI.

Integração planejada em paralelo: exercitar com SQLite em memória os papéis efetivos do participante persistido como origem das concessões ACL para mute de envio simulado. O vínculo entre principal e pessoa será fixture explícita, não identidade de produção nem prova de falante; participante ausente ou ambíguo deve negar. Papel habitual da equipe não concede por si, e acesso e alvo são verificados antes da mesa simulada. Testar papéis múltiplos, ausência, ambiguidade e revogação; não inferir resolução de microfone ou atomicidade com mesa.

### Próxima rodada: fonte de observações Soundcraft

Integrar a projeção de observações a uma fonte de entrada da biblioteca sem usar o estado que mistura mensagens enviadas e recebidas. Antes de implementar, conferir o formato efetivamente entregue por `inbound$`, o ciclo de conexão e a unidade dos controles na versão escolhida, usando somente biblioteca e transporte simulados. Definir o contrato no adapter; resolver referências por mapeamento local explícito e invalidar observações na desconexão. Testar entrada válida, mensagem desconhecida ou inválida, ausência de eco, interrupção, geração anterior, reconexão e limpeza. Não presumir sincronização completa, confirmação física, acesso autorizado ou suporte de produção. Executar verificações e sincronizar após a rodada validada.

- [x] Confirmar comportamento e versão da dependência e definir contrato de tradução e ciclo de vida.
- [x] Implementar e integrar a fonte à projeção com streams simulados e testes de falhas.
- [x] Revisar documentação, executar verificações locais e acompanhar CI em Windows e Linux.

Resultado local: ponte separada traduz `mute` e `mix` de entrada para a projeção, com mapeamento explícito, geração e relógio injetados. A revisão corrigiu callbacks terminais atrasados e reentrância durante limpeza; 15 testes focados passaram. A suíte completa passou com 426 testes, assim como `docs:check`, `docs:map:check` e `git diff --check`. A biblioteca 7.0.3 foi examinada separadamente com WebSocket falso; os testes da ponte usam streams fake e não integram a biblioteca real. O fork, a conexão real, completude da sincronização, ACL de leitura e teste físico permanecem pendentes; esta entrega não libera controle de mesa.

O CI do commit `48d6d06` concluiu com sucesso ([execução](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46222509580)).

### Próxima rodada: ponte e biblioteca Soundcraft em transporte simulado

Verificar a ponte publicada com a biblioteca 7.0.3 efetivamente executada e transporte WebSocket falso, sem mesa. Fixar dependência somente para testes se sua licença e compatibilidade forem verificadas; não substituir a decisão de fork nem selecionar biblioteca automaticamente na aplicação. Testar abertura, mensagens com enquadramento real da biblioteca, distinção entre escrita local e entrada, encerramento e reconexão quando reproduzíveis; documentar quaisquer divergências de tipos, ciclo de vida ou dependência. Executar verificações locais e CI antes de declarar essa integração simulada demonstrada.

- [x] Definir contrato de composição e dependência de teste e validar versões e licença.
- [x] Implementar teste reproduzível com biblioteca e transporte falso, corrigindo divergências encontradas.
- [x] Registrar resultados e limites, executar verificações e acompanhar sincronização e CI.

Resultado local: `soundcraft-ui-connection` 7.0.3 é dependência de desenvolvimento fixada; seu manifesto informa MIT e Node >=22. O teste com a biblioteca e WebSocket falso verificou entrada, ausência de eco da escrita local, queda e nova geração em reconexão simulada; `npm test` passou com 427 testes, `docs:check`, `docs:map:check` e `git diff --check` passaram. `npm install` relatou zero vulnerabilidades conhecidas na consulta de 29/11/2026. O teste não acessa rede nem mesa e não comprova sincronização, efeito físico, condições de firmware ou autorização; o fork e composição de produção seguem pendentes.

A auditoria identificou falta de encerramento explícito da biblioteca no teste. O fake passou a implementar `close` e o teste invoca `disconnect`. Em cenário simulado de queda durante retry, o retry foi cancelado, mas a promessa de `disconnect` permaneceu pendente por 2,2 segundos. O teste limita a espera; a solução da promessa e da assinatura pendente permanece necessária antes de produção. Após esse acréscimo, `npm test` passou com 428 testes.

O CI do commit `722fc90` passou em Windows e Linux ([execução](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46223430252)).

O CI da projeção anterior passou em Windows e Linux no commit `335fc05` ([execução](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46221148690)). Naquela rodada a biblioteca ainda não estava instalada no projeto novo nem existia fork; depois a biblioteca foi adicionada apenas para testes e o fork foi criado. Auditoria identificou crescimento sem limite de gerações e alvos na projeção; antes de uso prolongado, definir limites e descarte compatíveis com os consumidores, sem reciclar identificadores que permitam aceitar callbacks antigos.

### Rodada: observações recebidas com geração de conexão

Implementar projeção local das observações de mesa de uma fatia tipada, distinguindo dados recebidos de solicitações de escrita e impedindo reaproveitamento de atualidade após desconexão/reconexão. Definir e registrar o contrato e seus limites antes de implementar; não inferir valores ou completude e não estabelecer suporte físico a partir de dados simulados. Exercitar mensagens recebidas, inválidas e desconhecidas, desconexão, geração antiga, reconexão e isolamento de cópias usando fonte injetada e sem acesso à mesa. Executar testes e verificações e sincronizar. Em paralelo, analisar revisão durável do evento sem acessar bancos reais.

- [x] Definir e implementar projeção e ciclo de atualidade restritos.
- [x] Testar gerações, falhas e cópias; registrar limitações e acompanhar sincronização e CI.

Resultado: projeção em memória aceita callbacks tipados de fader/mute apenas da geração ativa, recusa identificador reutilizado e marca valores anteriores desatualizados na troca ou desconexão. A revisão encontrou casos de geração nula e getters, agora recusados e testados. `npm test` passou com 411 testes. Origem de entrada, parsing Soundcraft, conexão, ACL, limites de dispositivo e completude ainda não são comprovados; nenhum valor é lido de equipamento físico. A ordem considerada é somente a ordem local dos callbacks.

Análise de revisão do evento: o schema local é versionado como v1 e ainda não possui migração; acrescentar revisão exige evolução explícita. Exclusão de equipamento também remove usos e altera o evento, portanto qualquer token deve cobrir escritas indiretas na mesma transação. Excluir e recriar o mesmo ID pode causar ABA se a revisão reiniciar; requer geração imutável ou outra solução persistida. A revisão da ACL atual é transacional apenas para alterações pelo adapter. Não usar tokens fictícios como prova de consistência, nem presumir atomicidade com efeitos na mesa.

### Rodada: montagem local de retrato autorizado do evento

Implementar montagem de contexto `harness.v1` para um evento explicitamente selecionado, a partir de leitor local injetado e política de acesso injetada; não consultar ou chamar provedor. Incluir somente referência e campos explicitamente autorizados, sem divulgar participantes ou equipamentos aninhados por concessão genérica. Identidade, revisão da ACL e da fonte devem ser fornecidas por dependências confiáveis e revalidadas; falhas e mudanças concorrentes não produzem retrato completo ou dados vazados. Catálogo e dados de mesa não fazem parte do escopo deste recorte; não declarar completude global. Definir contrato antes do código, testar sucesso, filtros, negação, falhas, revisão, corrupção e cancelamento quando aplicável, inclusive leitura de evento em SQLite temporário. Executar testes e verificações e sincronizar após sucesso.

- [x] Definir contrato do retrato parcial e implementar montagem local restrita.
- [x] Testar fronteiras de acesso e integração local sem chamadas externas; acompanhar sincronização e CI.

Resultado: montagem experimental retorna apenas referência autorizada ao evento, com proveniência e revisões injetadas; participantes e equipamentos não saem. Testes cobrem consulta e leitura do ID com concessões SQLite distintas, negação, mudança de revisão, getters e substituição do leitor; revisões da fonte e ACL são fixtures, não tokens reais integrados. `npm test` passou com 403 testes. O retrato é sempre parcial, sem catálogo ou campos aninhados; não possui cancelamento próprio e não é suficiente para executar preflight completo nem enviar dados a provider como contexto de produção. Acesso, identidade, revisões reais e demais fontes continuam pendentes.

### Rodada: resposta Jev limitada durante leitura

Substituir o carregamento integral de resposta Jev por leitura incremental de bytes com limite configurado, incluindo recusa de UTF-8 inválido, interrupção de leitura ao exceder limite e cancelamento de melhor esforço. Testar chunks, fronteira do limite, caracteres multibyte, stream inválido, falha/cancelamento e integração da porta, apenas com `fetch` simulado. Não inferir custo, não realizar rede nem liberar tradução de escolhas para ações. Atualizar o contrato antes do código e registrar evidências, executar verificações e sincronizar.

- [x] Definir e implementar leitura limitada e testes relevantes.
- [x] Executar suíte e revisar limitações; acompanhar sincronização e CI.

Resultado: resposta Jev é lida incrementalmente em bytes com limite, UTF-8 estrito e cancelamento de melhor esforço; HTTP mal-sucedido também tenta cancelar o corpo. Testes fake cobrem limite, multibyte dividido, corpo ausente, erro e cancelamento não cooperativo. `npm test` passou com 396 testes. O limite não controla o tamanho já alocado de um chunk ou o processamento remoto. Não foram feitas chamadas pagas, e interpretação/lote real continua pendente.

### Rodada: transporte Jev por dependência injetada

Construir adapter de transporte Jev separado da porta comum: recebe envelope de perguntas já construído por estratégia externa e projeção autorizada, credencial e fetch injetados, endpoint HTTPS explicitamente configurado e limites locais. Uma tentativa, sem fallback ou redirecionamento; valida resposta Choice estrutural sem converter em ações. A porta comum conserva responsabilidade de seleção, consentimento e prazo/cancelamento. Documentar o contrato específico antes da implementação; usar fetch fake nos testes, verificar corpo/cabeçalhos, dados inválidos, limites, HTTP, JSON, redirecionamento, cancelamento e segredos, além da integração com a porta comum. Não chamar fornecedor nem declarar a estratégia de lote liberada; executar testes e checks, sincronizar e verificar CI.

Uma auditoria reproduziu que a porta poderia retornar `interpretado` após revogação durante a validação assíncrona do resultado; adicionar revalidação posterior e regressão. Ainda há possível mudança após a última verificação, portanto a porta não substitui revalidação antes do efeito.

- [x] Especificar e implementar transporte e validação restritos com dependências injetadas.
- [x] Integrar testes de porta/transportes fake e validar localmente; acompanhar sincronização e CI.

Resultado: transporte Jev injetado realiza uma tentativa POST, recusa redirecionamento, mantém credencial fora do JSON e verifica IDs, Choice e correspondência entre expectativas e critérios efetivamente enviados; não interpreta frases nem cria ações. A porta comum revalida vigência após validação assíncrona, com regressão para a revogação identificada. Testes com fetch fake cobrem limites, falhas, cancelamento e integração; `npm test` passou com 391 testes. Não houve chamada paga ou mesa física. O corpo de resposta é limitado somente depois de carregado; falta leitura limitada por streaming, política real de seleção/consentimento e estratégia de interpretação e avaliação antes de uso real.

### Rodada: fronteiras de provedores e respostas Choice

Implementar uma fronteira comum de interpretação com provedores explicitamente registrados e selecionados, projeção já autorizada injetada e consentimento verificado antes da chamada e novamente no retorno. Capturar dados isolados, recusar seleção ou revisão alteradas, respeitar prazo e cancelamento locais, descartar respostas tardias e normalizar falhas sem fallback; não tratar saída como autorização nem executar ações. Implementar em separado validação estrutural das escolhas Jev para perguntas e opções fornecidas explicitamente, sem interpretar texto, traduzir ações ou chamar rede. Definir contratos restritos antes do código, testar negação, mudança concorrente, timeout, cancelamento e resposta malformada com provedores fakes; manter política de privacidade, seleção persistente, limites e estratégia de lote real pendentes. Executar verificações e sincronizar após sucesso.

- [x] Contratos, implementação e testes da fronteira comum experimental.
- [x] Validação estrutural Jev separada e testes de integração sem chamadas pagas; acompanhar sincronização e CI.

Resultado: porta comum recebe registro explícito de providers, projeção e verificador de vigência injetados, limita bytes, isola cópias, trata prazo/cancelamento e valida retorno sem despachar; uma função separada confere estruturalmente respostas Choice contra opções declaradas. Testes usam somente provedores fakes e verificam seleção, revogação, limites, falhas e resposta tardia; `npm test` passou com 382 testes. A política concreta de consentimento, projeção segura, schema completo, integração real e tradução de Choice para ações permanecem pendentes; a porta não concede autorização nem garante interrupção ou ausência de custo remoto.

### Rodada: lote simulado de nível, mute e pré/pós-fader

Integrar o controle pré/pós-fader simulado ao caminho de proposta e fila usado nas demais operações, com catálogo explícito, referências resolvidas, validação semântica, consentimento fictício e ACL SQLite em memória. Testar ordem de três ações, negação, enum inválido antes de efeitos, interrupção por falha e resultado desconhecido; não afirmar atomicidade externa, resolução geral de escopo ou funcionamento de LLM e mesa reais. Simultaneamente investigar, com evidência e sem dados reais, se a API SQLite disponível consegue reabrir sem criar arquivo; registrar o limite caso não seja demonstrado. Validar e sincronizar a rodada.

- [x] Acrescentar integração e cenários de falha e revisar contratos afetados.
- [x] Executar testes locais e registrar evidências de banco; acompanhar sincronização e CI.

Resultado: teste integrado de três operações exercita consentimento fictício, referências, semântica, ACL SQLite e fila com simuladores isolados; cobre ordem, negação, enum inválido, ambiguidade, resultado desconhecido e cancelamento após efeito local. `npm test` passou com 367 testes. A unidade de nível é fixa somente na fixture; o teste não implementa consentimento real, identidade canônica, resolução geral de escopo, LLM ou mesa física. A investigação da abertura gravável do banco e suas limitações estão na rodada correspondente abaixo.

### Rodada: pré/pós-fader de envio simulado

Implementar o recorte MESA-08 para um único par canal/saída, distinguindo posição em relação ao fader de posição em relação ao processamento. A capacidade de teste declara explicitamente quais modos `PRE`/`POST` admite; ausência ou incompatibilidade não permitem alteração. Definir contrato antes do código, criar intenção de domínio e fluxo com mesa e ACL simuladas, revisão, cancelamento e resultado desconhecido após tentativa incerta. Integrar ao menos um teste com autorização SQLite e verificar negação, falhas, parâmetros, revisão e ausência de alteração. Não presumir recursos de outras mesas, não ligar a mesa física ou provedor. Documentar limites e executar suíte e verificações antes de sincronizar.

- [x] Especificar e implementar intenção e comportamento simulado do controle.
- [x] Integrar teste de ACL SQLite e verificar falhas e documentação; acompanhar sincronização e CI.

Resultado: PRE/POST por par canal/saída possui intenção de domínio, fixture de mesa e executor simulado com autorização antes de leitura e escrita, revisão e tratamento de falha. Testes com ACL SQLite em memória cobrem sucesso, revogação, conflito, cancelamento e efeito incerto; a suíte completa passou com 360 testes. A revisão detectou que a observação expunha a lista interna de capacidades: a cópia foi corrigida e coberta por teste. A ACL não é atômica com uma mesa externa; variantes, ponto de processamento, adapter, firmware e efeitos físicos não foram validados. Não há comando real liberado.

### Rodada: banco novo e recuperação após reabertura

Criar fronteira explícita para banco novo em caminho escolhido pelo chamador, sem migração automática do banco anterior. Reservar arquivo exclusivamente, recusar arquivo existente na criação e reabrir apenas base reconhecida por identidade e versão; falhas e versões incompatíveis não apagam ou substituem dados. Compor os repositórios de cadastros e eventos existentes numa conexão explicitamente autorizada pela fábrica, mantendo a recusa de arquivos arbitrários e nenhum acesso automático a dados reais. Cobrir com arquivos exclusivamente temporários a criação, recusa de existente, reabertura, persistência do último evento, integridade e referências, além de versões/corrupção e rollback pertinentes. Não declarar instalação, migração, ACL de produção ou recuperação operacional completas. Atualizar arquitetura e especificações antes do código; integrar e executar testes e verificações e sincronizar.

- [x] Registrar fronteira, contrato e limites de inicialização/reabertura.
- [x] Implementar e testar criação exclusiva, validação e recuperação dos cadastros experimentais em arquivo temporário; acompanhar sincronização e CI.

Resultado: `criarBancoLocalSQLite` reserva arquivo novo exclusivamente ou valida arquivo reconhecido inicialmente em leitura, verifica versão, identidade, tabelas, integridade e FKs, e compõe os repositórios de cadastros e eventos. A suíte passou com 351 testes, incluindo fechamento e reabertura de arquivo temporário com pessoa, papel, equipe, equipamento, evento e seleção; rollback, órfão e tabela ausente foram exercitados. A conferência detalhada de schema pelos adapters verifica colunas, índices e FKs, mas não cobre todas as expressões CHECK ou alterações maliciosas; identidade não é autenticação. A verificação e abertura não são atômicas contra troca do arquivo por outro processo; não há suporte multiprocesso, migração, recuperação de falha de energia ou instalador. Nenhum arquivo real foi aberto ou criado. A exclusão de equipamento permanece restrita ao simulador em memória.

Auditoria da fábrica: como a reserva é fechada antes de abrir pelo nome, uma substituição concorrente pode fazer a inicialização atingir outro arquivo; se um arquivo validado for removido antes da abertura gravável, SQLite pode criar um arquivo vazio que será rejeitado, mas permanecerá no caminho. São possibilidades derivadas do fluxo de código, ainda sem reprodução controlada. Enquanto não houver abertura sem criação e proteção adequada contra troca concorrente, não liberar o fluxo como instalação segura nem executar sobre caminhos de dados reais.

Investigação no Windows/Node 24.21: URI SQLite `mode=rw`, ensaiada em diretório temporário, recusou arquivo ausente sem criá-lo e abriu arquivo existente; a documentação Node 22.13 consultada não define esse uso de URI, e não houve ensaio dessa versão nem do Linux. Um teste de abertura comum criou por engano um arquivo vazio `missing.db` na raiz do workspace; sua origem foi confirmada e somente esse arquivo foi removido. A opção documentada `readOnly: true` impede criação, mas não permite gravação. Não adotar URI como solução portável nem alegar resolvida a corrida; próximo passo é comprovar abertura gravável sem criação nas versões e plataformas suportadas e proteger a troca de arquivo entre reserva e abertura. Fonte: [Node SQLite 22.13](https://nodejs.org/download/release/v22.13.0/docs/api/sqlite.html).

### Rodada: referência persistida ao último evento

Implementar componente local de persistência do último evento explicitamente registrado após ativação concluída, sem ativar evento, autenticar ator ou aplicar configuração da mesa. Os repositórios atuais recusam bancos em arquivo; nesta rodada a conexão SQLite injetada permanece exclusivamente em memória, sem acesso ao banco existente. Guardar somente uma referência, exigir evento existente, recuperar na mesma conexão e retornar ausência quando não houver seleção. A exclusão do evento deve remover a referência atomicamente junto aos vínculos, sem escolher outro evento. Erros e corrupção não devem resultar na seleção de um evento diferente. Delimitar e registrar contrato antes do código, testar ausência, alteração, evento inexistente, exclusão, rollback e integridade; integrar com repositório experimental sem considerar a ativação real implementada. Recuperação após reinício exige persistência durável e teste futuro em arquivo temporário, ainda não implementados. Manter ACL, concorrência distribuída, migrações e operação real fora do recorte; executar verificações e sincronizar após sucesso.

- [x] Definir contrato e integrar armazenamento e exclusão transacional sem efeitos na mesa.
- [x] Testar o armazenamento em memória, falhas e preservação dos cadastros; registrar evidências locais e acompanhar sincronização.

Resultado: a referência ao último evento é mantida em SQLite em memória, exige evento existente e é removida na transação de exclusão do evento; falha de exclusão restaura seleção e vínculos. Consulta e gravação recusam referências órfãs em vez de escolher outro evento. A suíte passou com 345 testes; não houve mesa ou dados reais. A reabertura do adapter usa a mesma conexão e não demonstra recuperação após reinício. Para persistência durável, a próxima implementação precisa definir inicialização em banco novo identificado, controle de versão/migrações e tratamento de corrupção e schemas incompatíveis, sem acessar ou sobrescrever o banco anterior; validar em arquivo temporário, com fechamento e reabertura. A ativação, ACL e recuperação de produção continuam pendentes.

### Rodada: nulidade nos parâmetros do harness experimental

O contrato documental admite `nulo_permitido`, mas o preflight e o validador semântico recusam `null`. Investigar a interação entre obrigatoriedade, enums e tipos; definir previamente um recorte executável sem presumir que `null` represente uma referência válida ou autorize operações. Incluir testes de preflight e semântica, incluindo declaração ausente, inválida e negativa; manter tipos compostos ou referências bloqueados quando sua semântica não estiver estabelecida. Integrar e executar as verificações antes da sincronização. Nenhuma mesa ou provedor real será acionado.

- [x] Delimitar o contrato, implementar o recorte verificável e cobrir regressões.
- [x] Executar testes locais e registrar evidências e limitações; acompanhar sincronização e CI.

Resultado: preflight e semântica experimentais aceitam `null` em escalares apenas com `nulo_permitido: true`; uma declaração malformada continua recusada pela semântica e a obrigatoriedade exige presença. Referências e compostos nulos seguem bloqueados. Testes direcionados passaram (21) e a suíte completa passou com 342 testes; mapa gerado. O recorte não concede autorização, não valida schemas compostos e não comprova suporte de qualquer operação real. A nota histórica abaixo sobre recusa de todos os nulos descreve o estado anterior a esta rodada.

### Rodada: exclusão experimental de equipamento e auditoria

Escopo: experimentar exclusão transacional de equipamento somente em SQLite temporário, removendo opções, usos e portas conhecidos e preservando demais cadastros; não tocar banco real nem presumir vínculos de conexões que ainda não são persistidos. Auditar schemas e fila simulada para alterações inesperadas durante espera. Especificar antes de implementar, testar sucesso/ausência/rollback e permissões aplicáveis; integrar e sincronizar após verificações. A política para exclusão de pessoa com uso individual e a autorização administrativa real permanecem pendentes.

Auditorias reproduziram: troca de handler da fila após o preflight durante espera da autorização; FK composta de equipe que aceitava constraints separadas; reidratação de integrantes órfãos; e ações de FK de schema preexistente não verificadas. Corrigir somente nos recortes experimentais, com testes de regressão e sem inferir proteção de produção. As referências de funções despachadas devem ser capturadas por propriedade de dados antes de qualquer espera; schemas incompatíveis ou órfãos devem ser recusados. Não executar dados reais.

- [x] Implementar o recorte experimental, com integridade e rollback verificáveis.
- [x] Revisar auditorias e executar testes locais; sincronização depende do resultado do envio e CI.

Resultado local: exclusão experimental remove opções, usos e portas do equipamento na mesma transação SQLite em memória; preserva cadastros relacionados e reverte alterações em falha. A fila captura os despachantes antes das esperas; os adapters experimentais verificam agrupamento e ações das chaves estrangeiras, e a consulta de equipe recusa referências órfãs. A suíte passou com 339 testes; a validação é simulada, sem ACL real, conexões físicas persistidas ou banco de produção. Validação completa de schemas, concorrência com efeitos externos e implementação geral permanecem pendentes.

Compactação do contexto: a documentação oficial de hooks do Codex descreve eventos antes e depois de uma compactação automática ou manual, mas não documenta uma saída de hook capaz de iniciá-la a cada entrega. Não foi configurado um hook que alegue fazê-lo. O plano e o Git preservam o estado das entregas; a compactação da conversa continua sob controle do Codex ou do usuário. Fonte: https://learn.chatgpt.com/docs/hooks.

### Rodada: exclusão experimental de evento e revisão semântica

Escopo: implementar exclusão de evento apenas em SQLite temporário, removendo relações locais explicitamente numa transação e preservando pessoas/equipamentos/outros eventos; não pressupor cascatas nem modificar dados reais. Testar falha tardia e rollback, ausência e integridade de referências. Revisar a validação semântica do harness e registrar a decisão de fonte dos contratos apenas quando houver base suficiente; não inventar JSON Schema ou capacidades. Ao final, integrar, rodar verificações e sincronizar.

Auditoria do E2E identificou perda do qualificador de escopo ao converter referências em IDs para autorização e despacho: o teste deve recusar escopo diferente da fixture confiável, sem afirmar solução geral. O validador semântico pressupõe preflight genuíno e pode aceitar um objeto de preflight forjado; não deve ser exposto como autorização ou execução de produção. `nulo_permitido` é recusado pelo preflight mesmo quando declarado; é limitação funcional a reconciliar, não evidência de suporte. Identidade canônica e vínculo de referência/escopo continuam pendentes antes da execução real.

- [x] Implementar exclusão local e testes de integridade/rollback.
- [x] Revisar achados do harness e validar; sincronização após commit, sem declarar conclusão da reconstrução.

Resultado: exclusão de evento no SQLite `:memory:` remove vínculos explicitamente em uma transação, preserva outros cadastros e reverte diante de falha no último passo; não modifica o seletor de último evento, ainda não implementado. Teste integrado confirma preservação de pessoa, equipe e equipamento. A fixture do E2E recusa escopo diferente mesmo com ID igual; a solução geral de identidade e escopo não está implementada. `npm test` passou com 325 testes; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram, com avisos LF/CRLF. Não houve exclusão de banco real.

### Rodada: eventos persistidos e integridade de schemas

Escopo: persistir eventos, participantes e usos em SQLite temporário com referências locais e transação única de criação; verificar restrições `UNIQUE` necessárias dos schemas experimentais existentes; analisar validação semântica de comandos sem inventar limites. Documentar os contratos antes do código e manter pendentes exclusões/cascatas, schema de produção, autenticação, mesa real e validação semântica não formalizada. Usar somente bancos temporários e testes simulados; integrar incrementalmente, verificar documentação e sincronizar após sucesso.

Análise do harness: enums e limites escalares já declarados admitem verificação local separada do preflight; um `enum` sem lista não é suficientemente definido para execução. Objetos/listas e schemas seguem como validação incompleta, sem implementar subconjunto de JSON Schema ou inferir limites da mesa. Persistem divergência entre especificação de schema obrigatório e arquitetura que ainda trata sua escolha como candidata, e fixtures que não possuem schema; não considerar essas variantes liberadas.

Comparação documental: `soundcraft.entidade.v1` registra estado, origem e relações, mas contém texto livre não executável. JSON Schema 2020-12 pode validar forma e restrições declaradas de dados, mas não comprova ACL, capacidade contextual, atualidade ou referências; limites físicos devem vir da capacidade comprovada. O piloto deve escolher uma única fonte autorada por regra e gerar ou verificar as vistas derivadas, evitando edição paralela de valores. A escolha de como incorporar ou derivar o schema, migração, nulidade e compatibilidade das fixtures permanece pendente; não foi introduzido validador novo nem declarada conformidade JSON Schema.

Auditoria posterior do adapter de eventos reproduziu a aceitação de FKs separadas como se fossem compostas e de schema sem unicidade. A correção verifica agrupamento e ordem dos pares de FK, tuplas UNIQUE e rejeita ordem inválida ao reidratar; testes em SQLite temporário incluem referência a participante de outro evento. A validação de `CHECK` e a inicialização DDL totalmente atômica permanecem pendentes, e uma conexão experimental com falha de inicialização deve ser descartada. `npm test` passou com 321 testes; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram com avisos LF/CRLF. Sem alteração em banco real.

- [x] Implementar e revisar os recortes e identificar lacunas não resolvidas.
- [x] Integrar testes e executar verificações; sincronização após commit.

Resultado: evento, participantes e usos agora têm persistência experimental transacional em SQLite temporário; FK composta vincula uso individual ao participante do mesmo evento. O E2E recupera equipamento, pessoa, equipe e evento, sem conceder acesso implicitamente. Adapters existentes verificam tuplas UNIQUE via catálogo; `CHECK`, collation e integridade física completa não são comprovados. Uma verificação semântica separada cobre enums/limites escalares declarados, deixa objetos/listas incompletos e foi exercitada no teste de lote antes da fila. `npm test` passou com 318 testes; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram, com avisos LF/CRLF. A divergência sobre JSON Schema, autorização real, exclusões e mesa física continuam pendentes.

### Rodada: persistência de equipes e capacidade

Escopo: persistir equipe e suas referências de pessoa/papel em SQLite temporário compartilhado, avaliar declarações experimentais de capacidade sem presumir suporte e auditar integridade dos adapters existentes. Contratos e testes antes da exposição; sem banco real, ACL de produção ou mesa. Integrar os recortes compatíveis, executar verificações e sincronizar após sucesso.

- [x] Implementar/revisar os recortes e registrar limites verificáveis.
- [x] Acrescentar integração incremental e executar suíte e verificações documentais; sincronização após commit.

Resultado: equipes e vínculos de integrantes/papéis foram persistidos em SQLite temporário na mesma conexão de pessoas/equipamentos. O E2E verifica recuperação e não promove papel habitual a papel ativo. A avaliação estrutural de capacidade só retorna candidata com suporte declarado e verificador de evidências injetado, sem liberar operação real; foi conectada ao fader fake. Uma revisão identificou aceitação de FK órfã em schemas/dados previamente corrompidos: as consultas e inicializações de pessoas/equipamentos agora recusam violações, com regressões em memória. Verificação completa de `CHECK`/`UNIQUE` preexistentes e DDL atômica continuam pendentes. A implementação de equipe teve uma primeira falha de teste na ordenação, corrigida antes da consolidação. `npm test` passou com 296 testes; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram, com avisos LF/CRLF. Sem banco real ou mesa física.

### Rodada: cadastros, consultas e capacidade

Escopo: estudar persistência experimental de pessoas/papéis e vínculos sem inventar existência de referência; integrar em teste a consulta com filtro por campo e dispatcher; estabelecer verificação de capacidade de mesa sem presumir suporte. Usar SQLite exclusivamente temporário nas novas provas, identidades injetadas e integrações simuladas. Registrar contratos antes do código, testar falhas e permissões, e manter as limitações de integridade transacional e equipamentos reais explícitas. Após testes e mapa, sincronizar com o GitHub.

A auditoria independente reproduziu que o preflight estrutural pode retornar `valido` para enum fora da lista, capacidade ausente ou número fora da faixa quando essas restrições não estão formalizadas. A fila simulada pode prosseguir se receber callbacks fictícios que aceitam esses dados; isso não equivale a controle real. Nenhum consumidor de produção foi identificado. O resultado do preflight não autoriza execução: validação semântica, capacidade e revisão por operação continuam obrigatórias e pendentes antes de exposição real.

- [x] Entregar recortes viáveis e registrar dependências bloqueadas.
- [x] Integrar e executar verificações; sincronização após commit.

Resultado: persistência experimental de papel, pessoa e opções com FK para equipamentos na mesma conexão SQLite em memória; E2E recupera equipamento e pessoa e constrói uso individual, sem persistir evento ou estabelecer ACL. Consulta de campos passa por dispatcher e ACL temporária em testes, com revisão e omissão explícitas. Resolução estrutural de capacidade distingue registro único, ausência, ambiguidade e direção; E2E usa declarações fictícias e não comprova suporte real. `npm test` passou com 280 testes; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram, com avisos LF/CRLF. Ficam pendentes atomicidade entre adapters, exclusões/cascatas, política de produção, capacidades/evidências reais e validação semântica por comando.

### Rodada: voz simulada e origem confiável

Escopo inicial: conectar transcrição por motor fictício a pedido com origem de voz resolvida, preflight, fila, ACL SQLite temporária e mesa simulada em teste integrado. Consentimento e atribuições devem ser explícitos nas fixtures, sem afirmar que autenticam o falante; sem fala, falha, cancelamento, origem inválida e ACL negada não devem resultar em ação. Revisar também pendências de persistência e escopo de campos; executar suíte e verificações e sincronizar após sucesso. Não usar áudio real, provedor ou equipamento.

- [x] Implementar e revisar o teste ponta a ponta com fixtures e negativas relevantes.
- [x] Implementar papel local e projeção assíncrona experimental, registrar limites e validar a rodada; sincronização após commit.

Resultado: teste de voz fake conecta transcrição, consentimento de processamento antes do provedor simulado, origem de voz no retrato, preflight, fila, ACL SQLite temporária e mesa simulada; não solicita confirmação de comando. Silêncio, falha, cancelamento, falta de consentimento, origem inválida e ACL negada são testados. Papel local não concede acesso. A projeção de campos exige autorização de consulta injetada, verifica revisão e descarta dados em falhas; não autentica nem expõe consulta real. `npm test` passou com 262 testes; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram, com avisos LF/CRLF. Não houve mesa, captura ou provedor real.

### Rodada: persistência experimental e transcrição simulada

Escopo: persistência experimental de equipamentos e portas com SQLite injetado e temporário, recorte de porta de transcrição com motor fictício e revisão de segurança das proteções experimentais de administração e interface. Documentar cada contrato antes do código; manter identidade, consentimento, formato e integrações reais como pendências quando não estiverem definidos. Testar falhas, dados inválidos, autorização e cancelamento quando aplicáveis. Acrescentar verificações incrementais e sincronizar após sucesso; não acessar banco existente, mesa, rede ou provedores pagos.

A revisão encontrou mutação do objeto de ator durante espera da ACL no dispatcher experimental. Capturar cópias independentes do ator antes de autorização e de execução e rejeitar dados não copiáveis; isso não autentica a identidade recebida nem torna confiável um ator fornecido por interface externa.

O teste incremental de transcrição usa motor fictício e passa o texto obtido a uma resposta fictícia do harness; sem consentimento o motor não é chamado. O teste não cobre captura, modelo real, origem de voz verificada ou autorização para executar ações. A implementação de persistência de equipamentos fica sujeita a revisão antes da integração.

Auditoria da rodada encontrou releituras inconsistentes por getters e cancelamento de motor pendente na transcrição; a correção deve capturar dados validados, rejeitar getters e encerrar a espera no aborto sem afirmar que o motor foi interrompido. A persistência experimental usou `DatabaseSync.isTransaction`, introduzido no Node 22.16, incompatível com o mínimo 22.13; ajustar mantendo proteção de transações antes de consolidar. Fonte: [documentação Node.js](https://nodejs.org/download/release/v22.23.0/docs/api/sqlite.html#databaseistransaction).

- [x] Implementar ou registrar bloqueios dos recortes delimitados.
- [x] Integrar os recortes compatíveis e executar as verificações; sincronização após o commit da rodada.

Resultado: persistência experimental de equipamentos e portas apenas em SQLite `:memory:`, com schema provisório, chaves estrangeiras e transação; cenário incremental cobre cadastro e recuperação da porta padrão. Transcrição com motor fictício exige consentimento explícito, recusa getters inconsistentes, distingue falha/silêncio e encerra a espera no cancelamento, sem garantir interrupção do motor. O dispatcher agora isola cópias de ator e parâmetros entre autorização e handler, mas continua exigindo uma fonte confiável de identidade. `npm test` passou com 245 testes; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram, com avisos LF/CRLF. A ausência de `isTransaction` foi simulada e a API incompatível removida; execução exata no Node 22.13 não foi feita. Sem acesso a mesa, banco real, captura ou provedor.

### Rodada retomada: equipamentos, interface e acesso

Escopo: estabelecer representação local de portas padrão para equipamentos de entrada e saída, testar a integração incremental do dispatcher de interface ao fluxo simulado e avaliar um recorte administrativo de concessões com dependências confiáveis. Em cada frente, registrar contrato e restrições antes da implementação e não presumir conector físico, identidade autenticada ou autorização. Validar sucesso, entradas inválidas, negação e falhas aplicáveis com integração simulada; revisar mapa e documentação, rodar suíte consolidada e sincronizar o GitHub após a rodada. Administração real e mesa física permanecem indisponíveis até contratos e validações correspondentes.

- [x] Implementar e revisar os recortes viáveis e documentar bloqueios específicos.
- [x] Acrescentar testes incrementais e rodar verificações; sincronização da rodada após commit.

O teste incremental da interface identificou mutação de parâmetros entre autorização assíncrona e execução: a correção deve capturar um retrato dos parâmetros e entregar cópias independentes ao autorizador e ao handler; ela não substitui revalidação de identidade, política ou estado externo.

Resultado: portas padrão locais de entrada/saída com código e nome convencionais; dispatcher com cópias independentes; experimento interno de concessão/revogação com ACL injetada e cópias da regra; testes incrementais com interface, SQLite temporário, fila, fader e mute simulados. Não houve interface real, aprovação de política administrativa, hierarquia, conectores físicos ou mesa. Regressões de mutação da solicitação e da regra durante autorização foram corrigidas. `npm test` passou com 225 testes; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram, com avisos LF/CRLF. A corrida de autorização após a última checagem permanece pendente. A aplicação completa e a integração Jev ainda não estão prontas.

Padrão comum: cada frente consulta arquitetura, plano e especificações vigentes; registra antes do código o contrato e limites da fatia; implementa em arquivos de sua responsabilidade; testa sucesso, dados inválidos, regras e falhas aplicáveis com dependências simuladas; comunica contratos, arquivos, evidências e pendências ao integrador. O integrador reconcilia dependências, atualiza o plano e EAP, gera o mapa e executa a suíte completa. Não usar código anterior como requisito automático, nem acessar mesa, serviço pago ou dados externos; não inferir autorização ou suporte.

### Coordenação do grafo de agentes

O integrador principal divide a EAP em frentes com objetivo, entradas, arquivos de responsabilidade, entregáveis e critérios verificáveis. Uma frente só delega níveis adicionais quando houver capacidade e uma tarefa independente e delimitada; a criação de níveis não comprova progresso e o responsável mantém a revisão do trabalho delegado. Fronteiras entre frentes exigem mensagens explícitas com assinatura, dados, erros, pressupostos e versão ou estado da decisão; diferenças não são resolvidas por suposição. Arquivos comuns de plano, EAP, mapa e configuração de testes ficam sob coordenação central, e edições em documentos de uma frente não devem sobrepor trabalho de outra.

Cada agente relata arquivos alterados, comportamento implementado, comandos e resultados dos testes, limitações, bloqueios e dependências para integração. Conflitos e revisões são comunicados diretamente aos agentes envolvidos e ao integrador; alterações em contratos compartilhados devem ser acordadas antes de conectar componentes. O integrador revisa mudanças e testes de integração, executa a geração consolidada de mapas e verificações e atualiza evidências. O estado de cada entrega distingue contrato, código, testes simulados e validação real. Não há conclusão global enquanto houver tarefas do escopo sem implementação ou bloqueadas; registrar a causa e próximo passo. Credenciais e dados sensíveis não devem ser enviados entre agentes sem necessidade.

Referências oficiais consultadas em 28/11/2026: [orquestração de subagentes](https://developers.openai.com/api/docs/guides/agents-api/multi-agent), [orquestração e transferência](https://developers.openai.com/api/docs/guides/agents/orchestration) e [multiagente na Responses API](https://developers.openai.com/api/docs/guides/responses-multi-agent). Como adaptação ao Codex, usar coordenação central quando for necessário consolidar resultados, delegar tarefas independentes e manter passos sequenciais e edição compartilhada sob coordenação. Mais agentes podem aumentar uso de tokens e conflitos; avaliar custo, tempo e qualidade e não ampliar o grafo apenas por profundidade. Esses documentos descrevem APIs e SDKs próprios; suas opções e limites não são automaticamente os desta sessão. O grafo efetivo depende das ferramentas e limites disponíveis.

- [x] Implementar e revisar fatias iniciais de acesso, equipamento, harness, validação mínima de transcrição e simulador de mesa, limitadas aos contratos documentados.
- [x] Experimentar integração local da avaliação de concessão com fluxo e simulador de mute; identificar limitações de identidade e capacidade real.
- [ ] Continuar as demais frentes e integrar componentes por contratos completos; atualizar EAP, evidências e pendências conforme avancem.

Evidências parciais: avaliação de concessões de escopo exato, validação de função de áudio de porta, checagem mínima do envelope de resposta e da solicitação de transcrição, e simulador de mute foram implementados e testados. A integração entre concessão, fluxo e simulador utiliza uma atribuição fictícia de papéis no teste: não autentica atores, não carrega ACL persistente nem libera operação real. A revisão central identificou identificadores ausentes aceitos na correlação do harness, corrigidos com testes, e uma capacidade fictícia criada antes de observar o simulador, corrigida pela validação separada e criação da intenção após observação. Revogação após a última checagem continua uma corrida não resolvida.

Pessoas e equipes: a análise encontrou lacunas de identidade, referências, duplicidade, cardinalidade e elegibilidade; não foi implementada regra que dependa dessas decisões. O validador de transcrição apenas verifica presença, sem validar formato ou qualidade do áudio. `node --test` sem escopo também descobriu testes em `sistema-anterior/` e falhou por dependência ausente e outras falhas legadas: não representa a suíte da reconstrução. `npm test` reúne explicitamente os testes atuais; o mapa e verificações documentais são executados de forma consolidada. Nenhuma das frentes integra ainda mesa física, provedor ou API exposta.

Verificações consolidadas desta rodada: `npm test` passou com 42 testes; `npm run docs:map`, `npm run docs:map:check`, `npm run docs:check` e `git diff --check` passaram. Houve avisos de conversão LF/CRLF. O resultado é parcial e não encerra a reconstrução.

### Integração incremental a pedido do usuário

Cada componente conectado acrescenta cenário de ponta a ponta com dados e integrações simulados, preservando os testes anteriores. Uma falha após incluir componente novo é pista para investigação, não prova de que a causa seja somente o último componente: incompatibilidades ou problemas anteriores também podem aparecer. Os testes físicos ficam para quando a mesa estiver disponível e cada alteração tiver valores previamente combinados.

- [x] Conectar validação de resposta do harness ao fluxo experimental de mute com autorização e mesa simuladas, somente para uma ação conhecida e explicitamente catalogada; preservar contexto de ator fora da resposta do modelo.
- [x] Testar sucesso, rejeição de envelope inválido, parâmetros ou alvo ausentes, operação não suportada, consentimento ausente e autorização negada sem efeito.
- [ ] Integrar as novas frentes apenas quando seus contratos forem compatíveis; manter pendentes os aspectos ainda sem decisão ou validação.

Frentes em andamento: ampliar cadastros locais de evento e participantes, estudar ajuste de fader de envio por capacidade fornecida por simulador, e revisar as evidências e falhas do adapter Soundcraft experimental. Cada incremento deve ter contrato e testes próprios antes de integração; nenhum pode realizar alteração física ou operação paga.

O fluxo incremental (`processar-proposta-mute-experimental`, removido em 2026-12-23) foi exercitado por testes (`processar-proposta-mute-experimental`, removido em 2026-12-23) que conectam envelope simulado, avaliador de concessão e mesa em memória; uma composição também usa a fonte de identidade e regras injetadas pelo [adaptador de acesso](../../src/aplicacao/operacoes/acesso-concessoes.js). Consentimento e fontes de identidade no teste são fictícios. O experimento suporta uma única ação de mute e não confirma o suporte futuro a múltiplos comandos, resoluções locais completas ou integrações reais. O teste do resolutor de referências foi incluído na suíte, sem afirmar que esteja conectado a esse fluxo.

Progresso incremental: adicionada persistência experimental de concessões em SQLite com conexão injetada e teste ponta a ponta com banco exclusivamente `:memory:`; após a revogação no banco, a tentativa subsequente é negada. Schema e inicialização são protótipos, não migração ou banco de produção. Também há criação e localização locais de porta embutida e resolução de referências de ações em testes próprios; ainda não estão conectadas ao fluxo de mute. `npm test` passou com 78 testes e `npm run docs:check` e `git diff --check` passaram; estes testes não validam equipamento físico, política real ou concorrência entre autorização e efeito externo. A persistência e os novos contratos devem passar pela geração consolidada do mapa.

Novo incremento: plano local de ações é conectado à validação do fluxo experimental de mute, mantendo despacho restrito a uma ação e sem declarar lotes liberados. Uma projeção de campos de primeiro nível é testada com concessão recuperada de SQLite temporário; não protege automaticamente subcampos, filtros, ordenação ou interfaces. Execução de múltiplas ações, identidade real, resolução das referências ao fluxo e portas físicas continuam pendentes de integração e testes próprios.

Incremento seguinte: testes compõem resposta simulada, plano, fila sequencial, reavaliação de concessão no SQLite temporário e mesa simulada. Foram exercitados dois mutes em ordem e uma recusa na segunda ação, preservando o primeiro efeito sem pressupor rollback. A fila é um experimento fechado com despachantes injetados; não está ligada a LLM real ou interface. Foram testadas a separação entre cadastro de equipe e papel ativo fictício no evento, e revogação antes da segunda checagem. Um teste adicional reproduz a janela em que a revogação ocorre após a última checagem e o comando ainda é aplicado: risco permanece aberto e bloqueia uso real. A resolução de referências de ações e a representação de portas continuam sem ligação ao caminho E2E. Execução de `npm test` passou com 121 testes; aguardam-se novas frentes e verificações consolidadas de documentação.

Incremento posterior: o domínio local de participante do evento substituiu o papel ativo antes representado apenas por lista fictícia no teste; os papéis habituais da equipe continuam sem conceder acesso automaticamente. Usos individuais e coletivos são funções locais testadas separadamente e não estão ligados ao E2E. `npm test` passou com 128 testes. A atribuição de identidade e o carregamento do participante continuam simulados; não há armazenamento de cadastro ou autenticação prontos.

Adapter Jev: a análise da especificação não estabeleceu tradução segura e completa das respostas `Choice` para uma lista ordenada de ações, nem critérios calibrados de confiança e desempate. A implementação dessa tradução permanece bloqueada por contrato e evidências; não foi executada chamada paga. Prosseguir com as partes independentes do harness e definir estratégia/versionamento e avaliação antes de liberar o adapter.

Revisão experimental da ACL: o adapter SQLite em memória pode fornecer revisão local e snapshot de regras; alterações de concessão incrementam a revisão na mesma transação e falha no incremento desfaz a alteração. Escritas externas ao adapter, restauração e múltiplos bancos não estão cobertos, e o executor ainda não usa esse token. A revisão ajuda a detectar mudanças, mas não elimina a corrida entre a última verificação e uma alteração externa da mesa. O teste E2E dessa janela registra o risco, não sua resolução.

Preflight integrado: [teste incremental](../../test/integracoes/preflight-fila-e2e.test.js) conecta validação de envelope, catálogo, referências, fila, ACL SQLite temporária e mesa simulada. Referência ambígua ou parâmetro inválido na segunda ação impede iniciar qualquer efeito. A execução de duas ações e recusa parcial também foram testadas no cenário de fila separado. O preflight não valida todas as restrições semânticas do catálogo nem libera o controle real. Um teste intermediário falhou por contabilizar reavaliações de ACL como chamadas do callback da fila; contadores foram separados e o cenário corrigido passou. A descoberta de testes foi limitada a `test/**/*.test.js` para incluir novos testes sem executar os do sistema anterior. Em 28/11, `npm test` passou com 151 testes; `docs:map`, `docs:check` e `git diff --check` passaram, com avisos LF/CRLF. Validação de mesa, Jev, segurança de produção e resolução da corrida externa continuam pendentes.

Outros incrementos: cadastro experimental em memória de equipamento e conexão entre duas portas, e teste com pessoa, participante e uso; não valida compatibilidade ou topologia completa. O adapter Soundcraft iniciou somente um mapeamento isolado de mute de canal com fachada injetada, cujo resultado após invocação permanece desconhecido; testes são fakes, sem biblioteca real nem rede. O cadastro de pessoa/equipe também é experimental e não tem ACL, persistência ou interface. A suíte subsequente passou com 167 testes. A revisão de ACL continua sem transação atômica entre política e mesa.

Teste incremental da fila e adapter Soundcraft fake: uma resposta de resultado desconhecido interrompe a fila antes da segunda ação; conexão indisponível ou ACL negada não invocam o setter. A validação por ação usa o alvo proposto e o teste cobre negação de alvo fora de escopo na segunda ação. Na verificação consolidada final desta etapa, `npm test` passou com 170 testes; `docs:map`, `docs:map:check`, `docs:check` e `git diff --check` passaram, com avisos LF/CRLF. Sem firmware, biblioteca real, mesa física ou chamadas pagas. Continuam pendentes operações de produção, revisão de segurança, concorrência e demais entregas da EAP.

Novo incremento em análise: fluxo de nível absoluto de envio e fader simulado com limites fornecidos por fixture, junto com teste de concessão SQLite. Um teste inicialmente esperou nenhuma leitura para unidade/faixa inválidas, mas a capacidade necessária só é conhecida após leitura autorizada; a expectativa foi corrigida para uma leitura e nenhuma escrita. Um getter de observação que lança passou a falhar como indisponível, sem efeito. A escala real, valor menos infinito, fader relativo e comportamento físico não foram estabelecidos. O adapter Soundcraft de mute foi revisado para revalidar conexão imediatamente antes de obter o controle e novamente antes do setter; não é mute de envio nem prova entrega.

Consolidação: `npm test` passou com 192 testes, incluindo integração de fader simulado com ACL SQLite, além dos cenários anteriores. `npm run docs:map`, `npm run docs:map:check`, `npm run docs:check` e `git diff --check` passaram; houve avisos LF/CRLF. Os componentes são experimentais e o fluxo de fader não está ligado ao preflight/LLM nem à mesa real.

Rodada incremental seguinte: teste de lote conecta preflight, fila, concessões SQLite temporárias e simuladores independentes de fader e mute. Os cenários incluem ordem, negação da segunda ação sem rollback, falha de resultado desconhecido e ausência de consentimento em fixture. Testes adicionais de fader verificam limites e revogação; uma revogação após a última checagem ainda pode ocorrer antes do efeito e continua bloqueando liberação real. Há dispatcher experimental de interface, com catálogo e autorizador injetados; sem HTTP, MCP, TUI ou ACL de produção. Não houve mesa, provedor ou dados externos. A implementação de todas as frentes permanece em andamento.

Verificação consolidada: `npm test` passou com 204 testes; `npm run docs:map`, `npm run docs:map:check`, `npm run docs:check` e `git diff --check` passaram, com avisos LF/CRLF. Testes são automatizados com fixtures e SQLite temporário; nenhuma validação física ou paga foi realizada.

Aceite de cada fatia: contrato, implementação e testes verificáveis; resultados de simulação não constituem validação física ou garantia de segurança. Casos com informação indispensável ausente permanecem bloqueados individualmente, sem impedir frentes independentes.

## Piloto integrado isolado de mute — 28/11/2026

Objetivo: experimentar um único fluxo de mute de envio com autorização injetada e mesa em memória de teste, sem API, persistência ou comunicação física. A fronteira e suas limitações são definidas antes do código no [executor](../especificacoes/aplicacao/executor-operacoes.md). É um experimento de integração, não implementação de ACL geral ou liberação de operações. Os dados e permissões são fictícios; nenhuma revisão de segurança ou capacidade real é alegada.

Critérios: validar alvo e booleano, negar por padrão, verificar autorização antes da leitura e antes do envio, recusar capacidade ausente, exigir revisão conhecida, usar comparação de revisão na simulação, tratar cancelamento, indisponibilidade e resultado desconhecido sem declarar efeito, e testar conflitos e falhas. Testar sucesso e ausência de alteração em caminhos recusados. A autorização e a mesa são duplos de teste: revalidação não é atômica com revogação ou efeito e não garante segurança real. Não alterar contratos estruturados v1 nem afirmar conformidade integral.

- [x] Registrar contrato restrito e hipóteses do teste antes de implementar.
- [x] Implementar o fluxo isolado e os duplos de teste, sem rota nem adapter real.
- [x] Executar testes e verificações, registrar limites e atualizar EAP e arquitetura.

Evidências: [fluxo experimental](../../src/aplicacao/operacoes/executar-mute-envio.js) e [oito testes](../../test/aplicacao/executar-mute-envio.test.js); `npm test` passou com 16 testes, `npm run docs:map`, `npm run docs:map:check`, `npm run docs:check` e `git diff --check` passaram. Avisos LF/CRLF não indicaram falha. A mesa e autorização são duplos locais e a revisão atômica é hipótese exclusiva do simulador; revogação após a última verificação, persistência, identidade, capacidades, segurança e comportamento físico não foram validados. EAP-04 a EAP-06 permanecem incompletas. A comparação de formatos do piloto anterior continua pendente.

## Piloto inicial de implementação — envio de canal — 28/11/2026

Objetivo: iniciar EAP-01 a EAP-03 com funções puras de intenção para nível e mute de uma contribuição identificada por mesa, canal e saída, sem exposição por interface nem envio a equipamento. Registrar contrato específico do piloto em [envio](../especificacoes/dominio/mesa/envio.md) antes do código; implementar com limites e unidade fornecidos explicitamente por capacidade simulada, sem definir escala universal, conversão ou silêncio. O suporte desconhecido é recusado. Isso não conclui o piloto integrado EAP-06 nem autoriza comando físico.

Critérios: testes de intenção válida, parâmetros e capacidades inválidos, suporte desconhecido, limites inclusivos fornecidos pela simulação, ausência de mutação dos dados de entrada e distinção entre intenção e estado observado. Executar `npm test`, `npm run docs:check`, `npm run docs:map:check` e `git diff --check`. Autorização real, banco, porta de mesa, concorrência, persistência, revisão, conversão e teste físico ficam para entregas subsequentes; as funções puras não têm acesso a esses recursos.

- [x] Especificar o contrato limitado antes de implementar e preservar pendências gerais.
- [x] Implementar e testar as intenções sem exposição ou ação externa.
- [x] Registrar resultados e limitações; manter EAP-01 a EAP-06 pendentes até seus critérios completos.

Resultado: [funções puras](../../src/dominio/mesa/envio.js) e [quatro testes](../../test/dominio/mesa/envio.test.js) usando capacidades fictícias. `npm test` passou com oito testes no total (quatro do piloto e quatro existentes do hook); `npm run docs:check`, `npm run docs:map` e `git diff --check` passaram, com avisos LF/CRLF no diff. Não há mesa simulada completa nem banco, ACL, interface, prova de pertencimento, revisão ou operação de controle implementados. A comparação de formatos, o contrato executável completo e o fluxo integrado de fader e mute continuam pendentes. Não houve teste físico nem chamada externa.

## EAP e precedências

A [EAP da reconstrução](eap-reconstrucao-ate-2026-11-30.md) reúne entregas, dependências, estados resumidos e a sequência visual. O plano mantém tarefas detalhadas, evidências e limitações; atualizar a EAP quando o estado de uma entrega mudar.

## Estado e pendências ativas da reconstrução

- A reconstrução foi iniciada com funções puras e um fluxo experimental de mute exercitado com duplos em memória; as entregas da EAP permanecem incompletas e não há fluxo liberado para controle real. Resultados do sistema anterior são evidência histórica, não progresso automático da reconstrução.
- Refinar contratos e decisões por operação antes de implementar, começando pelo piloto de fader e mute. Identificar comportamento, tipos, falhas, revisão, autorização, capacidades e testes aplicáveis; respeitar as decisões vigentes nas especificações.
- Avaliar no piloto uma fonte estruturada de rastreabilidade e o formato de contratos, incluindo geração ou conferência, antes de padronizar ou migrar os demais documentos. A skill e o hook para o fluxo de implementação são candidatos após o piloto; verificações compartilhadas pertencem ao CI.
- Reconciliar por variante descrições históricas de confirmação com a decisão vigente: executar pedidos entendidos e autorizados sem confirmação adicional; pedidos ambíguos não executam. Não presumir que todas as variantes já foram revisadas.
- Resolver nos contratos pertinentes escopo e administração da ACL, integridade e revisões, aplicação parcial em trocas de etapa, representação de referências vazias e recuperação de acesso. Consultar [suas pendências](suas-pendencias-ate-2026-11-30.md) quando houver decisão, participação ou acesso ao equipamento dependente do usuário.
- Validar capacidades e mapeamentos de cada adapter por variante. Planejar testes reais de mesa, captura e provedores separadamente; simulações e evidências antigas não comprovam o novo sistema.
- Iniciar o banco da reconstrução vazio conforme a arquitetura; não apagar nem migrar o banco anterior automaticamente. As definições de instalação, segredos, recuperação e eventual diagnóstico persistente ainda precisam de contratos.

## Histórico e manutenção

O [histórico do plano até 27/11/2026](./plano-execucao-ate-2026-11-27.md) preserva as rodadas e evidências anteriores, inclusive pesquisa documental recente e resultados do sistema anterior. Não deve ser lido como lista de tarefas ativa. As decisões vigentes e detalhes pertencem às [especificações](../especificacoes/) e à [arquitetura](../arquitetura.md); divergências devem ser resolvidas nelas antes da implementação.

Ao atualizar uma entrega, registrar nesta página o estado e as evidências verificáveis, atualizando a EAP e os documentos relacionados. Distinguir testes automatizados, simulados e reais. A reorganização de 28/11/2026 não implementou recursos nem alterou equipamentos ou bancos.
