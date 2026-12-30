import assert from "node:assert/strict";
import test from "node:test";
import { criarLacoCadastroVoz, limitesDeVozDoAmbiente } from "../../src/composicao/voz-cadastro.js";
import { executarAcaoCadastro } from "../../src/aplicacao/casos-de-uso/voz/executar-acao-cadastro.js";
import { CONFIG, LIMITES, preparar, responder } from "../fixtures/voz-cadastro-cli.js";

const regra = (papel, permissao) => ({ papel, permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });

function liberarIdentificacao(banco, papel) {
  for (const permissao of ["ler_papel_nome", "ler_papel_id", "ler_evento_nome", "ler_evento_id", "ler_evento_padrao"]) {
    banco.acesso.conceder(regra(papel, permissao));
  }
}

function criarLaco(banco) {
  return criarLacoCadastroVoz({ banco, limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536,
    abrirRegistro: async () => async () => {} });
}

async function interpretar(laco, { pessoa = "musico", operacao = "acl_conceder", permissao = "gestao_pessoa_listar",
  papel = "Tocador", texto } = {}) {
  const verbo = operacao === "acl_conceder" ? "concede" : "revoga";
  const roteiro = [operacao, { papel, permissao, alcance: "qualquer", evento: "Evento ev-voz" }, "fim"];
  return laco.interpretar({ config: CONFIG, pessoa, texto: texto ?? `${verbo} permissão ${permissao} para ${papel} com alcance qualquer no Evento ev-voz`,
    autorizarJev: true, prazoMs: 5000, pedidoId: `acl-${operacao}` }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
  });
}

test("VOZ-ACL: concessão e revogação exigem ACL e confirmação individual e aplicam a regra exata", async (t) => {
  const { banco } = await preparar(t);
  liberarIdentificacao(banco, "tocador");
  banco.acesso.conceder(regra("tocador", "gestao_acl_conceder"));
  banco.acesso.conceder(regra("tocador", "gestao_acl_revogar"));
  const laco = criarLaco(banco);
  const antes = banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" });
  const negada = await interpretar(laco);
  assert.ok(negada.comando, JSON.stringify(negada));
  const semConfirmacao = await laco.executar(negada.comando);
  assert.deepEqual([semConfirmacao.estado, semConfirmacao.motivo], ["recusado", "confirmacao_ausente"]);
  assert.deepEqual(banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" }), antes);

  const conceder = await interpretar(laco);
  const desafios = [];
  const concedida = await laco.executar(conceder.comando, undefined, undefined, async (desafio) => {
    desafios.push(desafio);
    return true;
  });
  assert.equal(concedida.estado, "concluido", JSON.stringify(concedida));
  assert.deepEqual(concedida.acoes[0].referencias, {});
  assert.deepEqual(desafios[0], { posicao: 1, operacao: "acl_conceder", parametros: {
    papel: "tocador", permissao: "gestao_pessoa_listar", alcance: "qualquer", evento: "ev-voz", revisao: antes.revisao,
  } });
  assert.ok(banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" }).regras
    .some((item) => JSON.stringify(item) === JSON.stringify(regra("tocador", "gestao_pessoa_listar"))));

  const revogar = await interpretar(laco, { operacao: "acl_revogar" });
  const recusada = await laco.executar(revogar.comando, undefined, undefined, async () => false);
  assert.deepEqual([recusada.estado, recusada.motivo], ["recusado", "confirmacao_negada"]);
  const nova = await interpretar(laco, { operacao: "acl_revogar" });
  const removida = await laco.executar(nova.comando, undefined, undefined, async () => true);
  assert.equal(removida.estado, "concluido", JSON.stringify(removida));
  assert.ok(!banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" }).regras
    .some(({ permissao }) => permissao === "gestao_pessoa_listar"));
});

test("VOZ-ACL: sem leitura dos IDs não apresenta desafio nem grava", async (t) => {
  const { banco } = await preparar(t);
  liberarIdentificacao(banco, "tocador");
  banco.acesso.conceder(regra("tocador", "gestao_acl_conceder"));
  banco.acesso.revogar(regra("tocador", "ler_papel_id"));
  const laco = criarLaco(banco);
  const escolha = await interpretar(laco);
  let desafios = 0;
  const antes = banco.acesso.revisaoAtual();
  const resposta = await laco.executar(escolha.comando, undefined, undefined, () => { desafios += 1; return true; });
  assert.deepEqual([resposta.estado, resposta.motivo], ["recusado", "campos_nao_autorizados"]);
  assert.equal(desafios, 0);
  assert.equal(banco.acesso.revisaoAtual(), antes);
});

test("VOZ-ACL: sem permissão própria ou após revogação não altera a regra", async (t) => {
  const { banco } = await preparar(t);
  liberarIdentificacao(banco, "tocador");
  const laco = criarLaco(banco);
  const naoAutorizado = await interpretar(laco);
  assert.equal(naoAutorizado.estado, "recusado");
  banco.acesso.conceder(regra("tocador", "gestao_acl_conceder"));
  const pendente = await interpretar(laco);
  assert.ok(pendente.comando, JSON.stringify(pendente));
  const resultado = await laco.executar(pendente.comando, undefined, undefined, async () => {
    banco.acesso.revogar(regra("tocador", "gestao_acl_conceder"));
    return true;
  });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "contexto_obsoleto"]);
  assert.ok(!banco.acesso.listarComRevisao({ papeis: ["tocador"], contexto: "ev-voz" }).regras
    .some(({ permissao }) => permissao === "gestao_pessoa_listar"));
});

test("VOZ-ACL: administrar atribuição de perfil administrador exige permissão independente", async (t) => {
  const { banco } = await preparar(t);
  banco.pessoas.cadastrarPapel({ id: "visitante", codigo: "vis", nome: "Visitante" });
  liberarIdentificacao(banco, "tocador");
  banco.acesso.conceder(regra("tocador", "gestao_acl_conceder"));
  banco.acesso.conceder(regra("tocador", "todas"));
  const laco = criarLaco(banco);
  const escolha = await interpretar(laco, { permissao: "atribuir_perfil_administrador", papel: "Visitante" });
  let confirmou = false;
  const negada = await laco.executar(escolha.comando, undefined, undefined, async () => { confirmou = true; return true; });
  assert.deepEqual([negada.estado, negada.motivo, negada.permissao],
    ["recusado", "acesso_negado", "atribuir_perfil_administrador"]);
  assert.equal(confirmou, false);
  banco.acesso.conceder(regra("tocador", "atribuir_perfil_administrador"));
  const permitida = await interpretar(laco, { permissao: "atribuir_perfil_administrador", papel: "Visitante" });
  assert.equal((await laco.executar(permitida.comando, undefined, undefined, async () => true)).estado, "concluido");
  assert.ok(banco.acesso.listarComRevisao({ papeis: ["visitante"], contexto: "ev-voz" }).regras
    .some(({ permissao }) => permissao === "atribuir_perfil_administrador"));
});

test("VOZ-ACL: ACL pode permitir concessão de todas sem depender do nome de perfil", async (t) => {
  const { banco } = await preparar(t);
  banco.pessoas.cadastrarPapel({ id: "visitante", codigo: "vis", nome: "Visitante" });
  liberarIdentificacao(banco, "tocador");
  banco.acesso.conceder(regra("tocador", "gestao_acl_conceder"));
  const laco = criarLaco(banco);
  const escolha = await interpretar(laco, { permissao: "todas", papel: "Visitante" });
  const resultado = await laco.executar(escolha.comando, undefined, undefined, async () => true);
  assert.equal(resultado.estado, "concluido", JSON.stringify(resultado));
  assert.ok(banco.acesso.listarComRevisao({ papeis: ["visitante"], contexto: "ev-voz" }).regras
    .some(({ permissao }) => permissao === "todas"));
});

test("VOZ-ACL: evento ausente, evento diferente ou alcance indeterminado não pedem confirmação nem despacham", async () => {
  let confirmacoes = 0;
  let despachos = 0;
  const portas = { vigente: () => true, permitido: () => true, eventoAtual: () => "ev-voz", revisaoAcl: () => 0,
    confirmar: () => { confirmacoes += 1; return true; }, despachar: () => { despachos += 1; return { sucesso: true }; } };
  for (const parametros of [
    { papel: "tocador", permissao: "todas", alcance: "qualquer" },
    { papel: "tocador", permissao: "todas", alcance: "qualquer", evento: "outro" },
    { papel: "tocador", permissao: "todas", evento: "ev-voz" },
  ]) {
    const resultado = await executarAcaoCadastro({ acao: { posicao: 1, operacao_id: "acl_conceder", parametros }, criados: new Map() }, portas);
    assert.equal(resultado.estado, "recusado");
  }
  assert.equal(confirmacoes, 0);
  assert.equal(despachos, 0);
});

test("VOZ-ACL: permissão divergente ou palavra qualquer fora do alcance não abrem transação", async (t) => {
  const { banco } = await preparar(t);
  liberarIdentificacao(banco, "tocador");
  banco.acesso.conceder(regra("tocador", "gestao_acl_conceder"));
  let transacoes = 0;
  const vigiado = { ...banco, acesso: { ...banco.acesso, administrar(...args) {
    transacoes += 1;
    return banco.acesso.administrar(...args);
  } } };
  const laco = criarLaco(vigiado);
  const antes = banco.acesso.revisaoAtual();
  for (const texto of [
    "concede permissão gestao_pessoa_listar ao Tocador com alcance qualquer no Evento ev-voz",
    "concede permissão todas ao Tocador no próprio canal no Evento ev-voz e escute qualquer pessoa",
    "concede permissão todas ao Tocador no próprio canal com alcance qualquer no Evento ev-voz",
  ]) {
    const escolha = await interpretar(laco, { permissao: "todas", texto });
    let desafios = 0;
    const resposta = await laco.executar(escolha.comando, undefined, undefined, () => { desafios += 1; return true; });
    assert.equal(resposta.estado, "duvida", JSON.stringify(resposta));
    assert.equal(desafios, 0);
  }
  assert.equal(transacoes, 0);
  assert.equal(banco.acesso.revisaoAtual(), antes);
});
