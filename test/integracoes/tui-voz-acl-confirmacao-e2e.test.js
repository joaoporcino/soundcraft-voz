import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { render } from "ink-testing-library";
import { setTimeout as esperar } from "node:timers/promises";
import { criarCatalogoVozResidente } from "../../src/aplicacao/operacoes/catalogo-voz-residente.js";
import { escutarPalavraDeAviso } from "../../src/aplicacao/casos-de-uso/voz/index.js";
import { criarLacoCadastroVoz, limitesDeVozDoAmbiente } from "../../src/composicao/voz-cadastro.js";
import { criarDetectorDeFala } from "../../src/dominio/voz/detector-de-fala.js";
import { criarCapturadorAudio } from "../../src/integracoes/captura-porta.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { ContextoTela } from "../../src/interfaces/tui/componentes.js";
import { ContextoOperacoes } from "../../src/interfaces/tui/contexto.js";
import { PainelEscuta } from "../../src/interfaces/tui/painel-escuta.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { amplitudeDe, pcm } from "../fixtures/audio-sintetico.js";
import { CONFIG, LIMITES, preparar, responder } from "../fixtures/voz-cadastro-cli.js";
import { TERMINAL } from "../fixtures/terminal.js";

const regra = (permissao) => ({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
const frase = "concede permissão gestao_pessoa_listar para Tocador com alcance qualquer no Evento ev-voz";
const dito = (valor) => Buffer.concat([pcm(200), pcm(400, valor), pcm(800)]);

async function aguardar(condicao, descricao) {
  for (let i = 0; i < 500; i += 1) { if (condicao()) return; await esperar(10); }
  assert.fail(descricao);
}

async function montar(t) {
  const { banco } = await preparar(t);
  for (const permissao of ["gestao_acl_conceder", "ler_papel_nome", "ler_papel_id", "ler_evento_nome",
    "ler_evento_id", "ler_evento_padrao"]) banco.acesso.conceder(regra(permissao));
  let transacoes = 0;
  const vigiar = (vista) => ({ ...vista, acesso: { ...vista.acesso, administrar(acao, ...argumentos) {
    if (acao === "conceder" || acao === "revogar") transacoes += 1;
    return vista.acesso.administrar(acao, ...argumentos);
  } }, guardado: (pode) => vigiar(vista.guardado(pode)) });
  const vigiado = vigiar(banco);
  const laco = criarLacoCadastroVoz({ banco: vigiado, limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536,
    abrirRegistro: async () => async () => {} });
  const entrada = { identificador: "ficticia", nome: "Interface", api: "ASIO", canais: 2 };
  const vinculos = [
    { pessoa: "musico", dispositivo: "Interface", api: "ASIO", via: 1, pessoaAtiva: true },
    { pessoa: "operador", dispositivo: "Interface", api: "ASIO", via: 2, pessoaAtiva: true },
  ];
  let receber;
  let sequencia = 0;
  let residente;
  const aberta = Promise.withResolvers();
  const saida = [];
  const backend = {
    listar: async () => [entrada],
    abrir: async ({ formato, canais }, { aoQuadros }) => {
      receber = aoQuadros;
      return { formato: { ...formato, canais: canais.length }, iniciar() {}, fechar: async () => {} };
    },
  };
  const escutar = async (_parametros, contexto) => {
    const roteiro = ["acl_conceder", { papel: "Tocador", permissao: "gestao_pessoa_listar", alcance: "qualquer",
      evento: "Evento ev-voz" }, "fim"];
    residente = escutarPalavraDeAviso({ autorizarLocal: true, autorizarJev: true, origem: "simulacao", maximoNaFila: 8 }, {
      vinculos: { consultar: () => ({ revisao: 1, vinculos }) },
      descoberta: { listar: () => criarCapturadorAudio({ backend }).listarEntradas() },
      criarCapturador: () => criarCapturadorAudio({ backend }), criarDetector: criarDetectorDeFala,
      declarado: () => ({}), palavra: () => "mesa de som", eventoAtual: () => "ev-voz",
      async transcrever({ pcm: audio }) {
        return { estado: "transcrito", texto: amplitudeDe(audio) === 1000 ? `mesa de som, ${frase}` : "confirmo" };
      },
      interpretar: ({ pessoa, texto, sinal, pedidoId }) => laco.interpretar({ config: CONFIG, pessoa, texto, sinal,
        pedidoId, autorizarJev: true, prazoMs: 5000 }, {
        obterCredencial: () => "ficticia", fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
      }),
      executar: (comando, sinal, pedidoId, confirmar) => laco.executar(comando, sinal, pedidoId, confirmar),
      abrirHistorico: async () => () => {}, marcarPedido: () => ({ confirmar() {} }), novoId: () => "pedido-teste",
      agora: Date.now, aoEvento: (evento) => { saida.push(evento); contexto.publicar(evento); },
      apresentarConfirmacao: contexto.apresentarConfirmacao,
    });
    const inicio = await residente.iniciar();
    if (inicio.estado !== "escutando") return inicio;
    contexto.publicar({ tipo: "escutando" });
    aberta.resolve();
    await new Promise((resolve) => {
      if (contexto.sinalAbortar.aborted) resolve();
      else contexto.sinalAbortar.addEventListener("abort", resolve, { once: true });
    });
    await residente.encerrar();
    return { estado: "cancelado" };
  };
  const catalogo = criarCatalogoVozResidente({ escutar }).filter(({ id }) => id === "voz_escutar");
  const porta = criarFronteiraTui({ fachada: criarFachadaOperacoes(catalogo), ator: { modo: "terminal" }, contexto: { terminal: TERMINAL } });
  const app = render(h(ContextoOperacoes.Provider, { value: porta },
    h(ContextoTela.Provider, { value: { caminho: [], colunas: 180, linhas: 40 } }, h(PainelEscuta, { ativo: true, voltar() {} }))));
  porta.definirEsperaRender(async () => Boolean(app.lastFrame()?.includes("acl_conceder")));
  t.after(async () => { app.unmount(); await porta.pararVoz(); });
  assert.equal(porta.iniciarVoz({ cadastro: true }), true);
  await aberta.promise;
  await esperar(30);
  function falar(via, audio) {
    for (let offset = 0; offset < audio.length; offset += 3200) {
      const intercalado = Buffer.alloc(6400);
      for (let i = 0; i < 3200; i += 2) {
        intercalado.writeInt16LE(offset + i < audio.length ? audio.readInt16LE(offset + i) : 0, i * 2 + (via - 1) * 2);
      }
      receber({ sequencia: ++sequencia, perda: false, dados: intercalado });
    }
  }
  return { banco, app, porta, falar, saida, transacoes: () => transacoes };
}

test("TUI-VOZ-ACL: painel apresenta ação e só a confirmação da mesma via grava a regra exata", async (t) => {
  const c = await montar(t);
  const antes = c.banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" });
  c.falar(1, Buffer.concat([dito(1000), pcm(900)]));
  await aguardar(() => c.app.lastFrame()?.includes("acl_conceder"), "desafio não apresentado");
  const quadro = c.app.lastFrame().replace(/[│\s]/gu, "");
  for (const trecho of ["Via1", "ação1", "acl_conceder", '"papel":"tocador"', '"permissao":"gestao_pessoa_listar"',
    '"alcance":"qualquer"', '"evento":"ev-voz"', `"revisao":${antes.revisao}`]) assert.ok(quadro.includes(trecho), quadro);
  c.falar(2, dito(9000));
  await esperar(100);
  assert.deepEqual(c.banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" }), antes);
  assert.equal(c.transacoes(), 0);
  c.falar(1, dito(9000));
  await aguardar(() => c.banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" }).revisao > antes.revisao,
    "confirmação não gravou a ACL");
  const depois = c.banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" });
  assert.equal(c.transacoes(), 1);
  assert.deepEqual(depois.regras.filter(({ permissao }) => permissao === "gestao_pessoa_listar"), [regra("gestao_pessoa_listar")]);
});

test("TUI-VOZ-ACL: sair do painel antes de confirmar não altera a ACL", async (t) => {
  const c = await montar(t);
  const antes = c.banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" });
  c.falar(1, Buffer.concat([dito(1000), pcm(900)]));
  await aguardar(() => c.app.lastFrame()?.includes("acl_conceder"), "desafio não apresentado");
  c.app.unmount();
  c.falar(1, dito(9000));
  await aguardar(() => c.saida.some(({ tipo }) => tipo === "pedido"), "pedido não concluído");
  assert.deepEqual(c.banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" }), antes);
  assert.equal(c.transacoes(), 0);
});

test("TUI-VOZ-ACL: revogação após desafio impede o despacho mesmo com confirmação na via certa", async (t) => {
  const c = await montar(t);
  c.falar(1, Buffer.concat([dito(1000), pcm(900)]));
  await aguardar(() => c.app.lastFrame()?.includes("acl_conceder"), "desafio não apresentado");
  assert.equal(c.banco.acesso.revogar(regra("gestao_acl_conceder")), true);
  const aposRevogacao = c.banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" });
  await esperar(100);
  c.falar(1, dito(9000));
  await aguardar(() => c.saida.some(({ tipo }) => tipo === "pedido"), "pedido não concluído");
  assert.deepEqual(c.banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" }), aposRevogacao);
  assert.equal(c.transacoes(), 0);
});
