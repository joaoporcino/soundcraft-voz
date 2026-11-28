import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarAcessoPorContexto } from '../../src/aplicacao/acesso-concessoes.js';
import { processarPropostaMuteExperimental } from '../../src/aplicacao/processar-proposta-mute-experimental.js';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';
import { criarMesaSimulada } from '../../src/integracoes/mesa-simulada.js';

const alvo = Object.freeze({ mesa: 'mesa-revisao', canal: 'canal-revisao', saida: 'saida-revisao' });
const contextoConfiavel = Object.freeze({ origem: 'fixture-local' });
const regra = Object.freeze({
  papel: 'papel-fixture',
  permissao: 'fixture:mute:executar',
  contexto: 'evento-fixture',
  escopo: alvo,
});

function preparar() {
  const db = new DatabaseSync(':memory:');
  const repo = criarPersistenciaAcessoSQLite(db);
  repo.conceder(regra);

  const pedido = { versao: 'harness.v1', pedido_id: 'pedido-fixture', retrato_id: 'retrato-fixture', catalogo_versao: 'catalogo-fixture' };
  const catalogo = { versao: 'catalogo-fixture', operacoes: [{ id: 'mute_envio' }] };
  const resposta = {
    ...pedido,
    tipo: 'proposta',
    acoes: [{ posicao: 1, operacao_id: 'mute_envio', parametros: { ...alvo, mute: true }, trecho: 'fixture local' }],
    esclarecimento: null,
    erro: null,
  };
  const mesa = criarMesaSimulada([{ alvo, mute: false, suportado: true }]);
  const snapshots = [];
  const verificacoes = [];
  let snapshotInicial;
  const acesso = criarAcessoPorContexto(contextoConfiavel, {
    resolverIdentidade: async contexto => contexto === contextoConfiavel
      ? { ator: 'ator-fixture', contexto: 'evento-fixture' }
      : null,
    mapearPermissao: async operacao => operacao === 'mute_envio' ? regra.permissao : null,
    carregarPolitica: async ({ ator, contexto }) => {
      if (ator !== 'ator-fixture' || contexto !== regra.contexto) return { papeis: [], regras: [] };
      if (!snapshotInicial) {
        snapshotInicial = repo.listarComRevisao({ papeis: [regra.papel], contexto });
      }
      snapshots.push(snapshotInicial);
      const atual = repo.estaAtualizada(snapshotInicial.revisao);
      verificacoes.push({ revisaoEsperada: snapshotInicial.revisao, atual });
      return { papeis: [regra.papel], regras: atual ? snapshotInicial.regras : [] };
    },
  });

  return {
    db,
    repo,
    regra,
    mesa,
    snapshots,
    verificacoes,
    executar: () => processarPropostaMuteExperimental({ pedido, catalogo, resposta, consentimento: true, ator: 'ator-fixture', acesso, mesa }),
  };
}

test('revisão alterada após leitura é detectada antes do despacho simulado', async t => {
  const c = preparar();
  t.after(() => c.db.close());
  const observar = c.mesa.observar.bind(c.mesa);
  let escritas = 0;
  const aplicarMute = c.mesa.aplicarMute.bind(c.mesa);
  c.mesa.observar = async destino => {
    const retrato = await observar(destino);
    assert.equal(c.repo.revogar(c.regra), true);
    return retrato;
  };
  c.mesa.aplicarMute = async pedido => {
    escritas++;
    return aplicarMute(pedido);
  };

  assert.equal(c.repo.revisaoAtual(), 1);
  assert.deepEqual(await c.executar(), { estado: 'negado' });
  assert.deepEqual(c.verificacoes, [
    { revisaoEsperada: 1, atual: true },
    { revisaoEsperada: 1, atual: false },
  ]);
  assert.equal(c.repo.revisaoAtual(), 2);
  assert.equal(escritas, 0);
  assert.equal(c.mesa.consultarParaTeste(alvo).mute, false);
});

test('revogação depois da verificação final caracteriza a corrida antes do efeito simulado', async t => {
  const c = preparar();
  t.after(() => c.db.close());
  const aplicarMute = c.mesa.aplicarMute.bind(c.mesa);
  let revisaoNoInicioDoEfeito;
  c.mesa.aplicarMute = async pedido => {
    assert.equal(c.repo.estaAtualizada(c.snapshots[0].revisao), true);
    assert.equal(c.repo.revogar(c.regra), true);
    revisaoNoInicioDoEfeito = c.repo.estaAtualizada(c.snapshots[0].revisao);
    return aplicarMute(pedido);
  };

  assert.deepEqual(await c.executar(), { estado: 'aplicado_simulado' });
  assert.deepEqual(c.verificacoes, [
    { revisaoEsperada: 1, atual: true },
    { revisaoEsperada: 1, atual: true },
  ]);
  assert.equal(revisaoNoInicioDoEfeito, false);
  assert.equal(c.repo.revisaoAtual(), 2);
  assert.equal(c.mesa.consultarParaTeste(alvo).mute, true);
});
