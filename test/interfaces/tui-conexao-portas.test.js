import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { createElement as h } from "react";
import { render, cleanup } from "ink-testing-library";
import { Aplicativo } from "../../src/interfaces/tui/aplicativo.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarComposicaoTerminal } from "../../src/composicao/terminal.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

const SETA_BAIXO = "\x1b[B";
const DIREITA = "\x1b[C";
const ENTER = "\r";
const ESC = "\x1b";

const pausa = (ms = 15) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** A mesma composição e fachada do `soundcraft tui`, sobre JSON temporário. */
async function preparar(t, portasExtras = []) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-portas-tui-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const [id, nome] of [["cabo", "Cabo"], ["mic", "Microfone"]]) {
    banco.equipamentos.cadastrarEquipamento({ id, tipo: "equipamento", nome,
      portas: [{ codigo: "xlr", nome: "XLR", funcaoAudio: "ambas" }, ...portasExtras] });
  }
  const { registros, ator, contexto } = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo } });
  const app = render(h(Aplicativo, { porta: criarFronteiraTui({ fachada: criarFachadaOperacoes(registros), ator, contexto }) }));
  t.after(() => cleanup());
  Object.defineProperty(app.stdout, "columns", { value: 120, configurable: true });
  Object.defineProperty(app.stdout, "rows", { value: 40, configurable: true });
  app.stdout.emit("resize");
  const tela = () => stripVTControlCharacters(app.lastFrame() ?? "");
  async function ir(padrao, ...teclas) {
    for (const tecla of teclas) {
      app.stdin.write(tecla);
      await pausa(tecla === ESC ? 60 : 20);
    }
    for (let i = 0; i < 300 && !padrao.test(tela()); i += 1) await pausa(10);
    assert.match(tela(), padrao);
    await pausa(30);
  }
  /** Leva o foco até o item e o aciona. */
  async function acionar(rotulo, padrao) {
    // Início de linha: o caminho do cabeçalho também usa ">".
    const focado = new RegExp(`^(?:│ )?> ${rotulo}`, "m");
    for (let i = 0; i < 40 && !focado.test(tela()); i += 1) {
      app.stdin.write(SETA_BAIXO);
      await pausa(20);
    }
    assert.match(tela(), focado);
    await ir(padrao, ENTER);
  }
  await ir(/SOUNDCRAFT/);
  return { banco, ir, acionar, tela, ler: () => readFileSync(arquivo, "utf8") };
}

/** Do início ao detalhe do microfone e à vista das conexões. */
async function abrirConexoes(c, padrao = /CONEXÕES ENTRE PORTAS[\s\S]*sem conexão/) {
  await c.ir(/EQUIPAMENTOS E CONEXÕES[\s\S]*Microfone/, "2");
  await c.acionar("Microfone", /EQUIPAMENTO[\s\S]*Conexões entre portas/);
  await c.acionar("Conexões entre portas", padrao);
}

test("conexões entre portas: escolhe destino por lista, conecta, mostra e desconecta", async (t) => {
  const c = await preparar(t);
  await abrirConexoes(c);
  await c.acionar("Conectar a porta xlr", /Escolha o equipamento de destino/);
  await c.ir(/> Cabo \(cabo\)/);
  await c.ir(/Escolha a porta de cabo/, ENTER);
  await c.ir(/Escolha o equipamento de destino/, ESC);
  await c.ir(/Escolha a porta de cabo/, ENTER);
  await c.ir(/Sentido do sinal/, ENTER);
  await c.ir(/< A_para_B >/, DIREITA);
  await c.ir(/Portas conectadas\./, ENTER, ENTER);
  assert.deepEqual(c.banco.conexoesPortas.ler().conexoes, [{ extremidadeA: { equipamento: "mic", porta: "xlr" },
    extremidadeB: { equipamento: "cabo", porta: "xlr" }, sentidoSinal: "A_para_B" }]);

  await c.ir(/Cabo \(cabo\) · XLR · sentido de A para B/);
  await c.acionar("Desconectar a porta xlr de cabo", /Portas desconectadas\./);
  assert.deepEqual(c.banco.conexoesPortas.ler().conexoes, []);
});

test("conexões entre portas: recarregar uma lista menor permite escolher o último destino visível", async (t) => {
  const c = await preparar(t);
  await abrirConexoes(c);
  await c.acionar("Conectar a porta xlr", /Escolha o equipamento de destino/);
  await c.ir(/> Microfone \(mic\)/, SETA_BAIXO, SETA_BAIXO);
  c.banco.equipamentos.inativarEquipamento("mic");
  await c.ir(/> Mesa base \(mesa-topologia\)/, "r");
  await c.ir(/Escolha a porta de mesa-topologia/, ENTER);
});

test("conexões entre portas: identifica a porta A no mesmo equipamento", async (t) => {
  const c = await preparar(t, [{ codigo: "out", nome: "Saída", funcaoAudio: "saida" }]);
  c.banco.conexoesPortas.alterar(() => ({ resultado: {}, conexoes: [{
    extremidadeA: { equipamento: "mic", porta: "out" }, extremidadeB: { equipamento: "mic", porta: "xlr" },
    sentidoSinal: "A_para_B" }] }));
  await abrirConexoes(c, /CONEXÕES ENTRE PORTAS[\s\S]*sentido de A para B/);
  assert.match(c.tela(), /XLR · sentido de A para B \(A é mic · out\)/);
});

test("conexões entre portas: porta ocupada é explicada com a outra extremidade e não altera o arquivo", async (t) => {
  const c = await preparar(t);
  c.banco.equipamentos.cadastrarEquipamento({ id: "amp", tipo: "equipamento", nome: "Amplificador",
    portas: [{ codigo: "in", nome: "Entrada", funcaoAudio: "entrada" }] });
  c.banco.conexoesPortas.alterar(() => ({ resultado: {}, conexoes: [{
    extremidadeA: { equipamento: "cabo", porta: "xlr" }, extremidadeB: { equipamento: "amp", porta: "in" } }] }));
  const antes = c.ler();
  await abrirConexoes(c);
  await c.acionar("Conectar a porta xlr", /Escolha o equipamento de destino/);
  await c.acionar("Cabo \\(cabo\\)", /Escolha a porta de cabo/);
  await c.ir(/Sentido do sinal/, ENTER);
  await c.ir(/porta já conectada: cabo, porta xlr está ligada a amp, porta in/, ENTER, ENTER);
  assert.equal(c.ler(), antes);
});
