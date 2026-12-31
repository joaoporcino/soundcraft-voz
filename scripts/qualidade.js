import { spawnSync } from "node:child_process";
import { lerConcorrencia } from "./execucao-cenarios.js";

const args = process.argv.slice(2);
const npm = process.env.npm_execpath;

const impacto = args[0] === "--impacto";
const valido = args.length === 0 || (args.length === 1 && (impacto || args[0] === "--ci"))
  || (impacto && args.length === 3 && args[1] === "--base" && args[2] && !args[2].startsWith("--"));
let configuracaoInvalida;
try { lerConcorrencia(); } catch (erro) { configuracaoInvalida = erro.message; }
if (configuracaoInvalida) {
  console.error(configuracaoInvalida);
  process.exitCode = 2;
} else if (!npm || !valido) {
  console.error("Uso: npm run qualidade -- [--ci | --impacto [--base REV]]");
  process.exitCode = 2;
} else {
  for (const comando of [
    ["run", "qualidade:rapida"],
    ["run", "lint"],
    ["run", "organizacao:check"],
    ...(impacto ? [] : [["test"]]),
    ["run", "aderencia:check", "--", ...(impacto ? args : ["--todos", ...args])],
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
}
