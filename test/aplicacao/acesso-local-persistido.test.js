import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarFabricaAcessoPersistido } from '../../src/aplicacao/operacoes/acesso-local-persistido.js';
import { executarMuteEnvio } from '../../src/aplicacao/operacoes/executar-mute-envio.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarMesaSimulada } from '../../src/integracoes/mesa-simulada.js';

const alvo = Object.freeze({ mesa: 'mesa-1', canal: 'canal-1', saida: 'saida-1' });
const regra = Object.freeze({ papel: 'papel-op', permissao: 'mute_envio', contexto: 'ev-1', escopo: alvo });
const contextoConfiavel = Object.freeze({ origem: 'teste' });

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-acl-'));
  const arquivo = path.join(dir, 'banco.sqlite');
  let banco = criarBancoLocalSQLite(arquivo, { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  banco.pessoas.cadastrarPapel({ id: 'papel-op', codigo: 'op', nome: 'Operação' });
  banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana' });
  banco.pessoas.cadastrarPessoa({ id: 'bia', nome: 'Bia' });
  banco.eventos.criarEvento({
    id: 'ev-1',
    participantes: [{ id: 'p-ana', evento: 'ev-1', pessoa: 'ana', papeis: ['papel-op'] }, { id: 'p-bia', evento: 'ev-1', pessoa: 'bia', papeis: [] }],
  });
  banco.acesso.conceder(regra);
  const fabrica = (ator) => criarFabricaAcessoPersistido({
    banco, contextoConfiavel,
    resolverIdentidade: async (c) => (c === contextoConfiavel ? { ator, contexto: 'ev-1' } : null),
    mapearPermissao: async (operacao) => operacao,
  });
  return { banco, fabrica, reabrir() { banco.fechar(); banco = criarBancoLocalSQLite(arquivo); return banco; } };
}
const novaMesa = () => criarMesaSimulada([{ alvo, mute: false, suportado: true }]);

test('concessão persistida em arquivo autoriza o mute após reabrir o banco', async (t) => {
  const c = preparar(t);
  const reaberto = c.reabrir();
  const fabrica = criarFabricaAcessoPersistido({
    banco: reaberto, contextoConfiavel,
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'ev-1' }),
    mapearPermissao: async (o) => o,
  });
  const resultado = await executarMuteEnvio({ ator: 'ana', alvo, mute: true, acesso: fabrica(), mesa: novaMesa() });
  assert.deepEqual(resultado, { estado: 'aplicado_simulado' });
});

test('participante sem o papel concedido é negado e a mesa não é tocada', async (t) => {
  const c = preparar(t);
  const mesa = novaMesa();
  let observou = false;
  const observar = mesa.observar.bind(mesa);
  mesa.observar = async (d) => { observou = true; return observar(d); };
  const resultado = await executarMuteEnvio({ ator: 'bia', alvo, mute: true, acesso: c.fabrica('bia')(), mesa });
  assert.deepEqual(resultado, { estado: 'negado' });
  assert.equal(observou, false);
});

test('revogação durante a operação nega o efeito antes de aplicar', async (t) => {
  const c = preparar(t);
  const mesa = novaMesa();
  const observar = mesa.observar.bind(mesa);
  let aplicou = false;
  const aplicar = mesa.aplicarMute.bind(mesa);
  mesa.observar = async (d) => { const r = await observar(d); c.banco.acesso.revogar(regra); return r; };
  mesa.aplicarMute = async (p) => { aplicou = true; return aplicar(p); };
  const resultado = await executarMuteEnvio({ ator: 'ana', alvo, mute: true, acesso: c.fabrica('ana')(), mesa });
  assert.deepEqual(resultado, { estado: 'negado' });
  assert.equal(aplicou, false);
});

test('inativação durante a operação nega o efeito antes de aplicar', async (t) => {
  const c = preparar(t);
  const mesa = novaMesa();
  const observar = mesa.observar.bind(mesa);
  mesa.observar = async (d) => {
    const r = await observar(d);
    c.banco.pessoas.inativarPessoa('ana');
    return r;
  };
  const resultado = await executarMuteEnvio({ ator: 'ana', alvo, mute: true, acesso: c.fabrica('ana')(), mesa });
  assert.deepEqual(resultado, { estado: 'negado' });
  assert.equal(mesa.consultarParaTeste(alvo).mute, false);
});

test('uma nova operação lê a ACL atual: após a revogação a primeira consulta já nega', async (t) => {
  const c = preparar(t);
  c.banco.acesso.revogar(regra);
  const resultado = await executarMuteEnvio({ ator: 'ana', alvo, mute: true, acesso: c.fabrica('ana')(), mesa: novaMesa() });
  assert.deepEqual(resultado, { estado: 'negado' });
});

test('exige banco com acesso e eventos', () => {
  assert.throws(() => criarFabricaAcessoPersistido({ banco: {}, contextoConfiavel, resolverIdentidade() {}, mapearPermissao() {} }), TypeError);
});
