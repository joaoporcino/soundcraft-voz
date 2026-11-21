import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMixedBatch, projectMixedBatchForProvider } from '../src/mixed-batch-contract.js';

test('reconhece ações de mixer e criações em ordem estável sem executar', () => {
  const result = parseMixedBatch('muta canal 3 e cadastrar pessoa "Ana" e criar equipamento "Mic" tipo "microfone"');
  assert.equal(result.length, 3);
  assert.deepEqual(result.map(item => [item.id, item.order, item.family]), [
    ['acao1', 0, 'mixer'], ['acao2', 1, 'registry_creation'], ['acao3', 2, 'registry_creation'],
  ]);
  assert.equal(result[0].candidate.action, 'mute');
  assert.equal(result[1].candidate.name, 'Ana');
  assert.equal(Object.isFrozen(result), true);
});

test('projeta intenções canônicas sem nome ou valores de cadastro', () => {
  const result = parseMixedBatch('definir canal 3 para -12 dB e cadastrar equipamento "Microfone Ana" tipo "condensador"');
  const projection = projectMixedBatchForProvider(result);
  assert.deepEqual(projection, [
    { id: 'acao1', order: 0, family: 'mixer', intent: { action: 'set_level', target: 'canal 3', value: -12, relative: false } },
    { id: 'acao2', order: 1, family: 'registry_creation', intent: { action: 'create_registry', target: 'equipamento' } },
  ]);
  assert.doesNotMatch(JSON.stringify(projection), /Microfone Ana|condensador/u);
});

test('não divide separadores dentro de nomes entre aspas', () => {
  const result = parseMixedBatch('muta canal 2 e cadastrar pessoa "Ana e Bia"');
  assert.equal(result[1].candidate.name, 'Ana e Bia');
});

test('preserva números por extenso que contêm e', () => {
  const result = parseMixedBatch('silenciar canal vinte e quatro e criar grupo "Louvor"');
  assert.equal(result[0].candidate.target, 'canal 24');
  assert.equal(result[1].candidate.name, 'Louvor');
});

test('reconhece conector e depois', () => {
  const result = parseMixedBatch('muta canal 1 e depois criar sessão "Ensaio"');
  assert.equal(result.length, 2);
  assert.equal(result[1].candidate.category, 'sessao');
});

test('inclui consultas de cadastro em qualquer ordem e projeta somente alvo canônico', () => {
  const result = parseMixedBatch('listar pessoas e muta canal 2');
  assert.deepEqual(result.map(item => item.family), ['registry_query', 'mixer']);
  assert.deepEqual(projectMixedBatchForProvider(result), [
    { id: 'acao1', order: 0, family: 'registry_query', intent: { action: 'query_registry', target: 'pessoas' } },
    { id: 'acao2', order: 1, family: 'mixer', intent: { action: 'mute', target: 'canal 2', value: null, relative: false } },
  ]);
  const mixed = parseMixedBatch('criar grupo "Louvor" e listar equipamentos de cor "azul e branco"');
  assert.deepEqual(mixed.map(item => item.family), ['registry_creation', 'registry_query']);
  const projection = projectMixedBatchForProvider(mixed);
  assert.deepEqual(projection[1].intent, { action: 'query_registry', target: 'equipamentos' });
  assert.doesNotMatch(JSON.stringify(projection), /Louvor|azul e branco/u);
});

test('aceita as famílias de consultas implementadas, sem referências ou filtros na projeção', () => {
  const cases = [
    ['muta canal 1 e mostrar formação da sessão "Ensaio e culto"', 'formacao'],
    ['cadastrar pessoa "Ana" e listar integrantes do grupo id 12', 'integrantes'],
    ['muta canal 2 e consultar caminho do ponto "Palco e A" na sessão id 9', 'caminho'],
    ['muta canal 3 e listar equipamentos de cor "Preto fosco"', 'equipamentos'],
    ['criar equipamento "Mic" tipo "condensador" e listar propostas de voz da sessão id 3', 'propostas_voz'],
  ];
  for (const [text, target] of cases) {
    const parsed = parseMixedBatch(text);
    assert.ok(parsed, text);
    const query = parsed.find(item => item.family === 'registry_query');
    assert.equal(projectMixedBatchForProvider(parsed).find(item => item.family === 'registry_query').intent.target, target);
    assert.doesNotMatch(JSON.stringify(projectMixedBatchForProvider(parsed)), /Ensaio|culto|Palco|Preto|fosco|\b12\b|\b9\b/u);
    assert.ok(query);
  }
});

test('recusa consulta incompleta, palavras excedentes, negação e consulta repetida', () => {
  for (const text of [
    'muta canal 1 e listar pessoas talvez',
    'muta canal 1 e listar pessoa',
    'muta canal 1 e listar equipamentos de cor azul',
    'muta canal 1 e não listar pessoas',
    'listar pessoas e depois listar pessoas',
    'listar equipamentos de cor "azul" e listar equipamentos',
    'muta canal 1 e consultar caminho do ponto "P" na sessão "S" com detalhes',
  ]) assert.equal(parseMixedBatch(text), null, text);
});

test('falha fechada para quantidade, cláusula inválida e ação sem parâmetros', () => {
  assert.equal(parseMixedBatch('muta canal 1'), null);
  assert.equal(parseMixedBatch('criar pessoa "Ana" e criar grupo "Louvor"'), null);
  assert.equal(parseMixedBatch('muta canal 1 e pedido desconhecido'), null);
  assert.equal(parseMixedBatch('muta canal e cadastrar pessoa "Ana"'), null);
  assert.equal(parseMixedBatch('muta canal 1 e criar equipamento "Mic"'), null);
  assert.equal(parseMixedBatch('muta canal 1 e criar pessoa "Ana" e criar grupo "Louvor" e criar sessão "Ensaio" e criar papel "Voz"'), null);
});

test('recusa aspas inválidas, negação e conectores ambíguos sem efeitos', () => {
  assert.equal(parseMixedBatch('muta canal 1 e cadastrar pessoa "Ana'), null);
  assert.equal(parseMixedBatch('não muta canal 1 e cadastrar pessoa "Ana"'), null);
  assert.equal(parseMixedBatch('muta canal 1 e não cadastrar pessoa "Ana"'), null);
  assert.equal(parseMixedBatch('muta canal 1 e depois e criar pessoa "Ana"'), null);
});

test('recusa controle ou categoria de cadastro repetidos', () => {
  assert.equal(parseMixedBatch('muta canal 1 e desmuta canal 1'), null);
  assert.equal(parseMixedBatch('ajustar canal 1 para 10 pontos e ajustar canal 1 para 12 pontos'), null);
  assert.equal(parseMixedBatch('criar pessoa "Ana" e criar pessoa "Bia"'), null);
});

test('projeção exige lista ordenada gerada pelo contrato', () => {
  assert.equal(projectMixedBatchForProvider(null), null);
  assert.equal(projectMixedBatchForProvider([{ id: 'acao2', order: 0, family: 'registry_creation', candidate: { category: 'pessoa' } }]), null);
});

test('projeção recusa objetos forjados ou listas alteradas', () => {
  const forgedCategory = [{ id: 'acao1', order: 0, family: 'mixer', candidate: {} },
    { id: 'acao2', order: 1, family: 'registry_creation', candidate: { category: 'Ana Silva' } }];
  const forgedFamily = [{ id: 'acao1', order: 0, family: 'other', candidate: {} },
    { id: 'acao2', order: 1, family: 'registry_creation', candidate: { category: 'pessoa' } }];
  assert.equal(projectMixedBatchForProvider(forgedCategory), null);
  assert.equal(projectMixedBatchForProvider(forgedFamily), null);

  const parsed = parseMixedBatch('muta canal 2 e criar pessoa "Ana"');
  assert.equal(projectMixedBatchForProvider(parsed)[1].intent.target, 'pessoa');
  const altered = [...parsed];
  assert.equal(projectMixedBatchForProvider(altered), null);
  const alteredCandidate = parsed.map(item => ({ ...item,
    candidate: item.family === 'registry_creation' ? { ...item.candidate, category: 'Ana Silva' } : item.candidate }));
  assert.equal(projectMixedBatchForProvider(alteredCandidate), null);
});
