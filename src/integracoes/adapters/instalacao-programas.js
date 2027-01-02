import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { comCausa, falhaPor, temArquivoEmUso } from "./instalacao-falhas.js";

const executar = promisify(execFile);
const ler = (arquivo) => readFileSync(arquivo, "utf8");
const python312 = (saida) => /^Python 3\.12\.\d+\s*$/.test(saida);

export function nodeCompativel(versao) {
  const [maior, menor] = versao.split(".").map(Number);
  return maior > 22 || (maior === 22 && menor >= 13);
}

export function criarProgramasInstalacao({
  raiz, requirements, versaoNode = process.versions.node, processo = executar,
}) {
  const venv = join(raiz, ".venv");
  const python = join(venv, "Scripts", "python.exe");
  const modulos = join(raiz, "node_modules");
  const lock = join(raiz, "package-lock.json");
  const hashLock = () => createHash("sha256").update(ler(lock)).digest("hex");
  const npm = join(process.execPath, "..", "node_modules", "npm", "bin", "npm-cli.js");
  const rodar = (exe, args) => processo(exe, args, { cwd: raiz, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  const naoExecuta = (erro) => ["ENOENT", "UNKNOWN", "EFTYPE"].includes(erro.code) || typeof erro.code === "number";
  const semPip = (erro) => /No module named pip\b/.test(`${erro.stderr ?? ""}\n${erro.message}`);
  const versao = async (exe, args) => {
    try {
      return (await rodar(exe, [...args, "--version"])).stdout;
    } catch (erro) {
      if (naoExecuta(erro)) return null;
      throw erro;
    }
  };
  const temPython312 = async (exe, args) => python312(await versao(exe, args) ?? "");

  /** O npm grava o que instalou em node_modules/.package-lock.json, e só ao terminar. */
  function bibliotecasDoLock() {
    const registro = join(modulos, ".package-lock.json");
    if (!existsSync(registro)) return false;
    const exigidas = JSON.parse(ler(lock)).packages;
    let instaladas;
    try { instaladas = JSON.parse(ler(registro)).packages; } catch { return false; }
    const serve = (lista, atual) => !lista || lista.includes(atual);
    return Object.entries(exigidas).every(([caminho, exigida]) => {
      if (!caminho) return true;
      const instalada = instaladas?.[caminho];
      // O npm deixa de fora o que é de outro sistema ou libc e, com omit=dev, o que só serve ao desenvolvimento.
      if (!instalada && (exigida.dev || exigida.devOptional || (exigida.optional
        && (exigida.libc || !(serve(exigida.os, process.platform) && serve(exigida.cpu, process.arch)))))) return true;
      return instalada !== undefined && instalada.version === exigida.version && instalada.integrity === exigida.integrity && existsSync(join(raiz, caminho));
    });
  }

  /** `ausente`, `quebrado` (o Python da pasta não executa), `outra_versao`, `divergente` ou `pronto`. Outro erro do pip é falha. */
  async function conferirPython() {
    if (!existsSync(venv)) return { estado: "ausente" };
    const encontrada = existsSync(python) ? await versao(python, []) : null;
    if (encontrada === null) return { estado: "quebrado" };
    if (!python312(encontrada)) return { estado: "outra_versao" };
    let saida;
    try {
      saida = (await rodar(python, ["-m", "pip", "list", "--format=json", "--disable-pip-version-check"])).stdout;
    } catch (erro) {
      if (!semPip(erro)) throw comCausa(erro);
      return { estado: "divergente", diferencas: [{ nome: "pip" }] };
    }
    const pacotes = new Map(JSON.parse(saida).map(({ name, version }) => [name.toLowerCase(), version]));
    const diferencas = requirements.flatMap((arquivo) => ler(join(raiz, arquivo)).split(/\r?\n/)).flatMap((linha) => {
      const [nome, exigida] = linha.trim().split("==");
      if (!nome || nome.startsWith("#")) return [];
      const instalada = pacotes.get(nome.toLowerCase());
      return exigida && instalada === exigida ? [] : [{ nome, exigida, instalada }];
    });
    return { estado: diferencas.length ? "divergente" : "pronto", diferencas };
  }

  return {
    python,
    async verificarProgramas() {
      if (!nodeCompativel(versaoNode)) return "node";
      if (existsSync(python) && await temPython312(python, [])) return null;
      return await temPython312("py", ["-3.12"]) ? null : "python";
    },
    async verificarNode() {
      if (!bibliotecasDoLock()) return false;
      try {
        await rodar(process.execPath, [npm, "ls", "--depth=0", "--offline"]);
        return true;
      } catch (erro) {
        if (erro.code === 1) return false;
        throw erro;
      }
    },
    async instalarNode() {
      // O npm ci apaga as bibliotecas antes de instalar: com uma em uso, ele pararia no meio.
      if (temArquivoEmUso(modulos)) throw falhaPor("em_uso");
      const hash = hashLock();
      try { await rodar(process.execPath, [npm, "ci"]); } catch (erro) { throw comCausa(erro); }
      if (hash !== hashLock()) throw new Error("lock_alterado");
    },
    conferirPython,
    verificarPython: async () => (await conferirPython()).estado === "pronto",
    /** `recriar` esvazia a `.venv` cujo Python não executa; sem ele, só cria a que falta. O pip ausente é reposto sem apagar nada. */
    async instalarPython({ recriar = false } = {}) {
      if (temArquivoEmUso(venv)) throw falhaPor("em_uso");
      try {
        if (recriar || !existsSync(venv)) {
          if (!await temPython312("py", ["-3.12"])) throw falhaPor("sem_python");
          await rodar("py", ["-3.12", "-m", "venv", ...(recriar ? ["--clear"] : []), venv]);
        }
        if (!await temPython312(python, [])) throw new Error("venv_incompativel");
        try { await rodar(python, ["-m", "pip", "--version"]); } catch (erro) {
          if (!semPip(erro)) throw erro;
          await rodar(python, ["-m", "ensurepip", "--upgrade"]);
        }
        await rodar(python, ["-m", "pip", "install", ...requirements.flatMap((arquivo) => ["-r", arquivo])]);
      } catch (erro) { throw comCausa(erro); }
    },
  };
}
