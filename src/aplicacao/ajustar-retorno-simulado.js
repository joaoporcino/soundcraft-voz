import { validarConfigPiloto } from "../integracoes/configuracao-piloto.js";
import { criarFaderSimulado } from "../integracoes/fader-simulada.js";
import { resolverEscopoEnvioSoundcraft } from "../integracoes/adapters/soundcraft-ui-escopo-envio.js";
import { executarFaderEnvioSimulado } from "./fader-envio-simulado.js";

const GERACAO = "simulada";
const UNIDADE = "normalizada";
const JANELA_FREQUENCIA_MS = 60_000;

function nivelValido(valor) {
  return Number.isSafeInteger(valor) && valor >= 0 && valor <= 100;
}

function alvoEnvio(fonte, aux) {
  return { mesa: GERACAO, canal: `canal-${fonte}`, saida: `aux-${aux}` };
}

function envioInicial(fonte, aux, nivel) {
  return {
    alvo: alvoEnvio(fonte, aux),
    nivel: { valor: nivel, unidade: UNIDADE },
    capacidade: { suportado: true, unidade: UNIDADE, minimo: 0, maximo: 100 },
  };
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
  config, pessoa, fonte, nivel, nivelSimulado, topologia, mesa: mesaFornecida, sinal, revisaoEsperada,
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

  const alvo = alvoEnvio(fonte, aux);
  const mesa = mesaFornecida === undefined
    ? criarFaderSimulado([envioInicial(fonte, aux, nivelSimulado)]) : mesaFornecida;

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

export function criarSessaoRetornoSimulado({ config, nivelSimulado, agora = () => performance.now() } = {}) {
  if (!validarConfigPiloto(config) || !nivelValido(nivelSimulado)) return null;
  const configuracao = structuredClone(config);
  const participantes = new Map(configuracao.pessoas.map(({ id }) => [id, { instantes: [], ultimo: null }]));
  const mesa = criarFaderSimulado(configuracao.pessoas.flatMap(({ aux_retorno }) =>
    configuracao.fontes.map(({ canal }) => envioInicial(canal, aux_retorno, nivelSimulado))));
  let fila = Promise.resolve();

  async function executar(pedido, sinal) {
    if (sinal?.aborted) return { estado: "cancelado" };
    const participante = participantes.get(pedido?.pessoa);
    const desfazer = pedido?.acao === "desfazer";
    const ajustar = pedido?.acao === "ajustar";
    if (!participante || !(desfazer || ajustar)
      || Object.keys(pedido).length !== (desfazer ? 2 : 4)
      || (ajustar && (!Number.isSafeInteger(pedido.fonte) || !nivelValido(pedido.nivel)))) {
      return { estado: "comando_invalido" };
    }
    const { ultimo } = participante;
    if (desfazer && !ultimo) return { estado: "sem_ajuste_para_desfazer" };

    const instante = agora();
    participante.instantes = participante.instantes.filter((anterior) => instante - anterior < JANELA_FREQUENCIA_MS);
    if (participante.instantes.length >= configuracao.travas.comandos_por_minuto) {
      return { estado: "frequencia_excedida" };
    }

    const resultado = await ajustarRetornoSimulado({
      config: configuracao, mesa, sinal, nivelSimulado, pessoa: pedido.pessoa,
      fonte: desfazer ? ultimo.fonte : pedido.fonte,
      nivel: desfazer ? ultimo.nivel : pedido.nivel,
      revisaoEsperada: desfazer ? ultimo.revisao : undefined,
    });
    if (resultado.estado === "aplicado_simulado") {
      const { canal, aux } = resultado.destino;
      participante.instantes.push(agora());
      participante.ultimo = desfazer ? null : {
        fonte: canal,
        nivel: resultado.anterior,
        revisao: mesa.consultarParaTeste(alvoEnvio(canal, aux)).revisao,
      };
    }
    return resultado;
  }

  return Object.freeze({
    executar(comando, sinal) {
      const pedido = comando && { ...comando };
      const resultado = fila.then(() => executar(pedido, sinal));
      fila = resultado.catch(() => {});
      return resultado;
    },
  });
}
