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

export async function executarCliRegistrarMusico({ repositorio, id, nome }, { publicar, instalacao }) {
  const resultado = await instalacao.registrarMusico(repositorio, { id, nome });
  publicar(resultado);
  return resultado.estado === "musico_registrado" ? 0 : 1;
}

export async function executarCliEscolherRetorno({ repositorio, ...escolha }, { publicar, instalacao }) {
  const resultado = await instalacao.escolherRetorno(repositorio, escolha);
  publicar(resultado);
  return resultado.estado === "escolha_salva" ? 0 : 1;
}

export async function executarCliConsultarEscolha({ repositorio, musico }, { publicar, instalacao }) {
  const resultado = await instalacao.consultarEscolhaRetorno(repositorio, musico);
  publicar(resultado);
  return resultado.estado === "lido" ? 0 : 1;
}
