import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMesaSimulada } from '../../src/integracoes/mesa-simulada.js';
import { executarMuteEnvio } from '../../src/aplicacao/operacoes/executar-mute-envio.js';
import { avaliarConcessao } from '../../src/dominio/acesso/avaliar-concessao.js';

const alvo = { mesa: 'mesa', canal: 'canal', saida: 'aux' };
const criar = () => criarMesaSimulada([{ alvo, mute: false, suportado: true }]);

test('integra mute autorizado com estado próprio da mesa simulada', async () => {
  const mesa = criar();
  const acesso = { permite: async () => true };
  const resultado = await executarMuteEnvio({ ator: 'pessoa', alvo, mute: true, acesso, mesa });
  assert.equal(resultado.estado, 'aplicado_simulado');
  assert.equal(mesa.consultarParaTeste(alvo).mute, true);
  assert.equal(mesa.consultarParaTeste({ ...alvo }).revisao, '2');
});

test('recusa envio ausente ou duplicado e não compartilha o estado retornado', async () => {
  assert.throws(() => criarMesaSimulada([{ alvo, mute: true, suportado: true }, { alvo, mute: false, suportado: true }]));
  const mesa = criar();
  await assert.rejects(mesa.observar({ ...alvo, canal: 'outro' }));
  const estado = mesa.consultarParaTeste(alvo);
  estado.mute = true;
  assert.equal(mesa.consultarParaTeste(alvo).mute, false);
});

test('revisão divergente e capacidade indisponível não alteram mute', async () => {
  const mesa = criar();
  assert.equal(await mesa.aplicarMute({ alvo, mute: true, revisao: 'anterior' }), 'conflito');
  assert.equal(mesa.consultarParaTeste(alvo).mute, false);
  const indisponivel = criarMesaSimulada([{ alvo, mute: false, suportado: false }]);
  await assert.rejects(indisponivel.aplicarMute({ alvo, mute: true, revisao: '1' }));
  assert.equal(indisponivel.consultarParaTeste(alvo).mute, false);
});

test('recusa mute inválido e preserva estados de outros envios', async () => {
  const outro = { ...alvo, saida: 'outra' };
  const mesa = criarMesaSimulada([{ alvo, mute: false, suportado: true }, { alvo: outro, mute: false, suportado: true }]);
  await assert.rejects(mesa.aplicarMute({ alvo, mute: 'true', revisao: '1' }));
  await mesa.aplicarMute({ alvo, mute: true, revisao: '1' });
  assert.equal(mesa.consultarParaTeste(outro).mute, false);
});

test('avaliador de concessões restringe fluxo simulado por ator e alvo', async () => {
  const mesa = criar();
  const regras = [{ papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: { ...alvo } }];
  const acesso = { permite: async ({ ator, operacao, alvo: destino }) => avaliarConcessao({
    papeis: ator === 'ana' ? ['musico'] : [], regras, permissao: operacao, contexto: 'evento', alvo: destino,
  }) };
  const pedido = { alvo, mute: true, acesso, mesa };
  assert.equal((await executarMuteEnvio({ ...pedido, ator: 'outra' })).estado, 'negado');
  assert.equal(mesa.consultarParaTeste(alvo).mute, false);
  assert.equal((await executarMuteEnvio({ ...pedido, ator: 'ana' })).estado, 'aplicado_simulado');
  assert.equal(mesa.consultarParaTeste(alvo).mute, true);
});
