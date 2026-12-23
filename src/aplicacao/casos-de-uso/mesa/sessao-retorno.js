import { validarConfigPiloto } from "../../../dominio/instalacao/configuracao-piloto.js";

const JANELA_FREQUENCIA_MS = 60_000;

export function nivelPilotoValido(valor) {
  return Number.isSafeInteger(valor) && valor >= 0 && valor <= 100;
}

function nivelEmPontos(valor) {
  return Number((valor * 100).toPrecision(15));
}

export function criarSessaoRetorno({ config, mesa, agora = () => performance.now(), autorizarAjuste, criarAcessoRestauracao }) {
  if (!validarConfigPiloto(config)) return null;
  const { teto, passo, passo_maximo: passoMaximo, comandos_por_minuto: limite } = config.travas;
  const fontes = new Set(config.fontes.map(({ canal }) => canal));
  const participantes = new Map(config.pessoas.map(({ id, aux_retorno: aux }) => [id, {
    aux, instantes: [], ultimo: null,
  }]));
  let fila = Promise.resolve();

  async function executar(pedido, geracao, sinal, { vozSimulada, pedidoId }) {
    if (sinal?.aborted) return { estado: "cancelado" };
    const participante = participantes.get(pedido?.pessoa);
    const restaurar = pedido?.acao === "restaurar";
    const reverter = restaurar || pedido?.acao === "desfazer";
    const consultar = pedido?.acao === "consultar";
    const ajustar = pedido?.acao === "ajustar";
    const relativo = vozSimulada && ["aumentar", "diminuir"].includes(pedido?.acao);
    if (!participante || !(reverter || consultar || ajustar || relativo)
      || Object.keys(pedido).length !== (reverter ? 2 : ajustar ? 4 : 3)
      || (!reverter && !Number.isSafeInteger(pedido.fonte))
      || (ajustar && !nivelPilotoValido(pedido.nivel))) return { estado: "comando_invalido" };

    if (geracao === null || geracao !== mesa.geracaoAtual()) return { estado: "conexao_indisponivel" };
    const { ultimo, aux } = participante;
    if (reverter && !ultimo) return { estado: "sem_ajuste_para_desfazer" };
    if (reverter && ultimo.geracao !== geracao) return { estado: "conflito" };
    const canal = reverter ? ultimo.canal : pedido.fonte;
    if (!fontes.has(canal)) return { estado: "alvo_ou_nivel_invalido" };

    const destino = { pessoa: pedido.pessoa, canal, aux };
    const permiteRestauracao = restaurar ? criarAcessoRestauracao?.(destino) : undefined;
    if (restaurar && await permiteRestauracao?.() !== true) return { estado: criarAcessoRestauracao?.recusa ?? "acesso_negado" };
    const observado = mesa.observar({ canal, aux, geracao });
    if (observado.estado !== "observado") {
      const { estado, motivo } = observado;
      return consultar && estado === "escopo_negado" && motivo ? { estado, motivo } : { estado };
    }
    if (consultar) return { estado: "observado", destino, nivel: nivelEmPontos(observado.valor) };

    const instante = agora();
    participante.instantes = participante.instantes.filter((anterior) => instante - anterior < JANELA_FREQUENCIA_MS);
    if (participante.instantes.length >= limite) return { estado: "frequencia_excedida" };
    if (reverter && ultimo.revisao !== observado.revisao) return { estado: "conflito" };
    let valor = reverter ? ultimo.valor : pedido.nivel / 100;
    if (relativo) {
      const nivel = nivelEmPontos(observado.valor) + (pedido.acao === "aumentar" ? passo : -passo);
      if (!nivelPilotoValido(nivel)) return { estado: "alvo_ou_nivel_invalido" };
      valor = nivel / 100;
    }
    if (valor > teto / 100) return { estado: "teto_excedido" };
    if (Math.abs(valor - observado.valor) > passoMaximo / 100 + Number.EPSILON) return { estado: "passo_excedido" };

    if (restaurar ? await permiteRestauracao() !== true
      : (vozSimulada || autorizarAjuste) && await autorizarAjuste?.({ ...destino }) !== true) {
      return { estado: "acesso_negado" };
    }
    if (sinal?.aborted) return { estado: "cancelado" };
    if (restaurar && geracao !== mesa.geracaoAtual()) return { estado: "conexao_indisponivel" };
    const resultado = await mesa.aplicar({ destino, geracao, observado, valor, sinal });
    const vinculo = restaurar && ultimo.pedidoId ? { pedido_original_id: ultimo.pedidoId } : {};
    if (resultado.estado === "resultado_desconhecido") {
      participante.instantes.push(agora());
      participante.ultimo = null;
    }
    if (["observado", "aplicado_simulado"].includes(resultado.estado)) {
      participante.instantes.push(agora());
      participante.ultimo = reverter ? null : { canal, geracao, revisao: resultado.revisao, valor: observado.valor, pedidoId };
    } else if (resultado.estado !== "sem_alteracao") return { ...resultado, ...vinculo };
    return { estado: resultado.estado, destino, anterior: nivelEmPontos(observado.valor), posterior: nivelEmPontos(valor), ...vinculo };
  }

  function enfileirar(comando, sinal, metadados) {
    const pedido = comando && { ...comando };
    const geracao = mesa.geracaoAtual();
    const resultado = fila.then(() => executar(pedido, geracao, sinal, metadados));
    fila = resultado.catch(() => {});
    return resultado;
  }

  return Object.freeze({
    executar: (comando, sinal, pedidoId) => enfileirar(comando, sinal, { pedidoId }),
    executarVozSimulada({ intencao, pessoa, fonte }, sinal, pedidoId) {
      if (intencao === "mutar" || intencao === "desmutar") return { estado: "operacao_indisponivel" };
      const pedido = { acao: intencao, pessoa };
      if (intencao !== "desfazer") pedido.fonte = fonte;
      return enfileirar(pedido, sinal, { vozSimulada: true, pedidoId });
    },
  });
}
