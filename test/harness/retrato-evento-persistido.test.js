import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { criarRetratoEventoPersistido } from '../../src/aplicacao/composicao-retrato-evento.js';
import { tokenRevisaoEvento } from '../../src/dominio/eventos/revisao-evento.js';
import { executarFilaSimulada } from '../../src/harness/executar-fila-simulada.js';
import { projetarContextoParaEnvio } from '../../src/harness/retrato-evento.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';

const regra = (permissao, evento = 'evento-1') => ({
  papel: 'operador', permissao, contexto: 'evento-1', escopo: { evento },
});
const pedido = { eventoId: 'evento-1', retratoId: 'retrato-1', geradoEm: '2026-12-22T10:00:00Z' };

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-retrato-'));
  const banco = criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles SQLite no Windows */ }
  });
  banco.pessoas.cadastrarPapel({ id: 'operador', codigo: 'op', nome: 'Operação' });
  banco.pessoas.cadastrarPapel({ id: 'musico', codigo: 'mu', nome: 'Músico' });
  banco.pessoas.cadastrarPessoa({ id: 'pessoa-1', nome: 'Ana' });
  banco.pessoas.cadastrarPessoa({ id: 'pessoa-2', nome: 'Bia' });
  banco.eventos.criarEvento({ id: 'evento-1', participantes: [
    { id: 'part-1', evento: 'evento-1', pessoa: 'pessoa-1', papeis: ['operador'] },
  ] });
  banco.eventos.criarEvento({ id: 'evento-2' });
  banco.acesso.conceder(regra('consultar_evento'));
  banco.acesso.conceder(regra('ler_evento_id'));
  const retratos = criarRetratoEventoPersistido({
    banco,
    contextoConfiavel: { ator: 'pessoa-1', contexto: 'evento-1' },
    resolverIdentidade: contexto => contexto,
    mapearPermissao: operacao => operacao,
  });
  return { banco, retratos };
}

async function despachar(retratos, retrato) {
  const despachos = [];
  const fila = await executarFilaSimulada(
    { valido: true, plano: { acoes: [{ posicao: 1, operacao_id: 'simulada', parametros: {}, trecho: 'fixture' }] } },
    {
      autorizarAcao: async () => (await retratos.revalidar(retrato)).valido,
      despachantes: { simulada: async () => { despachos.push(1); return { estado: 'concluido', retorno: null }; } },
    },
  );
  return { estado: fila.estado, despachos: despachos.length };
}

test('retrato persistido carrega os tokens do evento e da ACL só no escopo autorizado', async t => {
  const { banco, retratos } = preparar(t);
  const retrato = await retratos.montar(pedido);
  const { revisao } = banco.eventos.consultarEventoComRevisao('evento-1');
  assert.equal(retrato.valido, true);
  assert.deepEqual(retrato.revisoes, { fonte: tokenRevisaoEvento(revisao), acl: `acl:${banco.acesso.revisaoAtual()}` });
  assert.deepEqual(retrato.contexto.entidades, [{
    ref: { tipo: 'modelo.evento', id: 'evento-1', escopo: 'evento-1' },
    fonte: { origem: 'cadastro', revisao: retrato.revisoes.fonte, observado_em: null },
    atributos: {}, relacoes: [],
  }]);
  assert.equal(JSON.stringify(retrato.contexto).includes('acl:'), false);
  assert.deepEqual(await retratos.montar({ ...pedido, eventoId: 'evento-2' }), { valido: false, erro: 'negado' });
  assert.deepEqual(await retratos.revalidar(retrato), { valido: true });
  assert.deepEqual(await despachar(retratos, retrato), { estado: 'concluido', despachos: 1 });
});

test('alteração do evento depois do retrato recusa com conflito e sem despacho', async t => {
  const { banco, retratos } = preparar(t);
  const retrato = await retratos.montar(pedido);
  banco.eventos.adicionarParticipante('evento-1', { id: 'part-2', pessoa: 'pessoa-2', papeis: ['musico'] });
  assert.deepEqual(await retratos.revalidar(retrato), { valido: false, erro: 'conflito' });
  assert.deepEqual(await despachar(retratos, retrato), { estado: 'recusado', despachos: 0 });
});

test('evento recriado com o mesmo ID não reaproveita o token do retrato', async t => {
  const { banco, retratos } = preparar(t);
  const retrato = await retratos.montar(pedido);
  const participantes = [{ id: 'part-1', evento: 'evento-1', pessoa: 'pessoa-1', papeis: ['operador'] }];
  banco.eventos.excluirEvento('evento-1');
  banco.eventos.criarEvento({ id: 'evento-1', participantes });
  assert.deepEqual(await retratos.revalidar(retrato), { valido: false, erro: 'conflito' });
});

test('concessão nova na ACL recusa o retrato com conflito e sem despacho', async t => {
  const { banco, retratos } = preparar(t);
  const retrato = await retratos.montar(pedido);
  banco.acesso.conceder(regra('consultar_evento', 'evento-2'));
  assert.deepEqual(await retratos.revalidar(retrato), { valido: false, erro: 'conflito' });
  assert.deepEqual(await despachar(retratos, retrato), { estado: 'recusado', despachos: 0 });
});

test('revogação na ACL recusa o retrato como negado e sem despacho', async t => {
  const { banco, retratos } = preparar(t);
  const retrato = await retratos.montar(pedido);
  banco.acesso.revogar(regra('ler_evento_id'));
  assert.deepEqual(await retratos.revalidar(retrato), { valido: false, erro: 'negado' });
  assert.deepEqual(await despachar(retratos, retrato), { estado: 'recusado', despachos: 0 });
  assert.deepEqual(await retratos.montar(pedido), { valido: false, erro: 'negado' });
});

test('política de contexto exige autorização do pedido e retira campos não compartilháveis', async t => {
  const { retratos } = preparar(t);
  const { contexto } = await retratos.montar(pedido);
  const [evento] = contexto.entidades;
  evento.atributos = { nome: 'Culto', ip: '192.0.2.9', token: 'segredo-token', senha: 'segredo-senha' };
  contexto.entidades.push({
    ...evento, ref: { tipo: 'modelo.equipamento_mesa', id: 'mesa-1', escopo: null },
    atributos: { ip: '192.0.2.10', backup: 'segredo-backup' },
  });
  contexto.observacoes = [{ valor: 'segredo-observacao' }];
  contexto.credencial = 'segredo-credencial';

  const autorizacoes = [];
  const resultado = await projetarContextoParaEnvio({ contexto, pedidoId: 'pedido-1', autorizarEnvio: solicitacao => {
    autorizacoes.push(solicitacao);
    return true;
  } });
  assert.deepEqual(autorizacoes, [{ pedidoId: 'pedido-1', retratoId: 'retrato-1', escopo: 'evento-1' }]);
  assert.deepEqual(resultado.contexto.entidades.map(({ atributos }) => atributos), [{ nome: 'Culto' }, { ip: '192.0.2.10' }]);
  assert.deepEqual(resultado.contexto.observacoes, []);
  assert.equal(/segredo|192\.0\.2\.9/.test(JSON.stringify(resultado)), false);
  assert.deepEqual(await projetarContextoParaEnvio({ contexto, pedidoId: 'pedido-1', autorizarEnvio: () => false }),
    { valido: false, erro: 'negado' });
  assert.deepEqual(await projetarContextoParaEnvio({ contexto, autorizarEnvio: () => true }),
    { valido: false, erro: 'entrada_invalida' });
});
