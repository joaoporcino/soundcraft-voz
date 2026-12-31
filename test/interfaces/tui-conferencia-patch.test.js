import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as esperar } from "node:timers/promises";
import { stripVTControlCharacters } from "node:util";
import { createElement as h } from "react";
import { cleanup, render } from "ink-testing-library";
import { Aplicativo } from "../../src/interfaces/tui/aplicativo.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { linhaConferenciaPatch, situacaoConferenciaPatch } from "../../src/interfaces/tui/conferencia-patch-texto.js";
import { anunciarConferencia } from "../../src/interfaces/cli-voz-residente.js";

const rota = (destino, origem) => ({ tipo: "entrada", destino, origem });
const comparado = (estado, dados) => ({ estado, mesa: "m", revisao: 1, mudancas: [], naoReconhecidas: [], naoRecebidas: [], ...dados });
const DIVERGENTE = comparado("divergente", { mudancas: [{ anterior: rota(5, 5), nova: rota(5, 7) }] });

async function abrir(t, { inicial, confirmar } = {}) {
  let observar;
  const chamadas = [];
  const conferenciaPatch = {
    observar(funcao) { observar = funcao; if (inicial) funcao(inicial, { avisar: false }); return () => {}; },
    reconferir: () => chamadas.push("reconferir"),
    revisar: () => ({ estado: "patch_revisado", proposta: "p1", destinosIndisponiveis: 0, mudancas: DIVERGENTE.mudancas }),
    confirmar: (proposta) => { chamadas.push(["confirmar", proposta]); return confirmar; },
  };
  const porta = criarFronteiraTui({ ator: {}, contexto: { conferenciaPatch },
    fachada: { listar: () => [], despachar: async () => ({ estado: "nao_encontrada" }) } });
  const app = render(h(Aplicativo, { porta }));
  t.after(cleanup);
  Object.defineProperty(app.stdout, "columns", { value: 100, configurable: true });
  Object.defineProperty(app.stdout, "rows", { value: 40, configurable: true });
  app.stdout.emit("resize");
  const tela = () => stripVTControlCharacters(app.lastFrame() ?? "");
  const ver = async (padrao) => {
    for (let i = 0; i < 300; i += 1) { if (padrao.test(tela())) return; await esperar(10); }
    assert.fail(`esperado ${padrao} em:\n${tela()}`);
  };
  await ver(/INÍCIO/);
  return { app, tela, ver, chamadas, publicar: (resultado) => observar(resultado, { avisar: true }) };
}

test("PATCH-CONFERENCIA-CONFIRMACAO: o início mostra a situação, e p revisa e salva a diferença", async (t) => {
  const c = await abrir(t, { inicial: { estado: "conferindo", mesa: "m" }, confirmar: { estado: "patch_salvo" } });
  await c.ver(/Patch da mesa\s+conferindo…/);
  c.app.stdin.write("p");
  await esperar(50);
  assert.match(c.tela(), /INÍCIO/);
  c.publicar(DIVERGENTE);
  await c.ver(/AVISO: diferente da mesa \(1 rota\)/);
  assert.match(c.tela(), /p: revisar patch/);
  c.app.stdin.write("p");
  await c.ver(/entrada 5: 5 → 7/);
  assert.deepEqual(c.chamadas, ["reconferir"]);
  c.app.stdin.write("\r");
  await c.ver(/Patch da mesa salvo/);
  assert.deepEqual(c.chamadas, ["reconferir", ["confirmar", "p1"], "reconferir"]);
});

test("PATCH-CONFERENCIA-CONFIRMACAO: Esc não grava, e a recusa explica o motivo", async (t) => {
  const c = await abrir(t, { inicial: DIVERGENTE, confirmar: { estado: "recusado", motivo: "conflito_revisao" } });
  await c.ver(/diferente da mesa/);
  c.app.stdin.write("p");
  await c.ver(/entrada 5/);
  c.app.stdin.write("\x1b");
  await c.ver(/p: revisar patch/);
  assert.equal(c.chamadas.some(Array.isArray), false);
  c.app.stdin.write("p");
  await c.ver(/entrada 5/);
  c.app.stdin.write("\r");
  await c.ver(/O patch salvo mudou durante a revisão/);
});

test("PATCH-CONFERENCIA-RESULTADO: textos e anúncio da escuta só com novidade", () => {
  const textos = [
    [comparado("conferido"), "OK: conferido"], [{ estado: "sem_patch_salvo", mesa: "m", revisao: 0 }, "AVISO: nenhum patch salvo"],
    [comparado("parcial", { naoReconhecidas: [{}], naoRecebidas: [{}] }), "AVISO: conferido em parte (2 destinos)"],
    [{ estado: "nao_conferido", motivo: "mesa_indisponivel" }, "AVISO: não conferido (mesa sem conexão)"],
  ];
  for (const [resultado, esperado] of textos) assert.equal(situacaoConferenciaPatch(resultado).texto, esperado);
  assert.equal(linhaConferenciaPatch(DIVERGENTE),
    "Patch da mesa: AVISO: diferente da mesa (1 rota) · entrada 5: 5 → 7. A escuta continua com o patch salvo.");
  const saida = [];
  const receber = anunciarConferencia((evento) => saida.push(evento));
  receber({ estado: "conferindo" }, { avisar: false });
  receber(comparado("conferido"), { avisar: false });
  assert.deepEqual(saida, []);
  receber(DIVERGENTE, { avisar: true });
  receber(DIVERGENTE, { avisar: false });
  receber(comparado("conferido"), { avisar: false });
  receber(comparado("conferido"), { avisar: false });
  assert.deepEqual(saida.map(({ tipo, estado }) => [tipo, estado]), [["patch_mesa", "divergente"], ["patch_mesa", "conferido"]]);
});
