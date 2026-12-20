/** A primeira prova de escrita usa exatamente 1 ponto acima de silêncio. */
export const NIVEL_COMISSIONAMENTO = 0.01;

function prova(leitura) {
  if (!leitura) return null;
  const { valor, geracao, revisao } = leitura;
  return { valor, geracao, revisao };
}

function foiEmitido(ajuste) {
  return ["observado", "resultado_desconhecido"].includes(ajuste?.estado);
}

/** Exercita um envio com controlador e observador independentes, sem declarar capacidade operacional. */
export async function comissionarEnvio({ alvo, firmware, sinal }, {
  controle, observador, fixarGeracoes, contextoValido, identificar,
}) {
  const resultado = { estado: "recusado", alvo, firmware_declarado: firmware };
  const buscar = (porta, condicoes = {}) => porta.aguardarObservacao({ ...alvo, ...condicoes });
  let iniciouEscrita = false;
  async function executar() {
    if (sinal?.aborted || !controle.iniciar() || !observador.iniciar()) return "sessao_indisponivel";
    const [inicial, segundaInicial] = await Promise.all([
      buscar(controle, { sinal, exigirIdentidade: true }), buscar(observador, { sinal, exigirIdentidade: true }),
    ]);
    resultado.inicial = { controle: prova(inicial), observador: prova(segundaInicial) };
    if (sinal?.aborted) return "interrompido";
    resultado.identidade_observada = identificar();
    if (!inicial || !segundaInicial) return "observacao_inicial_ou_identidade_indisponivel";
    if (inicial.valor !== 0 || segundaInicial.valor !== 0) return "nivel_inicial_fora_do_teste";
    fixarGeracoes({ controle: inicial.geracao, observador: segundaInicial.geracao });
    if (!contextoValido()) return "contexto_divergente";

    const destino = { canal: alvo.canal, aux: alvo.aux };
    iniciouEscrita = true;
    const ajuste = await controle.aplicar({ destino, geracao: inicial.geracao, observado: inicial, valor: NIVEL_COMISSIONAMENTO, sinal });
    resultado.ajuste = { controle: ajuste };
    if (foiEmitido(ajuste)) resultado.estado = "inconclusivo";
    if (ajuste.estado !== "observado") {
      if (foiEmitido(ajuste)) resultado.recuperacao = "verificar_e_restaurar_manualmente";
      return ajuste.motivo ?? ajuste.estado;
    }

    const efeito = await buscar(observador, {
      geracao: segundaInicial.geracao, valor: NIVEL_COMISSIONAMENTO, revisaoAnterior: segundaInicial.revisao, sinal,
    }).catch(() => null);
    resultado.ajuste.observador = prova(efeito);
    const atual = controle.observar({ ...destino, geracao: inicial.geracao });
    if (atual.estado !== "observado" || atual.revisao !== ajuste.revisao || atual.valor !== NIVEL_COMISSIONAMENTO
      || !contextoValido()) {
      resultado.recuperacao = "verificar_e_restaurar_manualmente";
      return "restauracao_sem_contexto";
    }
    const restauracao = await controle.aplicar({ destino, geracao: inicial.geracao, observado: atual, valor: 0 });
    resultado.restauracao = { controle: restauracao };
    const restaurado = await buscar(observador, {
      geracao: segundaInicial.geracao, valor: 0, revisaoAnterior: (efeito ?? segundaInicial).revisao,
    }).catch(() => null);
    resultado.restauracao.observador = prova(restaurado);
    if (restauracao.estado !== "observado" || !restaurado) {
      resultado.recuperacao = "verificar_e_restaurar_manualmente";
      return "restauracao_nao_confirmada";
    }
    if (!contextoValido()) return "contexto_divergente";
    if (sinal?.aborted) return "interrompido";
    return efeito ? null : "efeito_independente_nao_confirmado";
  }

  try {
    const motivo = await executar();
    if (motivo) resultado.motivo = motivo;
  } catch {
    resultado.motivo = "falha_sessao";
    if (iniciouEscrita) {
      resultado.estado = "inconclusivo";
      resultado.recuperacao = "verificar_e_restaurar_manualmente";
    }
  }
  const [fechaControle, fechaObservador] = await Promise.allSettled([
    Promise.resolve().then(() => controle.encerrar()), Promise.resolve().then(() => observador.encerrar()),
  ]);
  resultado.encerramento = { controle: fechaControle.value ?? "incerto", observador: fechaObservador.value ?? "incerto" };
  if (!resultado.motivo && Object.values(resultado.encerramento).every((estado) => estado === "confirmado")) {
    resultado.estado = "comprovado";
  } else if (!resultado.motivo) resultado.motivo = "encerramento_incerto";
  return resultado;
}
