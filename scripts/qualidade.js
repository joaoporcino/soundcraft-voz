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
    ["run", "aderencia:check", "--", "--todos", ...args],
    ["test"],
  ]) {
    const resultado = spawnSync(process.execPath, [npm, ...comando], { stdio: "inherit" });
    if (resultado.error || resultado.status !== 0) {
      if (resultado.status === null) console.error("Não foi possível concluir npm " + comando.join(" "));
      process.exitCode = resultado.status ?? 2;
      break;
    }
  }
}
