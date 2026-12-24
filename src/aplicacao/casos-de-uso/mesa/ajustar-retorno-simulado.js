import { validarConfigPiloto } from "../../../dominio/instalacao/configuracao-piloto.js";
import { executarFaderEnvioSimulado } from "./fader-envio-simulado.js";
import { nivelPilotoValido as nivelValido } from "./sessao-retorno.js";

export const GERACAO = "simulada";
const UNIDADE = "normalizada";

export function alvoEnvio(fonte, aux) {
  return { mesa: GERACAO, canal: `canal-${fonte}`, saida: `aux-${aux}` };
}

export function envioInicial(fonte, aux, nivel) {
  return {
    alvo: alvoEnvio(fonte, aux),
    nivel: { valor: nivel, unidade: UNIDADE },
    capacidade: { suportado: true, unidade: UNIDADE, minimo: 0, maximo: 100 },
  };
}

export async function ajustarRetornoSimulado({
  config, pessoa, fonte, nivel, nivelSimulado, sinal, revisaoEsperada,
} = {}, { escopoUnico, prepararMesa }) {
  if (!validarConfigPiloto(config)) return { estado: "configuracao_invalida" };
  const participante = config.pessoas.find((item) => item.id === pessoa);
  const fonteConfigurada = config.fontes.some((item) => item.canal === fonte);
  if (!participante || !fonteConfigurada || !nivelValido(nivel) || !nivelValido(nivelSimulado)) {
    return { estado: "alvo_ou_nivel_invalido" };
  }

  const { aux_retorno: aux } = participante;
  const { teto, passo_maximo: passoMaximo } = config.travas;
  if (!escopoUnico(fonte, aux)) return { estado: "escopo_negado" };

  const alvo = alvoEnvio(fonte, aux);
  const mesa = prepararMesa(fonte, aux, nivelSimulado);

  let observacao;
  try {
    observacao = await mesa.consultarParaTeste(alvo);
  } catch {
    return { estado: "observacao_indisponivel" };
  }
  const anterior = observacao?.nivel?.valor;
  const revisao = observacao?.revisao;
  if (!nivelValido(anterior) || observacao.nivel.unidade !== UNIDADE
    || typeof revisao !== "string" || revisao.trim() === "") return { estado: "observacao_indisponivel" };
  if (revisaoEsperada !== undefined && revisao !== revisaoEsperada) return { estado: "conflito" };
  if (nivel > teto) return { estado: "teto_excedido" };
  if (Math.abs(nivel - anterior) > passoMaximo) return { estado: "passo_excedido" };

  let revisaoMudou = false;
  const mesaProtegida = {
    async observar(destino) {
      const atual = await mesa.observar(destino);
      if (atual?.revisao !== revisao) {
        revisaoMudou = typeof atual?.revisao === "string" && atual.revisao.trim() !== "";
        return null;
      }
      return atual;
    },
    aplicarNivel(pedido) {
      return mesa.aplicarNivel({ ...pedido, revisao });
    },
  };
  const acesso = {
    permite({ ator, operacao, alvo: destino }) {
      return ator === pessoa && operacao === "nivel_envio" && destino.mesa === alvo.mesa
        && destino.canal === alvo.canal && destino.saida === alvo.saida;
    },
  };
  const resultado = await executarFaderEnvioSimulado({
    ator: pessoa, alvo, nivel: { valor: nivel, unidade: UNIDADE }, acesso, mesa: mesaProtegida, sinal,
  });
  if (revisaoMudou) return { estado: "conflito" };
  if (resultado.estado !== "aplicado_simulado") return resultado;
  return { estado: resultado.estado, destino: { pessoa, canal: fonte, aux }, anterior, posterior: nivel };
}
