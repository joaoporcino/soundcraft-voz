import { permitirRestauracaoLocal } from "../aplicacao/casos-de-uso/acesso/index.js";
import { idEventoAtual } from "../aplicacao/casos-de-uso/eventos/index.js";

export function criarAcessoRestauracaoPiloto({ banco, terminal }) {
  return permitirRestauracaoLocal({ terminal, eventoAtual: banco?.eventos && (() => idEventoAtual(banco)) });
}
