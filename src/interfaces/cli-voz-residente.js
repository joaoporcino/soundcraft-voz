/** Entrada da CLI para o residente de voz. */
import { createInterface } from "node:readline";
import { AJUSTES_DETECTOR_DE_FALA, LIMIAR_AUTOMATICO } from "../dominio/voz/detector-de-fala.js";
import { linhaConferenciaPatch } from "./tui/conferencia-patch-texto.js";
import { linhaDaGravacao } from "./tui/gravacao-texto.js";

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
  pergunta_nao_reconhecida: "Não entendi a pergunta e nada foi alterado; pergunte, por exemplo, como está o canal 5.",
});

const texto = (valor) => String(valor).replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, " ");
/** Folga sobre os 10 dB abaixo dos quais o erro disparou na medição sintética (contrato do Parakeet). */
const RELACAO_MINIMA_DB = 15;
const numero = (valor, casas) => valor.toFixed(casas).replace(".", ",");

/** Uma linha por trecho do teste, por que foi descartado ou o pedido que se fechou. */
function linhaDeTrecho({
  pessoa, via, motivo, completo, transcrito, reconhecida, depoisDaPalavra, continuacao, pedido, duracaoMs, nivelDbfs, ruidoDbfs, saturado,
}) {
  if (motivo) return `Descartado: ${DESCARTES[motivo] ?? motivo}.`;
  if (completo !== undefined) return texto(`Pedido completo: “${completo}”`);
  const partes = [`Entendi “${transcrito}”`, continuacao ? "continuação"
    : depoisDaPalavra ? "depois da palavra" : reconhecida ? "palavra reconhecida" : "palavra não reconhecida"];
  if (pedido !== undefined) partes.push(`pedido “${pedido}”`);
  else if (reconhecida && !continuacao) partes.push("aguardando o pedido");
  if (pedido !== undefined || continuacao) partes.push("parte do pedido");
  partes.push(`${numero(duracaoMs / 1000, 1)} s`, `${numero(nivelDbfs, 0)} dBFS`);
  if (ruidoDbfs !== undefined) partes.push(`ruído ${numero(ruidoDbfs, 0)} dBFS`);
  partes.push(`${pessoa}, via ${via}`);
  const dica = saturado ? "Sinal saturado: reduza o ganho de entrada ou afaste o microfone."
    : ruidoDbfs !== undefined && nivelDbfs - ruidoDbfs < RELACAO_MINIMA_DB
      ? "Voz perto do ruído: aproxime o microfone ou reduza o som ao redor." : undefined;
  if (dica) partes.push(dica);
  return texto(partes.join(" · "));
}

function linhaDeTeste(evento) {
  const { tipo, vias } = evento;
  if (tipo === "trecho") return linhaDeTrecho(evento);
  if (tipo === "aviso") {
    const entradas = vias.map((via) =>
      `${via.microfone ?? via.dispositivo} (${via.api}, via ${via.via}) · ${via.pessoa ?? "sem pessoa"}`);
    const fim = evento.fim ? ` Diga “${texto(evento.fim)}” para fechar o pedido.` : "";
    const destino = evento.gravar ? "Gravando neste computador. Nada é enviado." : "Nada é gravado nem enviado.";
    return `Teste do microfone. ${destino} Fale; Ctrl+C encerra.${fim}\n${texto(`Escuta de ${entradas.join(", ")}.`)}`;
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
  if (tipo === "canal_perguntado") {
    const opcoes = evento.opcoes.map(({ numero: opcao, rotulo }) => `${opcao} ${rotulo}`).join(", ");
    return texto(`Pedido de ${pessoa ?? "entrada"}, via ${evento.via}. Qual ${evento.dito}: ${opcoes}? Digite o número e Enter; outra resposta desiste.`);
  }
  if (tipo === "gravacao" || tipo === "gravacao_encerrada") return texto(linhaDaGravacao(evento));
  if (tipo === "patch_mesa") return texto(linhaConferenciaPatch(evento));
  if (tipo === "descarte") return `Descartado: ${DESCARTES[motivo] ?? motivo}.`;
  if (tipo === "pedido_entendido") return `Pedido de ${texto(pessoa)}: “${texto(evento.pedido)}”.`;
  if (tipo === "pedido" && estado === "duvida") {
    // Os motivos da guarda do cadastro não têm frase própria.
    const frase = DUVIDAS[motivo] ?? `Motivo: ${String(motivo).replaceAll("_", " ")}.`;
    return texto([`Pedido de ${pessoa}: dúvida. ${frase}`, evento.registro].filter(Boolean).join(" · "));
  }
  if (tipo === "pedido" && (evento.acoes?.length || evento.pendentes?.length)) {
    const detalhes = [
      ...(evento.acoes ?? []).map((acao) => (acao.consulta?.frase ? `  ${acao.consulta.frase}` : `  ${acao.posicao}. ${acao.operacao ?? acao.operacao_id}: ${acao.resultado ?? acao.estado}${acao.motivo ? ` (${acao.motivo})` : ""}${acao.consulta ? ` · ${JSON.stringify(acao.consulta)}` : ""}`)),
      ...(evento.pendentes ?? []).map((acao) => `  ${acao.posicao}. ${acao.operacao ?? acao.operacao_id}: não tentada${acao.motivo === "dependencia_nao_concluida" ? " (depende de ação não concluída)" : ""}`),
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
const LIMIAR_CONFLITANTE = Object.freeze({ estado: "recusado", motivo: "limiar_conflitante" });

function ambienteDaSessao(ambiente, { limiarDbfs, limiarAutomatico, perfilAudio, filtroDetector }) {
  const original = ambiente ?? {};
  const ajustes = {
    ...(limiarDbfs !== undefined && { SOUNDCRAFT_VOZ_LIMIAR_DBFS: String(limiarDbfs) }),
    // "false" também é escolha da sessão: volta ao limiar padrão, mesmo com o automático no ambiente.
    ...(limiarAutomatico === false && limiarDbfs === undefined && original.SOUNDCRAFT_VOZ_LIMIAR_DBFS?.trim() === LIMIAR_AUTOMATICO
      && { SOUNDCRAFT_VOZ_LIMIAR_DBFS: String(AJUSTES_DETECTOR_DE_FALA.limiarDbfs) }),
    ...(limiarAutomatico && { SOUNDCRAFT_VOZ_LIMIAR_DBFS: LIMIAR_AUTOMATICO }),
    ...(perfilAudio !== undefined && { SOUNDCRAFT_VOZ_PERFIL_AUDIO: perfilAudio }),
    ...(filtroDetector !== undefined && { SOUNDCRAFT_VOZ_FILTRO_DETECTOR: filtroDetector }),
  };
  if (!Object.keys(ajustes).length) return original;
  return new Proxy({}, {
    get: (_alvo, nome) => Object.hasOwn(ajustes, nome) ? ajustes[nome] : Reflect.get(original, nome, original),
    has: (_alvo, nome) => Object.hasOwn(ajustes, nome) || Reflect.has(original, nome),
    getOwnPropertyDescriptor: (_alvo, nome) => {
      const descritor = Object.getOwnPropertyDescriptor(Object.hasOwn(ajustes, nome) ? ajustes : original, nome);
      return descritor && { ...descritor, configurable: true };
    },
    ownKeys: () => [...new Set([...Reflect.ownKeys(original), ...Reflect.ownKeys(ajustes)])],
  });
}

/** A escuta anuncia o que é novo: um aviso ainda não dado ou a volta ao patch conferido. */
export function anunciarConferencia(anunciar) {
  let avisado = false;
  return (resultado, { avisar }) => {
    if (avisar) avisado = true;
    else if (resultado.estado !== "conferido" || !avisado) return;
    else avisado = false;
    anunciar({ tipo: "patch_mesa", ...resultado });
  };
}

/**
 * Resposta pelo teclado. A leitura fica aberta durante toda a escuta para descartar o que foi digitado antes da
 * pergunta: o terminal guardaria a linha e a entregaria como resposta.
 */
export function criarRespostaPeloTeclado(entrada, mostrar) {
  const linhas = createInterface({ input: entrada, terminal: false });
  let responder;
  linhas.on("line", (linha) => responder?.(/^\s*[1-9]\s*$/.test(linha) ? Number(linha) : undefined));
  linhas.on("close", () => responder?.());
  return Object.freeze({
    perguntar(evento, { sinal }) {
      if (linhas.closed || sinal.aborted) return Promise.resolve();
      const { promise, resolve } = Promise.withResolvers();
      const desta = (numero) => {
        if (responder === desta) responder = undefined;
        sinal.removeEventListener("abort", acabou);
        resolve(numero);
      };
      const acabou = () => desta();
      sinal.addEventListener("abort", acabou, { once: true });
      responder = desta;
      mostrar(evento);
      return promise;
    },
    encerrar: () => linhas.close(),
  });
}

export async function executarCliEscuta({ mesa, cadastro, encerramento, "limiar-dbfs": limiarDbfs, "limiar-automatico": limiarAutomatico,
  "perfil-audio": perfilAudio, "filtro-detector": filtroDetector, gravar, "gravar-minutos": gravarMinutos }, {
  publicar, ambiente, fetchJev, sinalAbortar, registro, cadastros, vozResidente, segredos, terminal, instalacao, stdin, interativo,
}) {
  if (limiarAutomatico && limiarDbfs !== undefined) {
    publicar(LIMIAR_CONFLITANTE);
    return 1;
  }
  const { escutarMicrofones } = await import("../composicao/voz-residente.js");
  const { criarConferenciaPatch } = await import("../composicao/conferencia-patch.js");
  const { iniciarObservacaoEmProcesso } = await import("./observacao-mesa-processo.js");
  // O texto do pedido é só da linha legível: o evento publicado, que é o do `--json`, sai sem ele.
  const anunciar = (evento) => {
    const publicado = { ...evento };
    delete publicado.pedido;
    publicar(publicado, linhaDeEscuta(evento));
    // Só confere quando a escuta começou: uma recusa não abre conexão com a mesa.
    if (evento.tipo === "escutando") conferencia.iniciar();
    return true;
  };
  const conferencia = criarConferenciaPatch({
    banco: cadastros, terminal, iniciarFonte: vozResidente?.iniciarObservacaoPatch ?? iniciarObservacaoEmProcesso,
  });
  conferencia.observar(anunciarConferencia(anunciar));
  // Sem terminal interativo ou com `--json` ninguém responde: o pedido termina em dúvida, sem pergunta.
  const teclado = interativo ? criarRespostaPeloTeclado(stdin, anunciar) : undefined;
  try {
    const resultado = await escutarMicrofones({ mesa, cadastro, encerramento, gravar, gravarMinutos, sinal: sinalAbortar }, {
      ...vozResidente, banco: cadastros, ambiente: ambienteDaSessao(ambiente, { limiarDbfs, limiarAutomatico, perfilAudio, filtroDetector }),
      fetchImpl: fetchJev, registro, aoEvento: anunciar, perguntarAlvo: teclado?.perguntar, segredos, terminal, caminhoBanco: instalacao.caminhoPadrao,
    });
    const fechamento = conferencia.encerrar();
    anunciar(resultado);
    await fechamento;
    return resultado.estado === "cancelado" ? 0 : 1;
  } finally {
    teclado?.encerrar();
    await conferencia.encerrar();
  }
}

export async function executarCliTesteEscuta({ encerramento, "limiar-dbfs": limiarDbfs, "limiar-automatico": limiarAutomatico, "perfil-audio": perfilAudio,
  "filtro-detector": filtroDetector, gravar, "gravar-minutos": gravarMinutos }, { publicar, ambiente, sinalAbortar, cadastros, vozResidente }) {
  if (limiarAutomatico && limiarDbfs !== undefined) {
    publicar(LIMIAR_CONFLITANTE);
    return 1;
  }
  const { testarMicrofones } = await import("../composicao/voz-residente.js");
  const anunciar = (evento) => publicar(evento, linhaDeTeste(evento));
  const resultado = await testarMicrofones({ sinal: sinalAbortar, encerramento, gravar, gravarMinutos }, {
    ...vozResidente, banco: cadastros, ambiente: ambienteDaSessao(ambiente, { limiarDbfs, limiarAutomatico, perfilAudio, filtroDetector }), aoEvento: anunciar,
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
