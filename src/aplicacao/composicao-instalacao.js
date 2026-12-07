import { fileURLToPath } from "node:url";
import {
  consultarCadastroInstalacao, consultarOpcoesRetorno, registrarCadastroInstalacao,
} from "./cadastro-instalacao.js";
import { criarRepositorioInstalacaoJson } from "../integracoes/repositorio-instalacao-json.js";

const CADASTRO_LOCAL = fileURLToPath(new URL("../../dados/instalacao.local.json", import.meta.url));

export function criarComposicaoInstalacao({
  caminhoPadrao = CADASTRO_LOCAL,
  criarRepositorio = criarRepositorioInstalacaoJson,
} = {}) {
  const repositorio = (caminho) => criarRepositorio(caminho ?? caminhoPadrao);
  return Object.freeze({
    registrar({ arquivo, destino }) {
      return registrarCadastroInstalacao({
        origem: criarRepositorioInstalacaoJson(arquivo),
        repositorio: repositorio(destino),
      });
    },
    ler(caminho) {
      return consultarCadastroInstalacao(repositorio(caminho));
    },
    opcoesRetorno(caminho) {
      return consultarOpcoesRetorno(repositorio(caminho));
    },
  });
}
