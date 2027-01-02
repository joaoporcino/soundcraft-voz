/** Montagem do residente para o microfone e a simulação por WAV. */
import { criarBackendSounddevice } from "../integracoes/adapters/captura-continua-sounddevice.js";
import { reservarEscuta } from "../integracoes/adapters/exclusividade-voz.js";
import { configuracaoEfetivaServicoVoz, consultarServicoEfetivo } from "./configuracao-servico-voz.js";
import { obterCredencialJev } from "./segredos.js";
import { criarComposicaoRegistroPiloto } from "./registro-piloto.js";
import { randomUUID } from "node:crypto";
import { consultarEventoAtual, eventoEmUso } from "../aplicacao/casos-de-uso/eventos/index.js";
import { escutarPalavraDeAviso, lerOrigens, rotearPedidoPorTipo } from "../aplicacao/casos-de-uso/voz/index.js";
import { ENDPOINT, MODELO } from "./escolha-comando-jev.js";
import { criarDetectorDeFala, FILTROS_DETECTOR_FALA, LIMIAR_AUTOMATICO } from "../dominio/voz/detector-de-fala.js";
import { temposDoPedido } from "../dominio/voz/limites-do-pedido.js";
import { FIM_PADRAO } from "../dominio/voz/palavra-de-aviso.js";
import { mesmoDispositivo } from "../dominio/voz/vinculo-entrada-computador.js";
import { criarBackendArquivosWav, lerPcmWav } from "../integracoes/captura-arquivos-wav.js";
import { criarCapturadorAudio } from "../integracoes/captura-porta.js";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { criarSessaoParakeet, PERFIS_AUDIO_PARAKEET } from "../integracoes/adapters/parakeet-local.js";
import { consultarTipoDePedidoJev } from "../integracoes/adapters/jev-tipo-pedido.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import { montarLacoCadastroVoz, limitesDeVozDoAmbiente } from "./voz-cadastro.js";
import { criarLacoVozMesa } from "./voz-mesa.js";
import { criarPortasDaEscuta, criarPortasDaSimulacao } from "./portas-mesa.js";
import { aceitaConexao } from "../integracoes/adapters/soundcraft-ui-alcance.js";
import { escolhasPadrao, motivoDoAudio } from "../dominio/analise/escolhas-registro-voz.js";
import { montarGravador } from "./gravacoes-voz.js";

const TAXA = 16_000;
const LIMIAR_PADRAO_DBFS = -45;
const recusado = (motivo, dados) => ({ estado: "recusado", motivo, ...dados });

function paraWav(pcm, taxa) {
  const wav = Buffer.alloc(44 + pcm.length);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + pcm.length, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(taxa, 24);
  wav.writeUInt32LE(taxa * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(pcm.length, 40);
  wav.set(pcm, 44);
  return wav;
}

/** Sessão do modelo carregada uma vez; depois de uma falha, a próxima chamada carrega outra. */
export function criarTranscricao({ criarSessao, python, modelo, perfilAudio }) {
  let sessao;
  async function carregar() {
    if (sessao) return { estado: "pronto" };
    sessao = criarSessao({ python, modelo, ...(perfilAudio && { perfilAudio }) });
    const carga = await sessao.iniciar();
    if (carga.estado !== "pronto") await encerrar();
    return carga;
  }
  async function encerrar() {
    const atual = sessao;
    sessao = undefined;
    await atual?.encerrar();
  }
  return {
    carregar,
    encerrar,
    async transcrever({ pcm, taxa, sinal }) {
      if ((await carregar()).estado !== "pronto" || sinal.aborted) return { estado: "falha" };
      const resposta = await criarTranscritorLocal({ motor: sessao.motor }).transcrever({
        solicitacao: randomUUID(), audio: paraWav(pcm, taxa), consentimento: true, signal: sinal,
      });
      if (resposta.estado === "falha") await encerrar();
      return resposta;
    },
  };
}

export function ajustesDeAudio(ambiente) {
  const perfilAudio = ambiente.SOUNDCRAFT_VOZ_PERFIL_AUDIO?.trim();
  if (perfilAudio !== undefined && !PERFIS_AUDIO_PARAKEET.includes(perfilAudio)) return { falha: recusado("perfil_audio_invalido") };
  const filtroDetector = ambiente.SOUNDCRAFT_VOZ_FILTRO_DETECTOR?.trim();
  if (filtroDetector !== undefined && !FILTROS_DETECTOR_FALA.includes(filtroDetector)) return { falha: recusado("filtro_detector_invalido") };
  const valor = ambiente.SOUNDCRAFT_VOZ_LIMIAR_DBFS;
  if (valor === undefined) return { perfilAudio, filtroDetector };
  const texto = valor.trim();
  if (texto === LIMIAR_AUTOMATICO) return { perfilAudio, limiarDbfs: LIMIAR_AUTOMATICO, filtroDetector };
  const limiarDbfs = Number(texto);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(texto)
    || !Number.isFinite(limiarDbfs) || limiarDbfs < -90 || limiarDbfs > 0) return { falha: recusado("limiar_dbfs_invalido") };
  return { perfilAudio, limiarDbfs, filtroDetector };
}

export const criarDetectorDaEscuta = (limiarDbfs, filtroDetector) => ({ taxa }) => criarDetectorDeFala({
  taxa, ...(limiarDbfs !== undefined && { limiarDbfs }), ...(filtroDetector !== undefined && { filtroDetector }),
});

const MB = 1024 * 1024;
/** Pico de memória deste programa enquanto a escuta roda; a transcrição é outro processo. */
function medirMemoria() {
  let pico = process.memoryUsage.rss();
  const olhar = () => { pico = Math.max(pico, process.memoryUsage.rss()); };
  const temporizador = setInterval(olhar, 5000);
  temporizador.unref();
  return { mb: () => { olhar(); return Math.round(pico / MB); }, parar: () => clearInterval(temporizador) };
}

const portasDeCaptura = (backend, limiarDbfs, filtroDetector) => ({
  descoberta: { listar: (opcoes) => criarCapturadorAudio({ backend }).listarEntradas(opcoes) },
  criarCapturador: () => criarCapturadorAudio({ backend }),
  criarDetector: criarDetectorDaEscuta(limiarDbfs, filtroDetector),
});

/** A via declarada no piloto é conferida antes de entregar o pedido ao laço. */
function portasDoLaco({ config, laco, prazoMs, autorizarJev, fetchImpl, obterCredencial }) {
  return {
    declarado(pessoa) {
      if (!config) return undefined;
      const declarada = config.pessoas.find(({ id }) => id === pessoa);
      return declarada ? { via: declarada.canal_usb, canalMesa: declarada.canal_microfone } : null;
    },
    interpretar({ pessoa, vinculo, texto, sinal, pedidoId, conferirOrigem, conferirEntrada, renovarOrigem, medicao,
      perguntarAlvo, alvoEscolhido }) {
      const pedido = { perguntarAlvo, alvoEscolhido, pessoa, texto, autorizarJev, prazoMs, sinal, pedidoId, conferirOrigem, conferirEntrada, renovarOrigem, medicao };
      const transporte = { fetchImpl, obterCredencial };
      return laco.interpretar({ ...pedido, vinculo, config }, transporte);
    },
    executar: (comando, sinal, pedidoId, confirmar) => laco.executar(comando, sinal, pedidoId, confirmar),
  };
}

/** O pedido pode ser de som ou de cadastro: uma pergunta fechada escolhe o laço, só se o cadastro puder atender. */
function comCadastro({ som, respondePergunta, cadastro, confiancaMinima }) {
  return rotearPedidoPorTipo({
    lacos: { som, cadastro },
    async escolherTipo(pedido, { fetchImpl, obterCredencial }) {
      const { texto, autorizarJev, prazoMs, sinal } = pedido;
      // Só o laço de som pergunta o canal: a resposta volta a ele.
      if (pedido.alvoEscolhido || respondePergunta(pedido)) return "som";
      // Sem cadastro possível o texto não vai a mais uma pergunta: vale o laço de som, como sem a opção.
      if (!await cadastro.podeAtender(pedido)) return "som";
      if (autorizarJev !== true) throw new Error("provedor_nao_autorizado");
      const transportar = criarTransporteJev({
        fetchImpl, obterCredencial, endpoint: ENDPOINT, model: MODELO, maxBytes: 65536,
      });
      const prazo = AbortSignal.timeout(prazoMs);
      const inicio = performance.now();
      let medida;
      const anotar = (desfecho) => pedido.medicao?.chamada({
        provedor: "jev", modelo: medida?.modelo ?? MODELO, desfecho, duracao_ms: performance.now() - inicio,
        tokens_entrada: medida?.tokens_entrada, tokens_saida: medida?.tokens_saida,
      });
      try {
        const tipo = await consultarTipoDePedidoJev({ texto }, {
          transportar, confiancaMinima, signal: sinal ? AbortSignal.any([sinal, prazo]) : prazo,
          aoMedir(valores) { medida = valores; },
        });
        anotar("interpretado");
        return tipo;
      } catch (erro) {
        anotar("falha");
        throw erro;
      }
    },
  });
}

/** Um dispositivo simulado por nome e API dos vínculos, com o áudio de cada pessoa na via dela. */
async function dispositivosSimulados(vinculos, audios) {
  const dispositivos = [];
  for (const { pessoa, dispositivo, api, via } of vinculos) {
    let simulado = dispositivos.find((item) => mesmoDispositivo(item, { dispositivo, api }));
    if (!simulado) {
      simulado = { identificador: `wav-${dispositivos.length + 1}`, nome: dispositivo, api, audios: new Map() };
      dispositivos.push(simulado);
    }
    const audio = audios.has(pessoa) ? await lerPcmWav(audios.get(pessoa), TAXA) : Buffer.alloc(0);
    audios.delete(pessoa);
    if (!simulado.audios.has(via)) simulado.audios.set(via, audio);
  }
  return dispositivos;
}

/** `pessoa=arquivo`, uma pessoa por vez. */
function lerAudios(itens) {
  const audios = new Map();
  for (const item of itens) {
    const corte = item.indexOf("=");
    const pessoa = item.slice(0, corte).trim();
    if (corte < 1 || !item.slice(corte + 1).trim() || audios.has(pessoa)) return undefined;
    audios.set(pessoa, item.slice(corte + 1).trim());
  }
  return audios.size ? audios : undefined;
}

/**
 * Roda o residente sobre arquivos WAV até o fim do áudio ou o cancelamento. `criarSessao`, `fetchImpl` e
 * `intervaloMs` são substituíveis por testes; sem eles, Parakeet local e tempo real.
 */
export async function simularResidenteVoz({
  encerramento,
  arquivo, mesa: mesaId, audios, cadastro, prazoMs, passo, maximoNaFila, esperaMaximaMs, autorizarLocal, autorizarJev, sinal,
}, {
  banco, ambiente, fetchImpl, registro, aoEvento, criarSessao = criarSessaoParakeet, intervaloMs, segredos,
}) {
  if (autorizarLocal !== true) return recusado("consentimento_local_obrigatorio");
  if (autorizarJev !== true) return recusado("provedor_nao_autorizado");
  if (!banco) return recusado("cadastros_indisponiveis");
  const porPessoa = lerAudios(audios);
  if (!porPessoa) return recusado("audios_invalidos");
  const python = ambiente.SOUNDCRAFT_PYTHON;
  const modelo = ambiente.SOUNDCRAFT_PARAKEET_MODELO;
  if (![python, modelo].every((valor) => valor?.trim())) return recusado("modelo_local_nao_configurado");
  const credencial = lerCredencial({ ambiente, segredos });
  if (credencial.falha) return credencial.falha;

  // O WAV segue o uso no evento, mesmo quando a via será recusada na abertura.
  const usuarios = new Map();
  const { vinculos: fixos, origens, entradaUsbMesa } = lerOrigens(banco, () => eventoEmUso(banco),
    (microfone, pessoa) => usuarios.set(microfone, pessoa));
  const salvos = [];
  for (const { microfone, via } of origens) {
    if (via !== undefined) salvos.push({ ...entradaUsbMesa, pessoa: usuarios.get(microfone), via });
  }
  salvos.push(...fixos.filter(({ pessoaAtiva, situacao }) => pessoaAtiva && situacao !== "substituido_pelo_microfone"));
  const semVinculo = [...porPessoa.keys()].find((pessoa) => !salvos.some((salvo) => salvo.pessoa === pessoa));
  if (semVinculo) return recusado("entrada_computador_nao_definida", { pessoa: semVinculo });
  let dispositivos;
  try {
    dispositivos = await dispositivosSimulados(salvos, porPessoa);
  } catch (erro) {
    return recusado(erro.message);
  }
  const backend = criarBackendArquivosWav({ dispositivos, intervaloMs });
  return rodarResidente({
    arquivo, mesaId, cadastro, prazoMs, maximoNaFila, esperaMaximaMs, sinal, banco, registro, aoEvento,
    criarSessao, fetchImpl, credencial, backend, configuracao: { python, modelo, passo, ...limitesDeVozDoAmbiente(ambiente), limites: banco.servicoVoz?.consultar().limites ?? {} },
    origem: "simulacao", encerramento,
  });
}

function lerCredencial(portas) {
  try {
    const chave = obterCredencialJev(portas);
    if (typeof chave !== "string" || !chave.trim()) return { falha: recusado("credencial_jev_ausente") };
    return { obterCredencial: () => chave };
  } catch {
    return { falha: recusado("cofre_indisponivel") };
  }
}

export async function escutarMicrofones({ mesa: mesaId, cadastro, ensaio = false, sinal, encerramento, gravar, gravarMinutos: minutos }, {
  banco, ambiente, segredos, terminal, caminhoBanco, registro, aoEvento, aoEtapa, apresentarConfirmacao, perguntarAlvo, fetchImpl, armazem,
  montarPortas = ensaio ? criarPortasDaSimulacao : criarPortasDaEscuta,
  criarSessao = criarSessaoParakeet, criarBackend = criarBackendSounddevice,
}) {
  const { perfilAudio, limiarDbfs, filtroDetector, falha } = ajustesDeAudio(ambiente);
  if (falha) return falha;
  // O cadastro seria gravado de verdade: no ensaio só a mesa é simulada.
  if (ensaio && cadastro) return recusado("cadastro_no_ensaio");
  if (!banco?.servicoVoz) return recusado("cadastros_indisponiveis");
  const motivoDaGravacao = motivoDoAudio({ modo: gravar, minutos });
  if (motivoDaGravacao) return recusado(motivoDaGravacao);
  let servico;
  let escolhas;
  try {
    servico = banco.servicoVoz.consultar();
    escolhas = banco.registroVoz?.consultar();
  } catch {
    return recusado("cadastros_indisponiveis");
  }
  const { configuracao, descricao } = consultarServicoEfetivo({ servico, ambiente, segredos });
  const { invalidos, faltam, credencialJev } = descricao;
  const orientar = { preencherEm: "Configurações da instalação" };
  if (credencialJev === "indisponivel") return recusado("cofre_indisponivel", orientar);
  if (invalidos.length) return recusado("configuracao_voz_invalida", { invalidos, ...orientar });
  const campos = [...new Set([...faltam.escutar, ...(cadastro ? faltam.cadastrar : [])])];
  if (campos.length) {
    const motivo = campos.length === 1 && campos[0] === "credencialJev" ? "credencial_jev_ausente" : "configuracao_voz_incompleta";
    return recusado(motivo, { faltam: campos, ...orientar });
  }
  const credencial = lerCredencial({ ambiente, segredos });
  if (credencial.falha) return { ...credencial.falha, ...orientar };
  const reserva = await reservarEscuta();
  if (!reserva) return recusado("residente_ja_iniciado");
  try {
    // O desfecho do cadastro é obrigatório; o resultado do som, só com a escolha ligada.
    if (escolhas && !escolhas.resultado && !cadastro) registro = undefined;
    else if ((cadastro || escolhas?.resultado) && !registro && caminhoBanco) {
      registro = criarComposicaoRegistroPiloto({ caminho: caminhoBanco + ".registro.jsonl", banco, terminal });
    }
    return await rodarResidente({
      aoEtapa, guardarResultado: escolhas?.resultado,
      gravador: montarGravador({ banco, ambiente, escolhas: escolhas ?? escolhasPadrao(), gravar, minutos, aoEvento, armazem }),
      mesaId, cadastro, prazoMs: 5000, maximoNaFila: 8, encerramento, sinal, banco, registro, aoEvento, apresentarConfirmacao, perguntarAlvo,
      criarSessao, fetchImpl, credencial, origem: "cli", ensaio,
      configuracao: { ...configuracao, pythonCaptura: ambiente.SOUNDCRAFT_PYTHON_CAPTURA?.trim() },
      criarBackend, montarPortas, limiarDbfs, perfilAudio, filtroDetector,
    });
  } finally {
    await reserva();
  }
}

/**
 * Teste do microfone: a mesma escuta, sem mesa, intérprete, credencial, histórico nem calendário. O que foi
 * entendido só chega a `aoEvento`.
 */
export async function testarMicrofones({ sinal, encerramento, gravar, gravarMinutos: minutos }, {
  banco, ambiente, aoEvento, criarSessao = criarSessaoParakeet, criarBackend = criarBackendSounddevice, armazem,
}) {
  const { perfilAudio, limiarDbfs, filtroDetector, falha } = ajustesDeAudio(ambiente);
  if (falha) return falha;
  if (!banco?.servicoVoz) return recusado("cadastros_indisponiveis");
  const motivoDaGravacao = motivoDoAudio({ modo: gravar, minutos });
  if (motivoDaGravacao) return recusado(motivoDaGravacao);
  let configuracao;
  try {
    // `credencialJev` informado impede a consulta ao cofre e à variável da chave.
    configuracao = configuracaoEfetivaServicoVoz({
      servico: banco.servicoVoz.consultar(), ambiente, credencialJev: "nao_consultada",
    });
  } catch {
    return recusado("cadastros_indisponiveis");
  }
  const faltam = ["python", "modelo"].filter((campo) => !configuracao[campo]);
  if (faltam.length) {
    return recusado("configuracao_voz_incompleta", { faltam, preencherEm: "Configurações da instalação" });
  }
  const reserva = await reservarEscuta();
  if (!reserva) return recusado("residente_ja_iniciado");
  const { python, modelo } = configuracao;
  const transcricao = criarTranscricao({ criarSessao, python, modelo, perfilAudio });
  const cancelado = Promise.withResolvers();
  let residente;
  const cancelar = () => {
    cancelado.resolve();
    (residente ? residente.encerrar() : transcricao.encerrar()).catch(() => {});
  };
  sinal?.addEventListener("abort", cancelar, { once: true });
  try {
    if (sinal?.aborted) return { estado: "cancelado" };
    const carga = await transcricao.carregar();
    if (sinal?.aborted) return { estado: "cancelado" };
    if (carga.estado !== "pronto") return carga;
    const backend = criarBackend({ python: ambiente.SOUNDCRAFT_PYTHON_CAPTURA?.trim() || python, asio: true });
    residente = escutarPalavraDeAviso(
      { autorizarLocal: true, maximoNaFila: 8, encerramento, origem: "cli", ...temposDoPedido(configuracao.limites) },
      {
        vinculos: { consultar: () => lerOrigens(banco, () => eventoEmUso(banco)) },
        ...portasDeCaptura(backend, limiarDbfs, filtroDetector),
        declarado: () => undefined,
        transcrever: transcricao.transcrever,
        novoId: randomUUID,
        agora: () => performance.now(),
        // No teste, texto e contexto só acompanham o áudio pedido.
        gravador: gravar && montarGravador({ banco, ambiente, escolhas: escolhasPadrao(), gravar, minutos, aoEvento, armazem }),
        antesDeAbrir: ({ vias }) => aoEvento?.({ tipo: "aviso", vias, ...(gravar && { gravar }),
          ...(encerramento === "explicito" && { fim: banco.palavraDeAviso.consultar().fim ?? FIM_PADRAO }) }),
        aoTrecho: (trecho) => aoEvento?.({ tipo: "trecho", ...trecho }),
        aoEvento: (evento) => { if (evento.tipo !== "palavra_ouvida") aoEvento?.(evento); },
      },
    );
    const inicio = await residente.iniciar();
    if (sinal?.aborted) return { estado: "cancelado", contadores: (await residente.encerrar()).contadores };
    if (inicio.estado !== "escutando") return inicio;
    for (const { estado, ...via } of inicio.vias) {
      if (estado === "recusada") aoEvento?.({ tipo: "via_recusada", ...via });
    }
    await cancelado.promise;
    const { contadores } = await residente.encerrar();
    return { estado: "cancelado", contadores };
  } finally {
    sinal?.removeEventListener("abort", cancelar);
    try {
      await residente?.encerrar();
    } finally {
      try { await transcricao.encerrar(); } finally { await reserva(); }
    }
  }
}

async function fecharRecursos(transcricao, mesa, encerrarSessao) {
  const resultados = await Promise.allSettled([transcricao.encerrar(), mesa.encerrar()]);
  encerrarSessao?.();
  if (resultados.some(({ status }) => status === "rejected")) throw new Error("falha_encerramento");
}

async function rodarResidente({
  encerramento, aoEtapa, gravador, guardarResultado,
  arquivo, mesaId, cadastro, prazoMs, maximoNaFila, esperaMaximaMs, sinal, banco, registro, aoEvento, apresentarConfirmacao, perguntarAlvo,
  criarSessao, fetchImpl, credencial, configuracao, backend, criarBackend, origem, ensaio = false, montarPortas, limiarDbfs, perfilAudio, filtroDetector,
}) {
  const { python, pythonCaptura, modelo, passo, limites } = configuracao;
  const mesa = await criarLacoVozMesa({
    arquivo, mesa: mesaId, banco, limites: configuracao, passo, montarPortas,
    // Só a mesa simulada aceita ajuste sem limite de nível definido.
    limitesNivel: { limites, exigido: origem === "cli" && !ensaio },
  });
  if (mesa.falha) return mesa.falha;
  if (ensaio && !await aceitaConexao(mesa.endereco)) {
    await mesa.encerrar();
    return sinal?.aborted ? { estado: "cancelado" } : recusado("simulador_desligado");
  }
  if (sinal?.aborted) {
    await mesa.encerrar();
    return { estado: "cancelado" };
  }
  const transcricao = criarTranscricao({ criarSessao, python, modelo, perfilAudio });
  let residente;
  let encerrarSessao;
  let escutou = false;
  let palavraAnunciada;
  const memoria = medirMemoria();
  const cancelado = Promise.withResolvers();
  let encerramentoEmCurso;
  const cancelar = () => {
    cancelado.resolve(true);
    encerramentoEmCurso = residente ? residente.encerrar() : transcricao.encerrar();
  };
  sinal?.addEventListener("abort", cancelar, { once: true });
  try {
    const doCadastro = cadastro === true
      ? montarLacoCadastroVoz({
        banco, limites: configuracao, registro, portas: mesa.portas, historicoAjustes: mesa.historico,
      }) : undefined;
    if (doCadastro?.falha) return doCadastro.falha;
    const laco = doCadastro ? comCadastro({
      som: mesa.laco, respondePergunta: mesa.respondePergunta, cadastro: doCadastro.laco, confiancaMinima: doCadastro.limites.confiancaMinima,
    }) : mesa.laco;
    if (sinal?.aborted) return { estado: "cancelado" };
    const carga = await transcricao.carregar();
    if (sinal?.aborted) return { estado: "cancelado" };
    if (carga.estado !== "pronto") return carga;
    const real = origem === "cli";
    backend ??= criarBackend({ python: pythonCaptura || python, asio: true });
    residente = escutarPalavraDeAviso(
      { autorizarLocal: true, autorizarJev: true, maximoNaFila, esperaMaximaMs, origem: ensaio ? "simulacao" : origem, encerramento, guardarResultado,
        ...temposDoPedido(limites) },
      {
        aoEtapa, gravador, memoriaMb: memoria.mb,
        vinculos: { consultar: () => lerOrigens(banco, () => eventoEmUso(banco)) },
        ...portasDeCaptura(backend, limiarDbfs, filtroDetector),
        conferirConexao: mesa.conferirConexao,
        autorizarEntradaPadrao: () => banco.relacoesCadastro.ler(() => {
          const origemAtual = consultarEventoAtual(banco);
          const politica = banco.acesso.consultarPoliticaEntradaPadrao();
          if (origemAtual.estado !== "recuperado" || !["padrao", "manual", "ocorrencia"].includes(origemAtual.origem)
            || !politica.papel || !banco.pessoas.consultarPapel(politica.papel)) return undefined;
          return { habilitada: true, entradas: politica.entradas,
            revisao: JSON.stringify([politica.revisao, banco.calendario.revisaoOrigem()]) };
        }),
        ...portasDoLaco({
          config: mesa.config, laco, prazoMs, autorizarJev: true, fetchImpl, ...credencial,
        }),
        apresentarConfirmacao, perguntarAlvo,
        transcrever: transcricao.transcrever,
        abrirHistorico: registro && (() => registro.iniciarGravacaoCadastro()),
        escuta: { perfil_audio: perfilAudio ?? "original", limiar: limiarDbfs ?? LIMIAR_PADRAO_DBFS,
          filtro_detector: filtroDetector ?? "nenhum", ...(ensaio && { ensaio }) },
        // O pedido do ensaio não conta como uso do evento escolhido à mão.
        marcarPedido: ensaio ? undefined : () => banco.calendario?.iniciarPedido(),
        novoId: randomUUID,
        agora: () => performance.now(),
        antesDeAbrir: real ? ({ vias, palavra }) => {
          palavraAnunciada = palavra;
          aoEvento?.({
            tipo: "aviso", vias, palavra, endereco: mesa.endereco, ...(ensaio && { ensaio }),
            envio: "Só o texto depois da palavra de aviso vai ao intérprete.",
          });
        } : undefined,
        aoDescarte: real ? (motivo) => aoEvento?.({ tipo: "descarte", motivo }) : undefined,
        aoPedido: real ? ({ pessoa, via, texto }) =>
          aoEvento?.({ tipo: "pedido_entendido", pessoa, via, pedido: texto }) : undefined,
        aoEvento: real ? ({ tipo, pessoa, via, microfone, estado, motivo, palavra, registro: falha, acoes, pendentes,
          posicao, operacao, parametros }) =>
          aoEvento?.({ tipo, pessoa, via, microfone, estado, motivo, palavra, registro: falha,
            ...(tipo === "confirmacao_solicitada" && { posicao, operacao, parametros }),
            ...(acoes && { acoes: acoes.map(({ posicao, operacao, operacao_id, resultado, estado: situacao, motivo: razao, maximo, consulta }) => ({
              posicao, ...(operacao && { operacao }), ...(operacao_id && { operacao_id }),
              ...(resultado && { resultado }), ...(situacao && { estado: situacao }), ...(razao && { motivo: razao }), ...(maximo !== undefined && { maximo }),
              ...(consulta && { consulta }),
            })) }), ...(pendentes && { pendentes: pendentes.map(({ posicao, operacao, operacao_id, motivo }) => ({
              posicao, ...(operacao && { operacao }), ...(operacao_id && { operacao_id }), ...(motivo && { motivo }),
            })) }) }) : aoEvento,
      },
    );
    if (real && !ensaio) {
      banco.calendario.iniciarSessaoServico();
      encerrarSessao = () => banco.calendario.encerrarSessaoServico({ escutou });
    }
    const inicio = await residente.iniciar();
    if (sinal?.aborted) return { estado: "cancelado", contadores: (await encerramentoEmCurso).contadores };
    if (inicio.estado !== "escutando") return inicio;
    escutou = true;
    // O aviso lista o que se tenta abrir: a via recusada na abertura precisa aparecer antes de alguém falar nela.
    if (!real) aoEvento?.({ tipo: "escutando", vias: inicio.vias });
    else {
      for (const { estado, ...via } of inicio.vias) {
        if (estado === "recusada") aoEvento?.({ tipo: "via_recusada", ...via });
      }
      aoEvento?.({ tipo: "escutando", palavra: palavraAnunciada,
        ...(encerramento === "explicito" && { fim: banco.palavraDeAviso.consultar().fim ?? FIM_PADRAO }) });
    }
    const interrompido = real ? await cancelado.promise : await Promise.race([
      backend.fim().then(() => residente.ocioso()).then(() => false), cancelado.promise,
    ]);
    const { contadores } = await (encerramentoEmCurso ??= residente.encerrar());
    return { estado: interrompido ? "cancelado" : "concluido", vias: inicio.vias, contadores };
  } finally {
    sinal?.removeEventListener("abort", cancelar);
    memoria.parar();
    try {
      await (encerramentoEmCurso ?? residente?.encerrar());
    } finally {
      await fecharRecursos(transcricao, mesa, encerrarSessao);
    }
  }
}
