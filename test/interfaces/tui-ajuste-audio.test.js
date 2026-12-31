import test from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { render, cleanup } from "ink-testing-library";
import { PainelEscuta, LIMIARES_SESSAO, PERFIS_SESSAO, FILTROS_DETECTOR_SESSAO,
  proximoLimiarSessao, proximoPerfilSessao, proximoFiltroDetectorSessao } from "../../src/interfaces/tui/painel-escuta.js";
import { ContextoOperacoes } from "../../src/interfaces/tui/contexto.js";
import { ContextoTela } from "../../src/interfaces/tui/componentes.js";
import { ContextoTema, criarTema } from "../../src/interfaces/tui/tema.js";
import { acionar } from "../fixtures/menu-tui.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";

const ceder = () => new Promise((resolve) => setImmediate(resolve));

test("TUI-VOZ: painel percorre as opções de sessão e mostra os avisos", async (t) => {
  const chamadas = [];
  const porta = {
    observarVoz: (observar) => { observar({ estado: "parado", linhas: [] }); return () => {}; },
    iniciarVoz: (opcoes) => chamadas.push(opcoes), pararVoz: async () => {},
    apresentarConfirmacaoVoz: () => () => {}, aguardarRenderVoz: async () => false,
  };
  const app = render(h(ContextoTema.Provider, { value: criarTema({ cor: false }) },
    h(ContextoTela.Provider, { value: { caminho: ["Escuta"], colunas: 100, linhas: 40 } },
      h(ContextoOperacoes.Provider, { value: { ...porta, listar: () => [], despachar: async () => ({ estado: "executado" }) } },
        h(PainelEscuta, { ativo: true, voltar() {} })))));
  t.after(() => cleanup());
  const tela = () => app.lastFrame() ?? "";
  const item = (rotulo, vezes) => acionar({ stdin: app.stdin, tela }, rotulo, vezes);
  await item("Ajustes de captação", 0);
  assert.match(tela(), /Nada altera o sinal da mesa/);
  await item("Ajustes de captação");
  assert.match(tela(), /Limiar +padrão/);
  assert.match(tela(), /também mais ruído/);
  assert.match(tela(), /Tratamento do áudio +padrão/);
  await item("Limiar", LIMIARES_SESSAO.length - 1);
  await item("Tratamento do áudio", PERFIS_SESSAO.length - 1);
  await item("Filtro do detector", 0);
  assert.match(tela(), /Filtro do detector +padrão/);
  assert.match(tela(), /Experimental; pode atenuar a fala/);
  await item("Filtro do detector", FILTROS_DETECTOR_SESSAO.length - 1);
  assert.match(tela(), /Limiar +-70 dBFS/);
  assert.match(tela(), /Tratamento do áudio +adaptativo/);
  assert.match(tela(), /Filtro do detector +passa-altas/);
  assert.equal(proximoLimiarSessao(undefined), "automatico");
  assert.equal(proximoLimiarSessao(-70), undefined);
  assert.equal(proximoPerfilSessao("adaptativo"), undefined);
  assert.equal(proximoFiltroDetectorSessao("passa-altas"), undefined);
  await item("Voltar ao painel");
  await item("Iniciar escuta");
  assert.deepEqual(chamadas, [{ cadastro: false, "limiar-dbfs": -70, "perfil-audio": "adaptativo", "filtro-detector": "passa-altas" }]);
  await item("Ajustes de captação");
  await item("Limiar", 2);
  assert.match(tela(), /Limiar +automático, acompanha o ruído/);
  await item("Voltar ao painel");
  await item("Iniciar escuta");
  assert.deepEqual([chamadas[1]["limiar-automatico"], "limiar-dbfs" in chamadas[1]], [true, false]);
});

test("TUI-VOZ: só despacha os ajustes escolhidos e mantém as opções separadas por execução", async () => {
  const pedidos = [];
  const fachada = { despachar: async (...args) => { pedidos.push(args); return { estado: "executado", resultado: { estado: "cancelado" } }; } };
  const porta = criarFronteiraTui({ fachada, ator: { modo: "terminal" }, contexto: {} });
  assert.equal(porta.iniciarVoz({ "limiar-automatico": true }), true);
  await ceder();
  assert.equal(pedidos.shift()[1].parametros["limiar-automatico"], true);
  assert.equal(porta.iniciarVoz(), true);
  await ceder();
  assert.deepEqual(pedidos[0][1].parametros, { cadastro: false, encerramento: "automatico" });
  assert.equal(porta.iniciarVoz({ cadastro: true, encerramento: "explicito", "limiar-dbfs": -60,
    "perfil-audio": "ganho-compressao", "filtro-detector": "passa-altas" }), true);
  await ceder();
  assert.deepEqual(pedidos[1][1].parametros, { cadastro: true, encerramento: "explicito",
    "limiar-dbfs": -60, "perfil-audio": "ganho-compressao", "filtro-detector": "passa-altas" });
  assert.equal(porta.iniciarVoz(), true);
  await ceder();
  assert.deepEqual(pedidos[2][1].parametros, { cadastro: false, encerramento: "automatico" });
});
