import { executarMuteEnvio } from './executar-mute-envio.js';
import { executarFaderEnvioSimulado } from './casos-de-uso/mesa/fader-envio-simulado.js';
import { definirMuteContribuicoes } from './casos-de-uso/mesa/definir-mute-contribuicao.js';

/** Saída fixa que representa o fader e o mute principais de um canal no modelo de envio. Decisão provisória. */
export const SAIDA_CANAL = 'principal';
export const MUTE_CONTRIBUICOES = 'mute_contribuicoes_mesa';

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

async function executarDestino({ operacao, ator, alvo, tipo, envio, mute, nivel, sinal, acesso, mesa }) {
  const acessoDaOperacao = {
    permite: ({ ator: quem, alvo: destino }) => acesso.permite({
      ator: quem,
      operacao,
      alvo: envio ? destino : { mesa: destino.mesa, canal: destino.canal },
    }),
  };
  let recusaEscopo = null;
  const mesaComEscopo = {
    async observar(destino) {
      const retrato = await mesa.observar(destino);
      const motivo = motivoEscopo(retrato?.topologia, envio);
      if (motivo) {
        recusaEscopo = motivo;
        return { suportado: false };
      }
      return retrato;
    },
    aplicarMute: (pedido) => mesa.aplicarMute(pedido),
    aplicarNivel: (pedido) => mesa.aplicarNivel(pedido),
  };
  const dependencias = { ator, alvo, sinal, acesso: acessoDaOperacao, mesa: mesaComEscopo };
  const resultado = tipo === 'mute' ? await executarMuteEnvio({ ...dependencias, mute })
    : await executarFaderEnvioSimulado({ ...dependencias, nivel });
  return recusaEscopo && resultado.estado === 'indisponivel' ? { estado: 'escopo_negado', motivo: recusaEscopo } : resultado;
}

export async function executarOperacaoMesa({ operacao, ator, parametros, sinal, acesso, mesa } = {}) {
  if (parametros === null || typeof parametros !== 'object' || Array.isArray(parametros)) return { estado: 'invalido' };
  const dependencias = { ator, sinal, acesso, mesa };
  function executarMuteDestino(alvo, mute) {
    const envio = alvo.saida !== SAIDA_CANAL;
    return executarDestino({
      ...dependencias, alvo, mute, envio, tipo: 'mute', operacao: envio ? 'mute_envio_mesa' : 'mute_canal_mesa',
    });
  }
  if (operacao === MUTE_CONTRIBUICOES) {
    const campos = ['mesa', 'canal', 'saidas', 'mute'];
    if (Object.keys(parametros).length !== campos.length || !campos.every((campo) => Object.hasOwn(parametros, campo))) {
      return { estado: 'invalido', resultados: [] };
    }
    return definirMuteContribuicoes(parametros, executarMuteDestino);
  }

  const definicao = Object.hasOwn(OPERACOES_MESA, operacao) ? OPERACOES_MESA[operacao] : undefined;
  if (!definicao || !texto(parametros.mesa) || !texto(parametros.canal) || (definicao.envio && !texto(parametros.saida))) {
    return { estado: 'invalido' };
  }
  // A master só passa pela concessão de canal: as operações de envio a recusam antes de ler a mesa.
  if (definicao.envio && parametros.saida === SAIDA_CANAL) return { estado: 'negado', motivo: 'master_fora_do_envio' };
  const alvo = { mesa: parametros.mesa, canal: parametros.canal, saida: definicao.envio ? parametros.saida : SAIDA_CANAL };
  if (definicao.tipo === 'mute') return executarMuteDestino(alvo, parametros.mute);
  return executarDestino({
    ...dependencias, ...definicao, operacao, alvo, nivel: { valor: parametros.nivel, unidade: parametros.unidade },
  });
}
