import {
  aplicarMuteContribuicao, normalizarMuteContribuicao, prepararMuteContribuicao,
} from '../casos-de-uso/mesa/index.js';
import { atorDeAcessoValido } from '../casos-de-uso/acesso/index.js';

// O executor autoriza a leitura e revalida a intenção preparada antes da escrita.
export async function executarMuteEnvio({ ator, alvo, mute, sinal, acesso, mesa }) {
  if (!atorDeAcessoValido(ator)) return { estado: 'invalido' };
  const pedido = normalizarMuteContribuicao(alvo, mute);
  if (!pedido) return { estado: 'invalido' };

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

  const recusaLeitura = await recusa(pedido.alvo);
  if (recusaLeitura) return { estado: recusaLeitura };
  const preparo = await prepararMuteContribuicao(pedido, (destino) => mesa.observar(destino));
  if (preparo.estado !== 'preparado') return preparo;
  const recusaEscrita = await recusa(preparo.pedido.alvo);
  if (recusaEscrita) return { estado: recusaEscrita };
  return aplicarMuteContribuicao(preparo.pedido, (efeito) => mesa.aplicarMute(efeito));
}
