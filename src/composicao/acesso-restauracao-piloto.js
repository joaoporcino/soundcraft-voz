import { ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";
import { idEventoAtual } from "../aplicacao/casos-de-uso/eventos/index.js";

/** Restauração pelo terminal local: exige o evento atual e nega se ele mudar durante a sessão. */
export function criarAcessoRestauracaoPiloto({ banco, terminal }) {
  if (!banco?.eventos || !ehTerminalLocal(terminal)) return undefined;
  let contexto;
  // Cadastro ilegível não concede a restauração nem impede a sessão sem ela.
  try { contexto = idEventoAtual(banco); } catch { return undefined; }
  if (!contexto) return Object.assign(() => () => false, { recusa: "sem_evento_atual" });
  return () => () => idEventoAtual(banco) === contexto;
}
