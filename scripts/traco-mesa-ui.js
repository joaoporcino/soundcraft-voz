import { readFileSync, statSync } from "node:fs";

export const FORMATO_TRACO = "soundcraft.mesa-ui-traco.v1";
export const ALIVE = "3:::ALIVE";
export const LIMITE_MENSAGENS = 20_000;
const MAX_BYTES_REPRODUZIVEIS = 65_535;
export const MAX_BYTES_TRACO = 16 * 1024 * 1024;

const nivel = (valor) => valor >= 0 && valor <= 1;
const binario = (valor) => valor === 0 || valor === 1;
const stereo = (valor) => [-1, 0, 1].includes(valor);
const SETD = /^SETD\^([a-zA-Z0-9.]+)\^(-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/;

export function escopoTraco(canal, aux) {
  if (!Number.isInteger(canal) || canal < 1 || canal > 24
    || !Number.isInteger(aux) || aux < 1 || aux > 10) throw new Error("escopo_traco_invalido");

  const entrada = "i." + (canal - 1);
  const saida = "a." + (aux - 1);
  const envio = entrada + ".aux." + (aux - 1);
  const campos = new Map([
    [entrada + ".mix", nivel], [entrada + ".mute", binario], [entrada + ".stereoIndex", stereo],
    [envio + ".value", nivel], [envio + ".mute", binario],
    [saida + ".stereoIndex", stereo], [saida + ".matrix", binario],
  ]);

  return (linha) => {
    if (linha === "ALIVE") return true;
    if (typeof linha !== "string" || linha.length > 64) return false;
    const partes = SETD.exec(linha);
    if (!partes || partes[0] !== linha) return false;
    const valor = Number(partes[2]);
    return Number.isFinite(valor) && campos.get(partes[1])?.(valor) === true;
  };
}

function familia(linha) {
  if (linha.startsWith("SETD^")) return "setd";
  if (linha.startsWith("SETS^")) return "sets";
  if (linha === "ALIVE") return "alive";
  if (linha.startsWith("VU2^")) return "vu2";
  return "outras";
}

export function projetarMensagem(dados, permitida) {
  if (typeof dados !== "string") return { tipo: "binario", bytes: dados.byteLength };
  const bytes = Buffer.byteLength(dados);
  const contagens = { setd: 0, sets: 0, alive: 0, vu2: 0, outras: 0 };
  const linhasRetidas = [];
  const envelopada = dados.startsWith("3:::");
  let bytesRetidos = 4;
  let excedeu = false;
  for (const linha of (envelopada ? dados.slice(4) : dados).split("\n")) {
    contagens[envelopada ? familia(linha) : "outras"] += 1;
    if (!excedeu && envelopada && permitida(linha)) {
      bytesRetidos += linha.length + (linhasRetidas.length ? 1 : 0);
      if (bytesRetidos <= MAX_BYTES_REPRODUZIVEIS) linhasRetidas.push(linha);
      else excedeu = true;
    }
  }
  return {
    tipo: "texto", bytes, contagens,
    ...(excedeu ? { retencaoExcedida: true } : linhasRetidas.length ? { linhasRetidas } : {}),
  };
}

export function carregarReproducao(caminho) {
  const falha = () => new Error("traco_invalido");
  if (statSync(caminho).size > MAX_BYTES_TRACO) throw falha();
  let registros;
  try {
    registros = readFileSync(caminho, "utf8").trimEnd().split(/\r?\n/).map((linha) => JSON.parse(linha));
  } catch {
    throw falha();
  }

  const [cabecalho, abertura, ...resto] = registros;
  if (cabecalho?.formato !== FORMATO_TRACO || !["simulada", "conexao_observada"].includes(cabecalho.origem)
    || abertura?.evento !== "abertura" || !Number.isFinite(abertura.ms) || abertura.ms < 0 || abertura.ms > 60_000
    || resto.length > LIMITE_MENSAGENS + 2) throw falha();

  const permitida = escopoTraco(cabecalho.canal, cabecalho.aux);
  const mensagens = [];
  let anterior = abertura.ms;
  let fim = false;
  let fechou = false;
  for (const registro of resto) {
    if (!Number.isFinite(registro?.ms) || registro.ms < anterior || registro.ms > 65_000) throw falha();
    anterior = registro.ms;
    if (registro.evento === "fim" && !fim && fimValido(registro.motivo)) {
      fim = true;
      continue;
    }
    if (registro.evento === "fechamento" && fim && !fechou && Number.isInteger(registro.codigo)) {
      fechou = true;
      continue;
    }
    const { direcao, tipo, bytes, linhasRetidas } = registro;
    if (fim || registro.evento !== undefined || !["entrada", "saida"].includes(direcao)
      || !["texto", "binario"].includes(tipo) || !Number.isSafeInteger(bytes) || bytes < 0) throw falha();
    if (linhasRetidas === undefined) continue;
    if (tipo !== "texto" || !Array.isArray(linhasRetidas) || !linhasRetidas.length
      || !linhasRetidas.every(permitida)
      || (direcao === "saida" && (linhasRetidas.length !== 1 || linhasRetidas[0] !== "ALIVE"))) throw falha();
    const tamanho = 4 + linhasRetidas.join("\n").length;
    if (tamanho > MAX_BYTES_REPRODUZIVEIS || tamanho > bytes) throw falha();
    if (direcao === "entrada") mensagens.push({ ms: registro.ms - abertura.ms, linhas: linhasRetidas });
  }
  if (!fim) throw falha();
  return mensagens;
}

function fimValido(motivo) {
  return ["janela", "limite", "fechamento_remoto", "falha_transporte"].includes(motivo);
}
