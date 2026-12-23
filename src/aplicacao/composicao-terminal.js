import { criarCatalogoGestaoCadastros, criarConsultaTopologiaInstalacao } from "./catalogo-gestao-cadastros.js";
import { criarCatalogoOperacoesMesa } from "./catalogo-operacoes-mesa.js";
import { contextoOperadorPiloto } from "./catalogo-operacoes-piloto.js";
import { criarComposicaoInstalacao } from "./composicao-instalacao.js";
import { criarComposicaoOperacoesMesa } from "./composicao-operacoes-mesa.js";
import { criarComposicaoRegistroPiloto } from "./composicao-registro-piloto.js";

/** Registros do catálogo comum que não dependem de uma interface; a CLI e o terminal partem deles. */
export function criarOperacoesComuns() {
  return [...criarCatalogoOperacoesMesa(), ...criarCatalogoGestaoCadastros(),
    criarConsultaTopologiaInstalacao({ modoLocal: contextoOperadorPiloto.modo })];
}

/** Histórico local de pedidos, quando o ambiente o habilita. */
export function criarRegistroDoAmbiente({ ambiente, banco, operador }) {
  const caminho = ambiente.SOUNDCRAFT_REGISTRO;
  return caminho ? criarComposicaoRegistroPiloto({ caminho, banco, operador }) : undefined;
}

/**
 * Composição comum da CLI e do terminal: só aqui o ambiente escolhe o armazenamento.
 * Operador local com o mesmo mecanismo de identidade nas duas interfaces (PU-16 e PU-24).
 */
export function criarComposicaoTerminal({ ambiente }) {
  const instalacao = criarComposicaoInstalacao({ caminhoPadrao: ambiente.SOUNDCRAFT_BANCO || undefined });
  const banco = instalacao.banco;
  const operador = ambiente.SOUNDCRAFT_OPERADOR?.trim() ? ambiente.SOUNDCRAFT_OPERADOR : undefined;
  const registro = criarRegistroDoAmbiente({ ambiente, banco, operador });
  return Object.freeze({
    instalacao,
    cadastros: banco,
    operador,
    operacoesMesa: operador ? criarComposicaoOperacoesMesa({ banco, mesa: undefined, operador }) : undefined,
    ator: contextoOperadorPiloto,
    registros: criarOperacoesComuns(),
    contexto: Object.freeze({
      instalacao, cadastros: banco, operador, ator: contextoOperadorPiloto, ...(registro ? { registro } : {}),
    }),
  });
}
