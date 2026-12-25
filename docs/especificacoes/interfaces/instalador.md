---
nome: "Instalador no terminal"
resumo: "Fichas dos adapters, preparação da instalação e credencial do Jev."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../aplicacao/casos/instalacao/credencial-jev.md", "../aplicacao/casos/instalacao/passos-instalacao.md"]
---
## Situação atual

- Entregas: INSTALADOR, INTERFACE-TUI

# Instalador no terminal

## Fichas dos adapters

O assistente recebe as fichas estáticas de [instalacao-fichas.js](../../../src/integracoes/adapters/instalacao-fichas.js). Cada uma declara ID, tipo, nome, operação, nomes dos campos, segredos por nome, requisitos e teste. O formulário usa os parâmetros da operação registrada. A revisão vem da consulta. Com uma ficha por tipo, a seleção é automática.

- Mesa `fork-fixado`. A operação `conexao_mesa_salvar` recebe mesa e endereço. O teste observa a conexão cadastrada.
- Interpretação `jev`. A operação `instalacao_servico_voz_definir` recebe os limites da interpretação. O teste consulta a presença da credencial `jev` e os limites locais.
- Transcrição `parakeet-local`. A mesma operação recebe os caminhos calculados de Python e modelo. O teste verifica os arquivos e a configuração. Os requisitos de captura e transcrição vêm dos dois arquivos do projeto.

O [caso de uso](../aplicacao/casos/instalacao/passos-instalacao.md) fornece a ordem, a consulta e a execução explícita. A tela pode pular um passo e consultar novamente ao reabrir. O início por duplo clique e a tela ficam para a próxima fatia.

## Credencial do Jev

Em 24/12/2026 o usuário escolheu o Gerenciador de Credenciais do Windows. A ficha Configurações da instalação e o passo do provedor no futuro assistente usam o [caso de uso](../aplicacao/casos/instalacao/credencial-jev.md). O assistente ainda depende de implementação.

A ficha mostra a situação e a origem. Com a chave apenas no ambiente, Guardar no cofre pede que a pessoa digite a chave. Depois da gravação confirmada, avisa que pode retirar a variável do Windows. Com a chave ausente, a mesma ação permite cadastrá-la. Com chave no cofre, a ação permite substituí-la. A variável permanece intacta.

O campo mostra apenas a máscara. Enter grava, Esc descarta e a ficha consulta de novo ao voltar. Falha limpa a entrada e permite nova tentativa explícita. A chave segue por chamada privada da fronteira da TUI, fora dos argumentos, parâmetros do catálogo, navegação, cadastro, histórico, mensagens, logs, arquivos e contexto do provedor. A CLI só consulta a situação.

## Validação

O critério SEGREDO-NO-COFRE exige porta em memória, entrada nativa simulada e teste da ficha em Ink. Conferir a origem, o alvo e o valor gravado, o cancelamento, a recusa e a ausência de exposição. A voz ainda usa o ambiente até receber a porta.
