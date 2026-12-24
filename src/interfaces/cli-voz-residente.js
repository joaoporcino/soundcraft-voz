/** Entrada da CLI para a simulação do residente de voz: entrega argumentos, ambiente e portas à composição. */
export async function executarCliResidenteVoz({
  config: arquivo, mesa, audios, cadastro, passo, "prazo-ms": prazoMs, "maximo-na-fila": maximoNaFila,
  "espera-maxima-ms": esperaMaximaMs, "autorizar-local": autorizarLocal, "autorizar-jev": autorizarJev,
}, { publicar, ambiente, fetchJev, sinalAbortar, registro, cadastros, vozResidente }) {
  const { simularResidenteVoz } = await import("../composicao/voz-residente.js");
  const resultado = await simularResidenteVoz({
    arquivo, mesa, audios, cadastro, passo, prazoMs, maximoNaFila, esperaMaximaMs, autorizarLocal, autorizarJev, sinal: sinalAbortar,
  }, {
    ...vozResidente, banco: cadastros, ambiente, fetchImpl: fetchJev, registro, aoEvento: publicar,
  });
  publicar(resultado);
  return resultado.estado === "concluido" ? 0 : 1;
}
