import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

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
  const marca = join(raiz, "node_modules", ".soundcraft-lock");
  const hashLock = () => createHash("sha256").update(ler(join(raiz, "package-lock.json"))).digest("hex");
  const npm = join(process.execPath, "..", "node_modules", "npm", "bin", "npm-cli.js");
  const rodar = (exe, args) => processo(exe, args, { cwd: raiz, windowsHide: true });
  const versao = async (exe, args) => {
    try {
      return python312((await rodar(exe, [...args, "--version"])).stdout);
    } catch (erro) {
      if (erro.code === "ENOENT" || typeof erro.code === "number") return false;
      throw erro;
    }
  };
  async function verificarPython() {
    if (!existsSync(venv)) return false;
    if (!existsSync(python) || !await versao(python, [])) throw new Error("venv_incompativel");
    const { stdout } = await rodar(python, ["-m", "pip", "list", "--format=json", "--disable-pip-version-check"]);
    const pacotes = new Map(JSON.parse(stdout).map(({ name, version }) => [name.toLowerCase(), version]));
    return requirements.every((arquivo) => ler(join(raiz, arquivo)).split(/\r?\n/).every((linha) => {
      const [nome, fixada] = linha.trim().split("==");
      return !nome || nome.startsWith("#") || (fixada && pacotes.get(nome.toLowerCase()) === fixada);
    }));
  }

  return {
    python,
    async verificarProgramas() {
      if (!nodeCompativel(versaoNode)) return "Instale o Node 22.13 ou posterior.";
      if (existsSync(python) && await versao(python, [])) return null;
      if (!await versao("py", ["-3.12"])) return "Instale o Python 3.12.";
      return null;
    },
    async verificarNode() {
      if (!existsSync(marca) || ler(marca) !== hashLock()) return false;
      try {
        await rodar(process.execPath, [npm, "ls", "--depth=0", "--offline"]);
        return true;
      } catch (erro) {
        if (erro.code === 1) return false;
        throw erro;
      }
    },
    async instalarNode() {
      const hash = hashLock();
      await rodar(process.execPath, [npm, "ci"]);
      if (hash !== hashLock()) throw new Error("lock_alterado");
      writeFileSync(marca, hash);
    },
    verificarPython,
    async instalarPython() {
      if (!existsSync(venv)) await rodar("py", ["-3.12", "-m", "venv", venv]);
      if (!await versao(python, [])) throw new Error("venv_incompativel");
      await rodar(python, ["-m", "pip", "install", ...requirements.flatMap((arquivo) => ["-r", arquivo])]);
    },
  };
}
