---
nome: "Porta de controle e observação de mesa"
resumo: "Responsabilidades, dados, estados e garantias propostos para comunicação independente de fabricante."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["../../arquitetura.md", "capacidade-mesa.md", "adapters/soundcraft-ui.md", "../aplicacao/casos-uso-mesa.md", "../aplicacao/executor-operacoes.md", "../../../src/integracoes/projecao-observacoes-mesa.js", "../../../test/integracoes/projecao-observacoes-mesa.test.js"]
---
## Situação atual

- Estado: proposta incompleta, sem interface executável ou implementação comum comprovada.
- Integração: casos de uso chamam a porta por um adapter; autorização e confirmação permanecem no executor. A implementação atual e a biblioteca possuem interfaces diferentes.
- Validação: revisão documental e de declarações da biblioteca 7.0.3; sem teste da porta futura, mesa física ou comprovação de completude.

# Porta de controle e observação de mesa

## Projeção local tipada de observações recebidas

Esta fatia propõe uma projeção volátil em memória para callbacks já tipados pela fronteira confiável que os injeta. Ela não interpreta mensagens, protocolos, estado interno da biblioteca ou saída local de escrita. Os callbacks de teste são eventos simulados: sua aceitação pela projeção não prova origem física, entrega pela mesa ou efeito acústico.

Cada instância da projeção aceita `abrirGeracao(geracao)` com identificador string não vazio nunca usado antes durante toda a vida da instância, inclusive depois de desconexão. Repetição ou formato inválido é erro. Abrir uma geração nova desativa a anterior e converte observações dela em `desatualizado`, preservando seus valores como último valor conhecido; campos ainda não recebidos são `desconhecido`, sem valor. `desconectar(geracao)` só encerra a geração atual correspondente e converte suas observações em desatualizadas. Abrir, reconectar ou desconectar não inventa observações.

Somente as entradas explícitas `receberMute` e `receberFader` aceitam dados; são destinadas a callbacks confiáveis de entrada, sem parsing ou acesso à biblioteca pela projeção. Cada entrada exige geração ativa correspondente, alvo tipado com referências não vazias `mesa` e `canal`, e `recebidoEm` como instante Unix em milissegundos, número finito não negativo fornecido pelo chamador. Mute requer booleano. Fader requer número finito e unidade textual não vazia explícita; a projeção não converte nem presume dB, faixa ou escala. Entrada inválida ou de geração antiga/desconectada retorna `false` e não altera dados. Entrada aceita retorna `true` e atualiza somente o campo indicado.

Os campos consumidos devem ser propriedades próprias de dados; getters não são executados. A ordem dos callbacks aceitos é a ordem local de atualização, sem comprovar ordem de mudanças físicas nem rejeitar eventos pela diferença de horário. A origem de entrada deve ser garantida pela camada que injeta os eventos; esta projeção não a autentica.

`consultar(alvo, campo)` retorna cópia do registro para `mute` ou `fader`, ou `desconhecido` quando nunca houve valor para a chave mesa/canal/campo. Registros observados incluem valor, unidade somente para fader, geração e horário fornecido. Ao invalidar, a situação vira `desatualizado`; após iniciar nova geração, um valor anterior permanece desatualizado até que novo callback daquele campo seja aceito. Consultas e valores retornados são cópias e não permitem mutar o estado interno. A projeção não oferece escrita, revisão da mesa, sincronização, cursor, autorização nem declaração de completude.

Contrato estruturado: `modelo.projecao_observacoes_mesa`, estado proposto; as operações e restrições acima são a definição desta fatia, não assinatura pública estabilizada da porta geral.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.projecao_observacoes_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/porta-mesa.md",
  "campos": [
    {"nome": "geracao", "tipo": "identificador opaco local", "restricoes": "string nao vazia unica e nunca reutilizada na vida da instancia; somente uma geracao ativa"},
    {"nome": "alvo", "tipo": "referencia tipada mesa e canal", "restricoes": "mesa e canal sao strings nao vazias; compoem a chave com campo"},
    {"nome": "campo", "tipo": "texto", "restricoes": "obrigatorio; mute ou fader"},
    {"nome": "valor", "tipo": "booleano para mute ou numero finito para fader", "restricoes": "obrigatorio quando observado; fader exige unidade textual nao vazia explicita"},
    {"nome": "recebidoEm", "tipo": "numero finito", "restricoes": "instante Unix em milissegundos nao negativo fornecido pelo chamador; nao e horario fisico da mudanca"},
    {"nome": "situacao", "tipo": "texto", "restricoes": "desconhecido sem valor; observado para callback valido da geracao ativa; desatualizado depois de desconexao ou troca de geracao"}
  ],
  "operacoes": [
    {"nome": "abrirGeracao", "estado": "proposto_incompleto", "entrada": "geracao string nao vazia", "saida": "geracao ativa", "regras": "rejeitar identificador reutilizado; desativar geracao anterior e marcar seus valores observados como desatualizados"},
    {"nome": "receberMute", "estado": "proposto_incompleto", "entrada": "geracao, alvo mesa/canal, mute booleano, recebidoEm", "saida": "booleano de aceitacao", "regras": "somente evento confiavel ja tipado; aceitar apenas geracao ativa e dados validos; atualizar somente mute"},
    {"nome": "receberFader", "estado": "proposto_incompleto", "entrada": "geracao, alvo mesa/canal, valor numerico finito, unidade explicita, recebidoEm", "saida": "booleano de aceitacao", "regras": "somente evento confiavel ja tipado; aceitar apenas geracao ativa e dados validos; nao converter nem inferir faixa ou unidade"},
    {"nome": "desconectar", "estado": "proposto_incompleto", "entrada": "geracao", "saida": "booleano de encerramento", "regras": "somente geracao ativa correspondente e encerrada; valores observados tornam-se desatualizados"},
    {"nome": "consultar", "estado": "proposto_incompleto", "entrada": "alvo mesa/canal e campo", "saida": "copia de observacao ou desconhecido", "regras": "nao expor referencias mutaveis ao estado interno; nenhuma declaracao de completude"}
  ],
  "limitacoes": ["callbacks simulados nao provam origem fisica", "sem parsing de protocolo", "sem escrita ou sincronizacao", "sem revisao da mesa", "sem prova de completude"]
}
```

## Situação desta fatia

- Estado: contrato e implementação local restritos à projeção em memória; sem adapter de protocolo ou fonte física comprovada.
- Integração: eventos tipados são injetados pelo chamador; nenhuma chamada de escrita alimenta a projeção automaticamente.
- Validação: testes automatizados usam callbacks sintéticos; não validam parsing, origem física, equipamento ou completude.

## Simulador restrito de mute para desenvolvimento

O simulador em memória aceita entradas iniciais explícitas de envios identificados por `mesa`, `canal` e `saida`, com `mute` e capacidade `suportado` booleanos. A identidade é o trio exato; referências duplicadas ou incompletas são recusadas e nenhum envio é criado implicitamente. A operação `observar(alvo)` devolve somente capacidade e revisão local opaca; alvo ausente é erro. `aplicarMute({alvo, mute, revisao})` exige alvo existente, mute booleano e capacidade suportada; compara a revisão atual e retorna `conflito` se não corresponder. Em caso válido muda o mute, avança a revisão e retorna `aplicado_simulado`. `consultarParaTeste` expõe uma cópia do estado para verificação, sem representar leitura autorizada do sistema real.

Essa é uma implementação de teste limitada ao experimento de mute, não a porta geral, ACL ou adapter Soundcraft. A comparação e escrita são atômicas apenas por ocorrerem na mesma chamada síncrona de um único processo; isso não demonstra que a mesa física ofereça revisões ou compare e grave atomicamente. Não conecta à rede, não persiste, não representa múltiplas vias nem efeitos indiretos. A exposição do controle continua bloqueada até identidade, ACL, vínculo de alvos e semântica real serem definidos.

Implementação em [mesa-simulada.js](../../../src/integracoes/mesa-simulada.js); os [testes](../../../test/integracoes/mesa-simulada.test.js) verificam o fluxo experimental e a preservação de outros envios. Não equivale à especificação completa desta porta.

**Decisão posterior de operação:** a aplicação futura não solicita confirmação adicional do usuário antes de despachar comandos compreendidos, completos e autorizados. Referências abaixo à confirmação do usuário são históricas; validações, ACL, revisão aplicável e distinção entre envio e efeito observado permanecem. Isso não altera o código atual nem autoriza testes físicos.

O contrato comum descreve operações de controle e observação com semântica de áudio compartilhável; não contém chaves `SETD`, classes da biblioteca, nomes comerciais ou suposições de recursos universais. O adapter traduz somente variantes para as quais possua capacidade e mapeamento conhecidos. Esta especificação define comportamento proposto; nomes finais, tipos executáveis, serialização, expiração, organização dos módulos e catálogos continuam pendentes.

## Contrato estruturado

O contrato abaixo usa a convenção documental do projeto e identifica dados e operações da fronteira, não uma tabela nem um novo domínio persistente. Os tipos são propostos e precisam de formalização executável; seus nomes não são automaticamente rotas ou comandos. As regras posteriores complementam as restrições e prevalecem sobre interpretações inferidas de exemplos.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.porta_controle_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/porta-mesa.md",
  "campos": [
    {"nome": "mesa", "tipo": "referencia a modelo.equipamento_mesa", "restricoes": "obrigatoria; identifica instancia do equipamento; nao e endpoint, modelo ou indice de protocolo"},
    {"nome": "geracao", "tipo": "identificador opaco local", "restricoes": "obrigatorio depois de abrir transporte; muda a cada nova conexao; nao e versao global"},
    {"nome": "configuracaoConexao", "tipo": "referencia opaca a configuracao do adapter", "restricoes": "obrigatoria para abrir quando o adapter exigir configuracao; resolvida em fronteira confiavel; nao expoe endereco ou segredo por padrao; formato e armazenamento pendentes"},
    {"nome": "estadoConexao", "tipo": "estrutura proposta de estado local", "restricoes": "nao comprova identidade fisica, sincronizacao ou autorizacao", "campos": [
      {"nome": "mesa", "tipo": "referencia a modelo.equipamento_mesa", "restricoes": "obrigatoria quando autorizada para consulta"},
      {"nome": "situacao", "tipo": "texto", "restricoes": "obrigatorio; desconectada, conectando, conectada, reconectando, encerrada ou falha"},
      {"nome": "geracao", "tipo": "identificador opaco local", "restricoes": "presente quando ha geracao estabelecida; nao e versao da mesa"},
      {"nome": "motivo", "tipo": "categoria sanitizada", "restricoes": "opcional quando conhecido e autorizado; sem credenciais nem mensagem bruta; catalogo pendente"}
    ]},
    {"nome": "sincronizacao", "tipo": "estrutura proposta por escopo", "restricoes": "independente de estadoConexao; nao afirmar completude sem evidencia para o escopo", "campos": [
      {"nome": "selecao", "tipo": "conjunto autorizado de alvos e campos", "restricoes": "obrigatoria; nao revelar campos proibidos"},
      {"nome": "situacao", "tipo": "texto", "restricoes": "obrigatoria; nao_iniciada, em_andamento, parcial, completa ou desconhecida"},
      {"nome": "geracao", "tipo": "identificador opaco local", "restricoes": "presente quando associada a conexao estabelecida; trocar geracao invalida atualidade anterior"}
    ]},
    {"nome": "cursorObservacao", "tipo": "identificador opaco local", "restricoes": "proposto para ponto de corte de retrato e assinatura; vinculado a geracao, selecao e processo; nao e cursor da mesa nem autoriza acesso"},
    {"nome": "alvo", "tipo": "referencia tipada de recurso", "restricoes": "obrigatorio quando a operacao exige; qualificado pela mesa; pares validam pertencimento de ambos"},
    {"nome": "alvoInicial", "tipo": "uniao proposta de canal ou contribuicao de saida", "restricoes": "aplicavel somente as primeiras variantes de nivel e mute; nao e catalogo completo de alvos", "campos": [
      {"nome": "tipo", "tipo": "texto", "restricoes": "obrigatorio; canal ou contribuicao_saida"},
      {"nome": "canal", "tipo": "referencia a modelo.canal", "restricoes": "obrigatoria em ambos os tipos; canal deve pertencer a mesa"},
      {"nome": "saida", "tipo": "referencia a modelo.saida_digital", "restricoes": "obrigatoria para contribuicao_saida; ausente para canal; deve pertencer a mesa"},
      {"nome": "caminho", "tipo": "identificador tipado de via", "restricoes": "exigido quando houver mais de um caminho para o par; se necessario e desconhecido, pedir esclarecimento ou recusar; formato pendente"}
    ]},
    {"nome": "observacao", "tipo": "uniao de desconhecido, observado ou desatualizado", "restricoes": "por campo e alvo; observado tem valor tipado, origem conhecida, horario local, geracao e revisao; desconhecido nao inventa valor", "campos": [
      {"nome": "alvo", "tipo": "referencia tipada de recurso", "restricoes": "obrigatorio; pertence a mesa e selecao autorizada; coincide com alvo do evento quando presente"},
      {"nome": "campo", "tipo": "identificador tipado", "restricoes": "obrigatorio; pertence ao alvo e selecao autorizada"},
      {"nome": "situacao", "tipo": "texto", "restricoes": "obrigatorio; desconhecido, observado ou desatualizado"},
      {"nome": "valor", "tipo": "valor tipado da variante", "restricoes": "obrigatorio se observado; ausente se desconhecido; opcional como ultimo valor se desatualizado"},
      {"nome": "unidade", "tipo": "identificador tipado", "restricoes": "obrigatorio quando a variante com valor exigir unidade; nao inferir unidade desconhecida"},
      {"nome": "origem", "tipo": "identificador de origem verificada", "restricoes": "obrigatorio quando observado; mensagem enviada nao e observacao"},
      {"nome": "recebidoEm", "tipo": "instante local", "restricoes": "obrigatorio quando observado; nao equivale ao instante fisico da alteracao"},
      {"nome": "geracao", "tipo": "identificador opaco local", "restricoes": "obrigatorio quando observado; no dado desatualizado identifica a ultima origem conhecida"},
      {"nome": "revisao", "tipo": "identificador local", "restricoes": "obrigatorio quando observado; no dado desatualizado identifica a ultima revisao conhecida; escopo e formato pendentes"}
    ]},
    {"nome": "retratoObservacao", "tipo": "estrutura imutavel de observacao", "restricoes": "proposta para o escopo autorizado; nao comprova snapshot atomico da mesa", "campos": [
      {"nome": "mesa", "tipo": "referencia a modelo.equipamento_mesa", "restricoes": "obrigatoria; identifica a instancia consultada"},
      {"nome": "selecao", "tipo": "conjunto de alvos e campos tipados", "restricoes": "obrigatoria; contem somente escopo integralmente autorizado"},
      {"nome": "criterioAtualidade", "tipo": "criterio tipado", "restricoes": "obrigatorio; define a avaliacao para o escopo consultado; representacao e limites pendentes"},
      {"nome": "geracao", "tipo": "identificador opaco local", "restricoes": "obrigatorio quando ha geracao de conexao; ausente se nenhuma foi estabelecida"},
      {"nome": "observacoes", "tipo": "lista de observacoes por alvo e campo", "restricoes": "obrigatoria; cada campo selecionado tem situacao conhecida, inclusive desconhecido; nao fabricar valor"},
      {"nome": "completude", "tipo": "texto", "restricoes": "obrigatoria; completa, parcial ou desconhecida conforme escopo e evidencia descritos no texto"},
      {"nome": "cursorObservacao", "tipo": "identificador opaco local", "restricoes": "presente somente quando continuidade com assinatura da mesma geracao e selecao for estabelecida"}
    ]},
    {"nome": "eventoObservacao", "tipo": "uniao discriminada de alteracao, lacuna ou encerramento", "restricoes": "proposta para assinatura autorizada; nao e comando nem confirmacao de efeito", "campos": [
      {"nome": "tipo", "tipo": "texto", "restricoes": "obrigatorio; alteracao, lacuna ou encerramento"},
      {"nome": "mesa", "tipo": "referencia a modelo.equipamento_mesa", "restricoes": "obrigatoria enquanto a identidade da mesa puder ser divulgada ao assinante"},
      {"nome": "geracao", "tipo": "identificador opaco local", "restricoes": "obrigatorio quando o evento pertence a geracao estabelecida; ausente se desconhecida"},
      {"nome": "cursorObservacao", "tipo": "identificador opaco local", "restricoes": "obrigatorio em alteracao entregue em sequencia local; nao representa ordem da mesa"},
      {"nome": "alvo", "tipo": "referencia tipada de recurso", "restricoes": "obrigatorio em alteracao; somente alvo autorizado"},
      {"nome": "observacao", "tipo": "observacao de campo", "restricoes": "obrigatoria em alteracao; origem recebida distinta de envio local"},
      {"nome": "escopoAfetado", "tipo": "selecao autorizada de alvos e campos", "restricoes": "informar em lacuna quando conhecido e autorizado; nunca revelar escopo revogado"},
      {"nome": "motivo", "tipo": "categoria sanitizada", "restricoes": "informar em lacuna ou encerramento quando conhecido e autorizado; catalogo e formato pendentes"}
    ]},
    {"nome": "capacidade", "tipo": "avaliacao proposta em modelo.capacidade_mesa", "restricoes": "recurso identifica conceito e alvo; operacao identifica variante e leitura ou escrita; suporte da mesa e do adapter distintos; evidencias e limites quando conhecidos"},
    {"nome": "nivelAbsoluto", "tipo": "uniao discriminada de posicao, decibeis ou silencio", "restricoes": "proposta de valor para variantes de fader; usar apenas unidade com capacidade e conversao comprovadas", "campos": [
      {"nome": "tipo", "tipo": "texto", "restricoes": "obrigatorio; valores propostos posicao, decibeis ou silencio"},
      {"nome": "valor", "tipo": "numero finito", "restricoes": "obrigatorio para posicao ou decibeis; ausente para silencio; strings, NaN e infinito sao invalidos"}
    ]},
    {"nome": "estadoMute", "tipo": "booleano", "restricoes": "obrigatorio nas variantes propostas de escrita de mute; true solicita mute e false solicita desmute; nao e toggle nem prova de efeito"},
    {"nome": "solicitacao", "tipo": "uniao fechada de variantes tipadas", "restricoes": "escrita contem identidade local de solicitacao, alvo e parametros conhecidos; sem caminho de protocolo arbitrario", "campos": [
      {"nome": "solicitacaoId", "tipo": "identificador opaco local", "restricoes": "obrigatorio; correlaciona pedido, sem ser garantia de idempotencia fisica"},
      {"nome": "mesa", "tipo": "referencia a modelo.equipamento_mesa", "restricoes": "obrigatoria; instancia da qual os alvos fazem parte"},
      {"nome": "alvo", "tipo": "referencia tipada de recurso ou par canal e destino", "restricoes": "obrigatorio na solicitacao individual; membros de alvo composto pertencem a mesa identificada"},
      {"nome": "variante", "tipo": "identificador de operacao tipada", "restricoes": "obrigatorio; precisa constar no catalogo autorizado; versao e formato pendentes"},
      {"nome": "parametros", "tipo": "estrutura especifica da variante", "restricoes": "obrigatorio conforme contrato da variante; sem propriedades ou comandos arbitrarios", "campos": [
        {"nome": "nivel", "tipo": "nivelAbsoluto", "restricoes": "obrigatorio somente nas primeiras variantes de definir nivel; ausente nas de mute; unidade e capacidade verificadas"},
        {"nome": "mute", "tipo": "booleano", "restricoes": "obrigatorio somente nas primeiras variantes de definir mute; ausente nas de nivel; nao aceita conversao implicita"}
      ]},
      {"nome": "revisaoEsperada", "tipo": "identificador local", "restricoes": "obrigatorio quando a variante exigir concorrencia baseada em observacao; nao representa revisao atomica da mesa"}
    ]},
    {"nome": "resultado", "tipo": "estrutura tipada de resultado de solicitacao", "restricoes": "distingue recusa ou falha anterior a emissao, envio e resultado desconhecido; agregado multi-alvo e resultados individuais sao distintos; observacao posterior e separada", "campos": [
      {"nome": "solicitacaoId", "tipo": "identificador opaco local", "restricoes": "obrigatorio; correlaciona com solicitacao correspondente"},
      {"nome": "mesa", "tipo": "referencia a modelo.equipamento_mesa", "restricoes": "obrigatoria; corresponde a solicitacao autorizada"},
      {"nome": "alvo", "tipo": "referencia tipada de recurso ou par canal e destino", "restricoes": "obrigatorio no resultado individual; nao inventar alvo afetado nao observado"},
      {"nome": "tentativaId", "tipo": "identificador opaco local", "restricoes": "obrigatorio em resultado individual enviado ou desconhecido; nova tentativa exige nova decisao, nao repeticao automatica"},
      {"nome": "situacao", "tipo": "texto", "restricoes": "obrigatorio; valores individuais nao_tentado, recusado_antes_emissao, falha_antes_emissao, enviado ou resultado_desconhecido; agregado multi-alvo pode ser parcial"},
      {"nome": "motivo", "tipo": "erro tipado sanitizado", "restricoes": "obrigatorio em recusa ou falha quando conhecido; opcional em resultado desconhecido quando a causa for conhecida; nao incluir credenciais ou protocolo bruto", "campos": [
        {"nome": "categoria", "tipo": "texto", "restricoes": "obrigatoria quando motivo presente; valores propostos descritos na tabela de categorias"},
        {"nome": "fase", "tipo": "texto", "restricoes": "obrigatoria quando motivo presente; valores propostos antes_emissao, apos_inicio ou desconhecida; fase desconhecida nao comprova ausencia de envio"},
        {"nome": "campo", "tipo": "identificador tipado", "restricoes": "opcional; informar apenas se pertinente e autorizado"},
        {"nome": "detalheSeguro", "tipo": "texto sanitizado", "restricoes": "opcional; nao incluir segredo, dado pessoal desnecessario ou mensagem bruta"}
      ]},
      {"nome": "resultadosPorAlvo", "tipo": "lista de resultados individuais tipados", "restricoes": "obrigatoria para operacao multi-alvo; cada item identifica alvo, situacao e tentativa quando aplicavel; pode conter resultados mistos; sem garantia de atomicidade ou rollback"}
    ]},
    {"nome": "cancelamento", "tipo": "sinal local e prazo opcional", "restricoes": "cancelamento antes do inicio impede envio; depois do inicio o efeito pode ser desconhecido; nao e estado persistente da mesa"}
  ],
  "referencias_entidades": ["modelo.equipamento_mesa", "modelo.capacidade_mesa", "modelo.canal", "modelo.saida_digital"],
  "operacoes": [
    {"nome": "abrirConexao", "estado": "proposto_incompleto", "entrada": "mesa, referencia de configuracao aprovada quando necessaria, prazo e cancelamento", "saida": "estadoConexao ou erro; geracao quando aberta", "regras": "transporte aberto nao comprova sincronizacao completa; nao expor segredos"},
    {"nome": "acompanharConexao", "estado": "proposto_incompleto", "entrada": "mesa e cancelamento", "saida": "fluxo de estadoConexao e encerramento", "regras": "eventos de geracao antiga nao atualizam o estado atual; revalidar autorizacao na fronteira"},
    {"nome": "observarEstado", "estado": "proposto_incompleto", "entrada": "mesa, selecao de campos autorizada e criterio de atualidade", "saida": "retrato imutavel com observacoes e completude por escopo", "regras": "distinguir desconhecido e desatualizado; nao promover mensagens enviadas a observacao"},
    {"nome": "acompanharAlteracoes", "estado": "proposto_incompleto", "entrada": "mesa, selecao autorizada e cancelamento", "saida": "fluxo de eventos e encerramento", "regras": "identificar geracao e lacunas; nao omitir perda de eventos"},
    {"nome": "consultarCapacidade", "estado": "proposto_incompleto", "entrada": "mesa, alvo, variante e operacao de leitura ou escrita", "saida": "suporte separado da mesa e do adapter e restricoes conhecidas", "regras": "desconhecido nao autoriza escrita; manter origem e versoes conhecidas"},
    {"nome": "enviarOperacao", "estado": "proposto_incompleto", "entrada": "solicitacao tipada validada, contexto de concorrencia e cancelamento", "saida": "resultado por alvo e tentativa local", "regras": "executor autoriza antes da porta; nao reenviar efeito desconhecido nem interpretar texto como comando"},
    {"nome": "encerrarConexao", "estado": "proposto_incompleto", "entrada": "mesa e ciclo da conexao", "saida": "resultado de encerramento", "regras": "idempotente no processo; cancela tentativas futuras e libera recursos; nao desfaz comando emitido"},
    {"nome": "observarContribuicaoPrincipal", "estado": "proposto_incompleto", "entrada": "mesa, canal, campos nivel ou mute e criterio de atualidade", "saida": "observacoes por campo com identificacao e completude", "regras": "somente dados autorizados; nivel da contribuicao nao e fader geral; estado ausente e desconhecido"},
    {"nome": "observarContribuicaoSaida", "estado": "proposto_incompleto", "entrada": "mesa, canal, destino, campos nivel ou mute e criterio de atualidade", "saida": "observacoes por campo para o par canal e destino", "regras": "exige existencia e capacidade de leitura do par; nao presume envio independente em toda saida"},
    {"nome": "definirNivelPrincipal", "estado": "proposto_incompleto", "entrada": "mesa, canal e nivelAbsoluto; revisao e cancelamento quando exigidos", "saida": "resultado da solicitacao por alvo", "regras": "validar unidade, faixa, vinculo, capacidade e autorizacao; nao e controle geral da saida; observacao posterior separada"},
    {"nome": "definirNivelEnvio", "estado": "proposto_incompleto", "entrada": "mesa, canal, destino e nivelAbsoluto; revisao e cancelamento quando exigidos", "saida": "resultado da solicitacao por alvo", "regras": "validar identidade e capacidade do par, unidade, faixa e vinculo; nao criar envio por efeito implicito; observacao posterior separada"},
    {"nome": "definirMuteCanal", "estado": "proposto_incompleto", "entrada": "mesa, canal e estadoMute; revisao e cancelamento quando exigidos", "saida": "resultado da solicitacao por alvo", "regras": "validar identidade, escopo, vinculo, capacidade e autorizacao; mute do canal nao equivale a mute de envio ou grupo"},
    {"nome": "definirMuteEnvio", "estado": "proposto_incompleto", "entrada": "mesa, canal, destino e estadoMute; revisao e cancelamento quando exigidos", "saida": "resultado da solicitacao por alvo", "regras": "validar identidade e capacidade do par, vinculo e heranca conhecida; nao inferir que desmutar envio remove mute do canal ou de grupo"}
  ],
  "limitacoes": "Modelo documental nao executavel; tipos, serializacao, assinatura, politica de prazo, codigos detalhados de erro, ordenacao e contrato por variante ainda incompletos. Nao comprova implementacao ou comportamento fisico."
}
```

## Responsabilidades e contratos de operação

| Operação proposta | Entradas mínimas | Resultado / regra |
| --- | --- | --- |
| Abrir conexão | Referência da mesa, parâmetros de conexão aprovados e cancelamento. | Resultado de abertura ou erro tipado; conexão aberta não significa estado completo. Credenciais vêm de fonte segura fora do contexto LLM. |
| Acompanhar conexão | Referência e ciclo de vida da assinatura. | Estados de abertura, conectada, reconexão, desconectada e erro; ordenação e encerramento explícitos. |
| Consultar observações | Mesa, seleção tipada de recursos, campos e critério de atualidade. | Retrato imutável com valores observados ou desconhecidos, metadados e completude por escopo; nunca preencher ausências por padrão. O executor autoriza a consulta antes do despacho. |
| Acompanhar mudanças | Mesa e seleção autorizada, com cancelamento. | Atualizações tipadas com origem e geração; fim da assinatura não altera o equipamento. Definir contrato de perda, ordem e recuperação antes da implementação. |
| Consultar capacidade | Mesa, operação e alvo, incluindo versão conhecida. | Suporte da mesa e do adapter separados: suportado, não suportado ou desconhecido; limites e fonte conhecidos. Desconhecido não libera efeito. |
| Enviar operação | Variante tipada conhecida, mesa, alvo, parâmetros validados, contexto de controle de concorrência e cancelamento. | Distinguir recusa antes do envio, tentativa enviada e resultado desconhecido; observação posterior é evento separado. Não recebe instrução de shell nem caminho genérico. Cada variante exige contrato próprio. |
| Encerrar conexão | Mesa e ciclo de conexão. | Cancela assinaturas e tentativas futuras, libera recursos e informa estado final; não desfaz comandos já enviados. |

## Representação e consistência propostas

Cada valor precisa identificar mesa, recurso, alvo e campo tipados; valor e unidade quando conhecidos; origem efetiva; hora local de recepção; geração de conexão; revisão local; e situação `desconhecido`, `observado` ou `desatualizado`. Uma fonte recebida não prova efeito acústico. Os nomes e representação exatos ainda não constituem schema executável; sequência, relógio do dispositivo, completude e confirmação dependem das capacidades realmente disponíveis. Retornar cópia ou visão imutável; não compartilhar objeto mutável da biblioteca com consumidores.

Ao abrir, iniciar uma geração nova, valores necessários como desconhecidos e sincronização em andamento. Marcar como observado somente o dado efetivamente recebido e interpretado; abertura do socket não comprova snapshot completo. Ao perder a conexão, invalidar a atualidade dos dados afetados. Após reconexão, não combinar dados antigos e novos como se fossem igualmente atuais; publicar separadamente completude conhecida e lacunas. Eventos de geração antiga ou após cancelamento não alteram a visão atual. O mecanismo e os critérios de fim de sincronização são específicos e permanecem pendentes.

Uma revisão local ajuda a detectar mudanças recebidas pelo processo, mas **não é revisão transacional da mesa**: outro cliente pode alterar um parâmetro entre leitura e envio sem que o sistema veja. Serialização local por alvo e revalidação reduzem conflitos locais; não garantem atomicidade com clientes externos. Se uma operação exigir garantia que o protocolo não ofereça, bloquear a execução ou apresentar resultado e risco segundo a política explicitamente definida para o caso de uso. Não prometer controle otimista compare-and-swap no equipamento.

Antes do envio, o executor e o caso de uso verificam identidade, ACL, confirmação, capacidade, alvo, parâmetros e observações necessárias. O adapter verifica integridade e suporte do mapeamento, mas não decide autorização. Uma solicitação cancelada antes de emitir não deve ser enviada; se cancelada ou desconectada após emissão, o efeito pode ser desconhecido. Timeout e perda de conexão não justificam repetir automaticamente. Comparar uma observação posterior ao valor solicitado pode aumentar a confiança no estado, mas não estabelece autoria ou causalidade sem confirmação suportada.

### Sequência proposta de uma alteração

1. A interface entrega ao executor uma intenção tipada. O executor identifica o ator por fonte confiável, resolve a operação cadastrada e verifica permissão para a operação, instância e campos. Texto ou identificador fornecido pela LLM não prova identidade ou permissão.
2. O caso de uso resolve mesa e alvo por referências locais verificáveis; consulta a capacidade e o estado necessários, verifica unidade, limites, vínculo e efeitos conhecidos e aplica as regras do domínio. Uma referência ambígua ou um dado indispensável ausente impede preparar uma alteração executável.
3. Quando a política exigir confirmação, a aplicação apresenta operação, alvo e efeito conhecido e aguarda uma confirmação vinculada à proposta. A representação, validade e expiração dessa confirmação permanecem pendentes; aceitar uma proposta de LLM não é confirmação da pessoa.
4. Imediatamente antes da emissão, revalidar autorização, confirmação, capacidade, alvo, vínculo e revisão local exigidos. Serializar dentro do processo a decisão entre cancelamento e início do envio. Essas verificações reduzem corridas locais, mas não criam uma transação na mesa nem impedem alteração externa não recebida.
5. Chamar a porta com variante e parâmetros validados. O adapter confere mapeamento e estado técnico e invoca o fork; ele não concede acesso nem substitui regras do caso de uso. Se não houver mapeamento confiável, interromper antes de emitir.
6. Devolver o resultado da tentativa conforme a evidência disponível e registrar observações posteriores separadamente. Falha depois do início ou início incerto produz efeito desconhecido quando não houver confirmação suficiente; não refazer automaticamente. Resultados de vários alvos permanecem individuais, sem prometer rollback.

Esta sequência é requisito proposto, não comprova a cobertura dos caminhos atuais de CLI ou serviço. Cada variante precisa especificar quais campos, leituras, confirmação e efeitos indiretos são obrigatórios. Testar revogação durante espera de confirmação, alteração local de revisão, cancelamento concorrente e perda após emissão, inclusive para os caminhos de entrada que expõem a operação.

## Ciclo de vida, resultados e falhas

A implementação deve expor fases distinguíveis: `desconectada`, `conectando`, `conectada` e `reconectando`, além de encerramento e falha. `conectada` descreve transporte aberto, não completude. A sincronização é um estado independente por escopo: não iniciada, em andamento, parcial, completa quando comprovada ou desconhecida; nenhuma atualização isolada a torna completa. Os nomes exatos dos tipos ainda não são API pública. A primeira abertura bem-sucedida e cada nova conexão de transporte iniciam geração própria; eventos tardios de gerações anteriores são descartados. `encerrar` cancela futuras tentativas, libera assinaturas e é idempotente no processo; sua conclusão não certifica a situação física dos comandos anteriores.

| Condição | Resposta proposta da fronteira | Efeito e tratamento |
| --- | --- | --- |
| Parâmetro, unidade, referência ou combinação inválida | Erro de entrada com campo e motivo autorizados. | Sem envio; não corrigir valores por arredondamento ou saturação silenciosa. |
| Operação não suportada ou suporte desconhecido | Distinguir não suportada de suporte desconhecido. | Sem envio; a fonte e a versão da capacidade devem ser preservadas quando disponíveis. |
| Conexão ausente ou estado exigido indisponível | Indisponível, com estado/conexão sem expor segredo. | Sem envio; leitura parcial pode ser retornada apenas quando o contrato da consulta permitir. |
| Revisão local ou vínculo observado mudou | Conflito local. | Sem envio da proposta desatualizada; não afirmar que essa verificação impede conflitos externos invisíveis. |
| Cancelamento ou prazo antes da emissão | Cancelada ou prazo excedido antes do envio. | Não emitir depois do retorno; verificar também itens em fila e callbacks tardios. |
| Envio iniciado, ou início impossível de determinar, com falha, prazo, cancelamento ou desconexão antes de comprovar o resultado | Resultado desconhecido; guardar somente detalhes autorizados da tentativa. | Não afirmar que falhou na mesa nem que foi aplicada; não reenviar automaticamente. |
| Transporte aceitou escrita mas não há confirmação de dispositivo | Enviada, com momento e destino conhecidos. | Não promover para aplicada; observação posterior independente é registrada separadamente. |
| Resposta desconhecida ou malformada | Erro de protocolo ou mensagem ignorada com diagnóstico sanitizado, conforme impacto. | Não fabricar campo nem derrubar observações válidas; interromper se a integridade do estado não puder ser garantida. |

Os valores propostos para a situação individual de escrita são `nao_tentado`, `recusado_antes_emissao`, `falha_antes_emissao`, `enviado` e `resultado_desconhecido`. `nao_tentado` indica que a sequência parou antes de iniciar uma tentativa para aquele alvo, por exemplo após cancelamento ou falha anterior; não afirma que o equipamento permaneceu inalterado por outros comandos ou vínculos. Não atribuir identificador de tentativa a uma emissão que não ocorreu; se não for possível determinar se a emissão começou, usar `resultado_desconhecido`. Em um agregado com resultados individuais diferentes, usar `parcial` sem esconder qualquer resultado desconhecido; se todos tiverem a mesma situação, o agregado pode refleti-la. A representação executável do agregado permanece pendente. Os códigos detalhados de erro, o envelope serializado, a distinção entre transporte aceitou e mensagem efetivamente escrita e as políticas de expiração e reabertura continuam pendentes. O executor pode devolver negação ou solicitação de confirmação antes de chamar a porta; o adapter não deve converter erro de conexão em negação de ACL. Em operação com múltiplos alvos, registrar resultado por alvo; não prometer transação, compensação ou rollback entre mesa e banco.

Categorias propostas para o `motivo`; o significado desses valores pertence a este contrato documental proposto, ainda não executável. Códigos de detalhe e serialização precisam ser versionados antes da implementação:

| Categoria | Exemplo e tratamento |
| --- | --- |
| `entrada_invalida` | Tipo, referência, unidade, faixa ou combinação não aceita; se detectada antes do envio, recusar sem emitir. |
| `capacidade_nao_suportada` | Evidência aplicável estabelece que a variante ou alvo não é suportado; não emitir. |
| `capacidade_desconhecida` | Suporte ou limite necessário não está estabelecido; não emitir. |
| `estado_insuficiente` | Dado necessário ausente ou desatualizado; não calcular nem emitir usando uma base inventada. |
| `conflito_local` | Revisão observada ou vínculo mudou; não emitir a proposta preparada anteriormente. |
| `conexao` | Conexão indisponível ou falha de transporte; conservar distinção entre falha antes e depois da emissão. |
| `protocolo` | Mensagem inválida ou incompatível que afeta a integridade da leitura; não concluir efeito de escrita anterior a partir dela. |
| `cancelamento` | Antes da emissão, impedir efeito; depois de iniciada, se não houver confirmação suficiente, efeito desconhecido. |
| `prazo_excedido` | Distinguir prazo anterior da emissão de prazo após início ou com fase desconhecida. |
| `falha_interna` | Erro de tradução ou componente sem classificação anterior; não esconder nem transformar em sucesso ou negação de acesso. |

As categorias descrevem causas, não são estados de aplicação física. A mesma falha de transporte tem consequência diferente conforme a fase; após início de emissão, o resultado pode ser desconhecido ainda que a causa seja conhecida. Identidade, ACL negada e confirmação recusada são resultados do executor, anteriores à porta, não categorias de autenticação do dispositivo. Autenticação da própria mesa, quando existir e for comprovada, exige causa própria distinta de ACL; seu mecanismo e contrato ainda não foram determinados. Não decidir reenvio automático com base apenas na categoria.

Falha de tradução comprovadamente anterior a qualquer emissão é falha antes do envio. Se não for possível provar que a emissão não começou, o efeito é desconhecido; não classificar como seguramente não enviado. Falhas de abertura de conexão, leitura ou interpretação de uma mensagem recebida são retornadas no canal da operação ou assinatura correspondente, não devem ser artificialmente convertidas em resultado de escrita. Uma mensagem inválida recebida tampouco prova falha de uma escrita anterior.

## Dados compartilhados propostos

Esta tabela é um contrato de projeto para os componentes da porta, não uma entidade persistente, um JSON Schema ou uma assinatura implementada. A estrutura executável e seus identificadores finais ainda precisam seguir as regras do projeto. Nenhuma propriedade deve ser fornecida pela LLM como evidência confiável de identidade, permissão ou estado da mesa.

| Dado | Tipo e obrigatoriedade pretendidos | Regra |
| --- | --- | --- |
| Referência de mesa | Identificador opaco e inequívoco, obrigatório em cada operação. | Resolvido pela aplicação; IP e índices da biblioteca não são identidade de domínio. Configuração de transporte e credenciais não integram a referência pública. |
| Referência de alvo | União tipada de referências resolvidas, obrigatória conforme a variante. | Canal, saída e par canal/destino são escopos distintos; formato e tipos de cada recurso são definidos no respectivo contrato. Ambiguidade não gera identificador novo. |
| Seleção de observação | Conjunto não vazio de campos tipados por recurso; critérios de atualidade explícitos. | O executor filtra a seleção solicitada e envia à porta apenas campos e alvos autorizados; a decisão sobre operação e instância permanece separada. Revalidar antes de divulgar eventos após mudança de acesso. O tratamento de seleção autorizada vazia e da indicação de omissões ainda precisa de contrato. |
| Geração da conexão | Identificador opaco local do ciclo, obrigatório após abertura. | Uma geração nova invalida a atualidade anterior; não é número de série da mesa nem versão global. |
| Revisão de observação | Identificador local comparável para o escopo documentado, presente somente para dado efetivamente observado. | Atualização recebida relevante deve produzir nova revisão; não é revisão do dispositivo nem evita corrida com outro cliente. Granularidade por campo ou conjunto ainda precisa ser definida. |
| Observação de campo | União `desconhecido`, `observado` ou `desatualizado`, com referência de campo e alvo. | `desconhecido` não contém valor; `observado` contém valor tipado, unidade quando pertinente, origem conhecida, horário local de recepção, geração e revisão. `desatualizado` pode apresentar último valor com os metadados de sua origem, sem se tornar atual. |
| Capacidade | Mesa, variante e alvo; suporte da mesa e do adapter com estado `suportado`, `nao_suportado` ou `desconhecido`. | Leitura e escrita são capacidades separadas. Versão de firmware/adapter, restrições e evidência são incluídas quando conhecidas; ausência de limite nunca significa capacidade ilimitada. |
| Solicitação de escrita | União fechada por variante com mesa, alvo, parâmetros tipados e contexto local de concorrência exigido. | A porta não aceita nome arbitrário de campo nem mensagem bruta. Operação relativa é resolvida como caso de uso a partir de leitura utilizável; o adapter recebe a variante absoluta quando esse fluxo for adotado. |
| Resultado de escrita | União de não tentado, recusa antes do envio, envio, falha antes do envio ou resultado desconhecido após início; resultado por alvo se houver múltiplos. | A observação posterior é separada. Não tentado não prova ausência de efeito indireto; erro ou cancelamento após emissão não devem ser representados como certeza de que nada mudou. Códigos e serialização ainda estão pendentes. |
| Cancelamento e prazo | Sinal do chamador e prazo quando o contrato do processo permitir; não são dados persistentes da mesa. | Resposta tardia não pode criar nova ação. Até a emissão, cancelar impede envio; depois, relatar estado conhecido ou desconhecido sem prometer desfazer a ação. |

A aplicação deve omitir da consulta ou assinatura os campos sem concessão, por decisão do usuário; isso não concede a operação ou o alvo quando não autorizados. O executor forma a seleção autorizada antes de chamar a porta; o adapter não decide ACL. A representação de omissões, seleção autorizada vazia e filtros sobre campos restritos ainda requer contrato sem vazamento. Uma seleção previamente autorizada não é autorização permanente: se o ator atribuído, permissão ou contexto mudar, interromper ou revalidar antes de divulgar novos eventos, inclusive já enfileirados. Para voz usa-se a atribuição persistida sem autenticar o falante; para outras interfaces a identidade permanece a definir. Testar autorização parcial, vínculo ausente, revogação durante assinatura e eventos já enfileirados.

O executor associa cada assinatura exposta à identidade e ao contexto confiáveis com que foi autorizada e conserva o controle de seu ciclo de vida. Antes de entregar eventos, ele revalida ou interrompe a assinatura conforme a política de acesso; a porta recebe a seleção autorizada e o sinal de cancelamento, sem decidir a identidade ou interpretar dados do cliente como autorização. O mecanismo concreto dessa associação e da notificação de revogação ainda precisa ser definido e testado. Consultas puras não exigem `revisaoEsperada` de escrita.

### Retrato e acompanhamento de alterações

Uma consulta de retrato deve devolver os valores conhecidos com geração e revisões, os campos desconhecidos e uma indicação de completude para o escopo pedido. Uma assinatura deve informar o próprio encerramento e jamais inventar continuidade depois de perda de eventos. Para evitar a janela entre retrato e assinatura, o contrato implementável precisa estabelecer um ponto local de corte: registrar a assinatura antes ou atomicamente com a captura, aplicar os eventos posteriores sem duplicação e entregar o retrato e o cursor da mesma geração. Esse cursor é local; não prova que a mesa transmitiu todas as alterações. Se o adapter não puder preservar eventos durante a captura, indicar lacuna e exigir nova consulta em vez de declarar sequência completa. Ordenação entre origens externas, limite de fila e política de transbordamento permanecem decisões por implementação a testar; uma fila cheia não pode descartar silenciosamente mudanças de controle.

Para o retrato proposto, `completa` significa que todos os campos da seleção autorizada têm observação utilizável segundo o critério de atualidade e evidência adotados; `parcial` significa que se sabe que ao menos um campo selecionado não satisfaz esse critério; `desconhecida` significa que falta evidência para classificar a completude. Isso descreve somente a seleção e o conhecimento local, não atomicidade, todas as mensagens da mesa ou ausência de mudanças externas. A escolha do critério de atualidade e as regras exatas para aferir completude ainda exigem contrato por variante. Em um evento de lacuna ou encerramento, omitir escopo ou motivo quando não forem conhecidos ou autorizados; o evento não deve revelar dados cuja permissão foi revogada.

Proposta para o primeiro contrato executável: o processo atribui uma ordem local às observações válidas que incorpora e produz um `cursorObservacao` opaco para o ponto de corte. O retrato e os eventos posteriores da assinatura devem referir-se à mesma geração e seleção autorizada; o consumidor não interpreta o cursor como contador global nem o usa como permissão. Eventos após o corte são entregues na ordem em que o processo os incorporou, sem afirmar que essa é a ordem real de alterações feitas na mesa. Ao mudar a geração, reiniciar o processo, perder o histórico necessário ou alterar a seleção/permissão, o cursor anterior não autoriza retomada silenciosa: a assinatura informa lacuna ou encerramento e exige nova consulta autorizada.

Se houver transbordamento que possa perder controle ou impossibilitar a ordem prometida, informar lacuna e invalidar a continuidade do escopo afetado; não apresentar o último valor como atual apenas porque há um cache. Agregação de medidores pode ter política específica, explicitada ao consumidor, mas não pode ocultar perda de controles. O limite de fila, tamanho do histórico, formato do cursor e regras exatas de recuperação permanecem pendentes; a semântica acima não prova que o equipamento envie todas as mudanças. Testar evento durante corte, duplicata local, transbordamento, retomada após troca de geração e revogação com dados enfileirados.

A notificação de lacuna deve informar, quando conhecidos e autorizados, o motivo, o escopo e a geração afetada; intervalo de cursores é opcional quando não puder ser determinado. Uma revogação deve impedir também a entrega posterior de eventos já enfileirados que não sejam mais autorizados. O conteúdo da notificação não deve revelar alvos ou campos não autorizados. O adapter informa a perda técnica, enquanto a decisão de acesso e o encerramento ou revalidação da assinatura pertencem à aplicação.

Se uma observação posterior coincidir com o valor enviado, informar coincidência observada e seu horário/origem, não autoria ou confirmação de comando, salvo se o protocolo fornecer correlação verificável. Leituras provenientes de callbacks locais otimistas devem permanecer em um canal separado e não atualizar o retrato observado. Para testes, injetar atualização externa durante a captura, queda entre captura e assinatura, evento de geração anterior e estouro de fila; cada caso precisa produzir sequência consistente ou lacuna declarada, nunca estado completo inventado.

### Identificação, pedidos e tentativas

A referência de mesa identifica uma instância de equipamento; a geração identifica uma conexão do processo a essa mesa. O adapter associado é selecionado pela composição do sistema e sua versão deve acompanhar a evidência de capacidade. Endereço e referência a credencial pertencem à configuração de conexão autorizada, não à referência de canal nem aos parâmetros de operação. Uma referência de alvo deve ser qualificada pela mesa e pelo tipo de recurso, e todos os membros de um alvo composto devem pertencer à mesa especificada; referências de modelos, índices e endereços não são intercambiáveis.

Cada chamada de escrita deve possuir um identificador de solicitação local e cada emissão, um identificador de tentativa local para correlacionar diagnóstico sanitizado, emissão e retorno. Repetir uma solicitação após timeout exige nova decisão do chamador e tentativa distinta; identificadores locais não são garantia de idempotência do equipamento. Nenhum identificador deve induzir reenvio ou deduplicação na mesa sem suporte documentado. Para múltiplos alvos, preservar resultado individual e apresentar agregado parcial ou desconhecido quando aplicável, sem prometer ordem, atomicidade ou compensação até que a variante as especifique.

O prazo deve ser aplicado com relógio apropriado para duração dentro do processo; horário de recepção para auditoria é um dado diferente e não é prova do horário de alteração no equipamento. Cancelamento, prazo e emissão podem concorrer: a implementação deve serializar a decisão de iniciar a emissão com o cancelamento no próprio processo. Caso o cancelamento vença antes do início, não enviar; se a emissão já tiver começado e não houver confirmação suficiente, retornar resultado desconhecido. O formato de sinal e a política de precisão dos relógios ainda precisam ser escolhidos e testados na implementação.

Uma capacidade deve indicar separadamente a operação de leitura ou escrita, alvo e mesa aos quais se aplica, fonte e versões conhecidas e suas restrições. Não manter suporte presumido após mudança de firmware, adapter, geração ou configuração que altere o recurso sem reavaliar sua validade. A regra exata de expiração permanece pendente; até defini-la, informação sem atualidade suficiente não libera a escrita.

## Requisitos para os contratos por variante

Cada variante deve registrar identificador e versão, alvo e referências válidas, parâmetros com tipo, obrigatoriedade, unidades e limites por capacidade, pré-condições, fonte/atualidade necessária, efeito e escopo, respostas e erros, cancelamento, confirmação e testes. A representação de silêncio deve ser explícita: JSON não representa `-Infinity` como número válido. O modelo e as regras de conversão entre posição 0–100, dB e silêncio exigem contrato e capacidade específicos; não há conversão universal.

Propor inicialmente contratos para observar fader/mute e alterar nível absoluto e mute de canal e de envio. Os demais casos usam a mesma disciplina, mas não ficam automaticamente implementados. A aceitação de uma variante exige teste do contrato com outro adapter simulado, adapter Soundcraft e biblioteca simulados, autorização na fronteira, parâmetros, concorrência e falhas, além de validação física própria quando necessária. Tipos finais, padrões de erro e política de confirmação permanecem abertos e devem ser resolvidos antes da execução.

## Primeiro conjunto de variantes: contrato de projeto

As variantes abaixo são propostas para orientar a implementação e ainda não estão disponíveis. Nomes não estabelecem formato de API HTTP, método de domínio ou chave de protocolo. A entrada é interna à aplicação, após resolução de identidade e autorização no executor; o adapter não recebe decisão ou credencial de uma LLM como prova de acesso. Tipos definitivos, serialização, expiração e política de confirmação exigem definição antes da exposição externa.

Para as quatro escritas iniciais, o `alvoInicial` de tipo `canal` identifica o controle principal ou mute do canal, conforme a variante; `contribuicao_saida` identifica canal e saída para o controle de envio. Se existir mais de uma via entre o mesmo par, o caminho também deve ser identificado: um par ambíguo não autoriza escolha automática. Para definir nível, `parametros` contém `nivel` e não contém `mute`; para definir mute, contém `mute` booleano e não contém `nivel`. Rejeitar campos extras, tipo incompatível, alvo de outra mesa e referências ambíguas antes da emissão. A representação de caminhos múltiplos, os identificadores finais das variantes e os parâmetros das demais operações continuam pendentes.

| Variante | Entrada obrigatória | Resposta proposta | Regras próprias e testes necessários |
| --- | --- | --- | --- |
| Observar contribuição principal | Referências inequívocas da mesa e do canal digital; campos solicitados dentre nível e mute; critério de atualidade definido pelo chamador. | Para cada campo, observação com situação e, se conhecida, valor, unidade, origem, geração e revisão. | Nível do canal na mixagem principal não é o nível geral da saída. Recusar campo ou canal fora da seleção autorizada. Testar dados ausentes, desatualizados, alteração externa e geração anterior. |
| Observar contribuição em saída | Referências inequívocas da mesa, canal digital e saída/mixagem; campos dentre nível e mute; critério de atualidade. | Mesmo envelope de observação, com identificação do par canal e destino. | Validar que o destino e o tipo de contribuição existem e são observáveis; não presumir que toda saída tenha envio independente. Testar destino inexistente, sem suporte e dados parciais. |
| Definir nível absoluto principal | Mesa, canal digital e nível absoluto tipado. | Recusa antes do envio, enviado, falha ou resultado desconhecido; observação posterior é evento separado. | Verificar capacidade e limites do controle, vínculo, estado e efeitos relevantes; diferenciar nível de canal do fader geral. Testar silêncio quando suportado, extremos, fora de faixa, negação, cancelamento e perda após envio. |
| Definir nível absoluto de envio | Mesa, canal digital, destino e nível absoluto tipado. | As mesmas classes de resultado, com referências do par canal/destino. | Verificar existência do envio e do destino, mapeamento, elegibilidade, vínculo e limites; não inferir criação de envio por solicitar nível. Testar destinos distintos, referência inválida, ausência de suporte, mudança concorrente e falha após envio. |
| Definir mute de canal | Mesa, canal e estado booleano desejado. | Resultado por alvo; observação posterior separada. | Distinguir mute do canal, de envio e de grupo; consultar vínculo e efeitos indiretos quando necessários. Testar tipo inválido, negação, confirmação aplicável, concorrência e falha após emissão. |
| Definir mute de envio | Mesa, canal, destino e estado booleano desejado. | Resultado por par canal/destino; observação posterior separada. | Verificar capacidade e existência do envio, vínculo e herança. Desmutar envio não garante áudio se outra causa de mute persistir. Testar destino inválido, grupo ativo, negação e resultado desconhecido. |

Um nível absoluto é uma união discriminada: **posição** (`tipo: posicao`), com número finito de 0 a 100 na escala de posição proposta para a aplicação; **dB** (`tipo: decibeis`), com número finito e limites específicos da capacidade; ou **silêncio** (`tipo: silencio`), sem número. A escala de posição é um contrato comum proposto, não faixa física universal nem garantia de conversão. São representações alternativas, não três campos simultâneos; somente aceitar uma unidade se a capacidade e o adapter tiverem conversão confiável. Posição zero não implica silêncio, nem se afirma que silêncio corresponda a menos infinito em todas as mesas. O tipo interno e o schema de serialização ainda precisam ser formalizados. Os métodos absolutos não aceitam deltas; interpretação de pedido relativo exige caso de uso distinto, leitura atual e verificação de concorrência, sem garantia contra alterações externas não observadas. As variantes de escrita de mute acima continuam propostas incompletas e não liberam sua execução.

Para pedido relativo, o caso de uso deve identificar a unidade solicitada e o alvo inequívoco, obter nível observado e atual para a mesma unidade ou conversão comprovada e calcular um valor absoluto válido conforme a capacidade. Se o valor observado for silêncio sem conversão e semântica de variação definida, não inventar base numérica: pedir esclarecimento ou recusar conforme política ainda a definir. Antes de emitir, revalidar a revisão local, o vínculo, a capacidade, a autorização e a confirmação exigida; uma mudança externa não recebida continua fora da garantia. Apenas então solicitar à porta a variante absoluta correspondente. Testar nível ausente, desatualizado, silêncio, mudança local, limite excedido, cancelamento e perda após envio; não usar o valor otimista do store da biblioteca como base.

Os campos de identificação da observação não devem ser preenchidos com dados inventados: um valor desconhecido não possui valor numérico presumido; origem significa o canal de obtenção conhecido, não certeza de causalidade; hora de recepção local não representa hora da alteração física. Revisão e geração são emitidas pelo processo e não comprovam ordenação global. Testes específicos devem comprovar que uma alteração emitida nunca é promovida a observada apenas pela cópia no estado local da biblioteca.
