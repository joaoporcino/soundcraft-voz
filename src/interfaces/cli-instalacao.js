export async function executarCliRegistroInstalacao({ arquivo, repositorio }, { publicar, instalacao }) {
  const resultado = await instalacao.registrar({ arquivo, destino: repositorio });
  publicar(resultado);
  return resultado.estado === "registrado" ? 0 : 1;
}

export async function executarCliConsultaInstalacao({ repositorio }, { publicar, instalacao }) {
  const resultado = await instalacao.ler(repositorio);
  publicar(resultado);
  return resultado.estado === "lido" ? 0 : 1;
}

export async function executarCliOpcoesRetorno({ repositorio }, { publicar, instalacao }) {
  const resultado = await instalacao.opcoesRetorno(repositorio);
  publicar(resultado);
  return resultado.estado === "lido" ? 0 : 1;
}
