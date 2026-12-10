import { criarLeitorSessaoRetornoTexto, podeAjustarFonte } from "./acesso-retorno-texto.js";
import { criarSessaoRetornoSoundcraft } from "./composicao-controle-retorno.js";
import { executarAjusteSupervisionado } from "./casos-de-uso/mesa/executar-ajustes-supervisionados.js";
import { nivelPilotoValido } from "./casos-de-uso/mesa/sessao-retorno.js";

export function criarSessaoAutorizadaNivelEnvio({ base, lerSessao, prazoMs }) {
  return criarSessaoRetornoSoundcraft({
    config: base.config, prazoMs,
    async autorizarAjuste(destino) {
      const atual = await lerSessao();
      return atual.revisao === base.revisao && destino.pessoa === atual.pessoa && destino.aux === atual.aux
        && await podeAjustarFonte(atual, destino.canal);
    },
  });
}

export async function executarNivelEnvio(parametros, { aplicarEmSessao, ambiente, sinalAbortar, solicitarSaidaAposPublicar }) {
  const { fonte, nivel } = parametros;
  if (Object.keys(parametros).length !== 2 || !Number.isInteger(fonte) || fonte < 1 || fonte > 24 || !nivelPilotoValido(nivel)) {
    return { estado: "comando_invalido" };
  }
  if (aplicarEmSessao) return aplicarEmSessao({ fonte, nivel });
  if (sinalAbortar?.aborted) return { estado: "cancelado" };

  const lerSessao = criarLeitorSessaoRetornoTexto(ambiente.SOUNDCRAFT_SESSAO_RETORNO);
  const base = await lerSessao();
  if (base.estado) return { estado: base.estado };
  if (!base.config.fontes.some(({ canal }) => canal === fonte) || !await podeAjustarFonte(base, fonte)) {
    return { estado: "acesso_negado" };
  }
  const sessao = criarSessaoAutorizadaNivelEnvio({ base, lerSessao, prazoMs: 3000 });
  return executarAjusteSupervisionado({
    sessao, alvo: { pessoa: base.pessoa, canal: fonte, aux: base.aux }, nivel,
    sinal: sinalAbortar, aoPossuirTransporte: solicitarSaidaAposPublicar,
  });
}
