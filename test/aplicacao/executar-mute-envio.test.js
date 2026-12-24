import test from 'node:test';
import assert from 'node:assert/strict';
import { executarMuteEnvio } from '../../src/aplicacao/operacoes/executar-mute-envio.js';

const alvo = Object.freeze({ mesa: 'm1', canal: 'c1', saida: 'a1' });

function cenario() {
  let revisao = 1;
  let mute = false;
  let leituras = 0;
  let escritas = 0;
  let permissoes = true;
  const acesso = { permite: async ({ ator, operacao, alvo: destino }) =>
    permissoes && ator === 'ana' && operacao === 'mute_envio' && JSON.stringify(destino) === JSON.stringify(alvo) };
  const mesa = {
    observar: async (destino) => {
      leituras++;
      if (JSON.stringify(destino) !== JSON.stringify(alvo)) throw Error('alvo ausente');
      return { suportado: true, revisao: String(revisao) };
    },
    aplicarMute: async (pedido) => {
      escritas++;
      if (JSON.stringify(pedido.alvo) !== JSON.stringify(alvo) || pedido.revisao !== String(revisao)) return 'conflito';
      mute = pedido.mute;
      revisao++;
      return 'aplicado_simulado';
    },
  };
  return {
    acesso, mesa,
    pedido: () => ({ ator: 'ana', alvo, mute: true, acesso, mesa }),
    estado: () => ({ mute, leituras, escritas }),
    revogar: () => { permissoes = false; },
    alterarExternamente: () => { revisao++; },
  };
}

test('aplica mute apenas ao envio autorizado e testa desligar', async () => {
  const c = cenario();
  assert.deepEqual(await executarMuteEnvio(c.pedido()), { estado: 'aplicado_simulado' });
  assert.deepEqual(c.estado(), { mute: true, leituras: 1, escritas: 1 });
  assert.deepEqual(await executarMuteEnvio({ ...c.pedido(), mute: false }), { estado: 'aplicado_simulado' });
  assert.equal(c.estado().mute, false);
});

test('recusa dados inválidos e permissão ausente sem ler ou escrever', async () => {
  const c = cenario();
  for (const alteracao of [{ ator: '' }, { alvo: { ...alvo, saida: '' } }, { mute: 'true' }]) {
    assert.equal((await executarMuteEnvio({ ...c.pedido(), ...alteracao })).estado, 'invalido');
  }
  assert.equal((await executarMuteEnvio({ ...c.pedido(), ator: 'outra' })).estado, 'negado');
  c.acesso.permite = async () => { throw Error('falha'); };
  assert.equal((await executarMuteEnvio(c.pedido())).estado, 'negado');
  assert.deepEqual(c.estado(), { mute: false, leituras: 0, escritas: 0 });
});

test('revogação entre leitura e escrita impede alteração', async () => {
  const c = cenario();
  const observar = c.mesa.observar;
  c.mesa.observar = async (destino) => { const valor = await observar(destino); c.revogar(); return valor; };
  assert.equal((await executarMuteEnvio(c.pedido())).estado, 'negado');
  assert.equal(c.estado().escritas, 0);
});

test('porta de mesa não fornece decisões de acesso ou cancelamento', async () => {
  for (const estado of ['negado', 'cancelado']) {
    const leitura = cenario();
    leitura.mesa.observar = async () => ({ estado, suportado: true, revisao: '1' });
    assert.deepEqual(await executarMuteEnvio(leitura.pedido()), { estado: 'indisponivel' });
    assert.equal(leitura.estado().escritas, 0);

    const escrita = cenario();
    escrita.mesa.aplicarMute = async () => estado;
    assert.deepEqual(await executarMuteEnvio(escrita.pedido()), { estado: 'resultado_desconhecido' });
  }
});

test('executor autoriza antes da leitura e revalida antes de enviar somente a intenção à mesa', async () => {
  const c = cenario();
  const sequencia = [];
  const { permite } = c.acesso;
  const { observar, aplicarMute } = c.mesa;
  c.acesso.permite = async (pedido) => {
    sequencia.push('autorizar');
    return permite(pedido);
  };
  c.mesa.observar = async (destino) => {
    sequencia.push('observar');
    assert.deepEqual(destino, alvo);
    return observar(destino);
  };
  c.mesa.aplicarMute = async (pedido) => {
    sequencia.push('aplicar');
    assert.deepEqual(pedido, { alvo, mute: true, revisao: '1' });
    return aplicarMute(pedido);
  };
  assert.deepEqual(await executarMuteEnvio(c.pedido()), { estado: 'aplicado_simulado' });
  assert.deepEqual(sequencia, ['autorizar', 'observar', 'autorizar', 'aplicar']);
});

test('recusa ausência de capacidade, revisão ou leitura e alvo desconhecido', async () => {
  for (const resposta of [null, { suportado: false, revisao: '1' }, { suportado: true, revisao: '' }]) {
    const c = cenario();
    c.mesa.observar = async () => resposta;
    assert.equal((await executarMuteEnvio(c.pedido())).estado, 'indisponivel');
    assert.equal(c.estado().escritas, 0);
  }
  const c = cenario();
  c.mesa.observar = async () => { throw Error('desconectada'); };
  assert.equal((await executarMuteEnvio(c.pedido())).estado, 'indisponivel');
  assert.equal(c.estado().escritas, 0);
});

test('mudança concorrente da revisão gera conflito sem sobrescrever', async () => {
  const c = cenario();
  const aplicar = c.mesa.aplicarMute;
  c.mesa.aplicarMute = async (pedido) => { c.alterarExternamente(); return aplicar(pedido); };
  assert.equal((await executarMuteEnvio(c.pedido())).estado, 'conflito');
  assert.equal(c.estado().mute, false);
});

test('cancelamento antes ou após leitura impede escrita', async () => {
  const c = cenario();
  const controle = new AbortController();
  controle.abort();
  assert.equal((await executarMuteEnvio({ ...c.pedido(), sinal: controle.signal })).estado, 'cancelado');
  assert.deepEqual(c.estado(), { mute: false, leituras: 0, escritas: 0 });
  const c2 = cenario();
  const outro = new AbortController();
  const observar = c2.mesa.observar;
  c2.mesa.observar = async (destino) => { const valor = await observar(destino); outro.abort(); return valor; };
  assert.equal((await executarMuteEnvio({ ...c2.pedido(), sinal: outro.signal })).estado, 'cancelado');
  assert.equal(c2.estado().escritas, 0);
});

test('falha após tentativa de escrita não afirma que houve ou não efeito', async () => {
  const c = cenario();
  const aplicar = c.mesa.aplicarMute;
  c.mesa.aplicarMute = async (pedido) => { await aplicar(pedido); throw Error('resposta perdida'); };
  assert.equal((await executarMuteEnvio(c.pedido())).estado, 'resultado_desconhecido');
  assert.equal(c.estado().mute, true);
});

test('duas solicitações com a mesma revisão não sobrescrevem uma à outra', async () => {
  const c = cenario();
  const resultados = await Promise.all([executarMuteEnvio(c.pedido()), executarMuteEnvio(c.pedido())]);
  assert.deepEqual(resultados.map((r) => r.estado).sort(), ['aplicado_simulado', 'conflito']);
  assert.equal(c.estado().mute, true);
});

test('sinal ou retrato com acesso que falha interrompe sem efeito', async () => {
  const c = cenario();
  const sinal = { get aborted() { throw Error('indisponível'); } };
  assert.equal((await executarMuteEnvio({ ...c.pedido(), sinal })).estado, 'cancelado');
  assert.equal(c.estado().escritas, 0);
  c.mesa.observar = async () => ({ get suportado() { throw Error('indisponível'); } });
  assert.equal((await executarMuteEnvio(c.pedido())).estado, 'indisponivel');
  assert.equal(c.estado().escritas, 0);
});
