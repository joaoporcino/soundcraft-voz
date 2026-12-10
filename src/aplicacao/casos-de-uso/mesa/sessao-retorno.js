import { validarConfigPiloto } from "../../../dominio/instalacao/configuracao-piloto.js";

const JANELA_FREQUENCIA_MS = 60_000;

export function nivelPilotoValido(valor) {
  return Number.isSafeInteger(valor) && valor >= 0 && valor <= 100;
}

function nivelEmPontos(valor) {
  return Number((valor * 100).toPrecision(15));
}

export function criarSessaoRetorno({ config, mesa, agora = () => performance.now(), autorizarAjuste }) {
  if (!validarConfigPiloto(config)) return null;
  const { teto, passo_maximo: passoMaximo, comandos_por_minuto: limite } = config.travas;
  const fontes = new Set(config.fontes.map(({ canal }) => canal));
  const participantes = new Map(config.pessoas.map(({ id, aux_retorno: aux }) => [id, {
    aux, instantes: [], ultimo: null,
  }]));
  let fila = Promise.resolve();

  async function executar(pedido, geracao, sinal) {
    if (sinal?.aborted) return { estado: "cancelado" };
    const participante = participantes.get(pedido?.pessoa);
    const desfazer = pedido?.acao === "desfazer";
    const consultar = pedido?.acao === "consultar";
    const ajustar = pedido?.acao === "ajustar";
    if (!participante || !(desfazer || consultar || ajustar)
      || Object.keys(pedido).length !== (desfazer ? 2 : consultar ? 3 : 4)
      || (!desfazer && !Number.isSafeInteger(pedido.fonte))
      || (ajustar && !nivelPilotoValido(pedido.nivel))) return { estado: "comando_invalido" };

    if (geracao === null || geracao !== mesa.geracaoAtual()) return { estado: "conexao_indisponivel" };
    const { ultimo, aux } = participante;
    if (desfazer && !ultimo) return { estado: "sem_ajuste_para_desfazer" };
    if (desfazer && ultimo.geracao !== geracao) return { estado: "conflito" };
    const canal = desfazer ? ultimo.canal : pedido.fonte;
    if (!fontes.has(canal)) return { estado: "alvo_ou_nivel_invalido" };

    const destino = { pessoa: pedido.pessoa, canal, aux };
    const observado = mesa.observar({ canal, aux, geracao });
    if (observado.estado !== "observado") {
      const { estado, motivo } = observado;
      return consultar && estado === "escopo_negado" && motivo ? { estado, motivo } : { estado };
    }
    if (consultar) return { estado: "observado", destino, nivel: nivelEmPontos(observado.valor) };

    const instante = agora();
    participante.instantes = participante.instantes.filter((anterior) => instante - anterior < JANELA_FREQUENCIA_MS);
    if (participante.instantes.length >= limite) return { estado: "frequencia_excedida" };
    if (desfazer && ultimo.revisao !== observado.revisao) return { estado: "conflito" };
    const valor = desfazer ? ultimo.valor : pedido.nivel / 100;
    if (valor > teto / 100) return { estado: "teto_excedido" };
    if (Math.abs(valor - observado.valor) > passoMaximo / 100 + Number.EPSILON) return { estado: "passo_excedido" };

    if (ajustar && autorizarAjuste && await autorizarAjuste({ ...destino }) !== true) {
      return { estado: "acesso_negado" };
    }
    const resultado = await mesa.aplicar({ destino, geracao, observado, valor, sinal });
    if (resultado.estado === "resultado_desconhecido") {
      participante.instantes.push(agora());
      participante.ultimo = null;
    }
    if (["observado", "aplicado_simulado"].includes(resultado.estado)) {
      participante.instantes.push(agora());
      participante.ultimo = desfazer ? null : { canal, geracao, revisao: resultado.revisao, valor: observado.valor };
    } else if (resultado.estado !== "sem_alteracao") return resultado;
    return { estado: resultado.estado, destino, anterior: nivelEmPontos(observado.valor), posterior: nivelEmPontos(valor) };
  }

  return Object.freeze({
    executar(comando, sinal) {
      const pedido = comando && { ...comando };
      const geracao = mesa.geracaoAtual();
      const resultado = fila.then(() => executar(pedido, geracao, sinal));
      fila = resultado.catch(() => {});
      return resultado;
    },
  });
}
