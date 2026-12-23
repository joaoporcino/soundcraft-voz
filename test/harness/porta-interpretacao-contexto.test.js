import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPortaInterpretacaoContexto } from '../../src/harness/porta-interpretacao.js';
import { montarRetratoEvento, revalidarRetratoEvento } from '../../src/harness/retrato-evento.js';

const INSTANTE = Date.UTC(2026, 11, 23, 12);

async function cenario({ provedor, prazoMs = 1000, limiteBytes = 10000, registrarUso, validar } = {}) {
  const estado = { autorizado: true, revisoes: { fonte: 'evento:1', acl: 'acl:1' } };
  const envios = [], usos = [], autorizacoes = [];
  const dependencias = {
    eventoId: 'evento-a', escopo: 'evento-a',
    autorizarConsulta: () => true, autorizarCampo: () => true,
    lerRevisoes: () => ({ ...estado.revisoes }),
  };
  const retrato = await montarRetratoEvento({
    ...dependencias, retratoId: 'retrato-1', geradoEm: '2026-12-23T12:00:00Z',
    leitor: { consultarEvento: () => ({ id: 'evento-a' }) },
  });
  assert.equal(retrato.valido, true);
  // Campos fora da política, postos de propósito no retrato de fixture.
  retrato.contexto.entidades[0].atributos = { nome: 'Culto fictício', senha: 'segredo', ip: '192.0.2.1' };
  retrato.contexto.token = 'segredo';
  let relogio = INSTANTE;
  const porta = criarPortaInterpretacaoContexto({
    provedores: {
      simulado: async (envio, opcoes) => {
        envios.push(envio);
        relogio += 40;
        return provedor ? provedor(envio, opcoes, estado) : { resposta: { tipo: 'proposta' } };
      },
    },
    autorizarEnvio: pedido => { autorizacoes.push(pedido); return estado.autorizado; },
    revalidarRetrato: ({ revisoes }) => revalidarRetratoEvento({ ...dependencias, revisoes }),
    validarResultado: validar ?? (() => true),
    registrarUso: registrarUso ?? (uso => { usos.push(uso); }),
    limiteBytes, prazoMs, agora: () => relogio,
  });
  const pedido = {
    selecao: { id: 'simulado', revisao: 'r1' }, consentimentoId: 'consentimento-1',
    pedidoId: 'pedido-1', texto: 'frase fictícia', retrato,
  };
  return { porta, pedido, estado, envios, usos, autorizacoes };
}

test('provedor recebe somente o texto e o contexto projetado, com autorização a cada pedido', async () => {
  const c = await cenario();
  const resultado = await c.porta.interpretar(c.pedido);
  assert.equal(resultado.estado, 'interpretado');
  assert.deepEqual(c.envios, [{
    texto: 'frase fictícia',
    contexto: {
      versao: 'harness.v1', retrato_id: 'retrato-1', gerado_em: '2026-12-23T12:00:00Z',
      escopo: 'evento-a', completude: 'parcial', observacoes: [],
      entidades: [{
        ref: { tipo: 'modelo.evento', id: 'evento-a', escopo: 'evento-a' },
        fonte: { origem: 'cadastro', revisao: 'evento:1', observado_em: null },
        atributos: { nome: 'Culto fictício' }, relacoes: [],
      }],
    },
  }]);
  assert.equal(c.autorizacoes.length, 4);
  for (const a of c.autorizacoes) assert.deepEqual(a, { pedidoId: 'pedido-1', retratoId: 'retrato-1', escopo: 'evento-a' });
  await c.porta.interpretar({ ...c.pedido, pedidoId: 'pedido-2' });
  assert.equal(c.autorizacoes.length, 8);
  assert.equal(c.autorizacoes[4].pedidoId, 'pedido-2');
});

test('falta de autorização, projeção inválida ou retrato desatualizado recusam sem chamar o provedor', async () => {
  const casos = [
    ['negado', c => { c.estado.autorizado = false; }],
    ['contexto_obsoleto', c => { c.estado.revisoes.fonte = 'evento:2'; }],
    ['contexto_obsoleto', c => { c.estado.revisoes.acl = 'acl:2'; }],
    ['indisponivel', c => { c.estado.revisoes = {}; }],
    ['entrada_invalida', c => { c.pedido.retrato.contexto.versao = 'harness.v0'; }],
    ['entrada_invalida', c => { delete c.pedido.retrato.revisoes; }],
    ['entrada_invalida', c => { c.pedido.projecao = { livre: true }; }],
  ];
  for (const [esperado, preparar] of casos) {
    const c = await cenario();
    preparar(c);
    assert.deepEqual(await c.porta.interpretar(c.pedido), { estado: esperado });
    assert.equal(c.envios.length, 0);
    assert.equal(c.usos.length, 0);
  }
  const limitado = await cenario({ limiteBytes: 10 });
  assert.deepEqual(await limitado.porta.interpretar(limitado.pedido), { estado: 'limite' });
  assert.equal(limitado.envios.length, 0);
});

test('revogação entre a projeção e a chamada recusa sem chamar o provedor', async () => {
  const c = await cenario();
  const pendente = c.porta.interpretar(c.pedido);
  // A primeira autorização pertence à projeção; a revogação chega antes da conferência seguinte.
  while (!c.autorizacoes.length) await Promise.resolve();
  c.estado.autorizado = false;
  assert.deepEqual(await pendente, { estado: 'negado' });
  assert.equal(c.envios.length, 0);
});

test('registra uso e custo informados por pedido e deixa nulo o que não foi informado', async () => {
  const medicao = { modelo: 'modelo-simulado', tokens_entrada: 100, tokens_saida: 20, custo: { valor: 0.5, moeda: 'XTS' } };
  const c = await cenario({ provedor: () => ({ resposta: { tipo: 'proposta' }, medicao }) });
  const resultado = await c.porta.interpretar(c.pedido);
  const esperado = {
    versao: 'harness.v1', pedido_id: 'pedido-1', retrato_id: 'retrato-1', provedor: 'simulado',
    revisao_selecao: 'r1', iniciado_em: '2026-12-23T12:00:00.000Z', duracao_ms: 40,
    bytes_enviados: Buffer.byteLength(JSON.stringify(c.envios[0]), 'utf8'), desfecho: 'interpretado', ...medicao,
  };
  assert.deepEqual(c.usos, [esperado]);
  assert.deepEqual(resultado.uso, esperado);

  const semDados = await cenario({ provedor: () => ({ resposta: {}, medicao: { tokens_entrada: -1, custo: { valor: 1 } } }) });
  const { uso } = await semDados.porta.interpretar(semDados.pedido);
  assert.deepEqual([uso.modelo, uso.tokens_entrada, uso.tokens_saida, uso.custo], [null, null, null, null]);
});

test('registra a chamada iniciada quando a resposta é descartada', async () => {
  const casos = [
    ['falha', { provedor: () => { throw new Error('segredo'); } }],
    ['falha', { provedor: () => ({ semResposta: true }) }],
    ['resposta_invalida', { validar: () => false }],
    ['timeout', { prazoMs: 100, provedor: () => new Promise(() => {}) }],
    ['contexto_obsoleto', { provedor: (_e, _o, estado) => { estado.autorizado = false; return { resposta: {} }; } }],
  ];
  for (const [esperado, opcoes] of casos) {
    const c = await cenario(opcoes);
    const resultado = await c.porta.interpretar(c.pedido);
    assert.equal(resultado.estado, esperado);
    assert.equal(Object.hasOwn(resultado, 'resposta'), false);
    assert.equal(c.usos.length, 1);
    assert.equal(c.usos[0].desfecho, esperado);
  }
  const controller = new AbortController();
  const c = await cenario({ provedor: () => { controller.abort(); return new Promise(() => {}); } });
  assert.equal((await c.porta.interpretar({ ...c.pedido, signal: controller.signal })).estado, 'cancelado');
  assert.equal(c.usos[0].desfecho, 'cancelado');
});

test('falha ou demora no registro de uso descarta a proposta', async () => {
  for (const registrarUso of [() => { throw new Error('disco'); }, () => new Promise(() => {})]) {
    const c = await cenario({ registrarUso, prazoMs: 100 });
    const resultado = await c.porta.interpretar(c.pedido);
    assert.equal(resultado.estado, 'falha_registro');
    assert.equal(Object.hasOwn(resultado, 'resposta'), false);
    assert.equal(resultado.uso.desfecho, 'interpretado');
  }
});

test('o prazo cobre a preparação e a configuração incompleta é recusada', async () => {
  let chamadas = 0;
  const porta = criarPortaInterpretacaoContexto({
    provedores: { simulado: () => { chamadas++; } },
    autorizarEnvio: () => true, revalidarRetrato: () => new Promise(() => {}),
    validarResultado: () => true, registrarUso: () => {}, limiteBytes: 1000, prazoMs: 20,
  });
  assert.deepEqual(await porta.interpretar({
    selecao: { id: 'simulado', revisao: 'r1' }, consentimentoId: 'c', pedidoId: 'p', texto: 't',
    retrato: { contexto: {}, revisoes: {} },
  }), { estado: 'timeout' });
  assert.equal(chamadas, 0);
  assert.throws(() => criarPortaInterpretacaoContexto({
    provedores: {}, validarResultado: () => true, limiteBytes: 1, prazoMs: 1,
  }), TypeError);
});
