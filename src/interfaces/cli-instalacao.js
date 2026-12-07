import { consultarCadastroInstalacao, registrarCadastroInstalacao } from "../aplicacao/cadastro-instalacao.js";
import { criarRepositorioInstalacaoJson } from "../integracoes/repositorio-instalacao-json.js";

export async function executarCliRegistroInstalacao({ arquivo, repositorio }, { publicar }) {
  const resultado = await registrarCadastroInstalacao({
    origem: criarRepositorioInstalacaoJson(arquivo),
    repositorio: criarRepositorioInstalacaoJson(repositorio),
  });
  publicar(resultado);
  return resultado.estado === "registrado" ? 0 : 1;
}

export async function executarCliConsultaInstalacao({ repositorio }, { publicar }) {
  const resultado = await consultarCadastroInstalacao(criarRepositorioInstalacaoJson(repositorio));
  publicar(resultado);
  return resultado.estado === "lido" ? 0 : 1;
}
