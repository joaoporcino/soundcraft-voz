import { criarIdentidadeTerminal } from "./casos-de-uso/acesso/index.js";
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
export function criarRegistroDoAmbiente({ ambiente, banco, terminal }) {
  const caminho = ambiente.SOUNDCRAFT_REGISTRO;
  return caminho ? criarComposicaoRegistroPiloto({ caminho, banco, terminal }) : undefined;
}

/**
 * Composição comum da CLI e do terminal: só aqui o ambiente escolhe o armazenamento.
 * Quem usa o terminal é administrador, com a mesma identidade nas duas interfaces; o ambiente não a escolhe.
 */
export function criarComposicaoTerminal({ ambiente }) {
  const instalacao = criarComposicaoInstalacao({ caminhoPadrao: ambiente.SOUNDCRAFT_BANCO || undefined });
  const banco = instalacao.banco;
  const terminal = criarIdentidadeTerminal();
  const registro = criarRegistroDoAmbiente({ ambiente, banco, terminal });
  return Object.freeze({
    instalacao,
    cadastros: banco,
    terminal,
    operacoesMesa: criarComposicaoOperacoesMesa({ banco, mesa: undefined, terminal }),
    ator: contextoOperadorPiloto,
    registros: criarOperacoesComuns(),
    contexto: Object.freeze({
      instalacao, cadastros: banco, terminal, ator: contextoOperadorPiloto, ...(registro ? { registro } : {}),
    }),
  });
}
