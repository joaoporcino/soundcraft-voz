import { mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { run } from "node:test";
import { spec } from "node:test/reporters";
import {
  ambienteDosTestes, arquivosDaParte, assinaturaDaArvore, criarColetor, FORMATO_SUITE, listarArquivosDeTeste,
} from "./resultado-suite.js";

const USO = "Uso: npm test -- [--parte N/TOTAL] [--saida ARQUIVO]";
const CONCORRENCIA = 4;

function lerArgumentos(args) {
  const opcoes = { parte: 1, total: 1 };
  for (let i = 0; i < args.length; i += 2) {
    const valor = args[i + 1];
    if (args[i] === "--saida" && valor && !valor.startsWith("--")) opcoes.saida = resolve(valor);
    else if (args[i] === "--parte" && /^[1-9]\/[1-9]$/.test(valor ?? "")) [opcoes.parte, opcoes.total] = valor.split("/").map(Number);
    else throw new Error(USO);
  }
  if (opcoes.parte > opcoes.total) throw new Error(USO);
  return opcoes;
}

async function principal(args) {
  const { parte, total, saida } = lerArgumentos(args);
  const raiz = realpathSync(process.cwd());
  // Uma execução interrompida não pode deixar para trás o resultado da anterior.
  if (saida) rmSync(saida, { force: true });
  const ambiente = ambienteDosTestes();
  for (const nome of Object.keys(process.env)) if (!(nome in ambiente)) delete process.env[nome];
  const arquivos = arquivosDaParte(raiz, listarArquivosDeTeste(raiz), { parte, total });
  const antes = saida && assinaturaDaArvore(raiz);
  const coletor = criarColetor(raiz);
  const eventos = run({ files: arquivos.map((arquivo) => join(raiz, arquivo)), concurrency: CONCORRENCIA });
  for (const tipo of ["test:pass", "test:fail"]) eventos.on(tipo, (dados) => coletor.receber(tipo, dados));
  let recusada = false;
  eventos.on("test:summary", ({ success }) => { if (success === false) recusada = true; });
  for await (const trecho of eventos.compose(new spec())) process.stdout.write(trecho);
  if (coletor.falhas || recusada) return 1;
  if (!saida) return 0;
  if (assinaturaDaArvore(raiz) !== antes) {
    console.error("A árvore mudou durante a suíte: o resultado não será aproveitado.");
    return 0;
  }
  mkdirSync(dirname(saida), { recursive: true });
  writeFileSync(saida, JSON.stringify({
    formato: FORMATO_SUITE, assinatura: antes, parte, total, falhas: 0, arquivos, aprovados: coletor.aprovados(),
  }) + "\n");
  return 0;
}

principal(process.argv.slice(2)).then((codigo) => { process.exitCode = codigo; }).catch((erro) => {
  console.error(erro.message);
  process.exitCode = 2;
});
