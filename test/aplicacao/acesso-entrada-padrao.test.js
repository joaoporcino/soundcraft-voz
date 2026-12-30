import assert from "node:assert/strict";
import test from "node:test";
import { criarAcessoPeloEventoAtual } from "../../src/aplicacao/casos-de-uso/acesso/avaliar-acesso-pelo-evento-atual.js";

function cenario() {
  const ator = { tipo: "entrada", dispositivo: "Interface USB", api: "ASIO", via: 2, microfone: "mic" };
  const estado = {
    evento: "evento-padrao", origem: { estado: "recuperado", origem: "padrao", evento: { id: "evento-padrao" }, revisao: 2 },
    entrada: { situacao: "sem_pessoa", revisao: 3 }, configuracao: { papel: "configuravel", revisao: 4,
      entradas: [{ dispositivo: "Interface USB", api: "ASIO", via: 2 }] },
    papelExiste: true, revisaoAcl: 5, fonte: "fonte:1", regras: [{
      papel: "configuravel", permissao: "operacao", contexto: "evento-padrao", escopo: { alcance: "qualquer" },
    }],
  };
  const chamadas = [];
  const acesso = criarAcessoPeloEventoAtual({
    eventoAtual: () => estado.evento,
    origemEventoAtual: () => estado.origem,
    conferirEntrada: (origem) => { assert.equal(origem, ator); return estado.entrada; },
    politicaEntradaPadrao: () => estado.configuracao,
    papelCadastrado: (papel) => papel === "configuravel" && estado.papelExiste,
    etapaAtual: () => ({ nome: "Passagem", perfis: [] }),
    papeisDaPessoa: () => { throw new Error("não há pessoa fictícia"); },
    alvosDaPessoa: () => { throw new Error("não há alvos próprios sem pessoa"); },
    regras: (filtro) => { chamadas.push(filtro); return { regras: estado.regras, revisao: estado.revisaoAcl }; },
    revisoes: () => estado.fonte,
  });
  const pedido = { ator, operacao: "operacao", alvo: { cadastro: "pessoa" } };
  return { ator, estado, chamadas, acesso, pedido };
}

test("ACL-ENTRADA-PADRAO: perfil configurado só concede o que consta na ACL", () => {
  const c = cenario();
  const retrato = c.acesso.retratar(c.ator);
  assert.deepEqual(c.chamadas, [{ papeis: ["configuravel"], evento: "evento-padrao" }]);
  assert.deepEqual(retrato.proprios, { canais: [], saidas: [] });
  assert.equal(retrato.permite(c.pedido), true);
  assert.equal(retrato.permite({ ...c.pedido, operacao: "outra_operacao" }), false);
  assert.equal(retrato.permite({ ...c.pedido, ator: { ...c.ator } }), false);
  c.estado.regras = [];
  c.estado.revisaoAcl += 1;
  assert.equal(c.acesso(retrato.revisoes).permite(c.pedido), false);
  assert.equal(c.acesso().permite(c.pedido), false);
});

test("ACL-ENTRADA-PADRAO: origem, evento e política inválidos recusam antes de ler regras", () => {
  const alteracoes = [
    (e) => { e.evento = undefined; },
    (e) => { e.evento = "evento-real"; },
    (e) => { e.origem = { estado: "falha_leitura" }; },
    (e) => { e.origem.origem = "desconhecida"; },
    (e) => { e.origem.revisao = undefined; },
    (e) => { e.origem.evento.id = "outro"; },
    (e) => { e.entrada.situacao = "pessoa_ambigua"; },
    (e) => { e.entrada.situacao = "via_repetida"; },
    (e) => { e.entrada.situacao = "patch_divergente"; },
    (e) => { e.entrada.revisao = undefined; },
    (e) => { e.configuracao = undefined; },
    (e) => { e.configuracao.revisao = undefined; },
    (e) => { e.configuracao.entradas = []; },
    (e) => { e.configuracao.entradas[0].via = 3; },
    (e) => { e.papelExiste = false; },
  ];
  for (const alterar of alteracoes) {
    const c = cenario();
    alterar(c.estado);
    assert.equal(c.acesso().permite(c.pedido), false);
    assert.deepEqual(c.chamadas, []);
  }
});

test("ACL-ENTRADA: evento ativo aceita a entrada escolhida, mas não outra via", () => {
  const c = cenario();
  c.estado.evento = "evento-real";
  c.estado.origem = { estado: "recuperado", origem: "manual", evento: { id: "evento-real" }, revisao: 3 };
  c.estado.regras[0].contexto = "evento-real";
  assert.equal(c.acesso().permite(c.pedido), true);
  c.estado.configuracao.entradas = [{ dispositivo: "Interface USB", api: "ASIO", via: 3 }];
  assert.equal(c.acesso().permite(c.pedido), false);
});

test("ACL-ENTRADA-PADRAO: qualquer mudança posterior invalida o retrato da entrada", () => {
  for (const alterar of [
    (e) => { e.evento = "evento-real"; },
    (e) => { e.origem.origem = "ocorrencia"; },
    (e) => { e.origem.revisao += 1; },
    (e) => { e.entrada.revisao += 1; },
    (e) => { e.configuracao.revisao += 1; },
    (e) => { e.revisaoAcl += 1; },
    (e) => { e.fonte = "fonte:2"; },
  ]) {
    const c = cenario();
    const retrato = c.acesso.retratar(c.ator);
    assert.equal(c.acesso(retrato.revisoes).permite(c.pedido), true);
    alterar(c.estado);
    assert.equal(c.acesso(retrato.revisoes).permite(c.pedido), false);
  }
});

test("ACL-ENTRADA-PADRAO: identidade alterada, origem ambígua ou sem revisão não concede", () => {
  const c = cenario();
  const retrato = c.acesso.retratar(c.ator);
  c.ator.via = 3;
  assert.equal(retrato.permite(c.pedido), false);
  c.ator.via = 2;
  c.estado.entrada.situacao = "disponivel";
  assert.equal(c.acesso().permite(c.pedido), false);
  c.ator.pessoa = "pessoa-real";
  const vinculado = c.acesso.retratar(c.ator);
  assert.equal(vinculado.permite(c.pedido), true);
  assert.equal(c.ator.pessoa, "pessoa-real");
});

test("ACL-ENTRADA-PADRAO: todas não contorna a permissão separada de administrador", () => {
  const c = cenario();
  c.estado.regras = [{ papel: "configuravel", permissao: "todas", contexto: "evento-padrao", escopo: { alcance: "qualquer" } }];
  const retrato = c.acesso.retratar(c.ator);
  assert.equal(retrato.permite(c.pedido), true);
  assert.equal(retrato.permite({ ...c.pedido, operacao: "atribuir_perfil_administrador" }), false);
});
