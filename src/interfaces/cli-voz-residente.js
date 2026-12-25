/** Entrada da CLI para o residente de voz. */
const DESCARTES = Object.freeze({
  sem_palavra: "a frase não começou com a palavra de aviso",
  palavra_sem_pedido: "ouvi só a palavra de aviso e o pedido não veio a tempo",
  sem_fala: "não reconheci fala no som",
  trecho_curto: "som curto demais",
  trecho_longo: "fala longa demais",
  falha_transcricao: "a transcrição falhou",
  fila_cheia: "há falas demais na fila",
  espera_excedida: "demorou demais na fila",
  sem_pessoa: "o microfone está sem pessoa",
  invalidado: "o cadastro ou o evento mudou durante a fala",
  falha: "falha ao tratar o som",
});

function linhaDeEscuta(evento) {
  const { tipo, pessoa, estado, motivo, vias, palavra, endereco, envio, contadores } = evento;
  const texto = (valor) => String(valor).replace(/[\p{Cc}\u2028\u2029]/gu, " ");
  if (tipo === "aviso") {
    const entradas = vias.map((via) =>
      `${via.microfone ?? via.dispositivo} (${via.api}, via ${via.via}) · ${via.pessoa ?? "sem pessoa"}`);
    return texto(`Escuta de ${entradas.join(", ")}. Palavra de aviso “${palavra}”. Mesa ${endereco}. ${envio}`);
  }
  if (tipo === "escutando") return texto(`Escutando. Diga “${palavra}” e o pedido na mesma frase, sem pausa.`);
  if (tipo === "palavra_ouvida") return texto(`Ouvi “${palavra}”. Diga o pedido.`);
  if (tipo === "descarte") return `Descartado: ${DESCARTES[motivo] ?? motivo}.`;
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
