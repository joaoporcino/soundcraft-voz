import {
  bibliotecaControleCompativel, paresConfiguradosPiloto, validarConfigPiloto,
} from "../integracoes/configuracao-piloto.js";
import { criarControleRetornoSoundcraft } from "../integracoes/adapters/soundcraft-ui-controle-retorno.js";
import { criarSessaoRetorno } from "./sessao-retorno.js";

export function criarSessaoRetornoSoundcraft({ config, prazoMs, autorizarAjuste }) {
  if (!validarConfigPiloto(config) || !bibliotecaControleCompativel(config)
    || !Number.isSafeInteger(prazoMs) || prazoMs < 250 || prazoMs > 60_000) return null;
  const pares = paresConfiguradosPiloto(config).flatMap((pessoa) => pessoa.pares);
  const mesa = criarControleRetornoSoundcraft({ endereco: config.mesa.endereco, pares, prazoMs });
  const sessao = criarSessaoRetorno({ config, mesa, autorizarAjuste });
  return Object.freeze({
    executar: sessao.executar, iniciar: mesa.iniciar,
    aguardarObservacao: mesa.aguardarObservacao, encerrar: mesa.encerrar,
  });
}

export async function executarAjusteSupervisionado({ sessao, alvo, nivel, sinal, aoPossuirTransporte, despacharAjuste }) {
  const { estado, resultados, encerramento } = await executarAjustesSupervisionados({
    sessao, ajustes: [{ alvo, nivel }], sinal, aoPossuirTransporte, despacharAjuste,
  });
  return { ...(resultados[0] ?? { estado }), encerramento };
}

export async function executarAjustesSupervisionados({
  sessao, ajustes, sinal, aoPossuirTransporte, despacharAjuste = (ajuste, aplicar) => aplicar(ajuste),
}) {
  const resultados = [];
  let estado = "sem_alteracao";
  let encerramento;
  let geracao;
  async function aplicar({ alvo, nivel }) {
    const leitura = await sessao.aguardarObservacao({ canal: alvo.canal, aux: alvo.aux, sinal });
    if (sinal?.aborted) return { estado: "cancelado" };
    if (!leitura) return { estado: "observacao_indisponivel" };
    if (geracao !== undefined && leitura.geracao !== geracao) return { estado: "conexao_indisponivel" };
    geracao = leitura.geracao;
    return sessao.executar({ acao: "ajustar", pessoa: alvo.pessoa, fonte: alvo.canal, nivel }, sinal);
  }
  aoPossuirTransporte?.();
  try {
    if (!sessao.iniciar()) estado = "conexao_indisponivel";
    else {
      for (const ajuste of ajustes) {
        const resultado = await despacharAjuste(ajuste, aplicar);
        resultados.push(resultado);
        if (resultado.estado === "sem_alteracao") continue;
        estado = resultado.estado;
        if (estado !== "observado") break;
      }
    }
  } finally {
    encerramento = await sessao.encerrar();
  }
  return { estado, resultados, encerramento };
}
