import { ALVOS_CONTROLE, CONSULTAS_CONTROLE, itensDaConsulta } from '../../../dominio/mesa/controle-mesa.js';
import { observarRetrato, recusaDeAcesso, textoNaoVazio } from './apoio/ajuste-confirmado.js';

/** Lê pela porta os controles de um alvo, revalidando o acesso antes de devolver. */
export async function consultarControles({ consulta, alvo, sinal } = {}, { permite, mesa }) {
  if (!Object.hasOwn(CONSULTAS_CONTROLE, consulta)) return { estado: 'invalido', motivo: 'consulta_desconhecida' };
  const chaves = ALVOS_CONTROLE[CONSULTAS_CONTROLE[consulta].alvo];
  if (!chaves.every((chave) => textoNaoVazio(alvo?.[chave]))) return { estado: 'invalido' };
  const destino = Object.fromEntries(chaves.map((chave) => [chave, alvo[chave]]));

  const antes = await recusaDeAcesso([destino], { permite, sinal });
  if (antes) return { estado: antes };
  const { retrato, resultado } = await observarRetrato(() => mesa.observarControles({
    itens: itensDaConsulta(consulta, destino),
  }));
  if (resultado) return resultado;
  const depois = await recusaDeAcesso([destino], { permite, sinal });
  if (depois) return { estado: depois };

  const controles = {};
  const limites = {};
  const indisponiveis = {};
  const contexto = {};
  for (const [nome, item] of Object.entries(retrato.itens)) {
    if (!item.campos) {
      indisponiveis[nome] = item.motivo;
      continue;
    }
    Object.assign(contexto, item.contexto);
    // O primeiro local de cada campo é o alvo pedido.
    controles[nome] = Object.fromEntries(Object.entries(item.campos)
      .filter(([, campo]) => campo.lidos[0] !== undefined).map(([campo, { lidos }]) => [campo, lidos[0]]));
    limites[nome] = Object.fromEntries(Object.entries(item.campos).map(([campo, { limite }]) => [campo, limite]));
  }
  return { estado: 'consultado', ...destino, ...contexto, controles, limites, indisponiveis };
}
