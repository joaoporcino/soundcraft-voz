import { definirMuteContribuicao } from './casos-de-uso/mesa/definir-mute-contribuicao.js';

// Executor do mute de um destino. A porta entregue ao caso de uso protege leitura e escrita.
export async function executarMuteEnvio({ ator, alvo, mute, sinal, acesso, mesa }) {
  if (typeof ator !== 'string' || !ator.trim()) return { estado: 'invalido' };
  const cancelado = () => {
    try { return sinal?.aborted === true; } catch { return true; }
  };
  async function recusa(destino) {
    if (cancelado()) return 'cancelado';
    try {
      if (await acesso.permite({ ator, operacao: 'mute_envio', alvo: { ...destino } }) !== true) return 'negado';
    } catch {
      return 'negado';
    }
    return cancelado() ? 'cancelado' : null;
  }

  return definirMuteContribuicao({ alvo, mute, mesa: {
    async observar(destino) {
      const estado = await recusa(destino);
      return estado ? { estado } : mesa.observar(destino);
    },
    async aplicarMute(pedido) {
      return await recusa(pedido.alvo) ?? mesa.aplicarMute(pedido);
    },
  } });
}
