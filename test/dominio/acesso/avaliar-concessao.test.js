import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarConcessao, motivoVinculoAusente } from '../../../src/dominio/acesso/avaliar-concessao.js';

const regra = (sobrescrita = {}) => ({
  papel: 'operador',
  permissao: 'campo.canal.nome.ler',
  contexto: 'evento-7',
  escopo: { mesa: 'mesa-1', canal: 'canal-2' },
  ...sobrescrita,
});

const pedido = (sobrescrita = {}) => ({
  papeis: ['operador'],
  regras: [regra()],
  permissao: 'campo.canal.nome.ler',
  contexto: 'evento-7',
  alvo: { mesa: 'mesa-1', canal: 'canal-2' },
  ...sobrescrita,
});

test('concede quando regra, papel, permissão, contexto e escopo correspondem', () => {
  assert.equal(avaliarConcessao(pedido()), true);
});

test('acumula concessões de qualquer papel atribuído', () => {
  assert.equal(avaliarConcessao(pedido({
    papeis: ['tecnico', 'operador'],
    regras: [regra({ papel: 'tecnico' })],
  })), true);
});

test('nega se não existir concessão ou se papel, permissão ou contexto divergirem', () => {
  assert.equal(avaliarConcessao(pedido({ regras: [] })), false);
  assert.equal(avaliarConcessao(pedido({ papeis: ['convidado'] })), false);
  assert.equal(avaliarConcessao(pedido({ permissao: 'campo.canal.nome.alterar' })), false);
  assert.equal(avaliarConcessao(pedido({ contexto: 'evento-8' })), false);
});

test('escopo requer o mesmo conjunto exato de chaves e valores', () => {
  assert.equal(avaliarConcessao(pedido({ alvo: { mesa: 'mesa-1' } })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { mesa: 'mesa-1', canal: 'outro' } })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { mesa: 'mesa-1', canal: 'canal-2', via: 'v1' } })), false);
  assert.equal(avaliarConcessao(pedido({ regras: [regra({ escopo: {} })] })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { '': 'x' }, regras: [regra({ escopo: { '': 'x' } })] })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { '   ': 'x' }, regras: [regra({ escopo: { '   ': 'x' } })] })), false);
});

test('ausência ou malformação falha fechada sem lançar exceção', () => {
  assert.equal(avaliarConcessao(null), false);
  assert.equal(avaliarConcessao(pedido({ papeis: null })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { mesa: '' } })), false);
  const comGetter = Object.defineProperty({}, 'papeis', { get() { throw new Error('não deve ser avaliado'); } });
  assert.equal(avaliarConcessao(comGetter), false);
});

test('ignora formato de regra com campo extra desconhecido', () => {
  assert.equal(avaliarConcessao(pedido({ regras: [{ ...regra(), efeito: 'conceder' }] })), false);
});

test('regras gerais acumulam perfis e todas excetua a atribuição de administrador', () => {
  const geral = regra({ contexto: 'todos-os-eventos', permissao: 'todas', escopo: { alcance: 'qualquer' } });
  const dados = pedido({ regras: [geral], papeis: ['outro', geral.papel], contexto: 'evento-padrao' });
  assert.equal(avaliarConcessao(dados), true);
  assert.equal(avaliarConcessao({ ...dados, permissao: 'atribuir_perfil_administrador' }), false);
  assert.equal(avaliarConcessao({ ...dados, papeis: ['administrador'] }), false);
  assert.equal(avaliarConcessao({ ...dados, alvo: {} }), false);
  assert.equal(avaliarConcessao({ ...dados, regras: [{ ...geral, escopo: { alcance: 'qualquer', mesa: 'm' } }] }), false);
  assert.equal(avaliarConcessao({ ...dados, regras: [{ ...geral, escopo: { alcance: 'proprio_canal' } }] }), false);
  assert.equal(avaliarConcessao({ ...dados, regras: [{ ...geral, escopo: { alcance: 'fixo' } }] }), false);
  assert.equal(avaliarConcessao({ ...dados, alvo: { alcance: 'qualquer' } }), false);
  assert.equal(avaliarConcessao({ ...dados, regras: [{ ...geral, get escopo() { return geral.escopo; } }] }), false);
  const atribuir = { ...geral, permissao: 'atribuir_perfil_administrador' };
  assert.equal(avaliarConcessao({ ...dados, regras: [geral, atribuir], permissao: atribuir.permissao }), true);
});

test('alcance próprio confere mesa, canal e saída e explica só a falta de vínculo', () => {
  const alvo = { mesa: 'm', canal: 'c', saida: 'aux-1' };
  const proprios = { canais: [{ mesa: 'm', canal: 'c' }], saidas: [{ mesa: 'm', saida: 'aux-1' }] };
  const com = alcance => pedido({ regras: [regra({ escopo: { alcance } })], alvo, proprios });
  const retorno = com('proprio_retorno');
  const canal = com('proprio_canal');
  assert.equal(avaliarConcessao({ ...retorno, alvo: { mesa: 'm', canal: 'outro', destino: 'aux-1' } }), true);
  assert.equal(avaliarConcessao({ ...retorno, alvo: { mesa: 'm', canal: 'c' } }), false);
  assert.equal(avaliarConcessao({ ...canal, alvo: { mesa: 'm', canal: 'c' } }), true);
  assert.equal(avaliarConcessao(canal), true);
  assert.equal(avaliarConcessao({ ...canal, alvo: { mesa: 'm', canal: 'c', destino: 'aux-2' } }), false);
  assert.equal(avaliarConcessao({ ...canal, alvo: { mesa: 'm', saida: 'aux-1' } }), false);
  assert.equal(avaliarConcessao({ ...canal, proprios: { ...proprios, canais: [{ mesa: 'outra', canal: 'c' }] } }), false);
  assert.equal(avaliarConcessao({ ...canal, alvo: { ...alvo, canal: 'outro' } }), false);
  for (const dados of [canal, retorno]) {
    assert.equal(avaliarConcessao({ ...dados, proprios: undefined }), false);
    assert.equal(avaliarConcessao({ ...dados, alvo: { ...alvo, mesa: 'outra' } }), false);
    const outro = { ...dados, alvo: { ...alvo, saida: 'aux-2' } };
    assert.equal(avaliarConcessao(outro), false);
    assert.equal(motivoVinculoAusente(outro), undefined);
    const semSaida = { ...dados, proprios: { ...proprios, saidas: [] } };
    assert.equal(avaliarConcessao(semSaida), false);
    assert.equal(motivoVinculoAusente(semSaida), 'retorno_nao_vinculado');
    assert.equal(motivoVinculoAusente({ ...semSaida, permissao: 'outra' }), undefined);
    assert.equal(motivoVinculoAusente({ ...semSaida, regras: [...dados.regras, regra({ escopo: alvo })] }), undefined);
  }
  const semCanal = { ...canal, proprios: { ...proprios, canais: [] } };
  assert.equal(avaliarConcessao(semCanal), false);
  assert.equal(motivoVinculoAusente(semCanal), 'canal_nao_vinculado');
});
