import {
  motivoForaDoLimite, motivoPedidoInvalido, valorRestauravel,
} from '../../../dominio/mesa/processamento-canal.js';
import { executarAjusteConfirmado, textoNaoVazio } from './apoio/ajuste-confirmado.js';

/**
 * Valores que desfazem o ajuste. Só existem quando todo campo pedido tinha o mesmo valor nos lados
 * afetados e esse valor pode ser pedido de volta.
 */
function valoresAnteriores(retrato, processamento, campos) {
  const anteriores = {};
  for (const campo of campos) {
    const lidos = retrato.canais.map((canal) => retrato.processamentos[canal][processamento][campo]);
    const valor = valorRestauravel(lidos[0], retrato.limites[processamento][campo]);
    if (valor === undefined || lidos.some((lido) => lido !== lidos[0])) return undefined;
    anteriores[campo] = valor;
  }
  return anteriores;
}

/**
 * Ajusta campos de um processamento de um canal de entrada: lê, confere o limite do adapter, autoriza
 * todos os canais que a escrita alcança e só então aplica pela porta, que confirma pela leitura.
 */
export async function ajustarProcessamento(
  { alvo, processamento, valores, revisaoEsperada, sinal } = {},
  { permite, mesa },
) {
  if (![alvo?.mesa, alvo?.canal].every(textoNaoVazio)) return { estado: 'invalido' };
  const malformado = motivoPedidoInvalido(processamento, valores);
  if (malformado) return { estado: 'invalido', motivo: malformado };
  const destino = { mesa: alvo.mesa, canal: alvo.canal };
  const pedido = { ...valores };
  const campos = Object.keys(pedido);
  const recusar = (resultado) => ({ resultado });

  function planejar(retrato) {
    if (!['sem_vinculo', 'vinculado'].includes(retrato.vinculo) || !retrato.canais?.includes(destino.canal)) {
      return recusar({ estado: 'escopo_negado', motivo: 'vinculo_desconhecido' });
    }
    for (const campo of campos) {
      const limite = retrato.limites?.[processamento]?.[campo];
      if (!limite) return recusar({ estado: 'invalido', motivo: 'campo_sem_mapeamento', campo });
      const motivo = motivoForaDoLimite(pedido[campo], limite);
      if (motivo) return recusar({ estado: 'invalido', motivo, campo });
    }
    for (const canal of retrato.canais) {
      for (const campo of campos) {
        if (retrato.processamentos?.[canal]?.[processamento]?.[campo] === undefined) {
          return recusar({ estado: 'indisponivel', motivo: 'valor_atual_desconhecido' });
        }
      }
    }
    const revisao = retrato.revisoes?.[processamento];
    return {
      alvos: retrato.canais.map((canal) => ({ mesa: destino.mesa, canal })),
      revisao,
      pedido: { alvo: { ...destino }, canais: [...retrato.canais], processamento, valores: { ...pedido }, revisao },
      anteriores: valoresAnteriores(retrato, processamento, campos),
      extras: retrato.canais.length > 1 ? { canais: [...retrato.canais] } : {},
    };
  }

  return executarAjusteConfirmado({
    alvoInicial: destino, observar: () => mesa.observar({ ...destino }), planejar,
    aplicar: (efeito) => mesa.aplicar(efeito), permite, sinal, revisaoEsperada,
  });
}
