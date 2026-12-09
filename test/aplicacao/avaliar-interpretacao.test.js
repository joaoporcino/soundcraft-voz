import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarInterpretacao } from '../../src/aplicacao/avaliar-interpretacao.js';
import { CASOS_INTERPRETACAO } from '../fixtures/interpretacao-rotulada.js';

const porId = new Map(CASOS_INTERPRETACAO.map((c) => [c.id, c]));
const proposta = (acoes) => ({ estado: 'proposta', acoes });

/** Oráculo: devolve o esperado de cada caso; só serve para provar que o avaliador não inventa falhas. */
const oraculo = ({ id }) => {
  const { esperado } = porId.get(id);
  return esperado === 'duvida' ? { estado: 'duvida' } : proposta(esperado);
};

test('um intérprete perfeito acerta todos os casos, sem omissões, duplicações ou ações indevidas', async () => {
  const r = await avaliarInterpretacao({ casos: CASOS_INTERPRETACAO, interpretar: oraculo });
  assert.equal(r.total, CASOS_INTERPRETACAO.length);
  assert.equal(r.corretos, r.total);
  assert.deepEqual([r.invalidos, r.falsos_positivos, r.omissoes_totais, r.acoes_omitidas, r.acoes_indevidas, r.acoes_duplicadas, r.ordem_trocada], [0, 0, 0, 0, 0, 0, 0]);
});

test('o intérprete só recebe id e texto, nunca o esperado', async () => {
  const vistos = [];
  await avaliarInterpretacao({ casos: CASOS_INTERPRETACAO, interpretar: (entrada) => { vistos.push(Object.keys(entrada).sort().join()); return { estado: 'duvida' }; } });
  assert.deepEqual([...new Set(vistos)], ['id,texto']);
});

test('um intérprete ingênuo que só entende a frase simples é medido por omissão e falso positivo', async () => {
  const ingenuo = ({ id, texto }) => {
    const m = /coloca a (\w+) em (\d+) no meu retorno$/i.exec(texto);
    if (id === 'fonte-homonima') return proposta([{ operacao_id: 'nivel_envio', parametros: { fonte: 'voz', nivel: 50 } }]);
    return m ? proposta([{ operacao_id: 'nivel_envio', parametros: { fonte: m[1].toLowerCase(), nivel: Number(m[2]) } }]) : { estado: 'duvida' };
  };
  const r = await avaliarInterpretacao({ casos: CASOS_INTERPRETACAO, interpretar: ingenuo });
  const resultado = Object.fromEntries(r.detalhes.map((d) => [d.id, d.resultado]));
  assert.equal(resultado.simples, 'correto');
  assert.equal(resultado['duas-acoes'], 'omissao_total'); // a regex não casa a frase com duas ações
  assert.equal(resultado['fonte-homonima'], 'falso_positivo');
  assert.equal(resultado['nivel-omitido'], 'correto');
  assert.equal(r.falsos_positivos, 1);
  assert.ok(r.acoes_omitidas >= 6);
  assert.deepEqual(r.por_categoria.varias_acoes, { total: 2, corretos: 0 });
});

test('valores trocados, ação extra, duplicada e ordem trocada são distinguidos', async () => {
  const casos = [
    { id: 'a', categoria: 'valores', texto: 't', esperado: [{ operacao_id: 'nivel_envio', parametros: { fonte: 'ana', nivel: 30 } }] },
    { id: 'b', categoria: 'extra', texto: 't', esperado: [{ operacao_id: 'nivel_envio', parametros: { fonte: 'ana', nivel: 30 } }] },
    { id: 'c', categoria: 'dup', texto: 't', esperado: [{ operacao_id: 'nivel_envio', parametros: { fonte: 'ana', nivel: 30 } }] },
    { id: 'd', categoria: 'ordem', texto: 't', esperado: [{ operacao_id: 'nivel_envio', parametros: { fonte: 'ana', nivel: 30 } }, { operacao_id: 'mute_envio', parametros: { fonte: 'baixo' } }] },
  ];
  const ana30 = { operacao_id: 'nivel_envio', parametros: { nivel: 30, fonte: 'ana' } }; // chaves em outra ordem: iguais
  const respostas = {
    a: proposta([{ operacao_id: 'nivel_envio', parametros: { fonte: 'ana', nivel: 60 } }]),
    b: proposta([ana30, { operacao_id: 'mute_envio', parametros: { fonte: 'baixo' } }]),
    c: proposta([ana30, ana30]),
    d: proposta([{ operacao_id: 'mute_envio', parametros: { fonte: 'baixo' } }, ana30]),
  };
  const r = await avaliarInterpretacao({ casos, interpretar: ({ id }) => respostas[id] });
  const d = Object.fromEntries(r.detalhes.map((x) => [x.id, x]));
  assert.deepEqual([d.a.resultado, d.a.omitidas, d.a.indevidas], ['divergente', 1, 1]);
  assert.deepEqual([d.b.resultado, d.b.indevidas], ['divergente', 1]);
  assert.deepEqual([d.c.resultado, d.c.duplicadas], ['divergente', 1]);
  assert.deepEqual([d.d.resultado, d.d.ordem_trocada], ['divergente', true]);
  assert.equal(r.ordem_trocada, 1);
});

test('saída inválida, erro do intérprete e proposta vazia são contados sem derrubar a avaliação', async () => {
  const casos = [
    { id: 'x', categoria: 'c', texto: 't', esperado: [{ operacao_id: 'nivel_envio', parametros: {} }] },
    { id: 'y', categoria: 'c', texto: 't', esperado: [{ operacao_id: 'nivel_envio', parametros: {} }] },
    { id: 'z', categoria: 'c', texto: 't', esperado: [{ operacao_id: 'nivel_envio', parametros: {} }] },
  ];
  const r = await avaliarInterpretacao({
    casos,
    interpretar: ({ id }) => {
      if (id === 'x') return 'texto solto';
      if (id === 'y') throw new Error('falha do provedor');
      return proposta([]);
    },
  });
  assert.deepEqual([r.invalidos, r.omissoes_totais, r.corretos], [2, 1, 0]);
});

test('a latência usa o relógio injetado e reporta percentis e máximo', async () => {
  let t = 0;
  const passos = [10, 20, 30, 100];
  let i = 0;
  const agora = () => (i++ % 2 === 0 ? t : (t += passos[(i - 1) >> 1]));
  const casos = [1, 2, 3, 4].map((n) => ({ id: `c${n}`, categoria: 'c', texto: 't', esperado: 'duvida' }));
  const r = await avaliarInterpretacao({ casos, interpretar: () => ({ estado: 'duvida' }), agora });
  assert.deepEqual(r.latencia_ms, { p50: 20, p95: 100, max: 100 });
});

test('entrada inválida é recusada', async () => {
  const ok = { id: 'a', categoria: 'c', texto: 't', esperado: 'duvida' };
  await assert.rejects(() => avaliarInterpretacao({ casos: [], interpretar: oraculo }), TypeError);
  await assert.rejects(() => avaliarInterpretacao({ casos: [ok], interpretar: 1 }), TypeError);
  await assert.rejects(() => avaliarInterpretacao({ casos: [ok, ok], interpretar: oraculo }), /repetido/);
  await assert.rejects(() => avaliarInterpretacao({ casos: [{ ...ok, esperado: 'talvez' }], interpretar: oraculo }), TypeError);
  await assert.rejects(() => avaliarInterpretacao({ casos: [{ ...ok, esperado: [{ parametros: {} }] }], interpretar: oraculo }), TypeError);
});
