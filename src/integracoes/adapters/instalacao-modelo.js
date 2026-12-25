import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, rename, stat, unlink } from "node:fs/promises";
import { join } from "node:path";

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
  if (!bytes || (arquivo.tamanho !== null && bytes !== arquivo.tamanho)) return false;
  if (!arquivo.sha256) return arquivo.tamanho !== null;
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
    || !Number.isSafeInteger(total) || (arquivo.tamanho !== null && total !== arquivo.tamanho)) {
    throw new Error("faixa_invalida");
  }
  return { inicio, total };
}

async function baixar(arquivo, parcial, buscar, progresso) {
  const offset = await tamanho(parcial) ?? 0;
  const headers = { "accept-encoding": "identity" };
  if (offset) headers.range = "bytes=" + offset + "-";
  const resposta = await buscar(arquivo.url, { headers, signal: AbortSignal.timeout(30 * 60 * 1000) });
  try {
    if (resposta.status === 416 && offset && resposta.headers.get("content-range") === "bytes */" + offset) {
      await unlink(parcial);
      throw new Error("parcial_invalido");
    }
    const { inicio, total } = transferencia(resposta, offset, arquivo);
    if (arquivo.tamanho !== null && total !== arquivo.tamanho) throw new Error("tamanho_invalido");
    const disco = await open(parcial, inicio ? "a" : "w");
    let bytes = inicio;
    try {
      for await (const bloco of resposta.body) {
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
    if (!resposta.body?.locked) await resposta.body?.cancel();
  }
}

export function criarModeloInstalacao({ localAppData, ficha, buscar = fetch }) {
  const pasta = localAppData && join(localAppData, "soundcraft", "modelos", ficha.id);
  const { arquivos } = ficha.requisitos;
  let instalando = false;

  return {
    pasta,
    async verificar() {
      if (!pasta) throw new Error("localappdata_ausente");
      for (const arquivo of arquivos) {
        if (!await valido(join(pasta, arquivo.nome), arquivo)) return false;
      }
      return true;
    },
    async instalar(progresso) {
      if (instalando || !pasta) throw new Error("modelo_indisponivel");
      instalando = true;
      try {
        await mkdir(pasta, { recursive: true });
        for (const arquivo of arquivos) {
          const destino = join(pasta, arquivo.nome);
          if (await valido(destino, arquivo)) continue;
          const parcial = destino + ".part";
          if (!await valido(parcial, arquivo)) {
            if (arquivo.tamanho !== null && await tamanho(parcial) >= arquivo.tamanho) await unlink(parcial);
            await baixar(arquivo, parcial, buscar, progresso);
            if (!await valido(parcial, arquivo)) {
              await unlink(parcial);
              throw new Error("modelo_invalido");
            }
          }
          await rename(parcial, destino);
        }
      } finally {
        instalando = false;
      }
    },
  };
}
