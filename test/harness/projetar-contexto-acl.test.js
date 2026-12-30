import test from 'node:test';
import assert from 'node:assert/strict';
import { projetarContextoPelaAcl } from '../../src/harness/projetar-contexto-acl.js';

const base = () => ({
  pedido: 'muta o violão',
  destinos: [{ id: 'a', rotulo: 'retorno' }, { id: 'b', rotulo: 'Retôrno ' }],
  canais: [{ id: 'x', rotulo: 'violão' }],
  operacoes: ['definir_mute'],
  permite: () => true,
  lerRevisoes: () => ({ fonte: 'f1', acl: 'acl:1' }),
});

test('rótulos iguais entre itens concedidos recusam e entre negados não interferem', async () => {
  assert.deepEqual(await projetarContextoPelaAcl(base()), { valido: false, erro: 'rotulo_ambiguo' });
  const resultado = await projetarContextoPelaAcl({ ...base(), permite: ({ destino }) => destino === 'b' });
  assert.deepEqual(resultado.projecao.destinos, [{ id: 'd1', rotulo: 'Retôrno ' }]);
});

test('somente true concede e campos extras dos candidatos não saem', async () => {
  const entrada = base();
  entrada.destinos = [{ id: 'a', rotulo: 'retorno', segredo: 's' }];
  assert.deepEqual(await projetarContextoPelaAcl({ ...entrada, permite: () => 'sim' }), { valido: false, erro: 'nada_concedido' });
  const resultado = await projetarContextoPelaAcl(entrada);
  assert.deepEqual(resultado.projecao.destinos, [{ id: 'd1', rotulo: 'retorno' }]);
  assert.deepEqual(resultado.revisoes, { fonte: 'f1', acl: 'acl:1' });
});

test('entrada inválida e dependência indisponível recusam sem projeção', async () => {
  for (const extra of [
    { pedido: ' ' }, { destinos: null }, { canais: [{ id: 'x' }] }, { operacoes: ['a', 'a'] }, { proprio: 1 },
    { destinos: [{ id: 'a', rotulo: 'um' }, { id: 'a', rotulo: 'dois' }] }, { permite: undefined },
  ]) {
    assert.deepEqual(await projetarContextoPelaAcl({ ...base(), ...extra }), { valido: false, erro: 'entrada_invalida' });
  }
  const indisponivel = { valido: false, erro: 'indisponivel' };
  assert.deepEqual(await projetarContextoPelaAcl({ ...base(), permite: () => { throw new Error('x'); } }), indisponivel);
  assert.deepEqual(await projetarContextoPelaAcl({ ...base(), lerRevisoes: () => ({ fonte: 'f1' }) }), indisponivel);
});

test('ator de entrada conserva marca local e mudança da marca invalida a projeção', async () => {
  const entrada = { ...base(), destinos: [{ id: 'a', rotulo: 'retorno' }],
    lerRevisoes: () => ({ fonte: 'f1', acl: 'acl:1', origem_entrada: true }) };
  const resultado = await projetarContextoPelaAcl(entrada);
  assert.deepEqual(resultado.revisoes, { fonte: 'f1', acl: 'acl:1', origem_entrada: true });
  assert.doesNotMatch(JSON.stringify(resultado.projecao), /origem_entrada/);
  let leituras = 0;
  const conflito = await projetarContextoPelaAcl({ ...entrada, lerRevisoes: () => ({ fonte: 'f1', acl: 'acl:1',
    ...(leituras++ === 0 && { origem_entrada: true }) }) });
  assert.deepEqual(conflito, { valido: false, erro: 'conflito' });
});
