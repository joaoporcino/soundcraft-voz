---
nome: "Passagem de som guiada"
resumo: "**Consulta e revisão assistida:** mostrar passagem pode ser solicitado por sessão com nome único ou ID explícito por meio do contrato genérico de provedor. Confirmação, rejeição ou revogação dos tipos"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["integracao-jev.md"]
---
## Situação atual

- Estado: Revisão guiada e correção com histórico implementadas.
- Integração: Terminal de cadastro e SQLite; captura manual pelo serviço produz propostas, e consulta assistida por provedor lê a passagem sem comandar a mesa.
- Validação: Testes de terminal, migração e backup com bancos temporários; conferência física depende do usuário.


**Entrega em 20/11/2026:** o CMD corrige fonte e voz com revisão da proposta e das referências selecionadas na mesma transação; voz admite desconhecido. Os comandos anteriores permanecem disponíveis. Doze testes específicos com bancos temporários cobriram concorrência entre conexões, cancelamento e recusas; suíte Node 362/362, ESLint e verificação documental passaram. A recarga da tela foi conferida em 45 testes do menu. Não houve alteração de esquema ou backup, nem validação física. Tokens não autenticam, não comprovam estado físico e não detectam mudanças revertidas.

# Passagem de som guiada

**Consulta e revisão assistida:** `mostrar passagem` pode ser solicitado por sessão com nome único ou ID explícito por meio do contrato genérico de provedor. Confirmação, rejeição ou revogação dos tipos suportados usam item por ID explícito, revisão local e confirmação separada. Correção de fonte/voz e substituição de vínculo usam variantes com referências revisadas e também exigem confirmação; na substituição são mostradas entradas afetadas. A referência não é enviada ao provedor. As revisões não abrangem necessariamente todos os registros relacionados e não comprovam conexão física. Ver [integração por provedor](integracao-jev.md).

O mesmo fluxo permite propor correção global de pessoa ou equipamento por ID explícito e sessão de contexto, com os novos valores explícitos. Apresenta antes/depois e alerta que outras sessões podem ser afetadas; confirmação separada verifica sessão e cadastro na transação e registra histórico. Testes de integração usam banco temporário e provedor simulado, não dados físicos.

**Entrega em 20/11/2026:** `passagem substituir-referencias-revisadas SESSAO vinculo ID REVISAO PESSOA EQUIPAMENTO CANAL REV_PESSOA REV_EQUIPAMENTO` exige revisões do vínculo e entradas e das novas referências na mesma transação; `passagem substituir` mantém o contrato anterior, sem revisão das referências. O CMD usa a nova variante com confirmação explícita. Oito testes específicos, suíte Node 370/370, ESLint e verificação documental passaram; backup restaurado preservou histórico e proposta pendente. Bancos temporários e serviços simulados; sem validação física. Tokens não autenticam, não comprovam estado físico e não detectam mudanças revertidas.

## Objetivo e escopo

Na fase 4, orientar a revisão de uma sessão pelo terminal: apresentar cadastros, vínculos, ligações e propostas pendentes com seus dados e instruções de revisão, permitindo confirmar, rejeitar ou corrigir conforme o tipo de registro. Toda confirmação exige ação explícita do operador. Uma declaração confirmada no banco não comprova o patch ou o funcionamento físico.

## Correção de cadastros e fontes

Variantes de passagem com revisão obrigatória corrigem propostas de fonte/voz, rejeitam propostas de retorno/ligação/voz e revogam retorno/ligação confirmados. A revisão é verificada na mesma transação da operação; comandos legados sem revisão continuam disponíveis e não oferecem essa proteção. Nessas variantes anteriores, tokens cobrem conteúdo do vínculo, não referências relacionadas ou alterações revertidas aos mesmos valores. Não há migração de esquema nem mudança de formato de backup para essas variantes.

O CMD corrige pessoa ou equipamento global a partir do detalhe, selecionando uma sessão para a passagem, mostrando aviso de alcance global e exigindo revisão e confirmação dos novos valores. Usa a revisão emitida por `passagem mostrar` e a operação existente de correção, que verifica estado anterior e registra histórico; não edita SQL diretamente. Testes com banco temporário cobrem opcionais, cancelamento, alteração concorrente, histórico e efeito global. A palavra `desconhecido` é reservada pelo comando para valores opcionais ausentes.

A revisão permite corrigir nome de pessoa e dados de equipamento existentes com revisão de valores, token do estado anterior e histórico transacional de antes/depois; dados antigos não são descartados. Pessoa e equipamento são cadastros globais: uma correção pode afetar todas as sessões que os referenciam e o terminal deve exibir esse aviso antes da operação. Para corrigir um vínculo de fonte confirmado, a passagem apresenta explicitamente as entradas afetadas e uma revisão de substituição que cobre vínculo e associações; dentro da mesma transação, conferir novamente a revisão, registrar a retirada, remover associações afetadas e criar uma nova proposta, nunca confirmada automaticamente. Se uma entrada for adicionada, removida ou alterada após a revisão, recusar sem mudanças. O vínculo retirado e seu histórico permanecem consultáveis e a entrada deverá ser vinculada novamente após confirmar a nova proposta. Revisão desatualizada, referências inválidas e falha na transação não alteram dados. Conflitos são conferidos na confirmação da nova proposta. Tokens não autenticam usuários.

A migração SQLite v6 adiciona histórico de correções e tabela de vínculos retirados. O vínculo original continua no banco para manter referências históricas, mas é exposto como `revogado` e excluído dos conflitos ativos e das fontes disponíveis. `passagem mostrar` exibe revisões e histórico; `passagem corrigir` altera pessoa/equipamento e `passagem substituir` retira explicitamente fonte confirmada e cria proposta. Apenas a nova proposta pode ser confirmada e vinculada à entrada. Testes com bancos temporários cobriram revisão concorrente, rollback por referência inválida, remoção de entrada, migração v5 e backup/restauração; nenhuma operação confirma caminho ou execução físicos.

## Comportamento e critérios

- `passagem mostrar SESSAO` apresenta a sessão, pessoas e equipamentos cadastrados, vínculos de fonte, retornos, ligações físicas e propostas de voz, com estados e instruções. Lista pendências e sinaliza canal ou destino desconhecido, proposta de voz incompleta e conflitos com vínculos confirmados de equipamento, canal ou retorno. Não substitui as validações na confirmação nem encontra todos os conflitos possíveis. Sessão inexistente é erro; nenhuma consulta modifica registros.
- `passagem confirmar SESSAO TIPO ID REVISAO [ORIGEM]`, `passagem rejeitar SESSAO TIPO ID` e `passagem corrigir SESSAO TIPO ID ...` validam que o registro pertence à sessão e está pendente antes de chamar as regras existentes. Os tipos são `vinculo`, `retorno`, `ligacao` e `voz`; confirmação de ligação exige origem. Correções de vínculo de fonte e proposta de voz editam apenas propostas; para retorno e ligação, rejeitar e propor novo registro preserva o histórico. O modelo de vínculo simples não possui rejeição: uma proposta pode ser corrigida, mas não rejeitada.
- O CMD usa `passagem corrigir-referencias-revisadas SESSAO vinculo|voz ID REVISAO PESSOA EQUIPAMENTO CANAL REV_PESSOA REV_EQUIPAMENTO`; em voz, referência desconhecida exige `desconhecido` também na revisão correspondente. A proposta e referências conhecidas são verificadas dentro da transação. `passagem corrigir` permanece sem revisão e `passagem corrigir-revisado` exige apenas a revisão da proposta. O CMD usa também `passagem rejeitar-revisado SESSAO retorno|ligacao|voz ID REVISAO` e `passagem revogar-revisado SESSAO retorno|ligacao ID REVISAO`. Exige ação explícita, conserva o estado rejeitado ou revogado para consulta e recusa revisão antiga sem aplicar a operação. A correção mantém a proposta pendente; o modelo não registra histórico de valores anteriores dessa edição.
- Corrigir vínculo de fonte exige pessoa, equipamento e canal declarado ou `desconhecido`; validar referências e faixa. A confirmação mantém validação de conflitos existente. Operações inválidas não modificam os dados.
- `mostrar` apresenta uma revisão calculada para cada proposta; `confirmar` exige essa revisão e a verifica dentro da mesma transação da confirmação. Se outro processo alterar os dados da proposta desde a visualização, a operação é recusada e exige nova revisão. Aplicável a vínculo, retorno, ligação e voz; a revisão não comprova patch físico, nem detecta alterações em dados de objetos relacionados. O terminal alerta essa limitação: correções de pessoas ou equipamentos e alterações externas nos cadastros relacionados podem mudar o contexto sem invalidar a revisão da proposta.

## Validação

Como evidência histórica em 20/11/2026, 18 testes direcionados de passagem e CMD passaram com bancos temporários. Cobrem as variantes revisadas então disponíveis, sucesso, revisão antiga, alteração por outra conexão, sessão incorreta, referência inválida, preservação do estado e comandos legados. Naquela rodada a suíte Node passou 350/350 com serviços e mesa simulados; não houve validação física ou CI remoto novo.

Em 18/11/2026, 25 testes direcionados passaram, incluindo alteração de proposta entre revisão e confirmação por instâncias separadas, e testes existentes de concorrência de cadastro e caminhos físicos. Após a correção com histórico e migração v6, a suíte Node passou 246/246 com dependências simuladas. Sem validação física.
- Testar por comandos em banco temporário uma sessão com propostas, correção e confirmação, recusa por conflito, sessão incorreta e persistência. Não há teste de mesa, sinais, áudio ou passagem física.
