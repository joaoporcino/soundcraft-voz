import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lerConcorrencia } from "./execucao-cenarios.js";

const args = process.argv.slice(2);
const npm = process.env.npm_execpath;

const impacto = args[0] === "--impacto";
// Resultado de uma suíte que já rodou em partes: só no CI, onde a ausência dele é erro.
const recebido = args[0] === "--ci" && args[1] === "--resultado-suite" && args.length === 3 ? args[2] : undefined;
const valido = args.length === 0 || (args.length === 1 && (impacto || args[0] === "--ci")) || Boolean(recebido)
  || (impacto && args.length === 3 && args[1] === "--base" && args[2] && !args[2].startsWith("--"));
let configuracaoInvalida;
try { lerConcorrencia(); } catch (erro) { configuracaoInvalida = erro.message; }
if (configuracaoInvalida) {
  console.error(configuracaoInvalida);
  process.exitCode = 2;
} else if (!npm || !valido) {
  console.error("Uso: npm run qualidade -- [--ci [--resultado-suite PASTA] | --impacto [--base REV]]");
  process.exitCode = 2;
} else {
  const pasta = impacto || recebido ? undefined : mkdtempSync(join(tmpdir(), "soundcraft-suite-"));
  try {
    const suite = recebido ?? (pasta && join(pasta, "suite.json"));
    for (const comando of [
      ["run", "qualidade:rapida"],
      ["run", "lint"],
      ["run", "organizacao:check"],
      ...(pasta ? [["test", "--", "--saida", suite]] : []),
      ["run", "aderencia:check", "--", ...(impacto ? args : ["--todos", ...args.slice(0, 1), "--resultado-suite", suite])],
    ]) {
      const env = { ...process.env };
      delete env.SOUNDCRAFT_RESUMO_ADERENCIA;
      if (comando[1] !== "aderencia:check") {
        delete env.SOUNDCRAFT_RELATORIO_ADERENCIA;
        delete env.SOUNDCRAFT_ADERENCIA_CONCORRENCIA;
      }
      if (comando[1] === "aderencia:check" && args.includes("--ci") && env.GITHUB_STEP_SUMMARY) {
        env.SOUNDCRAFT_RESUMO_ADERENCIA = env.GITHUB_STEP_SUMMARY;
      }
      const resultado = spawnSync(process.execPath, [npm, ...comando], { stdio: "inherit", env });
      if (resultado.error || resultado.status !== 0) {
        if (resultado.status === null) console.error("Não foi possível concluir npm " + comando.join(" "));
        process.exitCode = resultado.status ?? 2;
        break;
      }
    }
  } finally {
    if (pasta) rmSync(pasta, { recursive: true, force: true });
  }
}
