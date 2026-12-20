import { readFile, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  criarSessaoParakeet, LIMITE_AUDIO_PARAKEET, PERFIS_AUDIO_PARAKEET,
} from "../src/integracoes/adapters/parakeet-local.js";

const USO = "Uso: node scripts/comparar-filtros-parakeet.js --amostras MANIFESTO.json [--python CAMINHO] [--modelo DIRETORIO]";

function normalizar(frase) {
  return frase.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

async function carregarAmostras(caminho) {
  let dados;
  try { dados = JSON.parse((await readFile(caminho, "utf8")).replace(/^\uFEFF/, "")).amostras; }
  catch { throw new Error("manifesto_invalido"); }
  if (!Array.isArray(dados) || dados.length < 1 || dados.length > 20) throw new Error("amostras_invalidas");
  const amostras = [];
  for (const [indice, amostra] of dados.entries()) {
    const { wav, frase } = amostra ?? {};
    if (typeof wav !== "string" || !wav.trim() || !/\.wav$/i.test(wav)
      || !(frase === undefined || frase === null || (typeof frase === "string" && normalizar(frase)))) {
      throw new Error(`amostra_invalida:${indice + 1}`);
    }
    try {
      const arquivo = resolve(dirname(caminho), wav);
      const info = await stat(arquivo);
      if (!info.isFile() || info.size < 1 || info.size > LIMITE_AUDIO_PARAKEET) throw new Error();
      const audio = await readFile(arquivo);
      if (audio.byteLength < 1 || audio.byteLength > LIMITE_AUDIO_PARAKEET) throw new Error();
      amostras.push({ audio, frase });
    } catch {
      throw new Error(`wav_indisponivel:${indice + 1}`);
    }
  }
  return amostras;
}

async function medirPerfil(perfilAudio, amostras, opcoes, criarSessao, agora) {
  const sessao = criarSessao({ ...opcoes, perfilAudio });
  try {
    const inicio = await sessao.iniciar();
    if (inicio.estado !== "pronto") throw new Error(`sessao_indisponivel:${perfilAudio}:${inicio.motivo ?? inicio.estado}`);
    const medidas = [];
    for (const [indice, { audio, frase }] of amostras.entries()) {
      const t0 = agora();
      const { estado, motivo, texto } = await sessao.motor({ audio });
      const ms = Math.round((agora() - t0) * 10) / 10;
      const transcricao = estado === "transcrito" ? normalizar(texto) : null;
      const acerto = frase === null ? estado === "sem_fala" : undefined;
      medidas.push({
        amostra: indice + 1, estado, ...(motivo && { motivo }), ms, transcricao,
        acerto: typeof frase === "string" ? transcricao === normalizar(frase) : acerto,
      });
    }
    return medidas;
  } finally {
    await sessao.encerrar();
  }
}

export async function compararPerfisParakeet(amostras, opcoes, {
  criarSessao = criarSessaoParakeet, agora = () => performance.now(),
} = {}) {
  const perfis = [];
  let originais;
  for (const perfil of PERFIS_AUDIO_PARAKEET) {
    const medidas = await medirPerfil(perfil, amostras, opcoes, criarSessao, agora);
    originais ??= medidas;
    const tentativas = medidas.map(({ transcricao, ...medida }, i) => ({
      ...medida,
      transcricao_diferente: transcricao !== originais[i].transcricao,
    }));
    const latencias = medidas.map(({ ms }) => ms).sort((a, b) => a - b);
    const referenciadas = tentativas.filter(({ acerto }) => acerto !== undefined);
    perfis.push({
      perfil, tentativas,
      transcritas: tentativas.filter(({ estado }) => estado === "transcrito").length,
      sem_fala: tentativas.filter(({ estado }) => estado === "sem_fala").length,
      falhas: tentativas.filter(({ estado }) => estado === "falha").length,
      com_referencia: referenciadas.length, acertos: referenciadas.filter(({ acerto }) => acerto).length,
      p50_ms: latencias[Math.ceil(latencias.length * 0.5) - 1],
      p95_ms: latencias[Math.ceil(latencias.length * 0.95) - 1],
    });
  }
  return { amostras: amostras.length, perfis };
}

async function principal(argv) {
  let values;
  try {
    ({ values } = parseArgs({ args: argv, options: {
      amostras: { type: "string" }, python: { type: "string" }, modelo: { type: "string" },
      ajuda: { type: "boolean", short: "h" }, help: { type: "boolean" },
    } }));
  } catch { throw new Error("argumentos_invalidos"); }
  if (values.ajuda || values.help) {
    console.log(USO);
    return;
  }
  const python = values.python ?? process.env.SOUNDCRAFT_PYTHON;
  const modelo = values.modelo ?? process.env.SOUNDCRAFT_PARAKEET_MODELO;
  if (![values.amostras, python, modelo].every((valor) => typeof valor === "string" && valor.trim())) {
    throw new Error("argumentos_invalidos");
  }
  const amostras = await carregarAmostras(resolve(values.amostras));
  const resultado = await compararPerfisParakeet(amostras, { python, modelo });
  console.log(JSON.stringify(resultado));
  if (resultado.perfis.some(({ falhas }) => falhas > 0)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal(process.argv.slice(2)).catch(({ message }) => {
    const conhecido = /^(?:argumentos_invalidos|manifesto_invalido|amostras_invalidas|amostra_invalida:\d+|wav_indisponivel:\d+|sessao_indisponivel:[a-z-]+:[a-z_]+)$/.test(message);
    console.error(conhecido ? message : "falha_comparacao_local");
    process.exitCode = 1;
  });
}
