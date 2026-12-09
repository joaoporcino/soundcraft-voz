import { executarMuteEnvio } from './executar-mute-envio.js';
import { executarFaderEnvioSimulado } from './fader-envio-simulado.js';

/** Saída fixa que representa o fader e o mute principais de um canal no modelo de envio. Decisão provisória. */
export const SAIDA_CANAL = 'principal';

export const OPERACOES_MESA = Object.freeze({
  mute_envio_mesa: Object.freeze({ tipo: 'mute', envio: true }),
  nivel_envio_mesa: Object.freeze({ tipo: 'nivel', envio: true }),
  mute_canal_mesa: Object.freeze({ tipo: 'mute', envio: false }),
  nivel_canal_mesa: Object.freeze({ tipo: 'nivel', envio: false }),
});

/** O alvo só é aceito com a topologia observada e resolvida: sem vínculo estéreo e, em envio, fora do modo matriz. */
function motivoEscopo(topologia, envio) {
  if (!topologia || topologia.estado !== 'resolvida') return 'topologia_indisponivel';
  if (envio && topologia.modo_matriz) return 'aux_em_modo_matriz';
  if (topologia.vinculo_estereo) return 'vinculo_estereo';
  return null;
}

function texto(valor) {
  return typeof valor === 'string' && valor.trim() !== '';
}

/**
 * Executa mute ou nível absoluto de canal ou envio. A ACL é consultada com o ID da operação e,
 * para canal, com alvo {mesa, canal}. Autorização, revisão e recusa seguem os executores de envio
 * reaproveitados; `acesso` deve ser uma instância por operação (revalidação por revisão da ACL).
 */
export async function executarOperacaoMesa({ operacao, ator, parametros, sinal, acesso, mesa } = {}) {
  const definicao = Object.hasOwn(OPERACOES_MESA, operacao) ? OPERACOES_MESA[operacao] : undefined;
  if (!definicao || parametros === null || typeof parametros !== 'object' || Array.isArray(parametros)
    || !texto(parametros.mesa) || !texto(parametros.canal) || (definicao.envio && !texto(parametros.saida))) {
    return { estado: 'invalido' };
  }
  const alvo = { mesa: parametros.mesa, canal: parametros.canal, saida: definicao.envio ? parametros.saida : SAIDA_CANAL };
  const acessoDaOperacao = {
    permite: ({ ator: quem, alvo: destino }) => acesso.permite({
      ator: quem,
      operacao,
      alvo: definicao.envio ? destino : { mesa: destino.mesa, canal: destino.canal },
    }),
  };
  let recusaEscopo = null;
  const mesaComEscopo = {
    async observar(destino) {
      const retrato = await mesa.observar(destino);
      const motivo = motivoEscopo(retrato?.topologia, definicao.envio);
      if (motivo) {
        recusaEscopo = motivo;
        return { suportado: false };
      }
      return retrato;
    },
    aplicarMute: (pedido) => mesa.aplicarMute(pedido),
    aplicarNivel: (pedido) => mesa.aplicarNivel(pedido),
  };
  const resultado = definicao.tipo === 'mute'
    ? await executarMuteEnvio({ ator, alvo, mute: parametros.mute, sinal, acesso: acessoDaOperacao, mesa: mesaComEscopo })
    : await executarFaderEnvioSimulado({
      ator, alvo, nivel: { valor: parametros.nivel, unidade: parametros.unidade }, sinal, acesso: acessoDaOperacao, mesa: mesaComEscopo,
    });
  return recusaEscopo && resultado.estado === 'indisponivel' ? { estado: 'escopo_negado', motivo: recusaEscopo } : resultado;
}
