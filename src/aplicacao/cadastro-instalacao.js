import { campoInvalidoCadastroInstalacao } from "../dominio/instalacao/cadastro-instalacao.js";

export async function consultarCadastroInstalacao(repositorio) {
  const leitura = await repositorio.ler();
  if (leitura.estado !== "lido") return leitura;
  const campo = campoInvalidoCadastroInstalacao(leitura.cadastro);
  return campo === null ? leitura : { estado: "cadastro_invalido", campo };
}

export async function registrarCadastroInstalacao({ origem, repositorio }) {
  const leitura = await consultarCadastroInstalacao(origem);
  if (leitura.estado !== "lido") return leitura;
  const { cadastro } = leitura;
  const resultado = await repositorio.registrar(cadastro);
  return resultado.estado === "registrado" ? { ...resultado, mesa: cadastro.mesa.id } : resultado;
}
