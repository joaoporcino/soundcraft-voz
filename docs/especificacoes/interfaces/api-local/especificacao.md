---
nome: "API local para programas externos"
resumo: "Proposta de API HTTP local para que programas como o Holyrics peçam operações do catálogo, e do módulo do Holyrics que a usa."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../indice.md", "../../aplicacao/executor-operacoes.md", "../../dominio/acesso/gestao-acesso.md", "../../dominio/eventos/etapa.md", "https://github.com/holyrics/JSCommunity/tree/main/src/modules/README.md", "https://github.com/holyrics/JSCommunity/tree/main/src/modules/LICENSE.md", "https://github.com/holyrics/jslib/blob/main/README-en.md", "https://github.com/holyrics/API-Server", "http://img.vmix.com/help29/Triggers.html"]
---
## Situação atual

- Entregas: API-LOCAL, HOLYRICS-MODULO

# API local para programas externos

## Objetivo e origem

**Pedido do usuário (24/12/2026):** conectar a aplicação "de forma simples a sistemas como o holyrics, vmix, e outros, de forma que a partir dessas ferramentas já consiga alterar etapas a partir da programacao do evento". Hoje o Holyrics da igreja já fala direto com o websocket da mesa, "permitindo mutar canais, mexer no fade".

**Aprovado para o plano (24/12/2026, "Registrar no plano"):** a API local e um módulo do Holyrics. Nada disto está implementado.

## Divisão de responsabilidades

| Parte | Responsável |
| --- | --- |
| Programação, músicas, escala e o momento do culto | Programa externo |
| Gatilhos: quando pedir | Programa externo |
| Etapas, perfis, cues, canais e retornos | Aplicação |
| Permissão, alvo, efeito e confirmação | Aplicação, pelo executor e pela ACL |

- O programa externo pede uma operação do catálogo, como trocar a etapa ou mutar um canal ou grupo. Ele não recebe acesso à mesa nem ao cadastro.
- A aplicação não copia a programação e não tem motor de gatilhos próprio. Ele só volta a ser avaliado se surgir necessidade que o programa externo não atenda, como igreja sem Holyrics ou regra por horário do evento.
- Cada controle deve ter um só dono. Enquanto o programa externo também escrever direto na mesa, os dois podem desfazer o ajuste um do outro.

## API local

- Expõe o mesmo catálogo das outras interfaces, com exposição explícita por operação. As primeiras são `evento_etapa_trocar`, mute de canal e grupo de mute.
- Cada programa é uma conexão com token próprio e perfil na [ACL](../../dominio/acesso/gestao-acesso.md#acl-única). A identidade vem do token, nunca do corpo do pedido. Cancelar o token de uma conexão não afeta as outras.
- Atende só o próprio computador: o Holyrics da igreja vai rodar no mesmo computador (informado pelo usuário em 24/12/2026). Atender a rede da igreja fica fora desta entrega.
- O token não aparece em log, histórico nem mensagem de erro. A API recusa pedido sem token, com origem de navegador não prevista, com corpo grande demais ou com operação não exposta, sempre sem chamar a mesa.
- O pedido informa valores finais, não variações, para que uma repetição não acumule. Resultado desconhecido não é reenviado.
- O pedido de troca pode exigir a etapa atual esperada. Assim, testar a vinheta de abertura fora de hora não troca a etapa.
- Um modo de aviso informa o que seria feito, sem efeito, para o primeiro uso em um culto.

## Módulo do Holyrics

Módulo em JavaScript instalado no Holyrics, com três partes:

- **Configuração:** endereço da aplicação e token.
- **Ações para gatilhos:** trocar etapa e mutar ou desmutar, sem escrever código.
- **Avisos:** aplicação fechada ou pedido recusado, sem interromper a projeção.

O módulo só faz pedidos. Regras de acesso, números de canal e etapas ficam na aplicação.

### O que a documentação do Holyrics confirma

Consulta de 24/12/2026. Nada foi testado em um Holyrics instalado.

- [Módulos](https://github.com/holyrics/JSCommunity/tree/main/src/modules/README.md) existem desde a versão 2.23.0, com `settings()`, `publicActions()` com parâmetros e uso em gatilhos, e `allowed_requests` com os endereços permitidos.
- [`apiRequest`](https://github.com/holyrics/jslib/blob/main/README-en.md) envia POST com cabeçalhos e corpo. Há temporizador para esperar alguns segundos entre músicas.
- Há gatilhos para música, vídeo, slide de música e item dentro de um título da programação.
- A [licença dos módulos](https://github.com/holyrics/JSCommunity/tree/main/src/modules/LICENSE.md) exige acordo de parceria para distribuir pelo programa módulos que acessem conteúdo pago ou peçam autenticação.
- A [API do Holyrics](https://github.com/holyrics/API-Server) permite ler a programação e a escala. O uso para sugerir evento, etapas e participantes fica para depois.

## Pontos em aberto

- Qual processo mantém a API no ar durante o culto, já que cada interface é um processo próprio.
- Porta, formato das rotas, guarda do token e limite de pedidos.
- Se a configuração do módulo aceita listas de etapas e canais buscadas na aplicação, ou se o nome é digitado.
- Efeito da troca automática nos volumes de retorno: a cue da etapa seguinte os sobrescreve (PU-63).
- vMix: os [gatilhos](http://img.vmix.com/help29/Triggers.html) executam funções do próprio vMix. O caminho para chamar a API não foi confirmado.
- Transição gradual de volume existe na biblioteca da mesa e não é oferecida pela aplicação.
