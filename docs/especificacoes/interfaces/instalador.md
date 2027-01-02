---
nome: "Instalador no terminal"
resumo: "Fichas dos adapters, preparação da instalação e credencial do Jev."
status: "em_construcao"
ultima_alteracao: "2027-01-02"
links_referencia: ["../aplicacao/casos/instalacao/credencial-jev.md", "../aplicacao/casos/instalacao/passos-instalacao.md"]
---
## Situação atual

- Entregas: INSTALADOR, INTERFACE-TUI

# Instalador no terminal

## Fichas dos adapters

O assistente recebe as fichas estáticas de [instalacao-fichas.js](../../../src/integracoes/adapters/instalacao-fichas.js). Cada uma declara ID, tipo, nome, operação, nomes dos campos, segredos por nome, requisitos e teste. O formulário usa os parâmetros da operação registrada. A revisão vem da consulta. Com uma ficha por tipo, a seleção é automática.

- Mesa `fork-fixado`. A operação `conexao_mesa_salvar` recebe mesa e endereço. O teste recebe mesa, endereço e revisão exibidos. Após salvar, usa a conexão retornada pela operação.
- Interpretação `jev`. A operação `instalacao_servico_voz_definir` recebe os limites da interpretação. O teste consulta a presença da credencial `jev` e os limites locais.
- Limites `limites-da-voz`. A mesma operação recebe os [limites dos pedidos](../dominio/voz/configuracao-servico-voz.md#limites-dos-pedidos). O formulário parte das sugestões enquanto nada foi gravado; o teste confere se a master e os auxiliares têm nível e passo.
- Transcrição `parakeet-local`. A mesma operação recebe os caminhos calculados de Python e modelo. O teste verifica os arquivos e a configuração. Os requisitos de captura e transcrição vêm dos dois arquivos do projeto.

O [caso de uso](../aplicacao/casos/instalacao/passos-instalacao.md) fornece a ordem, a consulta e a execução explícita. A tela pode pular um passo e consultar novamente ao reabrir.

## Início e assistente

O duplo clique em `instalar.cmd` usa a raiz do projeto. Sem Node 22.13 ou posterior, indica nodejs.org e encerra. A entrada `src/interfaces/instalar.js` usa a preparação de `src/composicao/inicio-instalador.js` antes de importar Ink. Se as [bibliotecas](../aplicacao/casos/instalacao/passos-instalacao.md#fluxo) faltarem ou divergirem do lockfile, pede para fechar o terminal e a escuta e Enter para executar npm ci, e avisa que costuma levar de um a três minutos. Esc cancela. Falha interrompe a abertura e permite repetir pelo mesmo arquivo.

O assistente em `src/interfaces/tui/assistente.js` usa a fronteira administrativa do terminal. Consulta os dez passos e destaca o primeiro pendente. Enter inicia o passo destacado ou tenta de novo. P pula na sessão. Esc sai ou descarta o formulário aberto. Durante uma execução, a saída aguarda o resultado. A reabertura consulta o estado atual. A abertura e as releituras automáticas usam `carregamentoDeTela: true` (CAL-16) e preservam `ultimoPedidoEm`. Com caminhos divergentes, Enter confirma a troca na revisão exibida e P mantém os caminhos. O modelo mostra arquivo, porcentagem e quantidade recebida sobre o total, e Esc interrompe o download sem fechar o assistente. A instalação das bibliotecas mostra os segundos decorridos, exceto no modo linear. A tela informa o motivo de uma falha e permite repetir ou pular.

O passo Microfones oferece escolha em lista de dispositivo e API encontrados, depois via e papel existente, com tela de revisão e confirmação antes de salvar. A escolha é conferida novamente com a descoberta e a revisão da ACL; nenhuma captura de áudio ocorre nesse passo. A configuração da entrada segue a ACL e não identifica a pessoa que fala no microfone.

Sem mesa ativa, o passo oferece cadastrar a Soundcraft Ui24R com sua primeira entrada ao pressionar Enter; nenhuma conexão é presumida. Com mesa ativa, usa o endereço cadastrado ou pede o endereço pelo formulário de conexão. Havendo várias mesas, a pessoa escolhe pelo rótulo. O provedor oferece a chave e os limites do serviço de voz. Os formulários usam a revisão consultada e os campos do catálogo. A ficha Configurações da instalação permite editar os mesmos valores. O teste de mesa apenas lê e a listagem de microfones dispensa captura. A preparação dispensa chamadas ao provedor.

Após testar a conexão, o passo de patch oferece observar a mesa. A pessoa confere cada rota observada e sua diferença para o cadastro, além da quantidade de destinos não reconhecidos. Enter confirma a proposta exibida; P ou Esc dispensa. A confirmação revalida a mesma sessão, autorização e conexão, e uma mudança de geração, revisão ou conexão recusa sem escrita. Encerrar ou dispensar libera a observação. Nenhuma rota desconhecida apaga dados existentes. O inventário das portas do modelo não identifica o que está conectado a elas.

Ao final, se faltar o comando, Enter cria `soundcraft.cmd` na raiz para chamar o executável do projeto com os argumentos recebidos. P dispensa a criação e Esc fecha o assistente. A criação é exclusiva e conserva arquivos existentes. O comando fica disponível nessa pasta, sem alteração do PATH.

A tela final lista os passos pulados ou indica o cadastro das pessoas em Primeiro uso. Enter fecha o assistente e abre o terminal administrativo na mesma janela; Esc apenas fecha.

## Critério de aceite

INSTALADOR-FINAL exige que só Enter abra o terminal administrativo e que a tela final liste o que foi pulado. INSTALADOR-ASSISTENTE exige início sem dependências prévias, consentimento para instalação e comando, retomada, progresso, recusa, repetição e preservação do cadastro e da marca de último pedido nas consultas automáticas. Os testes usam processos simulados, arquivos temporários e Ink, com portas em memória.

## Credencial do Jev

Em 24/12/2026 o usuário escolheu o Gerenciador de Credenciais do Windows. A ficha Configurações da instalação e o passo do provedor no assistente usam o [caso de uso](../aplicacao/casos/instalacao/credencial-jev.md).

A ficha mostra a situação e a origem. Com a chave apenas no ambiente, Guardar no cofre copia a chave com Enter. A pessoa também pode digitar outra chave antes de confirmar. Depois da gravação confirmada, avisa que pode retirar a variável do Windows. Com a chave ausente, a mesma ação permite cadastrá-la. Com chave no cofre, a ação permite substituí-la. A variável permanece intacta.

O campo mostra apenas a máscara. Enter grava, Esc descarta e a ficha consulta de novo ao voltar. Falha limpa a entrada e permite nova tentativa explícita. Em `confirmacao_incerta`, sai do campo, relê a situação e mostra “Não foi possível confirmar a gravação. Confira a situação da chave antes de repetir.”. A chave segue por chamada privada da fronteira da TUI, fora dos argumentos, parâmetros do catálogo, navegação, cadastro, histórico, mensagens, logs, arquivos e contexto do provedor. A CLI só consulta a situação.

## Validação

O critério SEGREDO-NO-COFRE exige porta em memória, entrada nativa simulada e teste da ficha em Ink. Conferir a origem, o alvo e o valor gravado, o cancelamento, a recusa e a ausência de exposição. A escuta, a simulação e os testes de voz leem a chave pela mesma porta: com a entrada no cofre, a variável do Windows deixa de ser necessária.
