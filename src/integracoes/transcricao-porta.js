function objetoPlano(valor) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function valorProprio(valor, chave) {
  const descritor = Object.getOwnPropertyDescriptor(valor, chave);
  if (!descritor || !Object.hasOwn(descritor, 'value')) return { valido: false };
  return { valido: true, valor: descritor.value };
}

function signalValido(signal) {
  if (signal === undefined) return true;
  if (signal === null || typeof signal !== 'object') return false;
  try {
    return typeof signal.aborted === 'boolean'
      && typeof signal.addEventListener === 'function'
      && typeof signal.removeEventListener === 'function';
  } catch {
    return false;
  }
}

function estadoCancelamento(signal) {
  if (signal === undefined) return false;
  try {
    return signal.aborted === true;
  } catch {
    return null;
  }
}

function snapshotEntrada(entrada) {
  try {
    if (!objetoPlano(entrada)) return null;
    const solicitacao = valorProprio(entrada, 'solicitacao');
    const audio = valorProprio(entrada, 'audio');
    const consentimento = valorProprio(entrada, 'consentimento');
    const signal = valorProprio(entrada, 'signal');
    if (!solicitacao.valido || !audio.valido || !consentimento.valido
      || (Object.hasOwn(entrada, 'signal') && !signal.valido)) return null;
    if (typeof solicitacao.valor !== 'string' || solicitacao.valor.trim() === ''
      || audio.valor === null || audio.valor === undefined
      || !signalValido(signal.valido ? signal.valor : undefined)) return null;
    return {
      solicitacao: solicitacao.valor,
      audio: audio.valor,
      consentimento: consentimento.valor,
      signal: signal.valido ? signal.valor : undefined,
    };
  } catch {
    return null;
  }
}

const MOTIVOS_FALHA_TRANSCRICAO = new Set([
  'audio_invalido', 'motor_indisponivel', 'modelo_ausente',
  'modelo_invalido', 'prazo_excedido', 'falha_execucao',
]);

function resultadoMotorValido(resultado) {
  try {
    if (!objetoPlano(resultado)) return null;
    const chaves = Reflect.ownKeys(resultado);
    const estado = valorProprio(resultado, 'estado');
    if (!estado.valido) return null;
    if (estado.valor === 'sem_fala' && chaves.length === 1 && chaves[0] === 'estado') {
      return { estado: 'sem_fala' };
    }
    if (estado.valor === 'falha' && chaves.length === 2 && chaves.includes('motivo')) {
      const motivo = valorProprio(resultado, 'motivo');
      if (motivo.valido && MOTIVOS_FALHA_TRANSCRICAO.has(motivo.valor)) {
        return { estado: 'falha', motivo: motivo.valor };
      }
      return null;
    }
    if (estado.valor !== 'transcrito' || chaves.length !== 2
      || !chaves.includes('estado') || !chaves.includes('texto')) return null;
    const texto = valorProprio(resultado, 'texto');
    if (!texto.valido || typeof texto.valor !== 'string' || texto.valor.trim() === '') return null;
    return { estado: 'transcrito', texto: texto.valor };
  } catch {
    return null;
  }
}

function executarMotor(motor, pedido, signal) {
  if (signal === undefined) {
    let operacao;
    try {
      operacao = motor(pedido);
    } catch {
      return Promise.resolve({ tipo: 'falha' });
    }
    return Promise.resolve(operacao).then(
      valor => ({ tipo: 'resposta', valor }),
      () => ({ tipo: 'falha' }),
    );
  }

  return new Promise(resolve => {
    let finalizado = false;
    const finalizar = resultado => {
      if (finalizado) return;
      finalizado = true;
      try { signal.removeEventListener('abort', abortar); } catch { /* estado já decidido */ }
      resolve(resultado);
    };
    const abortar = () => finalizar({ tipo: 'cancelado' });

    try {
      signal.addEventListener('abort', abortar, { once: true });
      if (signal.aborted === true) {
        abortar();
        return;
      }
      let operacao;
      try {
        operacao = motor(pedido);
      } catch {
        finalizar({ tipo: 'falha' });
        return;
      }
      // O rejection handler permanece ligado mesmo após abortar, consumindo falha tardia.
      Promise.resolve(operacao).then(
        valor => finalizar({ tipo: 'resposta', valor }),
        () => finalizar({ tipo: 'falha' }),
      );
    } catch {
      finalizar({ tipo: 'falha' });
    }
  });
}

/** Porta local sem captura, formato de áudio, seleção de modelo ou transporte. */
export function criarTranscritorLocal({ motor } = {}) {
  if (typeof motor !== 'function') throw new TypeError('motor deve ser função');

  return Object.freeze({
    async transcrever(entrada) {
      const snapshot = snapshotEntrada(entrada);
      if (!snapshot) return { estado: 'entrada_invalida' };
      if (snapshot.consentimento !== true) return { estado: 'recusado' };

      const { solicitacao, audio, signal } = snapshot;
      const canceladoAntes = estadoCancelamento(signal);
      if (canceladoAntes === null) return { estado: 'entrada_invalida' };
      if (canceladoAntes) return { estado: 'cancelado', solicitacao };

      const andamento = await executarMotor(motor, { solicitacao, audio, signal }, signal);
      const canceladoDepois = estadoCancelamento(signal);
      if (andamento.tipo === 'cancelado' || canceladoDepois === true) {
        return { estado: 'cancelado', solicitacao };
      }
      if (canceladoDepois === null) return { estado: 'falha', solicitacao };
      if (andamento.tipo === 'falha') return { estado: 'falha', solicitacao };

      const resultado = resultadoMotorValido(andamento.valor);
      if (resultado === null) return { estado: 'falha', solicitacao };
      return { ...resultado, solicitacao };
    },
  });
}
