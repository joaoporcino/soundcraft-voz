import assert from "node:assert/strict";
import { setTimeout as esperar } from "node:timers/promises";

const BAIXO = "\x1b[B";
const ENTER = "\r";
const focado = (tela) => tela().split("\n").find((linha) => /^[│\s]*> /.test(linha))?.replace(/^[│\s]*> /, "");

/** Leva o foco até o item pelo rótulo, com a seta para baixo, como quem usa o terminal. */
export async function focar({ stdin, tela }, rotulo) {
  for (let passo = 0; passo < 30; passo += 1) {
    const atual = focado(tela);
    if (atual?.startsWith(rotulo)) return;
    stdin.write(BAIXO);
    for (let i = 0; i < 50 && focado(tela) === atual; i += 1) await esperar(5);
  }
  assert.fail(`item "${rotulo}" fora do menu:\n${tela()}`);
}

/** Foca o item e tecla Enter, quantas vezes for pedido. */
export async function acionar(app, rotulo, vezes = 1) {
  await focar(app, rotulo);
  await esperar(20);
  for (let i = 0; i < vezes; i += 1) {
    app.stdin.write(ENTER);
    await esperar(20);
  }
}
