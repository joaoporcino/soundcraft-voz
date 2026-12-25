/** Entrada da CLI para o residente de voz. */
function linhaDeEscuta(evento) {
  const { tipo, pessoa, estado, motivo, vias, palavra, endereco, envio, contadores } = evento;
  const texto = (valor) => String(valor).replace(/[\p{Cc}\u2028\u2029]/gu, " ");
  if (tipo === "aviso") {
    const entradas = vias.map((via) =>
      `${via.microfone ?? via.dispositivo} (${via.api}, via ${via.via}) · ${via.pessoa ?? "sem pessoa"}`);
    return texto(`Escuta de ${entradas.join(", ")}. Palavra de aviso “${palavra}”. Mesa ${endereco}. ${envio}`);
  }
  if (tipo) return texto([tipo, pessoa ?? evento.microfone, estado, motivo, evento.registro].filter(Boolean).join(" · "));
  if (contadores) return `${estado} · ${Object.entries(contadores).map(([nome, n]) => nome + "=" + n).join(" ")}`;
  return JSON.stringify(evento);
}
export async function executarCliEscuta({ mesa, cadastro }, {
  publicar, ambiente, fetchJev, sinalAbortar, registro, cadastros, vozResidente, segredos, terminal, instalacao,
}) {
  const { escutarMicrofones } = await import("../composicao/voz-residente.js");
  const anunciar = (evento) => publicar(evento, linhaDeEscuta(evento));
  const resultado = await escutarMicrofones({ mesa, cadastro, sinal: sinalAbortar }, {
    ...vozResidente, banco: cadastros, ambiente, fetchImpl: fetchJev, registro, aoEvento: anunciar, segredos, terminal, caminhoBanco: instalacao.caminhoPadrao,
  });
  anunciar(resultado);
  return resultado.estado === "cancelado" ? 0 : 1;
}

export async function executarCliResidenteVoz({
  config: arquivo, mesa, audios, cadastro, passo, "prazo-ms": prazoMs, "maximo-na-fila": maximoNaFila,
  "espera-maxima-ms": esperaMaximaMs, "autorizar-local": autorizarLocal, "autorizar-jev": autorizarJev,
}, { publicar, ambiente, fetchJev, sinalAbortar, registro, cadastros, vozResidente, segredos }) {
  const { simularResidenteVoz } = await import("../composicao/voz-residente.js");
  const resultado = await simularResidenteVoz({
    arquivo, mesa, audios, cadastro, passo, prazoMs, maximoNaFila, esperaMaximaMs, autorizarLocal, autorizarJev, sinal: sinalAbortar,
  }, {
    ...vozResidente, banco: cadastros, ambiente, fetchImpl: fetchJev, registro, aoEvento: publicar, segredos,
  });
  publicar(resultado);
  return resultado.estado === "concluido" ? 0 : 1;
}
