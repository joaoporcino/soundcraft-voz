---
nome: "Manual do terminal (TUI)"
resumo: "Como usar o terminal administrativo: teclas, telas, escuta por voz, dados guardados e problemas comuns."
status: "em_construcao"
ultima_alteracao: "2026-12-31"
links_referencia: ["../README.md", "manual-cli.md", "especificacoes/interfaces/tui/especificacao.md"]
---
# Manual do terminal (TUI)

```powershell
npm run soundcraft -- tui
```

O terminal sempre abre como administrador. Quase tudo também existe na [linha de comando](manual-cli.md). A chave do Jev só pode ser guardada pela tela ou pelo instalador.

## Teclas que valem em quase toda tela

| Tecla | O que faz |
| --- | --- |
| Setas, Tab | movem o foco, marcado com `>` |
| Enter | abre, confirma ou salva |
| Esc | volta; em formulário, descarta |
| `1` a `9` | abrem o item do menu |
| `/` | busca na lista |
| `r` | recarrega |
| Espaço | marca, nas listas de `[x]`; em **Marcar todas** e **Marcar o grupo**, marca vários de uma vez |
| Ctrl+C | sai |

A linha de baixo mostra as teclas da tela aberta.

## Tela inicial

| Tecla | O que faz |
| --- | --- |
| `a` | abre o evento atual |
| `p` | revisa o patch, quando ele difere da mesa |
| `q` ou Esc | sai |

Para usar a voz, escolha **Iniciar escuta**: abre o [painel de escuta](#painel-de-escuta), que só começa a ouvir quando você confirma lá.

Na primeira vez, escolha **Primeiro uso**, no fim do menu: ele mostra [o que já está pronto e o que falta](#preparar-a-voz-pela-primeira-vez).

A tela também mostra a situação do cadastro, do evento atual, da voz, do patch e da mesa: se falta o endereço, se é a mesa simulada ou qual é o endereço cadastrado. O terminal não testa a conexão ali.

## O que há em cada área

| Área | Para que serve |
| --- | --- |
| Pessoas | cadastrar pessoas e dizer papéis, equipes, eventos e equipamentos de cada uma |
| Equipamentos e conexões | cadastrar equipamentos e a mesa; ligar portas; dizer em que entrada e em que retorno cada um está |
| Equipes e eventos | montar equipes, eventos, datas e etapas; escolher ou encerrar o evento atual |
| Perfis e acessos | definir o que cada papel pode pedir |
| Instalação | consultar as ligações, fontes, retornos e pendências do levantamento |
| Áudio e voz | dizer qual microfone é de quem; palavra de aviso, painel de escuta, pedidos já feitos e dados da voz |
| Configurações da instalação | endereço da mesa, palavra de aviso, serviço de voz, limites da voz e chave do Jev |
| Mesa | ajustar níveis, mutes, equalização e efeitos, **só na mesa simulada** |

Em **Mesa**, escolha primeiro o assunto, como Nível e mute ou Efeitos. `/` procura em todas as operações.

Remover uma pessoa ou um equipamento apenas o inativa. Na lista, `i` mostra os inativos, que podem ser reativados.

## Preparar a voz pela primeira vez

O `instalar.cmd` conduz boa parte destes passos e, no fim, abre este terminal. Feche o terminal e a escuta antes de usá-lo: com eles abertos, a atualização das bibliotecas pode parar no meio. Se algo falhar, a tela mostra onde está o arquivo com os detalhes.

Em um computador novo, ele cria um cadastro com a mesa Ui24R e mais nada. Para usar o cadastro de outro computador, copie antes o arquivo `dados/instalacao.local.json` para a mesma pasta do projeto novo.

Pelo terminal, abra **Primeiro uso** na tela inicial. Ele lista os passos na ordem, diz `pronto`, `falta` ou `não verificado` e, com Enter, abre a tela de cada um. Ao voltar com Esc, ele confere de novo; `r` confere na hora.

`pronto` quer dizer que o cadastro está preenchido. A mesa e o microfone só são testados quando a escuta começa.

Os passos, se preferir ir direto às áreas:

1. **Equipamentos e conexões:** cadastre a mesa e o endereço dela na rede.
2. **Pessoas:** cadastre quem vai falar.
3. **Áudio e voz:** escolha a pessoa e defina o microfone: dispositivo, via e canal da mesa.
4. **Perfis e acessos:** em **Perfis das pessoas**, dê um perfil a quem vai falar; em **Concessões do perfil**, confira o que ele permite. Num evento escolhido, vale o perfil da participação.
5. **Configurações da instalação:** preencha o serviço de voz, defina os limites da voz e guarde a chave do Jev.
6. Confira o microfone, sem enviar nada ao Jev, com `npm run soundcraft -- voz testar`.

## Dar e retirar permissões

Em **Perfis e acessos → Perfis**, abra o perfil e escolha **+ Acrescentar**.

1. Marque as operações com Espaço. **Marcar o grupo** marca um assunto inteiro; **Marcar todas** marca todos. Repetir desmarca.
2. Enter segue para o alcance: próprio microfone, próprio retorno, qualquer ou um alvo específico. Só aparecem os que servem para tudo o que foi marcado.
3. Escolha o evento, se a regra valer só nele, e salve.

Com tudo marcado, aparece também **Acesso total**: uma regra só, que vale até para operações criadas depois. Dar ou retirar o perfil de administrador nunca entra nas marcas em lote: marque à parte.

**Retirar regras** funciona do mesmo jeito. Deixar o perfil sem nenhuma regra pede confirmação.

## Painel de escuta

Na tela inicial, escolha **Iniciar escuta**. No painel, use as setas para mover e Enter para escolher. A linha abaixo do menu explica o item em foco.

| Item | O que faz |
| --- | --- |
| Iniciar escuta | abre o microfone e começa a ouvir |
| O que ouvir | só pedidos de som, ou som e cadastros |
| Fim do pedido | automático, quando a pessoa para de falar, ou falado, com a expressão de fim |
| Gravar áudio | não, só os pedidos ou sessão de 20 minutos |
| Mostrar etapas | mostra ou esconde as etapas de cada pedido; fica salvo |
| Ajustes de captação | limiar, tratamento do áudio e filtro; quase nunca é preciso mexer |
| Dados da voz | o que fica guardado, consentimentos e limpeza |

As escolhas valem para uma escuta só, menos **Mostrar etapas**.

Com a escuta ligada, o menu passa a ter **Mostrar etapas**, **Parar gravação**, quando há áudio sendo gravado, e **Parar escuta**. O resto da tela mostra os pedidos: diga a palavra de aviso e faça o pedido. Aparecem o que foi entendido, cada ação e como terminou, com o nome da pessoa. Quando a escuta liga ou desliga, use uma seta antes do Enter: assim, uma tecla repetida não para nem religa o microfone. PgUp e PgDn leem os anteriores; End volta aos mais recentes.

Antes de iniciar, o painel confere os cadastros e mostra o que falta: endereço da mesa, serviço de voz, chave do Jev ou microfone. O menu ganha **Abrir as configurações** ou **Escolher o microfone**. A conexão com a mesa e o som do microfone só são testados quando a escuta começa.

### Ensaiar com a mesa simulada

Para treinar os pedidos sem a mesa física, cadastre em **Configurações da instalação** o endereço `127.0.0.1:8080` e ligue o simulador em outro terminal:

```powershell
npm run mesa-simulada
```

O painel passa a mostrar **Iniciar ensaio**. Os pedidos mudam só o simulador, e a tela diz `ENSAIO, mesa simulada` o tempo todo. O microfone é o de verdade, e o pedido vai ao Jev, que é pago. O ensaio só aceita pedidos de som. Para voltar à mesa real, troque o endereço.

### Quando a escuta não começa

Se a escuta não começar, o estado fica **não começou**, e o painel diz o motivo, o que falta preencher e onde. Quando a correção é nas configurações, o menu ganha **Abrir as configurações**.

Com as etapas ligadas, cada pedido mostra: escuta, transcrição, análise local, envio ao Jev, resposta, conferência e execução, com o tempo de cada uma.

Quando houver dúvida sobre o canal, o painel pergunta. Responda com o número da opção; outro número desiste.

Sair do painel não para a escuta. Fechar o terminal para.

## Pedidos já feitos

Em **Áudio e voz → Pedidos de voz já feitos**, `e` escolhe o evento e `s` abre o resumo, com acertos, motivos de falha e tempos.

## Dados da voz

Em **Áudio e voz → Dados da voz**. Enter liga ou desliga cada tipo, e a mudança vale na próxima escuta.

| Tipo | Como vem | O que guarda |
| --- | --- | --- |
| Resultado | ligado | desfecho, ações, tempos e motivo da falha, sem o que foi dito |
| Frase | desligado | o que foi transcrito |
| Contexto do Jev | desligado | o que foi enviado ao Jev e o que ele respondeu |
| Áudio | desligado | o som do microfone; liga-se no painel, em **Gravar áudio**, a cada escuta |

- **Consentimento:** frase, contexto e áudio só são guardados de pessoa maior de idade que concordou. Registre em **Consentimentos**. Revogar apaga as gravações da pessoa.
- **Revisão:** em **Gravações**, marque se o pedido foi bem ouvido e entendido.
- **Limpeza:** em **Limpar dados antigos**, escolha tipo, período e pessoa. A tela mostra o que sairia e só apaga depois que você confirma.
- **Prazo e espaço:** frase, contexto e áudio duram 30 dias e ocupam até 2 GB. Ficam neste computador, sem criptografia própria.

A gravação foi testada só com áudio sintético. Confirme o consentimento, o prazo e o espaço em [suas pendências](suas-pendencias.md) antes de gravar pessoas.

## Problemas comuns

| O que aparece | O que fazer |
| --- | --- |
| “Passa do nível máximo” ou “demorou demais depois da fala” | ajuste em Configurações da instalação → Limites da voz e reinicie a escuta |
| Configuração de voz incompleta | veja o que falta em Áudio e voz → Serviço de voz |
| Credencial do Jev ausente | guarde a chave em Configurações da instalação |
| Dispositivo ausente | conecte o microfone e tecle `r` em Áudio e voz |
| A mesa cadastrada é a simulada | use **Iniciar ensaio**, ou troque o endereço em Configurações da instalação para escutar na mesa real |
| A mesa simulada não está ligada | rode `npm run mesa-simulada` em outro terminal, com a porta cadastrada |
| Escuta já iniciada | feche a escuta aberta em outro terminal |
| Ajuste recusado por estar fora da simulação | esperado na mesa real: por enquanto ela só é consultada |
| Resultado desconhecido | confira na mesa antes de repetir; nada é reenviado |
| Cadastro mudou (conflito) | volte, tecle `r` e faça de novo |
| Terminal pequeno | aumente a janela |

Para desligar as cores, defina `NO_COLOR=1`. Para leitor de tela, `INK_SCREEN_READER=true`.

O comportamento detalhado está na [especificação da TUI](especificacoes/interfaces/tui/especificacao.md).
