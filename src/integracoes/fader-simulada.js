function texto(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function validarAlvo(alvo) {
  if (alvo === null || typeof alvo !== "object" || Array.isArray(alvo)
    || !texto(alvo.mesa) || !texto(alvo.canal) || !texto(alvo.saida)) {
    throw new TypeError("alvo inválido");
  }
  return { mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida };
}

function chave(alvo) {
  return JSON.stringify([alvo.mesa, alvo.canal, alvo.saida]);
}

function validarCapacidade(capacidade) {
  if (capacidade === null || typeof capacidade !== "object" || Array.isArray(capacidade)
    || typeof capacidade.suportado !== "boolean" || !texto(capacidade.unidade)
    || !Number.isFinite(capacidade.minimo) || !Number.isFinite(capacidade.maximo)
    || capacidade.minimo > capacidade.maximo) {
    throw new TypeError("capacidade de fixture inválida");
  }
  return {
    suportado: capacidade.suportado,
    unidade: capacidade.unidade,
    minimo: capacidade.minimo,
    maximo: capacidade.maximo,
  };
}

function validarNivel(nivel, capacidade) {
  if (nivel === null || typeof nivel !== "object" || Array.isArray(nivel)
    || !Number.isFinite(nivel.valor) || !texto(nivel.unidade)) {
    throw new TypeError("nível inválido");
  }
  if (nivel.unidade !== capacidade.unidade || nivel.valor < capacidade.minimo || nivel.valor > capacidade.maximo) {
    throw new RangeError("nível fora da capacidade simulada");
  }
  return { valor: nivel.valor, unidade: nivel.unidade };
}

/** Cria uma mesa em memória exclusiva para testes de nível absoluto de envio. */
export function criarFaderSimulado(envios) {
  if (!Array.isArray(envios)) throw new TypeError("envios inválidos");
  const estados = new Map();

  for (const envio of envios) {
    if (envio === null || typeof envio !== "object" || Array.isArray(envio)) {
      throw new TypeError("envio inválido");
    }
    const alvo = validarAlvo(envio.alvo);
    const capacidade = validarCapacidade(envio.capacidade);
    const nivel = validarNivel(envio.nivel, capacidade);
    const id = chave(alvo);
    if (estados.has(id)) throw new TypeError("envio duplicado");
    estados.set(id, { alvo, capacidade, nivel, revisao: 1 });
  }

  const localizar = (alvoRecebido) => {
    const id = chave(validarAlvo(alvoRecebido));
    const estado = estados.get(id);
    if (!estado) throw new RangeError("envio não encontrado");
    return estado;
  };

  // Observação da porta. A forma síncrona atende a sessão de retorno, que observa sem esperar.
  const lerObservacao = (alvoRecebido) => {
    const estado = localizar(alvoRecebido);
    return { ...estado.capacidade, nivel: estado.nivel.valor, revisao: String(estado.revisao) };
  };

  return {
    lerObservacao,
    async observar(alvoRecebido) {
      return lerObservacao(alvoRecebido);
    },
    async aplicarNivel({ alvo: alvoRecebido, nivel: nivelRecebido, revisao }) {
      const estado = localizar(alvoRecebido);
      if (typeof revisao !== "string" || !texto(revisao)) throw new TypeError("revisão inválida");
      const nivel = validarNivel(nivelRecebido, estado.capacidade);
      if (!estado.capacidade.suportado) throw new RangeError("nível não suportado na fixture");
      if (revisao !== String(estado.revisao)) return "conflito";
      estado.nivel = nivel;
      estado.revisao += 1;
      return "aplicado_simulado";
    },
    consultarParaTeste(alvoRecebido) {
      const estado = localizar(alvoRecebido);
      return {
        alvo: { ...estado.alvo },
        nivel: { ...estado.nivel },
        capacidade: { ...estado.capacidade },
        revisao: String(estado.revisao),
      };
    },
  };
}
