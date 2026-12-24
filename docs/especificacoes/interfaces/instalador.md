---
nome: "Instalador no terminal"
resumo: "Consulta e gravação da credencial do Jev na instalação local."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../aplicacao/casos/instalacao/credencial-jev.md"]
---
## Situação atual

- Entregas: INSTALADOR, INTERFACE-TUI

# Instalador no terminal

## Credencial do Jev

Em 24/12/2026 o usuário escolheu o Gerenciador de Credenciais do Windows. A ficha Configurações da instalação e o passo do provedor no futuro assistente usam o [caso de uso](../aplicacao/casos/instalacao/credencial-jev.md). O assistente ainda depende de implementação.

A ficha mostra a situação e a origem. Com a chave apenas no ambiente, Guardar no cofre pede que a pessoa digite a chave. Depois da gravação confirmada, avisa que pode retirar a variável do Windows. Com a chave ausente, a mesma ação permite cadastrá-la. Com chave no cofre, a ação permite substituí-la. A variável permanece intacta.

O campo mostra apenas a máscara. Enter grava, Esc descarta e a ficha consulta de novo ao voltar. Falha limpa a entrada e permite nova tentativa explícita. A chave segue por chamada privada da fronteira da TUI, fora dos argumentos, parâmetros do catálogo, navegação, cadastro, histórico, mensagens, logs, arquivos e contexto do provedor. A CLI só consulta a situação.

## Validação

O critério SEGREDO-NO-COFRE exige porta em memória, entrada nativa simulada e teste da ficha em Ink. Conferir a origem, o alvo e o valor gravado, o cancelamento, a recusa e a ausência de exposição. A voz ainda usa o ambiente até receber a porta.
