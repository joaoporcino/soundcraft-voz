import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { criarCatalogoOperacoesMesa } from "../../src/aplicacao/catalogo-operacoes-mesa.js";
import { criarComposicaoContextoAcl } from "../../src/aplicacao/composicao-contexto-acl.js";
import { criarComposicaoOperacoesMesa } from "../../src/aplicacao/composicao-operacoes-mesa.js";
import { semearPerfisIniciais } from "../../src/aplicacao/perfis-iniciais.js";
import { planejarRetornoTexto } from "../../src/harness/planejar-retorno-texto.js";
import { criarEtapasInterpretacao, criarPortaInterpretacaoAcl } from "../../src/harness/porta-interpretacao-acl.js";
import { criarAdapterJevInterpretacao } from "../../src/integracoes/adapters/jev-interpretacao.js";
import { criarTransporteJev } from "../../src/integracoes/adapters/jev-transporte.js";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";

const MESA = "mesa-x";
const regras = Object.fromEntries(criarCatalogoOperacoesMesa().filter(({ regra }) => regra)
  .map(({ id, regra }) => [id, regra]));

/** Projeção real do músico: só o próprio AUX, com violão e voz guia. */
async function contextoDoMusico(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-porta-jev-"));
  const banco = criarBancoLocalSQLite(path.join(dir, "banco.sqlite"), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows */ }
  });
  banco.pessoas.cadastrarPapel({ id: "musico-bia", codigo: "musico-bia", nome: "musico-bia" });
  banco.pessoas.cadastrarPessoa({ id: "bia", nome: "bia" });
  const envios = ["ch-violao", "ch-voz"].map((canal) => ({ mesa: MESA, canal, saida: "aux-baixo" }));
  semearPerfisIniciais({
    banco, contexto: "ev", envios, canais: envios.map(({ canal }) => ({ mesa: MESA, canal })),
    retornosDosMusicos: [{ papel: "musico-bia", alvos: envios }],
  });
  banco.eventos.criarEvento({
    id: "ev", participantes: [{ id: "p-bia", evento: "ev", pessoa: "bia", papeis: ["musico-bia"] }],
  });
  banco.eventos.registrarUltimoEvento("ev");
  const operacoesMesa = criarComposicaoOperacoesMesa({ banco, mesa: undefined, operador: "bia" });
  return criarComposicaoContextoAcl({ banco, operacoesMesa }).projetar({
    pedido: "aumenta cinco no violão e muta a voz guia", mesa: MESA, proprio: "aux-baixo",
    destinos: [{ id: "aux-baixo", rotulo: "meu retorno" }, { id: "principal", rotulo: "master" }],
    canais: [{ id: "ch-violao", rotulo: "violão" }, { id: "ch-voz", rotulo: "voz guia" }],
  });
}

const resposta = (escolhas) => ({
  model: "jev-fixture", usage: { input_tokens: 10, output_tokens: 2 },
  answers: Object.fromEntries(Object.entries(escolhas).map(([id, choice]) => [id, { type: "choice", choice }])),
});
const escolha = (operacao) => resposta({ operacao });
const AJUSTE = resposta({ destino: "d1", canal: "c1", direcao: "aumentar", quantidade: "5" });
const MUTE = resposta({ destino: "d1", canal: "c2", estado: "silenciar" });

/** Transporte HTTP real sobre `fetch` falso: devolve uma resposta por chamada, na ordem. */
function preparar(contexto, roteiro, opcoesDaPorta = {}) {
  const corpos = [];
  const usos = [];
  const transportar = criarTransporteJev({
    endpoint: "https://jev.invalid/v1/systemone", model: "jev-fixture", maxBytes: 65536,
    obterCredencial: () => "credencial-falsa",
    async fetchImpl(_url, { body }) {
      corpos.push(JSON.parse(body));
      const proxima = roteiro[corpos.length - 1];
      if (proxima === undefined) throw new Error("chamada além do roteiro");
      return proxima === null ? new Response("", { status: 503 }) : new Response(JSON.stringify(proxima));
    },
  });
  const porta = criarPortaInterpretacaoAcl({
    provedores: { jev: criarAdapterJevInterpretacao({ transportar }) },
    autorizarEnvio: () => true, revalidarContexto: () => true,
    registrarUso: (uso) => { usos.push(uso); },
    limiteBytes: 65536, prazoMs: 5000, ...opcoesDaPorta,
  });
  const pedido = {
    selecao: { id: "jev", revisao: "jev-fixture" }, consentimentoId: "consent-1", pedidoId: "pedido-1", contexto,
  };
  const interpretar = () => {
    const { dados, etapas } = criarEtapasInterpretacao(porta, pedido);
    return planejarRetornoTexto(dados, etapas, 3, regras);
  };
  return { porta, pedido, corpos, usos, interpretar };
}

test("o laço monta o plano em IDs opacos, com a mesa preenchida localmente e um registro por chamada", async (t) => {
  const contexto = await contextoDoMusico(t);
  const { corpos, usos, interpretar } = preparar(contexto,
    [escolha("ajustar_nivel"), AJUSTE, escolha("definir_mute"), MUTE, escolha("fim")]);

  assert.deepEqual(await interpretar(), { estado: "proposta", acoes: [
    { posicao: 1, operacao_id: "ajustar_nivel", parametros: { mesa: MESA, destino: "d1", canal: "c1", variacao: 5 } },
    { posicao: 2, operacao_id: "definir_mute", parametros: { mesa: MESA, destino: "d1", canal: "c2", mute: true } },
  ] });

  assert.deepEqual(corpos.map(({ questions }) => Object.keys(questions)), [
    ["operacao"], ["destino", "canal", "direcao", "quantidade"],
    ["operacao"], ["destino", "canal", "estado"], ["operacao"],
  ]);
  assert.deepEqual(Object.keys(corpos[0].questions.operacao.criteria),
    ["ajustar_nivel", "definir_mute", "desfazer_ajuste", "fim", "duvida"]);
  assert.deepEqual(corpos[0].state, contexto.projecao);
  assert.equal(corpos[3].state.operacao, "definir_mute");
  assert.equal(corpos[3].state.posicao, 2);
  assert.deepEqual(corpos[4].state.plano, [
    { posicao: 1, operacao_id: "ajustar_nivel", parametros: { destino: "d1", canal: "c1", variacao: 5 } },
    { posicao: 2, operacao_id: "definir_mute", parametros: { destino: "d1", canal: "c2", mute: true } },
  ]);
  // Nada local sai: mesa, IDs cadastrados, master não concedida, papel, evento e revisões.
  // A palavra "master" só aparece na descrição genérica da operação, nunca como destino.
  for (const { state, questions } of corpos) {
    const texto = JSON.stringify({ state, questions });
    for (const local of [MESA, "aux-", "ch-", "principal", "musico-bia", contexto.revisoes.acl]) {
      assert.equal(texto.includes(local), false, local);
    }
    assert.equal(JSON.stringify([state, questions.destino ?? null]).includes("master"), false);
  }

  assert.equal(usos.length, 5);
  const { iniciado_em, duracao_ms, bytes_enviados, ...fixos } = usos[0];
  assert.ok(Date.parse(iniciado_em) && duracao_ms >= 0 && bytes_enviados > 0);
  assert.deepEqual(fixos, {
    versao: "harness.v1", pedido_id: "pedido-1", retrato_id: null, provedor: "jev",
    revisao_selecao: "jev-fixture", desfecho: "interpretado",
    modelo: "jev-fixture", tokens_entrada: 10, tokens_saida: 2, custo: null,
  });
});

test("par não permitido descarta o plano inteiro em duvida", async (t) => {
  const contexto = await contextoDoMusico(t);
  // Restringe o mute a nenhum par, mantendo os rótulos enviados.
  const restrito = structuredClone(contexto);
  restrito.projecao.permitidos = [{ destino: "d1", canais: ["c1"], operacoes: ["ajustar_nivel"] }];
  const { corpos, interpretar } = preparar(restrito,
    [escolha("ajustar_nivel"), AJUSTE, escolha("definir_mute"), MUTE]);
  assert.deepEqual(await interpretar(), { estado: "duvida" });
  assert.equal(corpos.length, 4);
});

test("resposta fora das opções e falha do provedor encerram com uma única tentativa", async (t) => {
  const contexto = await contextoDoMusico(t);
  // O transporte real recusa a resposta antes de devolvê-la à porta.
  for (const roteiro of [[escolha("apagar_tudo")], [resposta({ outra: "fim" })], [null]]) {
    const { corpos, usos, interpretar } = preparar(contexto, roteiro);
    assert.deepEqual(await interpretar(), { estado: "falha" });
    assert.equal(corpos.length, 1);
    assert.deepEqual(usos.map(({ desfecho }) => desfecho), ["falha"]);
  }
});

test("a porta recusa resposta inválida de um transporte que não a confere", async (t) => {
  const contexto = await contextoDoMusico(t);
  const chamadas = [];
  const transportar = async (envio) => { chamadas.push(envio); return escolha("apagar_tudo"); };
  const { interpretar, usos } = preparar(contexto, [], {
    provedores: { jev: criarAdapterJevInterpretacao({ transportar }) },
  });
  assert.deepEqual(await interpretar(), { estado: "resposta_invalida" });
  assert.equal(chamadas.length, 1);
  assert.deepEqual(usos.map(({ desfecho }) => desfecho), ["resposta_invalida"]);
});

test("sem autorização, com contexto obsoleto, acima do limite ou cancelado não há chamada", async (t) => {
  const contexto = await contextoDoMusico(t);
  const falhar = () => { throw new Error("indisponível"); };
  const casos = [
    [{ autorizarEnvio: () => false }, "negado"],
    [{ autorizarEnvio: () => "sim" }, "negado"],
    [{ revalidarContexto: () => false }, "contexto_obsoleto"],
    [{ revalidarContexto: falhar }, "indisponivel"],
    [{ limiteBytes: 10 }, "limite"],
    [{ provedores: {} }, "provedor_indisponivel"],
  ];
  for (const [opcoesDaPorta, estado] of casos) {
    const { corpos, usos, interpretar } = preparar(contexto, [escolha("fim")], opcoesDaPorta);
    assert.deepEqual(await interpretar(), { estado });
    assert.equal(corpos.length + usos.length, 0, estado);
  }
  const { porta, pedido, corpos } = preparar(contexto, [escolha("fim")]);
  assert.deepEqual(await porta.interpretar({ ...pedido, plano: [], signal: AbortSignal.abort() }), { estado: "cancelado" });
  assert.deepEqual(await porta.interpretar({ ...pedido, plano: [], operacao: "apagar_tudo" }), { estado: "entrada_invalida" });
  assert.equal(corpos.length, 0);
});

test("revogação durante a chamada e falha do registro não devolvem resultado", async (t) => {
  const contexto = await contextoDoMusico(t);
  let consultas = 0;
  const revogado = preparar(contexto, [escolha("fim")], { autorizarEnvio: () => ++consultas === 1 });
  assert.deepEqual(await revogado.interpretar(), { estado: "contexto_obsoleto" });
  assert.equal(revogado.corpos.length, 1);

  const semRegistro = preparar(contexto, [escolha("fim")], {
    registrarUso: () => { throw new Error("disco cheio"); },
  });
  assert.deepEqual(await semRegistro.interpretar(), { estado: "falha_registro" });
});
