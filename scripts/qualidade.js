import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const npm = process.env.npm_execpath;

if (!npm || (args.length > 0 && (args.length !== 1 || args[0] !== "--ci"))) {
  console.error("Uso: npm run qualidade -- [--ci]");
  process.exitCode = 2;
} else {
  for (const comando of [
    ["run", "qualidade:rapida"],
    ["run", "lint"],
    ["run", "organizacao:check"],
    ["run", "aderencia:check", "--", "--todos", ...args],
    ["test"],
  ]) {
    const env = { ...process.env };
    delete env.SOUNDCRAFT_RESUMO_ADERENCIA;
    if (comando[1] !== "aderencia:check") delete env.SOUNDCRAFT_RELATORIO_ADERENCIA;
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
