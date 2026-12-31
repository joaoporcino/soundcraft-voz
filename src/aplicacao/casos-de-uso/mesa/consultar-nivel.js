import { recusaDeAcesso, textoNaoVazio } from './apoio/ajuste-confirmado.js';

const PRINCIPAL = 'principal';

/**
 * Lê uma vez o nível e o mute de um canal num destino, revalidando o acesso antes de devolver. O par estéreo é
 * lido e sinalizado; o AUX em modo matriz é recusado, porque o envio não representa a mixagem.
 */
export async function consultarNivel({ alvo, sinal } = {}, { permite, mesa }) {
  if (![alvo?.mesa, alvo?.canal, alvo?.destino].every(textoNaoVazio)) return { estado: 'invalido' };
  const { canal, destino } = alvo;
  const pedido = { mesa: alvo.mesa, canal, destino };

  const antes = await recusaDeAcesso([pedido], { permite, sinal });
  if (antes) return { estado: antes };
  let retrato;
  try {
    retrato = await mesa.observar({ mesa: pedido.mesa, canal, saida: destino });
  } catch {
    return { estado: 'indisponivel', motivo: 'leitura_falhou' };
  }
  const depois = await recusaDeAcesso([pedido], { permite, sinal });
  if (depois) return { estado: depois };

  const { topologia, nivel, mute, unidade } = retrato ?? {};
  if (retrato?.suportado !== true || topologia?.estado !== 'resolvida' || !Number.isFinite(nivel) || typeof mute !== 'boolean') {
    return { estado: 'indisponivel', motivo: retrato?.motivo ?? 'topologia_indisponivel' };
  }
  if (destino !== PRINCIPAL && topologia.modo_matriz) return { estado: 'escopo_negado', motivo: 'aux_em_modo_matriz' };
  return { estado: 'consultado', canal, destino, nivel, unidade, mute, vinculo_estereo: topologia.vinculo_estereo === true };
}
