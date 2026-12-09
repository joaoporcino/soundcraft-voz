import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Contrato: docs/especificacoes/infra/seguranca-repositorio.md. */
const LIMITE_BYTES = 1024 * 1024;
const MARCA_FICTICIO = "segredo-ficticio";

export const REGRAS = [
  { id: "chave_privada", padrao: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/ },
  { id: "aws", padrao: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: "github", padrao: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/ },
  { id: "llm", padrao: /\bsk-(?:ant-)?[A-Za-z0-9_-]{20,}/ },
  { id: "slack", padrao: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { id: "google", padrao: /\bAIza[0-9A-Za-z_-]{35}/ },
  {
    id: "atribuicao",
    padrao: /\b(?:api[_-]?key|apikey|secret|token|password|senha)["']?\s*[:=]\s*["'](?=[^"'\s]*[A-Za-z])(?=[^"'\s]*\d)[^"'\s]{16,}["']/i,
  },
];

const arquivoEnv = (nome) => /^\.env(?:\..+)?$/.test(nome) && nome !== ".env.example";

function arquivosDoRepositorio(raiz) {
  const saida = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
    cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024,
  });
  return [...new Set(saida.split("\0").filter(Boolean))].sort();
}

/** Achados `{ arquivo, linha, regra }`, sem o valor encontrado. */
export function verificarSegredos(raiz = process.cwd()) {
  const achados = [];
  for (const arquivo of arquivosDoRepositorio(raiz)) {
    if (arquivoEnv(basename(arquivo))) achados.push({ arquivo, linha: 0, regra: "arquivo_env" });
    const caminho = join(raiz, arquivo);
    let conteudo;
    try {
      if (statSync(caminho).size > LIMITE_BYTES) continue;
      conteudo = readFileSync(caminho);
    } catch { continue; } // removido da árvore de trabalho
    if (conteudo.includes(0)) continue;
    for (const [indice, linha] of conteudo.toString("utf8").split(/\r?\n/).entries()) {
      if (linha.includes(MARCA_FICTICIO)) continue;
      for (const { id, padrao } of REGRAS) {
        if (padrao.test(linha)) achados.push({ arquivo, linha: indice + 1, regra: id });
      }
    }
  }
  return achados;
}

export function principal(raiz = process.cwd()) {
  const achados = verificarSegredos(raiz);
  for (const { arquivo, linha, regra } of achados) console.error(`${arquivo}${linha ? `:${linha}` : ""}: possível segredo (${regra})`);
  if (!achados.length) console.log("Segredos: nenhum padrão conhecido encontrado.");
  return achados.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { process.exitCode = principal(); } catch (erro) {
    console.error(`Erro na varredura de segredos: ${erro.message}`);
    process.exitCode = 2;
  }
}
