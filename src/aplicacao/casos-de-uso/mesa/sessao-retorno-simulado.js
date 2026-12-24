/**
 * Sessão de controle do retorno sobre a mesa simulada em memória: recusa configuração ou nível inválido,
 * semeia um envio por pessoa e fonte e liga a sessão ao ajuste simulado com a revisão observada.
 * Contrato: docs/especificacoes/aplicacao/casos/mesa/sessao-retorno-simulado.md.
 */
import { validarConfigPiloto } from "../../../dominio/instalacao/configuracao-piloto.js";
import { alvoEnvio, envioInicial, GERACAO } from "./ajustar-retorno-simulado.js";
import { criarSessaoRetorno, nivelPilotoValido } from "./sessao-retorno.js";

export function criarSessaoSobreMesaSimulada({ config, nivelSimulado, agora, autorizarAjuste, criarAcessoRestauracao } = {}, { prepararMesa, ajustar }) {
  if (!validarConfigPiloto(config) || !nivelPilotoValido(nivelSimulado)) return null;
  const configuracao = structuredClone(config);
  const mesa = prepararMesa(configuracao.pessoas.flatMap(({ aux_retorno }) =>
    configuracao.fontes.map(({ canal }) => envioInicial(canal, aux_retorno, nivelSimulado))));
  return criarSessaoRetorno({ config: configuracao, agora, autorizarAjuste, criarAcessoRestauracao, mesa: {
    geracaoAtual: () => GERACAO,
    observar({ canal, aux }) {
      const { nivel, revisao } = mesa.lerObservacao(alvoEnvio(canal, aux));
      return { estado: "observado", valor: nivel / 100, revisao };
    },
    async aplicar({ destino, valor, observado, sinal }) {
      const { pessoa, canal, aux } = destino;
      const resultado = await ajustar({
        config: configuracao, mesa, sinal, nivelSimulado, pessoa, fonte: canal,
        nivel: Math.round(valor * 100), revisaoEsperada: observado.revisao,
      });
      return resultado.estado === "aplicado_simulado"
        ? { estado: resultado.estado, revisao: mesa.lerObservacao(alvoEnvio(canal, aux)).revisao }
        : resultado;
    },
  } });
}
