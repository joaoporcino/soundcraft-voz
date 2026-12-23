import { randomUUID } from "node:crypto";
import { lstat, open, readFile, rename, unlink } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { setTimeout as aguardar } from "node:timers/promises";
import {
  criarRegistroOperacional, instanteUtc, lerRegistroOperacional, registroDoEvento,
} from "../dominio/analise/registro-operacional.js";

const RETENCAO_MS = 30 * 24 * 60 * 60 * 1000;
const filasPorArquivo = new Map();

async function abrirTrava(caminho) {
  for (let tentativa = 1; ; tentativa += 1) {
    try {
      return await open(caminho, "wx", 0o600);
    } catch (erro) {
      if (erro.code !== "EEXIST" || tentativa === 16) throw erro;
      await aguardar(25);
    }
  }
}

export function criarRepositorioRegistroJsonl({ caminho, agora = Date.now }) {
  if (typeof caminho !== "string" || extname(caminho).toLowerCase() !== ".jsonl") {
    throw new TypeError("caminho_registro_invalido");
  }
  const arquivo = resolve(caminho);
  const chaveFila = process.platform === "win32" ? arquivo.toLowerCase() : arquivo;
  const trava = arquivo + ".lock";
  let inicializacao;

  async function comTrava(trabalho) {
    const anterior = filasPorArquivo.get(chaveFila) ?? Promise.resolve();
    const operacao = anterior.then(async () => {
      const posse = await abrirTrava(trava);
      try {
        const info = await lstat(arquivo).catch((erro) => {
          if (erro.code !== "ENOENT") throw erro;
        });
        if (info && !info.isFile()) throw new Error("arquivo_registro_invalido");
        return await trabalho();
      } finally {
        try { await posse.close(); } finally { await unlink(trava); }
      }
    });
    // O chamador recebe a falha, e a próxima operação pode adquirir a trava.
    const fimDaFila = operacao.catch(() => {});
    filasPorArquivo.set(chaveFila, fimDaFila);
    try {
      return await operacao;
    } finally {
      if (filasPorArquivo.get(chaveFila) === fimDaFila) filasPorArquivo.delete(chaveFila);
    }
  }

  async function ler() {
    const texto = await readFile(arquivo, "utf8").catch((erro) => {
      if (erro.code !== "ENOENT") throw erro;
      return "";
    });
    const partes = texto.split("\n");
    const final = partes.pop();
    const registros = partes.map((linha) => lerRegistroOperacional(JSON.parse(linha)));
    return { registros, final };
  }

  async function substituir(registros) {
    const temporario = arquivo + "." + randomUUID() + ".tmp";
    const gravacao = await open(temporario, "wx", 0o600);
    try {
      try {
        await gravacao.writeFile(registros.map((registro) => JSON.stringify(registro) + "\n").join(""), "utf8");
        await gravacao.sync();
      } finally { await gravacao.close(); }
      await rename(temporario, arquivo);
    } finally {
      await unlink(temporario).catch((erro) => { if (erro.code !== "ENOENT") throw erro; });
    }
  }

  async function anexarLinha(linha) {
    const destino = await open(arquivo, "a+", 0o600);
    try {
      const { size } = await destino.stat();
      if (size > 0) {
        const ultimo = Buffer.alloc(1);
        await destino.read(ultimo, 0, 1, size - 1);
        if (ultimo[0] !== 10) return false;
      }
      try {
        await destino.appendFile(linha, "utf8");
        await destino.sync();
      } catch (erro) {
        await destino.truncate(size);
        throw erro;
      }
      return true;
    } finally { await destino.close(); }
  }

  function iniciar() {
    inicializacao ??= comTrava(async () => {
      const limite = agora() - RETENCAO_MS;
      if (!Number.isFinite(limite)) throw new Error("relogio_registro_invalido");
      const { registros, final } = await ler();
      const vigentes = registros.filter((registro) => instanteUtc(registro.iniciado_em) >= limite);
      if (final || vigentes.length !== registros.length) await substituir(vigentes);
    }).catch((erro) => { inicializacao = undefined; throw erro; });
    return inicializacao;
  }

  async function gravar(dados, { unico = false } = {}) {
    const registro = criarRegistroOperacional(dados);
    const linha = JSON.stringify(registro) + "\n";
    await iniciar();
    await comTrava(async () => {
      if (unico && (await ler()).registros.some(({ pedido_id }) => pedido_id === registro.pedido_id)) return;
      if (await anexarLinha(linha)) return;
      const { registros } = await ler();
      await substituir([...registros, registro]);
    });
  }

  return Object.freeze({
    iniciar,
    registrar: (dados) => gravar(dados),
    /** Repetir o mesmo ID, neste ou em outro processo, não duplica a linha. */
    registrarUnico: (dados) => gravar(dados, { unico: true }),
    /** Confere, sem gravar linha, que a trava e o arquivo aceitam escrita. */
    async verificar() {
      await iniciar();
      await comTrava(async () => { await (await open(arquivo, "a", 0o600)).close(); });
    },
    async consultar({ evento, pedido, resultado, de, ate }) {
      await iniciar();
      return comTrava(async () => {
        const { registros, final } = await ler();
        if (final) throw new Error("escrita_anterior_incompleta");
        return registros.filter((registro) => {
          const inicio = instanteUtc(registro.iniciado_em);
          return registroDoEvento(registro, evento)
            && (pedido === undefined || registro.pedido_id === pedido)
            && (resultado === undefined || registro.resultado === resultado)
            && inicio >= de && inicio <= ate;
        });
      });
    },
  });
}
