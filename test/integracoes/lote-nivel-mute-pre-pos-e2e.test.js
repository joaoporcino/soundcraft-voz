import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarAcessoPorContexto } from '../../src/aplicacao/acesso-concessoes.js';
import { executarFaderEnvioSimulado } from '../../src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js';
import { executarMuteEnvio } from '../../src/aplicacao/executar-mute-envio.js';
import { executarPrePosFaderEnvioSimulado } from '../../src/aplicacao/pre-pos-fader-envio-simulado.js';
import { executarFilaSimulada } from '../../src/harness/executar-fila-simulada.js';
import { preflightLoteProposto } from '../../src/harness/preflight-lote-proposto.js';
import { validarSemanticaLote } from '../../src/harness/validar-semantica-lote.js';
import { criarFaderSimulado } from '../../src/integracoes/fader-simulada.js';
import { criarMesaSimulada } from '../../src/integracoes/mesa-simulada.js';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';
import { criarPrePosFaderSimulado } from '../../src/integracoes/pre-pos-fader-simulada.js';

const ALVO = Object.freeze({ mesa: 'mesa-1', canal: 'canal-1', saida: 'aux-1' });
const ESCOPO = 'instalacao-1';
const IDS = Object.freeze({
  mesa: { tipo: 'modelo.equipamento_mesa', id: ALVO.mesa },
  canal: { tipo: 'modelo.canal', id: ALVO.canal },
  saida: { tipo: 'modelo.saida_digital', id: ALVO.saida },
});
const PERMISSOES = ['nivel_envio', 'mute_envio', 'pre_pos_fader_envio'];

function referencia(nome, escopo = ESCOPO) {
  return { ...IDS[nome], escopo };
}

function parametrosBase() {
  return {
    mesa: referencia('mesa'),
    canal: referencia('canal'),
    saida: referencia('saida'),
  };
}

function acao(posicao, operacao_id, parametros) {
  return { posicao, operacao_id, parametros: { ...parametrosBase(), ...parametros }, trecho: `fixture ${operacao_id}` };
}

const ACOES = Object.freeze([
  acao(1, 'nivel_envio', { nivel: -12 }),
  acao(2, 'mute_envio', { mute: true }),
  acao(3, 'pre_pos_fader_envio', { modo: 'POST' }),
]);

function parametro(nome, tipo, restricoes = {}) {
  return { nome, tipo, obrigatorio: true, restricoes };
}

function criarCatalogo({ enumModo = ['PRE', 'POST'] } = {}) {
  return {
    versao: 'catalogo-lote-v1',
    completude: 'completa_no_escopo',
    operacoes: [
      {
        id: 'nivel_envio', descricao: 'Definir nível simulado do envio.',
        parametros: [parametro('mesa', 'referencia', { tipo: IDS.mesa.tipo }), parametro('canal', 'referencia', { tipo: IDS.canal.tipo }),
          parametro('saida', 'referencia', { tipo: IDS.saida.tipo }), parametro('nivel', 'numero', { minimo: -60, maximo: 0, unidade: 'dB' })],
        efeito: 'mesa', capacidade: 'envio.nivel', confirmacao: 'politica_local', revisao_exigida: true,
      },
      {
        id: 'mute_envio', descricao: 'Definir mute simulado do envio.',
        parametros: [parametro('mesa', 'referencia', { tipo: IDS.mesa.tipo }), parametro('canal', 'referencia', { tipo: IDS.canal.tipo }),
          parametro('saida', 'referencia', { tipo: IDS.saida.tipo }), parametro('mute', 'booleano')],
        efeito: 'mesa', capacidade: 'envio.mute', confirmacao: 'politica_local', revisao_exigida: true,
      },
      {
        id: 'pre_pos_fader_envio', descricao: 'Definir posição simulada pré/pós-fader.',
        parametros: [parametro('mesa', 'referencia', { tipo: IDS.mesa.tipo }), parametro('canal', 'referencia', { tipo: IDS.canal.tipo }),
          parametro('saida', 'referencia', { tipo: IDS.saida.tipo }), parametro('modo', 'enum', { enum: enumModo })],
        efeito: 'mesa', capacidade: 'envio.pre_pos_fader', confirmacao: 'politica_local', revisao_exigida: true,
      },
    ],
  };
}

function criarEntrada({ acoes = ACOES.map(a => structuredClone(a)), enumModo, entidadeAmbigua = false } = {}) {
  const entidades = Object.entries(IDS).map(([nome, ref]) => ({
    ref: { ...ref, escopo: ESCOPO },
    fonte: { origem: 'cadastro', revisao: `rev-${nome}-1`, observado_em: null },
    atributos: { codigo: ref.id },
    relacoes: [],
  }));
  if (entidadeAmbigua) entidades.push(structuredClone(entidades.find(e => e.ref.tipo === IDS.canal.tipo)));
  const pedido = {
    versao: 'harness.v1', pedido_id: 'pedido-fixture-1', texto: 'ajuste o envio', origem: 'texto', origem_voz: null,
    provedor: 'fixture-local', consentimento_id: 'consentimento-fixture', retrato_id: 'retrato-fixture-1', catalogo_versao: 'catalogo-lote-v1',
  };
  const contexto = {
    versao: 'harness.v1', retrato_id: pedido.retrato_id, gerado_em: '2026-11-28T12:00:00Z',
    completude: 'completa_no_escopo', escopo: ESCOPO, entidades, observacoes: [],
  };
  const catalogo = criarCatalogo({ enumModo });
  const resultado = {
    versao: pedido.versao, pedido_id: pedido.pedido_id, retrato_id: pedido.retrato_id,
    catalogo_versao: pedido.catalogo_versao, tipo: 'proposta', acoes,
    esclarecimento: null, erro: null,
  };
  return { pedido, contexto, catalogo, resultado };
}

function alvoDaAcao(parametros) {
  const pares = [
    ['mesa', IDS.mesa.tipo], ['canal', IDS.canal.tipo], ['saida', IDS.saida.tipo],
  ];
  for (const [campo, tipo] of pares) {
    const ref = parametros[campo];
    if (!ref || ref.tipo !== tipo || ref.escopo !== ESCOPO || typeof ref.id !== 'string' || !ref.id.trim()) return null;
  }
  // Converte os IDs somente depois de conferir tipo e escopo em todos os membros do alvo.
  return { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id };
}

function preparar(t, { permissoes = PERMISSOES, consentido = true, falharDepoisDeEscrever = false, cancelarDepoisDeEscrever = false } = {}) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const persistencia = criarPersistenciaAcessoSQLite(db);
  for (const permissao of permissoes) {
    persistencia.conceder({ papel: 'operador', permissao, contexto: 'evento-fixture', escopo: ALVO });
  }
  const contextoConfiavel = Object.freeze({ id: 'fixture-confiavel' });
  const contagem = { autorizacoesFila: 0, handlers: [], leituras: 0, escritas: 0 };
  const acesso = criarAcessoPorContexto(contextoConfiavel, {
    resolverIdentidade: async c => c === contextoConfiavel ? { ator: 'operador-fixture', contexto: 'evento-fixture' } : null,
    mapearPermissao: async operacao => PERMISSOES.includes(operacao) ? operacao : null,
    carregarPolitica: async ({ contexto }) => ({ papeis: ['operador'], regras: persistencia.listar({ papeis: ['operador'], contexto }) }),
  });

  const fader = criarFaderSimulado([{ alvo: ALVO, nivel: { valor: -24, unidade: 'dB' }, capacidade: { suportado: true, unidade: 'dB', minimo: -60, maximo: 0 } }]);
  const mute = criarMesaSimulada([{ alvo: ALVO, mute: false, suportado: true }]);
  const prePos = criarPrePosFaderSimulado([{ alvo: ALVO, modo: 'PRE', capacidade: { suportado: true, modosPermitidos: ['PRE', 'POST'] } }]);
  const mesa = {
    async observar(alvo) { contagem.leituras += 1; return fader.observar(alvo); },
    async aplicarNivel(pedido) {
      contagem.escritas += 1;
      const resultado = await fader.aplicarNivel(pedido);
      if (falharDepoisDeEscrever && contagem.escritas === 1) throw new Error('retorno local perdido após escrita simulada');
      if (cancelarDepoisDeEscrever && contagem.escritas === 1) controller.abort();
      return resultado;
    },
  };
  const mesaMute = {
    async observar(alvo) { contagem.leituras += 1; return mute.observar(alvo); },
    async aplicarMute(pedido) { contagem.escritas += 1; return mute.aplicarMute(pedido); },
  };
  const mesaPrePos = {
    async observar(alvo) { contagem.leituras += 1; return prePos.observar(alvo); },
    async aplicarModo(pedido) { contagem.escritas += 1; return prePos.aplicarModo(pedido); },
  };
  const controller = new AbortController();

  async function executar(entrada) {
    if (consentido !== true || entrada.pedido.consentimento_id !== 'consentimento-fixture') {
      return { fila: { estado: 'recusado', resultados: [] } };
    }
    const preflight = preflightLoteProposto(entrada);
    const semantica = preflight.valido ? validarSemanticaLote({ preflight, catalogo: entrada.catalogo }) : { estado: 'incompleto' };
    const fila = await executarFilaSimulada(semantica.estado === 'valido_no_recorte' ? preflight : { valido: false }, {
      signal: controller.signal,
      autorizarAcao: async item => {
        contagem.autorizacoesFila += 1;
        const alvo = alvoDaAcao(item.parametros);
        return alvo !== null && acesso.permite({ operacao: item.operacao_id, alvo });
      },
      despachantes: {
        nivel_envio: async item => despachar('nivel_envio', item, mesa),
        mute_envio: async item => despachar('mute_envio', item, mesaMute),
        pre_pos_fader_envio: async item => despachar('pre_pos_fader_envio', item, mesaPrePos),
      },
    });
    return { preflight, semantica, fila };
  }

  async function despachar(operacao, item, mesaDaOperacao) {
    contagem.handlers.push(operacao);
    const alvo = alvoDaAcao(item.parametros);
    if (alvo === null) return { estado: 'negado' };
    const comum = { ator: 'operador-fixture', alvo, acesso, mesa: mesaDaOperacao, sinal: controller.signal };
    const resultado = operacao === 'nivel_envio'
      ? await executarFaderEnvioSimulado({ ...comum, nivel: { valor: item.parametros.nivel, unidade: 'dB' } })
      : operacao === 'mute_envio'
        ? await executarMuteEnvio({ ...comum, mute: item.parametros.mute })
        : await executarPrePosFaderEnvioSimulado({ ...comum, modo: item.parametros.modo });
    if (resultado.estado === 'aplicado_simulado') return { estado: 'concluido', retorno: resultado };
    return { estado: ['negado', 'indisponivel', 'resultado_desconhecido', 'falha', 'cancelado'].includes(resultado.estado)
      ? resultado.estado : 'falha' };
  }

  return { acesso, contagem, executar, fader, mute, prePos, persistencia };
}

test('consentimento fictício ausente impede autorização e qualquer operação', async t => {
  const ambiente = preparar(t, { consentido: false });
  const { fila } = await ambiente.executar(criarEntrada());
  assert.equal(fila.estado, 'recusado');
  assert.equal(ambiente.contagem.autorizacoesFila, 0);
  assert.equal(ambiente.contagem.leituras, 0);
  assert.equal(ambiente.contagem.escritas, 0);
});

test('preflight e fila aplicam nível, mute e pré/pós-fader em ordem com ACL SQLite', async t => {
  const ambiente = preparar(t);
  const { preflight, semantica, fila } = await ambiente.executar(criarEntrada());
  assert.equal(preflight.valido, true);
  assert.equal(semantica.estado, 'valido_no_recorte');
  assert.equal(fila.estado, 'concluido');
  assert.deepEqual(fila.resultados.map(r => r.operacao_id), PERMISSOES);
  assert.deepEqual(ambiente.contagem.handlers, PERMISSOES);
  assert.equal(ambiente.contagem.autorizacoesFila, 3);
  assert.deepEqual(ambiente.fader.consultarParaTeste(ALVO).nivel, { valor: -12, unidade: 'dB' });
  assert.equal(ambiente.mute.consultarParaTeste(ALVO).mute, true);
  assert.equal(ambiente.prePos.consultarParaTeste(ALVO).modo, 'POST');
});

test('ACL SQLite nega a segunda operação e a fila interrompe antes da terceira', async t => {
  const ambiente = preparar(t, { permissoes: ['nivel_envio', 'pre_pos_fader_envio'] });
  const { fila } = await ambiente.executar(criarEntrada());
  assert.equal(fila.estado, 'recusado');
  assert.deepEqual(ambiente.contagem.handlers, ['nivel_envio']);
  assert.deepEqual(fila.resultados.map(r => r.operacao_id), ['nivel_envio']);
  assert.equal(ambiente.fader.consultarParaTeste(ALVO).nivel.valor, -12);
  assert.equal(ambiente.mute.consultarParaTeste(ALVO).mute, false);
  assert.equal(ambiente.prePos.consultarParaTeste(ALVO).modo, 'PRE');
});

test('enum PRE/POST inválido reprova semântica antes de qualquer efeito', async t => {
  const entrada = criarEntrada({ enumModo: ['PRE'] });
  entrada.resultado.acoes[2].parametros.modo = 'POST';
  const ambiente = preparar(t);
  const { preflight, semantica, fila } = await ambiente.executar(entrada);
  assert.equal(preflight.valido, true);
  assert.equal(semantica.estado, 'invalido');
  assert.equal(fila.estado, 'invalido');
  assert.equal(ambiente.contagem.autorizacoesFila, 0);
  assert.deepEqual(ambiente.contagem.handlers, []);
  assert.equal(ambiente.contagem.escritas, 0);
});

test('referência ambígua impede conversão dos IDs, ACL e efeitos do lote inteiro', async t => {
  const entrada = criarEntrada({ entidadeAmbigua: true });
  const ambiente = preparar(t);
  const { preflight, fila } = await ambiente.executar(entrada);
  assert.deepEqual(preflight, { valido: false, erro: 'referencia_ambigua', posicao: 1, parametro: 'canal' });
  assert.equal(fila.estado, 'invalido');
  assert.equal(ambiente.contagem.autorizacoesFila, 0);
  assert.deepEqual(ambiente.contagem.handlers, []);
  assert.equal(ambiente.contagem.escritas, 0);
});

test('falha após escrita simulada retorna resultado desconhecido e interrompe o lote', async t => {
  const ambiente = preparar(t, { falharDepoisDeEscrever: true });
  const { fila } = await ambiente.executar(criarEntrada());
  assert.equal(fila.estado, 'falha');
  assert.deepEqual(ambiente.contagem.handlers, ['nivel_envio']);
  assert.equal(fila.resultados[0].resposta.estado, 'resultado_desconhecido');
  assert.equal(ambiente.fader.consultarParaTeste(ALVO).nivel.valor, -12);
  assert.equal(ambiente.mute.consultarParaTeste(ALVO).mute, false);
  assert.equal(ambiente.prePos.consultarParaTeste(ALVO).modo, 'PRE');
});

test('cancelamento durante escrita registrada interrompe ações posteriores', async t => {
  const ambiente = preparar(t, { cancelarDepoisDeEscrever: true });
  const { fila } = await ambiente.executar(criarEntrada());
  assert.equal(fila.estado, 'cancelado');
  assert.deepEqual(ambiente.contagem.handlers, ['nivel_envio']);
  assert.equal(ambiente.fader.consultarParaTeste(ALVO).nivel.valor, -12);
  assert.equal(ambiente.mute.consultarParaTeste(ALVO).mute, false);
  assert.equal(ambiente.prePos.consultarParaTeste(ALVO).modo, 'PRE');
});
