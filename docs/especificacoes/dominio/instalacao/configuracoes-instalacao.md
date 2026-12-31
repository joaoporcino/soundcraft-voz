---
nome: "Configurações da instalação"
resumo: "Valores comuns à igreja, consultados e alterados no terminal administrativo."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["conexao-mesa.md","../voz/origem-voz.md","../voz/configuracao-servico-voz.md","../../interfaces/cli/especificacao.md","../../interfaces/tui/especificacao.md"]
---
## Situação atual

- Entregas: INTERFACE-TUI, VOZ-PALAVRA-DE-AVISO

# Configurações da instalação

## Configurações comuns

A instalação define a lista, a persistência no documento local, a revisão de cada configuração e a autorização administrativa. O domínio de cada valor mantém suas regras. Dados de pessoas, eventos individuais e perfis ficam fora da lista.

- [Conexão de rede](conexao-mesa.md) em `cadastros.conexoesMesa`, por mesa ativa.
- [Palavra de aviso](../voz/origem-voz.md#palavra-de-aviso) em `cadastros.palavraDeAviso`.
- [Limite sem pedido](../eventos/calendario.md) em `cadastros.limiteInatividadeEventoSemData`.
- [Serviço de voz](../voz/configuracao-servico-voz.md) em `cadastros.servicoVoz`.

`instalacao_configuracoes_consultar` devolve `lido` e `configuracoes` com `conexoes` (mesa, nome, rótulo, conexão ou ausência e, havendo conexão, `simulada`: o endereço é deste computador, onde só o simulador atende), `aviso`, `limite` e `servico`. A consulta não altera as configurações. A ficha do [terminal](../../interfaces/tui/especificacao.md) abre os formulários de cada configuração. A [CLI](../../interfaces/cli/especificacao.md) oferece a mesma consulta. Somente o administrador local pode consultar e definir. Caminhos e limites técnicos ficam fora da voz.
