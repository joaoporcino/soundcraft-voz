import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, rename, stat, statfs, unlink } from "node:fs/promises";
import { join } from "node:path";
import { comCausa, falhaPor } from "./instalacao-falhas.js";

const FOLGA_EM_DISCO = 64 * 1024 * 1024;

async function tamanho(caminho) {
  try {
    return (await stat(caminho)).size;
  } catch (erro) {
    if (erro.code === "ENOENT") return null;
    throw erro;
  }
}

async function valido(caminho, arquivo) {
  const bytes = await tamanho(caminho);
  if (bytes !== arquivo.tamanho) return false;
  if (!arquivo.sha256) return true;
  const hash = createHash("sha256");
  for await (const bloco of createReadStream(caminho)) hash.update(bloco);
  return hash.digest("hex") === arquivo.sha256;
}

function transferencia(resposta, offset, arquivo) {
  const comprimento = Number(resposta.headers.get("content-length"));
  if (!Number.isSafeInteger(comprimento) || comprimento <= 0) throw new Error("tamanho_ausente");
  if (resposta.status === 200) return { inicio: 0, total: comprimento };
  const faixa = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(resposta.headers.get("content-range"));
  if (resposta.status !== 206 || !offset || !faixa) throw new Error("faixa_invalida");
  const [inicio, fim, total] = faixa.slice(1).map(Number);
  if (inicio !== offset || fim !== total - 1 || total !== inicio + comprimento
    || !Number.isSafeInteger(total) || total !== arquivo.tamanho) {
    throw new Error("faixa_invalida");
  }
  return { inicio, total };
}

async function livre(pasta) {
  const { bavail, bsize } = await statfs(pasta);
  return bavail * bsize;
}

/** O download não tem prazo total: só para quando a pessoa interrompe ou quando a conexão fica sem entregar dados. */
async function baixar(arquivo, parcial, { buscar, progresso, sinal, prazoSemDadosMs }) {
  const offset = await tamanho(parcial) ?? 0;
  const headers = { "accept-encoding": "identity" };
  if (offset) headers.range = "bytes=" + offset + "-";
  const parada = new AbortController();
  const vigia = setTimeout(() => parada.abort(falhaPor("sem_rede", "download_parado")), prazoSemDadosMs);
  const interrupcao = sinal ? AbortSignal.any([sinal, parada.signal]) : parada.signal;
  let resposta;
  try {
    resposta = await buscar(arquivo.url, { headers, signal: interrupcao });
    if (resposta.status === 416 && offset && resposta.headers.get("content-range") === "bytes */" + offset) {
      await unlink(parcial);
      throw new Error("parcial_invalido");
    }
    if (resposta.status >= 400) throw falhaPor("download_recusado", "resposta_http_" + resposta.status);
    const { inicio, total } = transferencia(resposta, offset, arquivo);
    if (total !== arquivo.tamanho) throw new Error("tamanho_invalido");
    const disco = await open(parcial, inicio ? "a" : "w");
    let bytes = inicio;
    try {
      for await (const bloco of resposta.body) {
        vigia.refresh();
        interrupcao.throwIfAborted();
        if (bytes + bloco.byteLength > total) throw new Error("tamanho_invalido");
        await disco.writeFile(bloco);
        bytes += bloco.byteLength;
        progresso?.({ arquivo: arquivo.nome, bytes, total });
      }
    } finally {
      await disco.close();
    }
    if (bytes !== total) throw new Error("download_incompleto");
  } finally {
    clearTimeout(vigia);
    if (!resposta?.body?.locked) await resposta?.body?.cancel();
  }
}

export function criarModeloInstalacao({ localAppData, ficha, buscar = fetch, prazoSemDadosMs = 60_000, espacoLivre = livre }) {
  const pasta = localAppData && join(localAppData, "soundcraft", "modelos", ficha.requisitos.pasta);
  const { arquivos } = ficha.requisitos;
  let instalando = false;

  async function exigirEspaco() {
    let falta = 0;
    for (const arquivo of arquivos) {
      const destino = join(pasta, arquivo.nome);
      if (await tamanho(destino) !== arquivo.tamanho) falta += Math.max(0, arquivo.tamanho - (await tamanho(destino + ".part") ?? 0));
    }
    if (falta && await espacoLivre(pasta) < falta + FOLGA_EM_DISCO) throw falhaPor("sem_espaco");
  }

  return {
    pasta,
    async verificar() {
      if (!pasta) throw new Error("localappdata_ausente");
      for (const arquivo of arquivos) {
        if (!await valido(join(pasta, arquivo.nome), arquivo)) return false;
      }
      return true;
    },
    /** `sinal` interrompe e conserva o que já foi baixado. */
    async instalar(progresso, sinal) {
      if (instalando || !pasta) throw new Error("modelo_indisponivel");
      instalando = true;
      try {
        await mkdir(pasta, { recursive: true });
        await exigirEspaco();
        for (const arquivo of arquivos) {
          const destino = join(pasta, arquivo.nome);
          if (await valido(destino, arquivo)) continue;
          const parcial = destino + ".part";
          if (!await valido(parcial, arquivo)) {
            if (await tamanho(parcial) >= arquivo.tamanho) await unlink(parcial);
            await baixar(arquivo, parcial, { buscar, progresso, sinal, prazoSemDadosMs });
            if (!await valido(parcial, arquivo)) {
              await unlink(parcial);
              throw new Error("modelo_invalido");
            }
          }
          await rename(parcial, destino);
        }
      } catch (erro) {
        throw sinal?.aborted ? falhaPor("interrompido") : comCausa(erro);
      } finally {
        instalando = false;
      }
    },
  };
}
