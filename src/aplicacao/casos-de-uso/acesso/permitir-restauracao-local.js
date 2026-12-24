/**
 * Restauração pelo terminal local: fixa o evento atual na abertura e nega se ele mudar durante a sessão.
 * Contrato: docs/especificacoes/aplicacao/casos/acesso/permitir-restauracao-local.md.
 */
import { ehTerminalLocal } from "./identificar-terminal-local.js";

export function permitirRestauracaoLocal({ terminal, eventoAtual }) {
  if (!eventoAtual || !ehTerminalLocal(terminal)) return undefined;
  let contexto;
  // Cadastro ilegível não concede a restauração nem impede a sessão sem ela.
  try { contexto = eventoAtual(); } catch { return undefined; }
  if (!contexto) return Object.assign(() => () => false, { recusa: "sem_evento_atual" });
  return () => () => eventoAtual() === contexto;
}
