import { validarConfigPiloto } from "../integracoes/configuracao-piloto.js";
import { criarFaderSimulado } from "../integracoes/fader-simulada.js";
import { resolverEscopoEnvioSoundcraft } from "../integracoes/adapters/soundcraft-ui-escopo-envio.js";
import { executarFaderEnvioSimulado } from "./fader-envio-simulado.js";

const GERACAO = "simulada";
const UNIDADE = "normalizada";

function nivelValido(valor) {
  return Number.isSafeInteger(valor) && valor >= 0 && valor <= 100;
}

function escopoUnico(fonte, aux, topologia = {
  canais: [{ indice: fonte, geracao: GERACAO, stereoIndex: -1 }],
  auxs: [{ indice: aux, geracao: GERACAO, stereoIndex: -1, matrix: 0 }],
}) {
  const escopo = resolverEscopoEnvioSoundcraft({
    geracaoAtiva: GERACAO,
    numeroCanal: fonte,
    numeroAux: aux,
    limites: { maxCanal: 24, maxAux: 10 },
    observacoes: topologia,
  });
  const par = escopo?.pares[0];
  return escopo?.pares.length === 1 && par.canal === fonte && par.aux === aux;
}

export async function ajustarRetornoSimulado({
  config, pessoa, fonte, nivel, nivelSimulado, topologia, mesa: mesaFornecida, sinal,
} = {}) {
  if (!validarConfigPiloto(config)) return { estado: "configuracao_invalida" };
  const participante = config.pessoas.find((item) => item.id === pessoa);
  const fonteConfigurada = config.fontes.some((item) => item.canal === fonte);
  if (!participante || !fonteConfigurada || !nivelValido(nivel) || !nivelValido(nivelSimulado)) {
    return { estado: "alvo_ou_nivel_invalido" };
  }

  const { aux_retorno: aux } = participante;
  const { teto, passo_maximo: passoMaximo } = config.travas;
  if (!escopoUnico(fonte, aux, topologia)) return { estado: "escopo_negado" };

  const alvo = { mesa: GERACAO, canal: `canal-${fonte}`, saida: `aux-${aux}` };
  const mesa = mesaFornecida === undefined ? criarFaderSimulado([{
    alvo,
    nivel: { valor: nivelSimulado, unidade: UNIDADE },
    capacidade: { suportado: true, unidade: UNIDADE, minimo: 0, maximo: 100 },
  }]) : mesaFornecida;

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
  if (nivel > teto) return { estado: "teto_excedido" };
  if (Math.abs(nivel - anterior) > passoMaximo) return { estado: "passo_excedido" };

  const mesaProtegida = {
    async observar(destino) {
      const atual = await mesa.observar(destino);
      if (atual?.revisao !== revisao) return null;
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
  if (resultado.estado !== "aplicado_simulado") return resultado;
  return { estado: resultado.estado, destino: { pessoa, canal: fonte, aux }, anterior, posterior: nivel };
}
