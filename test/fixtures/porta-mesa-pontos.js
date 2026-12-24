import { criarComposicaoMesaOperacoes } from '../../src/composicao/mesa-operacoes.js';

/**
 * A porta real das operações de nível e mute sobre a mesa simulada de `porta`, com o registro das
 * chamadas. Os alvos do teste podem usar qualquer identificador de mesa: a conexão é sempre a do simulador.
 */
export function criarPortaMesaPontos({ porta, chamadas }) {
  const mesa = criarComposicaoMesaOperacoes({
    consultarConexao: () => ({ endereco: `127.0.0.1:${porta}` }), prazoObservacaoMs: 2000, prazoConfirmacaoMs: 2000,
  });
  return {
    observar(alvo) { chamadas.push(['observar', alvo]); return mesa.observar(alvo); },
    aplicarNivel(pedido) { chamadas.push(['aplicarNivel', pedido.alvo, pedido.nivel]); return mesa.aplicarNivel(pedido); },
    aplicarMute(pedido) { chamadas.push(['aplicarMute', pedido.alvo, pedido.mute]); return mesa.aplicarMute(pedido); },
    encerrar: () => mesa.encerrar(),
  };
}
