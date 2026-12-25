/**
 * Montagem do residente de voz: porta de captura, transcrição local, laço do harness e histórico. A única
 * fonte de áudio montada aqui são arquivos WAV e a única mesa é a simulada em loopback.
 */
import { randomUUID } from "node:crypto";
import { eventoEmUso } from "../aplicacao/casos-de-uso/eventos/index.js";
import { escutarPalavraDeAviso, lerOrigens, rotearPedidoPorTipo } from "../aplicacao/casos-de-uso/voz/index.js";
import { ENDPOINT, MODELO } from "./escolha-comando-jev.js";
import { criarDetectorDeFala } from "../dominio/voz/detector-de-fala.js";
import { mesmoDispositivo } from "../dominio/voz/vinculo-entrada-computador.js";
import { criarBackendArquivosWav, lerPcmWav } from "../integracoes/captura-arquivos-wav.js";
import { criarCapturadorAudio } from "../integracoes/captura-porta.js";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { criarSessaoParakeet } from "../integracoes/adapters/parakeet-local.js";
import { consultarTipoDePedidoJev } from "../integracoes/adapters/jev-tipo-pedido.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import { montarLacoCadastroVoz } from "./voz-cadastro.js";
import { criarLacoVozMesa } from "./voz-mesa.js";

const TAXA = 16_000;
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
function criarTranscricao({ criarSessao, python, modelo }) {
  let sessao;
  async function carregar() {
    if (sessao) return { estado: "pronto" };
    const nova = criarSessao({ python, modelo });
    const carga = await nova.iniciar();
    if (carga.estado === "pronto") sessao = nova;
    else await nova.encerrar();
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
      if ((await carregar()).estado !== "pronto") return { estado: "falha" };
      const resposta = await criarTranscritorLocal({ motor: sessao.motor }).transcrever({
        solicitacao: randomUUID(), audio: paraWav(pcm, taxa), consentimento: true, signal: sinal,
      });
      if (resposta.estado === "falha") await encerrar();
      return resposta;
    },
  };
}

/** A via declarada no piloto é conferida antes de entregar o pedido ao laço. */
function portasDoLaco({ config, laco, prazoMs, autorizarJev, fetchImpl, obterCredencial }) {
  return {
    declarado(pessoa) {
      if (!config) return undefined;
      const declarada = config.pessoas.find(({ id }) => id === pessoa);
      return declarada ? { via: declarada.canal_usb, canalMesa: declarada.canal_microfone } : null;
    },
    interpretar({ pessoa, vinculo, texto, sinal, pedidoId, conferirOrigem }) {
      const pedido = { pessoa, texto, autorizarJev, prazoMs, sinal, pedidoId, conferirOrigem };
      const transporte = { fetchImpl, obterCredencial };
      return laco.interpretar({ ...pedido, vinculo, config }, transporte);
    },
    executar: (comando, sinal, pedidoId) => laco.executar(comando, sinal, pedidoId),
  };
}

/** O pedido pode ser de som ou de cadastro: uma pergunta fechada escolhe o laço, só se o cadastro puder atender. */
function comCadastro({ som, cadastro, confiancaMinima }) {
  return rotearPedidoPorTipo({
    lacos: { som, cadastro },
    async escolherTipo(pedido, { fetchImpl, obterCredencial }) {
      const { texto, autorizarJev, prazoMs, sinal } = pedido;
      // Sem cadastro possível o texto não vai a mais uma pergunta: vale o laço de som, como sem a opção.
      if (!await cadastro.podeAtender(pedido)) return "som";
      if (autorizarJev !== true) throw new Error("provedor_nao_autorizado");
      const transportar = criarTransporteJev({
        fetchImpl, obterCredencial, endpoint: ENDPOINT, model: MODELO, maxBytes: 65536,
      });
      const prazo = AbortSignal.timeout(prazoMs);
      return consultarTipoDePedidoJev({ texto }, {
        transportar, confiancaMinima, signal: sinal ? AbortSignal.any([sinal, prazo]) : prazo,
      });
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
  arquivo, mesa: mesaId, audios, cadastro, prazoMs, passo, maximoNaFila, esperaMaximaMs, autorizarLocal, autorizarJev, sinal,
}, {
  banco, ambiente, fetchImpl, registro, aoEvento, criarSessao = criarSessaoParakeet, intervaloMs,
}) {
  if (autorizarLocal !== true) return recusado("consentimento_local_obrigatorio");
  if (autorizarJev !== true) return recusado("provedor_nao_autorizado");
  if (!banco) return recusado("cadastros_indisponiveis");
  const porPessoa = lerAudios(audios);
  if (!porPessoa) return recusado("audios_invalidos");
  const python = ambiente.SOUNDCRAFT_PYTHON;
  const modelo = ambiente.SOUNDCRAFT_PARAKEET_MODELO;
  if (![python, modelo].every((valor) => valor?.trim())) return recusado("modelo_local_nao_configurado");
  const credencial = ambiente.TYPESAFE_API_KEY;
  if (!credencial?.trim()) return recusado("credencial_jev_ausente");

  const vinculos = { consultar: () => lerOrigens(banco, () => eventoEmUso(banco)) };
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
  // O mesmo laço do teste de voz: nível, mute, filtros e controles, só com a mesa em loopback.
  const mesa = await criarLacoVozMesa({ arquivo, mesa: mesaId, banco, ambiente, passo });
  if (mesa.falha) return mesa.falha;
  // O cadastro grava de verdade no banco local: só é atendido com a opção explícita.
  const doCadastro = cadastro === true
    ? montarLacoCadastroVoz({
      banco, ambiente, registro, portas: mesa.portas, historicoAjustes: mesa.historico,
    }) : undefined;
  if (doCadastro?.falha) return doCadastro.falha;
  const laco = doCadastro ? comCadastro({
    som: mesa.laco, cadastro: doCadastro.laco, confiancaMinima: doCadastro.limites.confiancaMinima,
  }) : mesa.laco;
  const backend = criarBackendArquivosWav({ dispositivos, intervaloMs });
  const transcricao = criarTranscricao({ criarSessao, python, modelo });
  const residente = escutarPalavraDeAviso(
    { autorizarLocal, autorizarJev, maximoNaFila, esperaMaximaMs, origem: "simulacao" },
    {
      vinculos,
      descoberta: { listar: () => criarCapturadorAudio({ backend }).listarEntradas() },
      criarCapturador: () => criarCapturadorAudio({ backend }),
      criarDetector: criarDetectorDeFala,
      conferirConexao: mesa.conferirConexao,
      ...portasDoLaco({
        config: mesa.config, laco, prazoMs, autorizarJev, fetchImpl, obterCredencial: () => credencial,
      }),
      transcrever: transcricao.transcrever,
      abrirHistorico: registro && (() => registro.iniciarGravacaoCadastro()),
      marcarPedido: () => banco.calendario?.iniciarPedido(),
      novoId: randomUUID,
      agora: () => performance.now(),
      aoEvento,
    },
  );
  let cancelar;
  const cancelado = new Promise((resolver) => { cancelar = () => resolver(true); });
  sinal?.addEventListener("abort", cancelar, { once: true });
  if (sinal?.aborted) cancelar();
  try {
    const carga = await transcricao.carregar();
    if (carga.estado !== "pronto") return carga;
    if (sinal?.aborted) return { estado: "cancelado" };
    banco.calendario.iniciarSessaoServico();
    const inicio = await residente.iniciar();
    if (inicio.estado !== "escutando") return inicio;
    aoEvento?.({ tipo: "escutando", vias: inicio.vias });
    const interrompido = await Promise.race([
      backend.fim().then(() => residente.ocioso()).then(() => false), cancelado,
    ]);
    const { contadores } = await residente.encerrar();
    return { estado: interrompido ? "cancelado" : "concluido", vias: inicio.vias, contadores };
  } finally {
    sinal?.removeEventListener("abort", cancelar);
    await residente.encerrar();
    await transcricao.encerrar();
    await mesa.encerrar();
  }
}
