import { criarCatalogoGestaoCadastros } from "./catalogo-gestao-cadastros.js";
import { criarCatalogoOperacoesMesa } from "./catalogo-operacoes-mesa.js";
import { contextoOperadorPiloto } from "./catalogo-operacoes-piloto.js";
import { criarComposicaoInstalacao } from "./composicao-instalacao.js";

/** Registros do catálogo comum que não dependem de uma interface; a CLI e o terminal partem deles. */
export function criarOperacoesComuns() {
  return [...criarCatalogoOperacoesMesa(), ...criarCatalogoGestaoCadastros()];
}

/** Banco, operador local e registros do terminal, com o mesmo mecanismo de identidade da CLI (PU-16 e PU-24). */
export function criarComposicaoTerminal({ ambiente }) {
  const instalacao = criarComposicaoInstalacao({ caminhoPadrao: ambiente.SOUNDCRAFT_BANCO || undefined });
  const operador = ambiente.SOUNDCRAFT_OPERADOR?.trim() ? ambiente.SOUNDCRAFT_OPERADOR : undefined;
  return Object.freeze({
    operador,
    ator: contextoOperadorPiloto,
    registros: criarOperacoesComuns(),
    contexto: Object.freeze({ cadastros: instalacao.banco, operador, ator: contextoOperadorPiloto }),
  });
}
