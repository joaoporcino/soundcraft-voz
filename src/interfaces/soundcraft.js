#!/usr/bin/env node
const argv = process.argv.slice(2);

if (argv[0] === "tui") {
  const { iniciarTui } = await import("./tui-entrada.js");
  process.exitCode = await iniciarTui(argv.slice(1));
} else {
  const { iniciarCli } = await import("./cli-leitura.js");
  await iniciarCli(argv, { nomePublico: true });
}
