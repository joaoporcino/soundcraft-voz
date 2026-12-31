---
nome: "Leitura da mesa por voz"
resumo: "Perguntas sobre o estado da mesa reconhecidas localmente, com leitura atual, resposta na tela e nenhuma escrita."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["executor-operacoes.md", "../harness-interpretacao.md", "casos/voz/executar-pedido-pelo-laco.md", "casos/voz/rotear-pedido-por-tipo.md", "../dominio/acesso/gestao-acesso.md"]
---
## Situação atual

- Entregas: VOZ-LEITURA-MESA

# Leitura da mesa por voz

Pedido do usuário em 30/12/2026. As consultas não entram no intérprete: a frase é reconhecida no computador.

O objetivo é responder "como está o canal 5?" sem que uma pergunta possa virar ajuste.

## Fora de escopo

- Fala sintetizada: a resposta é escrita na interface local.
- Efeitos, matriz, snapshots, cues, player, gravação e ajustes gerais, que seguem na CLI e no terminal.
- Dizer se há som. A resposta informa o que a mesa declara no controle lido.
- Ajustar a mesa física. A autorização abaixo é só de leitura.

## Mesa física

Em 30/12/2026 o usuário autorizou: "autorizo as perguntas por voz na mesa real, só leitura". Na escuta (`voz escutar`, pela CLI ou pelo terminal), todas as perguntas da tabela abaixo leem a mesa cadastrada, com as mesmas permissões da simulação.

- A conexão das perguntas, separada da [conferência do patch](casos/mesa/conferir-patch-salvo.md), abre na primeira leitura autorizada e só deixa sair o que a biblioteca usa para manter a conexão e pedir dados. Nenhum comando de ajuste sai, nem por erro de outra camada.
- A porta de processamentos e controles é entregue só às perguntas. O laço de ajuste não a recebe, e por isso não oferece esses ajustes na mesa física.
- Se o cadastro da conexão mudar antes da pergunta, ela é `recusado` com `conexao_alterada`, sem abrir a mesa. Se mudar durante a leitura, a resposta é `indisponivel` com o mesmo motivo, sem valores.
- A autorização não cobre ajuste, CLI `mesa ...` nem tela Mesa, que seguem restritas ao simulador.

## Consulta de nível e mute

`controles_canal_mesa` não devolve o nível. A operação `consultar_nivel` o lê, na CLI (`mesa nivel consultar`), no terminal e na voz.

- **Parâmetros:** `mesa`, `canal` e `destino`, um AUX ou `principal`, como nas [operações genéricas](executor-operacoes.md#operações-genéricas-por-destino).
- **Permissão:** `consultar_nivel_canal_mesa` para `principal` e `consultar_nivel_envio_mesa` para AUX. A permissão de ajustar não concede a de consultar, nem o contrário.
- **Leitura:** a porta `mesaOperacoes.observar`, uma vez, depois de conferir a permissão. Não usa valor guardado de pedido anterior.
- **Sucesso:** `{ estado: "consultado", canal, destino, nivel, unidade: "pontos", mute, vinculo_estereo }`. Par estéreo é lido e sinalizado, sem exigir o outro lado: a recusa por vínculo vale só para escrita.
- **AUX em modo matriz:** `escopo_negado` com `aux_em_modo_matriz`, porque o envio não representa a mixagem.
- **Falhas:** `negado` antes de ler; `indisponivel` quando a observação não se completa no prazo; `cancelado`; `invalido`.

Não altera a mesa, o desfazer, as travas nem o contador de comandos.

## Reconhecimento da pergunta

O reconhecimento é local e acontece antes da [pergunta do tipo](casos/voz/rotear-pedido-por-tipo.md) e de qualquer chamada ao intérprete. A pergunta reconhecida é respondida sem enviar texto, nome ou valor para fora do computador.

A frase inteira precisa casar com uma única forma, depois da mesma normalização dos [controles por voz](../harness-interpretacao.md#controles-por-voz). A pontuação e aberturas como "por favor" e "me diz" são ignoradas.

| Fala | Operação e campo |
| --- | --- |
| "como está o canal 5", "como está o violão" | `consultar_nivel` na `principal` |
| "como está o violão no meu retorno", "... no aux 3" | `consultar_nivel` no AUX |
| "qual é o nível do canal 5", com ou sem "no meu retorno" | `consultar_nivel` |
| "o canal 5 está mutado", "o violão está mutado no aux 3" | `consultar_nivel` |
| "como está o compressor do canal 5"; gate, de-esser e equalizador | `processamentos_canal_mesa`, só a seção dita |
| "qual é o ganho do canal 5"; pan, atraso | `controles_canal_mesa`, só o controle dito |
| "o phantom do canal 5 está ligado"; solo, polaridade | `controles_canal_mesa`, só o controle dito |
| "quais grupos de mute estão ligados" | `controles_grupo_mute_mesa` |

- O canal é dito por número ou pelo nome de um candidato local da pessoa. "Meu retorno" é o AUX vinculado a ela; sem vínculo, recusa com `retorno_nao_vinculado`.
- Sem destino dito, vale a `principal`, e a resposta diz isso.
- Um só alvo por pergunta. Dois canais, dois destinos ou nome que serve a mais de um canal resultam em `duvida` com `alvo_indefinido`, sem leitura.

### Pergunta que não é reconhecida

Depois das mesmas aberturas, uma frase iniciada por "como está", "como estão", "qual", "quais", "quanto" ou "onde" e não reconhecida **não pode chegar a um ajuste**:

1. Com o cadastro ativo, segue só para a pergunta do tipo e o laço de cadastro.
2. Se o tipo for `som`, ou sem cadastro, encerra em `duvida` com `pergunta_nao_reconhecida`, antes da projeção e do intérprete do laço de som.

Vale o mesmo para a frase que descreve o estado e não pede nada: "será que o canal 5 está mutado", "o canal 5 tá com quanto", "tem som no canal 5", "o violão está alto demais" e a pergunta com nome não reconhecido, como "o violaum está mutado". Um verbo de ajuste ou "mais" e "menos" fora da descrição a tornam pedido: "o violão está baixo, aumenta 5" segue para o ajuste.

Só o ponto de interrogação não caracteriza pergunta: a transcrição o acrescenta a pedidos como "aumenta o meu retorno?". Nesse caso valem as regras atuais de cada laço.

"Como está o canal 5 e aumenta ele" não casa por inteiro e encerra em `duvida`: consulta e ajuste não se misturam no mesmo pedido.

## Fluxo

1. Reconhecer a pergunta e resolver o alvo entre os candidatos locais.
2. Conferir origem, evento e permissão do alvo exato. Alvo sem permissão é `negado` pela mesma resposta, exista ou não o canal.
3. Despachar a consulta uma vez pelo executor. A composição só entrega à consulta as portas de leitura.
4. Conferir de novo origem, evento e permissão. Se mudaram, suprimir os valores e responder `consulta_nao_autorizada`.
5. Mostrar somente o campo perguntado.

Uma falha não é repetida, não usa a última leitura e não é apresentada como valor zero ou canal aberto.

## Resposta

Uma frase curta com o nome dito ou o número do canal, o destino, o valor e a unidade:

- "Canal 5 (Violão), na principal: nível 62 pontos, mute desligado."
- "Canal 5 (Violão), no seu retorno: nível 40 pontos, mute ligado."
- "Compressor do canal 5: ligado, limiar −20 dB, razão 4."
- "Não consegui ler o canal 5 agora."

O nome só aparece quando foi dito; pedido por número recebe só o número. "Mute desligado" se refere à chave lida. A resposta não diz "aberto" nem "com som", porque um grupo de mute, o fader principal ou a fonte podem silenciar o canal.

O histórico guarda o pedido, a intenção `consultar` e o desfecho, sem os valores lidos nem o texto. O alvo entra quando o destino é um AUX, que é o par que o [registro](../dominio/analise/registro-operacional.md) aceita.

## Autorização

Cada consulta exige a própria permissão no alvo, também na voz: `consultar_nivel_*`, `processamentos_canal_mesa`, `controles_canal_mesa` ou `controles_grupo_mute_mesa`. Decisão do usuário em 30/12/2026 (PU-68), para as regras iniciais:

| Perfil | Pode perguntar |
| --- | --- |
| `administrador` | tudo, pela permissão `todas` |
| `dirigente` | nível e mute de qualquer canal na principal e em qualquer AUX: `consultar_nivel_canal_mesa` e `consultar_nivel_envio_mesa`, com alcance `qualquer` |
| demais, inclusive músico | nada, nem o próprio retorno |

Processamentos, controles e grupos de mute ficam só com o administrador. Outro perfil depende de concessão explícita. A leitura não dá ao dirigente ajuste na principal. Instalação cuja ACL já foi alterada vale pelo que está gravado, conforme os [perfis iniciais](../dominio/acesso/gestao-acesso.md#perfis-iniciais-pu-05): nela o administrador concede as duas permissões ao dirigente.

## Critérios de aceite

- `LEITURA-MESA-NIVEL`: `consultar_nivel` devolve nível e mute do canal na principal e no AUX, sinaliza par estéreo e recusa AUX em matriz; sem observação completa responde `indisponivel`.
- `LEITURA-MESA-FORMAS`: cada forma da tabela gera a consulta e o alvo exatos, com zero chamadas ao provedor.
- `LEITURA-MESA-SEM-AJUSTE`: pergunta reconhecida, não reconhecida, mista ou com dois alvos, e descrição do estado sem pedido, não emite nenhuma mensagem de escrita à mesa simulada; o desfazer anterior continua válido.
- `LEITURA-MESA-PEDIDO-COM-INTERROGACAO`: "aumenta o meu retorno?" continua chegando ao ajuste.
- `LEITURA-MESA-ACESSO`: sem permissão não há leitura, e a perda de acesso depois da leitura suprime os valores.
- `LEITURA-MESA-PERFIS`: nas regras iniciais, o dirigente consulta nível e mute em qualquer canal e AUX e é recusado no compressor; o músico é recusado também no próprio retorno, sem leitura.
- `LEITURA-MESA-REAL`: na escuta, cada família de pergunta lê a mesa cadastrada sem emitir comando; a conexão alterada antes da pergunta a recusa e, durante a leitura, suprime os valores; o ajuste continua recusado.
- `LEITURA-MESA-HISTORICO`: a linha do histórico não contém os valores.

Os testes de ponta a ponta usam a [mesa simulada em loopback](../integracoes/adapters/soundcraft-ui-ferramentas.md#simulador-websocket) e conferem as mensagens recebidas por ela.

## Código

- [consulta-nivel.js](../../../src/dominio/mesa/consulta-nivel.js): permissões e alvos da consulta.
- [Consultar nível e mute](casos/mesa/consultar-nivel.md), pelo catálogo e executor comuns.
- [perguntas-mesa.js](../../../src/harness/perguntas-mesa.js): análise local da frase, sem portas.
- [Consultar a mesa por voz](casos/voz/consultar-mesa-por-voz.md): fluxo e resposta.
- [leitura-mesa-voz.js](../../../src/composicao/leitura-mesa-voz.js): ligação com as portas de leitura e a ACL, usada pelo [laço de som](../../../src/composicao/voz-mesa.js) antes do intérprete e da pergunta do tipo.
