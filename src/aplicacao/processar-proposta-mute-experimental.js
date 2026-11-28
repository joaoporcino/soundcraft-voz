import { validarEnvelopeResposta } from '../harness/validar-envelope-resposta.js';
import { criarPlanoAcoes } from '../harness/criar-plano-acoes.js';
import { executarMuteEnvio } from './executar-mute-envio.js';

// Exclusivamente para composição de testes; não é interface de operação real.
export async function processarPropostaMuteExperimental({ pedido, catalogo, resposta, consentimento, ator, acesso, mesa, sinal }) {
  if (consentimento !== true) return { estado: 'sem_consentimento' };
  try {
    if (!validarEnvelopeResposta(pedido, catalogo, resposta).valido) return { estado: 'resposta_invalida' };
    if (resposta.tipo !== 'proposta') return { estado: 'nao_executavel' };
    const plano = criarPlanoAcoes(resposta.acoes);
    if (!plano.valido) return { estado: 'resposta_invalida' };
    if (plano.plano.acoes.length !== 1) return { estado: 'nao_executavel' };
    const acao = plano.plano.acoes[0];
    if (acao.operacao_id !== 'mute_envio') return { estado: 'nao_executavel' };
    const parametros = acao.parametros;
    const chaves = Object.keys(parametros).sort();
    if (chaves.join(',') !== 'canal,mesa,mute,saida' || typeof parametros.mute !== 'boolean') {
      return { estado: 'resposta_invalida' };
    }
    const alvo = { mesa: parametros.mesa, canal: parametros.canal, saida: parametros.saida };
    if (!Object.values(alvo).every((item) => typeof item === 'string' && item.trim())) return { estado: 'resposta_invalida' };
    return await executarMuteEnvio({ ator, alvo, mute: parametros.mute, acesso, mesa, sinal });
  } catch {
    return { estado: 'resposta_invalida' };
  }
}
