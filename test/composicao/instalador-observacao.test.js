import test from "node:test";
import assert from "node:assert/strict";
import { criarObservacaoInstalador } from "../../src/composicao/instalador-observacao.js";
import { criarPassosInstalacao } from "../../src/aplicacao/casos-de-uso/instalacao/index.js";
import { TERMINAL } from "../fixtures/terminal.js";

function cenario(terminal = TERMINAL) {
  const conexao = { mesa: "mesa", endereco: "127.0.0.1:8080", adapter: "fork-fixado", revisao: 1 };
  let atual = { ...conexao };
  let publicar;
  let terminou = 0;
  const escritas = [];
  const banco = {
    conexaoMesa: { consultar: () => atual },
    patchMesa: {
      consultar: () => ({ mesa: "mesa", revisao: 0, rotas: [] }),
      salvar: (pedido) => { escritas.push(pedido); return { ...pedido, revisao: 1 }; },
    },
  };
  const observacao = criarObservacaoInstalador({ banco, terminal,
    iniciarFonte: ({ publicar: enviar }) => () => {
      publicar = enviar;
      enviar({ tipo: "geracao_aberta", geracao: "g1" });
      enviar({ tipo: "rota", geracao: "g1", classe: "entrada", destino: 2, origem: 3, recebidoEm: 1 });
      return async () => { terminou += 1; };
    }, aguardar: async () => {} });
  return { conexao, observacao, escritas, publicar: (evento) => publicar(evento),
    trocarConexao: () => { atual = { ...atual, revisao: 2 }; }, terminou: () => terminou };
}

test("INSTALADOR-PATCH: só grava após revisão e confirma destino, origem e revisão", async () => {
  const c = cenario();
  assert.equal((await c.observacao.iniciar(c.conexao)).estado, "pronta");
  const revisao = c.observacao.revisar();
  assert.equal(revisao.estado, "patch_revisado");
  assert.deepEqual(revisao.mudancas, [{ anterior: null, nova: { tipo: "entrada", destino: 2, origem: 3 } }]);
  assert.deepEqual(c.escritas, []);
  assert.equal(c.observacao.confirmar(revisao.proposta).estado, "patch_salvo");
  assert.deepEqual(c.escritas, [{ mesa: "mesa", revisao: 0, revisaoConexao: 1,
    rotas: [{ tipo: "entrada", destino: 2, origem: 3 }] }]);
  await c.observacao.encerrar();
  assert.equal(c.terminou(), 1);
});

test("INSTALADOR-PATCH: alteração de observação ou conexão e ausência de terminal negam escrita", async () => {
  for (const mudar of [
    (c) => c.trocarConexao(),
    (c) => c.publicar({ tipo: "rota", geracao: "g1", classe: "entrada", destino: 2, origem: 4, recebidoEm: 2 }),
  ]) {
    const c = cenario();
    await c.observacao.iniciar(c.conexao);
    const proposta = c.observacao.revisar().proposta;
    mudar(c);
    assert.equal(c.observacao.confirmar(proposta).estado, "recusado");
    assert.deepEqual(c.escritas, []);
    await c.observacao.encerrar();
  }
  const semTerminal = cenario({});
  assert.equal((await semTerminal.observacao.iniciar(semTerminal.conexao)).motivo, "acesso_negado");
  assert.deepEqual(semTerminal.escritas, []);
});

test("INSTALADOR-PATCH: o passo só confirma após oferecer a revisão explícita", async () => {
  const c = cenario();
  const porta = {
    autorizarInstalacao: () => true,
    despachar: async () => ({ estado: "lido", configuracoes: { conexoes: [{ mesa: "mesa", conexao: c.conexao }] } }),
    iniciarObservacaoInstalador: c.observacao.iniciar,
    revisarPatchInstalador: c.observacao.revisar,
    confirmarPatchInstalador: c.observacao.confirmar,
    encerrarObservacaoInstalador: c.observacao.encerrar,
  };
  const passo = criarPassosInstalacao({ porta, programas: {}, modelo: { pasta: "teste" }, fichas: [] }).patch;
  assert.equal((await passo.consultar()).estado, "falta");
  assert.deepEqual(c.escritas, []);
  const proposta = await passo.executar();
  assert.equal(proposta.estado, "falta");
  assert.deepEqual(proposta.mudancas, [{ anterior: null, nova: { tipo: "entrada", destino: 2, origem: 3 } }]);
  assert.deepEqual(c.escritas, []);
  assert.equal((await passo.executar({ proposta: proposta.proposta })).estado, "pronto");
  assert.equal(c.escritas.length, 1);
  assert.equal(c.terminou(), 1);
});
