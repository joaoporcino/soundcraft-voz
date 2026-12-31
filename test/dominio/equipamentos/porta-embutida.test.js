import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPortaEmbutida, lerConectorGravado, localizarPorta } from '../../../src/dominio/equipamentos/porta-embutida.js';

const p1 = Object.freeze({ codigo: 'in-01', nome: 'Entrada 1', funcaoAudio: 'entrada' });
const p2 = Object.freeze({ codigo: 'out-1', nome: 'Saída 1', funcaoAudio: 'saida' });

test('cria representação mínima de porta sem mutar nem preservar campos extras', () => {
  const entrada = Object.freeze({ ...p1, marca: 'ignorada' });
  const porta = criarPortaEmbutida(entrada);
  assert.deepEqual(porta, p1);
  assert.notStrictEqual(porta, entrada);
  assert.deepEqual(entrada, { ...p1, marca: 'ignorada' });
});

test('preserva exatamente espaços e caixa em códigos e nomes não vazios', () => {
  const porta = criarPortaEmbutida({ codigo: ' P1 ', nome: ' Entrada ', funcaoAudio: 'ambas' });
  assert.deepEqual(porta, { codigo: ' P1 ', nome: ' Entrada ', funcaoAudio: 'ambas' });
});

test('valida campos textuais não vazios e mantém funcaoAudio restrita', () => {
  for (const valor of [null, undefined, [], {}]) {
    assert.throws(() => criarPortaEmbutida(valor), TypeError);
  }
  for (const campo of ['codigo', 'nome']) {
    for (const valor of [undefined, null, 1, '', '   ']) {
      assert.throws(() => criarPortaEmbutida({ ...p1, [campo]: valor }), TypeError);
    }
  }
  assert.throws(() => criarPortaEmbutida({ ...p1, funcaoAudio: 'direcao' }), RangeError);
  assert.throws(() => criarPortaEmbutida({ ...p1, funcaoAudio: undefined }), TypeError);
});

test('localiza por codigo exato somente no equipamento informado', () => {
  const equipamento = { portas: [p1, p2] };
  assert.deepEqual(localizarPorta(equipamento, 'in-01'), p1);
  assert.equal(localizarPorta(equipamento, 'IN-01'), undefined);
  assert.equal(localizarPorta(equipamento, 'missing'), undefined);
});

test('recusa coleções vazias, inválidas ou com código repetido', () => {
  assert.throws(() => localizarPorta({ portas: [] }, 'in-01'), RangeError);
  assert.throws(() => localizarPorta({}, 'in-01'), TypeError);
  assert.throws(() => localizarPorta({ portas: [p1, p1] }, 'in-01'), RangeError);
  assert.throws(() => localizarPorta({ portas: [p1, { ...p2, codigo: p1.codigo }] }, 'in-01'), RangeError);
  assert.throws(() => localizarPorta({ portas: [null] }, 'in-01'), TypeError);
  assert.throws(() => localizarPorta({ portas: [p1] }, ''), TypeError);
});

test('códigos distintos apenas por caixa são distintos na representação local', () => {
  const equipamento = { portas: [p1, { ...p2, codigo: 'IN-01' }] };
  assert.deepEqual(localizarPorta(equipamento, 'in-01'), p1);
  assert.deepEqual(localizarPorta(equipamento, 'IN-01'), { ...p2, codigo: 'IN-01' });
});

test('conector gravado só como texto é lido com gênero desconhecido, e o cadastro continua exigindo os dois campos', () => {
  assert.deepEqual(lerConectorGravado('xlr'), { tipo: 'xlr', genero: 'desconhecido' });
  assert.deepEqual(lerConectorGravado({ tipo: 'XLR', genero: 'macho' }), { tipo: 'XLR', genero: 'macho' });
  for (const invalido of ['', '  ', null, 7, [], { tipo: 'XLR' }]) assert.throws(() => lerConectorGravado(invalido), TypeError);
  assert.throws(() => criarPortaEmbutida({ ...p1, conector: 'xlr' }), TypeError);
});

test('conector é opcional, e só tipo e gênero válidos são preservados', () => {
  const conector = { tipo: 'XLR', genero: 'femea' };
  assert.deepEqual(criarPortaEmbutida({ ...p1, conector }).conector, conector);
  assert.equal(Object.hasOwn(criarPortaEmbutida(p1), 'conector'), false);
  for (const invalido of [null, {}, { tipo: 'XLR' }, { tipo: '', genero: 'macho' }, { ...conector, extra: 1 }]) {
    assert.throws(() => criarPortaEmbutida({ ...p1, conector: invalido }), TypeError);
  }
  assert.throws(() => criarPortaEmbutida({ ...p1, conector: { tipo: 'XLR', genero: 'outro' } }), RangeError);
});
