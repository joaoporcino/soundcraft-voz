import test from 'node:test';
import assert from 'node:assert/strict';
import { criarAcessoPorContexto } from '../../src/aplicacao/operacoes/acesso-concessoes.js';
import { executarMuteEnvio } from '../../src/aplicacao/operacoes/executar-mute-envio.js';

const contextoConfiavel = Object.freeze({ origem: 'fixture-interno' });
const alvo = Object.freeze({ mesa: 'mesa-fixture', canal: 'canal-fixture', saida: 'saida-fixture' });
const permissaoFixture = 'fixture:mute:executar';

function criarCenario({ semIdentidade = false, revogarNaSegundaConsulta = false } = {}) {
  let consultasPolitica = 0;
  let leituras = 0;
  let escritas = 0;
  const atoresCarregados = [];
  const acesso = criarAcessoPorContexto(contextoConfiavel, {
    resolverIdentidade: async contexto => {
      if (contexto !== contextoConfiavel || semIdentidade) return null;
      return { ator: 'ator-resolvido-no-contexto', contexto: 'evento-fixture' };
    },
    mapearPermissao: async operacao => operacao === 'mute_envio' ? permissaoFixture : null,
    carregarPolitica: async ({ ator, contexto }) => {
      consultasPolitica++;
      atoresCarregados.push({ ator, contexto });
      if (ator !== 'ator-resolvido-no-contexto' || contexto !== 'evento-fixture') return null;
      const revogado = revogarNaSegundaConsulta && consultasPolitica >= 2;
      return {
        papeis: ['papel-fixture'],
        regras: revogado ? [] : [{
          papel: 'papel-fixture',
          permissao: permissaoFixture,
          contexto: 'evento-fixture',
          escopo: { mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida },
        }],
      };
    },
  });
  const mesa = {
    observar: async destino => {
      leituras++;
      assert.deepEqual(destino, alvo);
      return { suportado: true, revisao: 'revisao-fixture' };
    },
    aplicarMute: async pedido => {
      escritas++;
      assert.deepEqual(pedido.alvo, alvo);
      assert.equal(pedido.revisao, 'revisao-fixture');
      return 'aplicado_simulado';
    },
  };
  return {
    acesso,
    mesa,
    atoresCarregados,
    contagem: () => ({ consultasPolitica, leituras, escritas }),
  };
}

test('executor usa identidade e contexto resolvidos, ignorando ator informado na solicitação', async () => {
  const c = criarCenario();
  assert.deepEqual(await executarMuteEnvio({ ator: 'admin-forjado', alvo, mute: true, acesso: c.acesso, mesa: c.mesa }), {
    estado: 'aplicado_simulado',
  });
  assert.equal(c.atoresCarregados.every(item => item.ator === 'ator-resolvido-no-contexto'), true);
  assert.deepEqual(c.contagem(), { consultasPolitica: 2, leituras: 1, escritas: 1 });
});

test('identidade ausente nega e não consulta política nem mesa', async () => {
  const c = criarCenario({ semIdentidade: true });
  assert.deepEqual(await executarMuteEnvio({ ator: 'ator-qualquer', alvo, mute: true, acesso: c.acesso, mesa: c.mesa }), {
    estado: 'negado',
  });
  assert.deepEqual(c.contagem(), { consultasPolitica: 0, leituras: 0, escritas: 0 });
});

test('mapeamento desconhecido nega antes de resolver identidade ou ler a mesa', async () => {
  const c = criarCenario();
  assert.equal(await c.acesso.permite({ operacao: 'operacao_desconhecida', alvo }), false);
  assert.deepEqual(c.contagem(), { consultasPolitica: 0, leituras: 0, escritas: 0 });
});

test('revogação observada na segunda consulta impede escrita', async () => {
  const c = criarCenario({ revogarNaSegundaConsulta: true });
  assert.deepEqual(await executarMuteEnvio({ ator: 'ator-resolvido-no-contexto', alvo, mute: true, acesso: c.acesso, mesa: c.mesa }), {
    estado: 'negado',
  });
  assert.deepEqual(c.contagem(), { consultasPolitica: 2, leituras: 1, escritas: 0 });
});

test('parâmetro inválido é recusado pelo executor antes de consultar identidade ou política', async () => {
  const c = criarCenario();
  assert.deepEqual(await executarMuteEnvio({ ator: 'ator-qualquer', alvo: { ...alvo, saida: '' }, mute: true, acesso: c.acesso, mesa: c.mesa }), {
    estado: 'invalido',
  });
  assert.deepEqual(c.contagem(), { consultasPolitica: 0, leituras: 0, escritas: 0 });
});

test('falha ao carregar política nega sem efeito', async () => {
  const c = criarCenario();
  c.acesso = criarAcessoPorContexto(contextoConfiavel, {
    resolverIdentidade: async () => ({ ator: 'ator-resolvido-no-contexto', contexto: 'evento-fixture' }),
    mapearPermissao: async () => permissaoFixture,
    carregarPolitica: async () => { throw new Error('fonte indisponível'); },
  });
  assert.equal(await c.acesso.permite({ operacao: 'mute_envio', alvo }), false);
  assert.deepEqual(c.contagem(), { consultasPolitica: 0, leituras: 0, escritas: 0 });
});
