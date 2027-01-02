import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  atualizarCanaisFonteInstalacao, atualizarMapeamentoRetornoInstalacao, atualizarPortaInstalacao,
  consultarCadastroInstalacao, consultarOpcoesRetorno, consultarTopologiaInstalacao, criarCadastroInicial, explicarFalhaCadastro,
  registrarCadastroInstalacao,
} from "../aplicacao/casos-de-uso/instalacao/index.js";
import {
  consultarEscolhaRetornoLocal, escolherRetornoLocal, registrarMusicoLocal,
} from "../aplicacao/casos-de-uso/instalacao/index.js";
import { criarRepositorioInstalacaoJson } from "../integracoes/repositorio-instalacao-json.js";
import { criarBancoLocalJson } from "../integracoes/banco-local-json.js";

const CADASTRO_LOCAL = fileURLToPath(new URL("../../dados/instalacao.local.json", import.meta.url));

export function criarComposicaoInstalacao({
  caminhoPadrao = CADASTRO_LOCAL,
  criarRepositorio = criarRepositorioInstalacaoJson,
  relogio,
} = {}) {
  const padrao = criarRepositorio(caminhoPadrao);
  const repositorio = (caminho) => caminho === undefined ? padrao : criarRepositorio(caminho);
  return Object.freeze({
    banco: criarBancoLocalJson(padrao, { relogio }),
    caminhoPadrao,
    registrar({ arquivo, destino }) {
      return registrarCadastroInstalacao({
        origem: criarRepositorioInstalacaoJson(arquivo),
        repositorio: repositorio(destino),
      });
    },
    criarInicial() {
      return criarCadastroInicial(padrao);
    },
    ler(caminho) {
      return consultarCadastroInstalacao(repositorio(caminho));
    },
    topologia() {
      return consultarTopologiaInstalacao(padrao);
    },
    /** Texto legível para falha do arquivo em uso; `undefined` quando a falha é outra. */
    explicarFalha(resultado, { caminho, diagnosticar } = {}) {
      return explicarFalhaCadastro(resultado, repositorio(caminho), resolve(caminho ?? caminhoPadrao), { diagnosticar });
    },
    opcoesRetorno(caminho) {
      return consultarOpcoesRetorno(repositorio(caminho));
    },
    atualizarPorta(caminho, dados) {
      return atualizarPortaInstalacao(repositorio(caminho), dados);
    },
    atualizarCanaisFonte(caminho, dados) {
      return atualizarCanaisFonteInstalacao(repositorio(caminho), dados);
    },
    atualizarMapeamentoRetorno(caminho, dados) {
      return atualizarMapeamentoRetornoInstalacao(repositorio(caminho), dados);
    },
    registrarMusico(caminho, dados) {
      return registrarMusicoLocal(repositorio(caminho), dados);
    },
    escolherRetorno(caminho, dados) {
      return escolherRetornoLocal(repositorio(caminho), dados);
    },
    consultarEscolhaRetorno(caminho, musico) {
      return consultarEscolhaRetornoLocal(repositorio(caminho), musico);
    },
  });
}
