/**
 * Regra única de identidade do terminal local (CLI e TUI): quem usa o terminal é administrador.
 * A identidade não é uma pessoa e só vale a instância criada aqui, pela composição do terminal.
 * Contrato: docs/especificacoes/aplicacao/casos/acesso/identificar-terminal-local.md.
 */
const identidades = new WeakSet();

/** Somente a composição do terminal chama. Voz e harness nunca recebem este valor. */
export function criarIdentidadeTerminal() {
  const identidade = Object.freeze({ ator: "terminal-local" });
  identidades.add(identidade);
  return identidade;
}

/** Cópia, objeto parecido ou texto são recusados. */
export function ehTerminalLocal(valor) {
  return identidades.has(valor);
}

/** Porta de acesso do terminal para o executor de operações; outro ator não é atendido. */
export function acessoDoTerminal(identidade) {
  if (!ehTerminalLocal(identidade)) throw new TypeError("identidade_de_terminal_invalida");
  return Object.freeze({ permite: async (pedido) => pedido?.ator === identidade.ator });
}
