/** Entrada da CLI para o residente de voz. */
const DESCARTES = Object.freeze({
  sem_palavra: "a frase não começou com a palavra de aviso",
  palavra_sem_pedido: "ouvi só a palavra de aviso e o pedido não veio a tempo",
  sem_fala: "não reconheci fala no som",
  trecho_curto: "som curto demais",
  trecho_longo: "fala longa demais",
  falha_transcricao: "a transcrição falhou",
  pedido_incompleto: "não entendi uma parte do pedido; diga de novo",
  fila_cheia: "há falas demais na fila",
  espera_excedida: "demorou demais na fila",
  sem_pessoa: "o microfone está sem pessoa",
  invalidado: "o cadastro ou o evento mudou durante a fala",
  falha: "falha ao tratar o som",
});

/** O que dizer depois de uma dúvida, por motivo do laço. */
const DUVIDAS = Object.freeze({
  acao_indefinida: "Não identifiquei o que fazer; diga a ação, por exemplo aumentar, diminuir ou silenciar.",
  alvo_indefinido: "Não identifiquei o canal ou a saída; use o nome que está no cadastro.",
  valor_indefinido: "Aumentar ou diminuir quanto? Diga o valor.",
  confianca_baixa: "Não entendi com segurança; repita dizendo a ação, o canal e o valor.",
  pedido_ambiguo: "O que entendi não bateu com o que foi dito; repita com uma ação por vez.",
  rotulo_ambiguo: "Há mais de um alvo com o mesmo nome; diferencie os nomes no cadastro.",
  tipo_do_pedido_indefinido: "Não sei se é pedido de som ou de cadastro; diga um de cada vez.",
});

const texto = (valor) => String(valor).replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, " ");
const numero = (valor, casas) => valor.toFixed(casas).replace(".", ",");

/** Uma linha por trecho do teste, por que foi descartado ou o pedido que se fechou. */
function linhaDeTrecho({
  pessoa, via, motivo, completo, transcrito, reconhecida, depoisDaPalavra, continuacao, pedido, duracaoMs, nivelDbfs,
}) {
  if (motivo) return `Descartado: ${DESCARTES[motivo] ?? motivo}.`;
  if (completo !== undefined) return texto(`Pedido completo: “${completo}”`);
  const partes = [`Entendi “${transcrito}”`, continuacao ? "continuação"
    : depoisDaPalavra ? "depois da palavra" : reconhecida ? "palavra reconhecida" : "palavra não reconhecida"];
  if (pedido !== undefined) partes.push(`pedido “${pedido}”`);
  else if (reconhecida && !continuacao) partes.push("aguardando o pedido");
  if (pedido !== undefined || continuacao) partes.push("parte do pedido");
  partes.push(`${numero(duracaoMs / 1000, 1)} s`, `${numero(nivelDbfs, 0)} dBFS`, `${pessoa}, via ${via}`);
  return texto(partes.join(" · "));
}

function linhaDeTeste(evento) {
  const { tipo, vias } = evento;
  if (tipo === "trecho") return linhaDeTrecho(evento);
  if (tipo === "aviso") {
    const entradas = vias.map((via) =>
      `${via.microfone ?? via.dispositivo} (${via.api}, via ${via.via}) · ${via.pessoa ?? "sem pessoa"}`);
    const fim = evento.fim ? ` Diga “${texto(evento.fim)}” para fechar o pedido.` : "";
    return `Teste do microfone. Nada é gravado nem enviado. Fale; Ctrl+C encerra.${fim}\n${texto(`Escuta de ${entradas.join(", ")}.`)}`;
  }
  return linhaDeEscuta(evento);
}

function linhaDeEscuta(evento) {
  const { tipo, pessoa, estado, motivo, vias, palavra, endereco, envio, contadores } = evento;
  if (tipo === "aviso") {
    const entradas = vias.map((via) =>
      `${via.microfone ?? via.dispositivo} (${via.api}, via ${via.via}) · ${via.pessoa ?? "sem pessoa"}`);
    return texto(`Escuta de ${entradas.join(", ")}. Palavra de aviso “${palavra}”. Mesa ${endereco}. ${envio}`);
  }
  if (tipo === "escutando" && evento.fim) return texto(`Escutando. Diga “${palavra}”, o pedido e “${evento.fim}” para concluir.`);
  if (tipo === "escutando") return texto(`Escutando. Diga “${palavra}” e o pedido. Se fizer uma pausa, comece o pedido em até 5 segundos.`);
  if (tipo === "palavra_ouvida") return texto(`Ouvi “${palavra}”. Diga o pedido.`);
  if (tipo === "confirmacao_solicitada") {
    const parametros = Object.entries(evento.parametros ?? {})
      .map(([chave, valor]) => `${chave}: ${typeof valor === "object" ? JSON.stringify(valor) : valor}`).join(", ");
    return texto(`Confirme a ação ${evento.posicao} (${evento.operacao}), ${parametros}. Diga “confirmo” ou “cancelo” na mesma via.`);
  }
  if (tipo === "descarte") return `Descartado: ${DESCARTES[motivo] ?? motivo}.`;
  if (tipo === "pedido_entendido") return `Pedido de ${texto(pessoa)}: “${texto(evento.pedido)}”.`;
  if (tipo === "pedido" && estado === "duvida") {
    // Os motivos da guarda do cadastro não têm frase própria.
    const frase = DUVIDAS[motivo] ?? `Motivo: ${String(motivo).replaceAll("_", " ")}.`;
    return texto([`Pedido de ${pessoa}: dúvida. ${frase}`, evento.registro].filter(Boolean).join(" · "));
  }
  if (tipo === "pedido" && (evento.acoes?.length || evento.pendentes?.length)) {
    const detalhes = [
      ...(evento.acoes ?? []).map((acao) => `  ${acao.posicao}. ${acao.operacao ?? acao.operacao_id}: ${acao.resultado ?? acao.estado}${acao.motivo ? ` (${acao.motivo})` : ""}${acao.consulta ? ` · ${JSON.stringify(acao.consulta)}` : ""}`),
      ...(evento.pendentes ?? []).map((acao) => `  ${acao.posicao}. ${acao.operacao ?? acao.operacao_id}: não tentada`),
    ];
    const mudouConexao = evento.acoes?.some((acao) => (acao.operacao ?? acao.operacao_id) === "conexao_mesa_salvar"
      && (acao.resultado ?? acao.estado) === "concluido");
    return texto([tipo, pessoa, estado, motivo, evento.registro].filter(Boolean).join(" · "))
      + "\n" + detalhes.map(texto).join("\n")
      + (mudouConexao ? "\nConexão alterada. Reinicie a escuta para usar a nova configuração." : "");
  }
  if (tipo) return texto([tipo, pessoa ?? evento.microfone, estado, motivo, evento.registro].filter(Boolean).join(" · "));
  if (contadores) return `${estado} · ${Object.entries(contadores).map(([nome, n]) => nome + "=" + n).join(" ")}`;
  return JSON.stringify(evento);
}
export async function executarCliEscuta({ mesa, cadastro, encerramento }, {
  publicar, ambiente, fetchJev, sinalAbortar, registro, cadastros, vozResidente, segredos, terminal, instalacao,
}) {
  const { escutarMicrofones } = await import("../composicao/voz-residente.js");
  // O texto do pedido é só da linha legível: o evento publicado, que é o do `--json`, sai sem ele.
  const anunciar = (evento) => {
    const publicado = { ...evento };
    delete publicado.pedido;
    publicar(publicado, linhaDeEscuta(evento));
    return true;
  };
  const resultado = await escutarMicrofones({ mesa, cadastro, encerramento, sinal: sinalAbortar }, {
    ...vozResidente, banco: cadastros, ambiente, fetchImpl: fetchJev, registro, aoEvento: anunciar, segredos, terminal, caminhoBanco: instalacao.caminhoPadrao,
  });
  anunciar(resultado);
  return resultado.estado === "cancelado" ? 0 : 1;
}

export async function executarCliTesteEscuta({ encerramento }, { publicar, ambiente, sinalAbortar, cadastros, vozResidente }) {
  const { testarMicrofones } = await import("../composicao/voz-residente.js");
  const anunciar = (evento) => publicar(evento, linhaDeTeste(evento));
  const resultado = await testarMicrofones({ sinal: sinalAbortar, encerramento }, {
    ...vozResidente, banco: cadastros, ambiente, aoEvento: anunciar,
  });
  anunciar(resultado);
  return resultado.estado === "cancelado" ? 0 : 1;
}

export async function executarCliResidenteVoz({
  encerramento,
  config: arquivo, mesa, audios, cadastro, passo, "prazo-ms": prazoMs, "maximo-na-fila": maximoNaFila,
  "espera-maxima-ms": esperaMaximaMs, "autorizar-local": autorizarLocal, "autorizar-jev": autorizarJev,
}, { publicar, ambiente, fetchJev, sinalAbortar, registro, cadastros, vozResidente, segredos }) {
  const { simularResidenteVoz } = await import("../composicao/voz-residente.js");
  const resultado = await simularResidenteVoz({
    arquivo, mesa, audios, cadastro, passo, prazoMs, maximoNaFila, esperaMaximaMs, autorizarLocal, autorizarJev, sinal: sinalAbortar, encerramento,
  }, {
    ...vozResidente, banco: cadastros, ambiente, fetchImpl: fetchJev, registro,
    aoEvento: (evento) => { publicar(evento); return true; }, segredos,
  });
  publicar(resultado);
  return resultado.estado === "concluido" ? 0 : 1;
}
