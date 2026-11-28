function objetoPlano(valor) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function copiarDados(valor, ativos = new WeakSet()) {
  if (valor === null || typeof valor === 'string' || typeof valor === 'boolean') return valor;
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
  if (typeof valor !== 'object' || ativos.has(valor)) throw new TypeError('dados não copiáveis');
  ativos.add(valor);
  try {
    if (Array.isArray(valor)) {
      const chaves = Reflect.ownKeys(valor);
      if (chaves.length !== valor.length + 1 || !chaves.includes('length')) {
        throw new TypeError('lista não copiável');
      }
      const copia = [];
      for (let indice = 0; indice < valor.length; indice += 1) {
        const descritor = Object.getOwnPropertyDescriptor(valor, String(indice));
        if (!descritor || !Object.hasOwn(descritor, 'value') || !descritor.enumerable) {
          throw new TypeError('lista não copiável');
        }
        copia.push(copiarDados(descritor.value, ativos));
      }
      return copia;
    }
    if (!objetoPlano(valor)) throw new TypeError('objeto não copiável');
    const copia = Object.create(null);
    for (const chave of Reflect.ownKeys(valor)) {
      if (typeof chave !== 'string') throw new TypeError('chave não copiável');
      const descritor = Object.getOwnPropertyDescriptor(valor, chave);
      if (!Object.hasOwn(descritor, 'value') || !descritor.enumerable) {
        throw new TypeError('propriedade não copiável');
      }
      copia[chave] = copiarDados(descritor.value, ativos);
    }
    return copia;
  } finally {
    ativos.delete(valor);
  }
}

function copiarEntrada(entrada) {
  if (!objetoPlano(entrada)) throw new TypeError('entrada inválida');
  const descritores = {};
  for (const nome of ['dados', 'campos', 'alvo']) {
    const descritor = Object.getOwnPropertyDescriptor(entrada, nome);
    if (!descritor || !Object.hasOwn(descritor, 'value')) throw new TypeError('entrada inválida');
    descritores[nome] = descritor.value;
  }
  if (!objetoPlano(descritores.dados) || !objetoPlano(descritores.alvo)
    || Reflect.ownKeys(descritores.alvo).length === 0 || !Array.isArray(descritores.campos)) {
    throw new TypeError('entrada inválida');
  }
  const campos = copiarDados(descritores.campos);
  if (campos.some(campo => typeof campo !== 'string' || campo.trim() === '' || campo.trim() !== campo)) {
    throw new TypeError('lista de campos inválida');
  }
  return {
    dados: copiarDados(descritores.dados),
    campos: [...new Set(campos)],
    alvo: copiarDados(descritores.alvo),
  };
}

function revisaoValida(revisao) {
  return Number.isSafeInteger(revisao) && revisao >= 0;
}

/** Experimento interno; não consulta repositório nem autentica o contexto capturado. */
export function criarProjecaoConsultaCampos(contextoConfiavel, dependencias) {
  if (!objetoPlano(dependencias)) throw new TypeError('dependências inválidas');
  const autorizarConsulta = Object.getOwnPropertyDescriptor(dependencias, 'autorizarConsulta');
  const avaliarCampo = Object.getOwnPropertyDescriptor(dependencias, 'avaliarCampo');
  const lerRevisaoAcl = Object.getOwnPropertyDescriptor(dependencias, 'lerRevisaoAcl');
  if (![autorizarConsulta, avaliarCampo, lerRevisaoAcl].every(descritor => descritor
    && Object.hasOwn(descritor, 'value') && typeof descritor.value === 'function')) {
    throw new TypeError('dependências inválidas');
  }
  const autorizar = autorizarConsulta.value;
  const avaliar = avaliarCampo.value;
  const lerRevisao = lerRevisaoAcl.value;

  let contexto;
  try {
    if (!objetoPlano(contextoConfiavel)) throw new TypeError('contexto inválido');
    contexto = copiarDados(contextoConfiavel);
  } catch {
    throw new TypeError('contexto confiável inválido');
  }

  return Object.freeze({
    async projetar(entrada) {
      let snapshot;
      try {
        snapshot = copiarEntrada(entrada);
      } catch {
        return {};
      }

      let revisaoInicial;
      try {
        revisaoInicial = await lerRevisao();
        if (!revisaoValida(revisaoInicial)) return {};
      } catch {
        return {};
      }

      try {
        const autorizado = await autorizar({
          contextoConfiavel: copiarDados(contexto),
          alvo: copiarDados(snapshot.alvo),
        });
        if (autorizado !== true) return {};
      } catch {
        return {};
      }

      const projetado = {};
      for (const nome of snapshot.campos) {
        const descritor = Object.getOwnPropertyDescriptor(snapshot.dados, nome);
        if (!descritor || !Object.hasOwn(descritor, 'value')) continue;
        let concedido;
        try {
          concedido = await avaliar({
            contextoConfiavel: copiarDados(contexto),
            alvo: copiarDados(snapshot.alvo),
            campo: nome,
            acao: 'ler',
          });
        } catch {
          return {};
        }
        if (concedido !== true) continue;
        try {
          Object.defineProperty(projetado, nome, {
            configurable: true,
            enumerable: true,
            writable: true,
            value: copiarDados(descritor.value),
          });
        } catch {
          return {};
        }
      }

      try {
        const revisaoFinal = await lerRevisao();
        if (!revisaoValida(revisaoFinal) || revisaoFinal !== revisaoInicial) return {};
      } catch {
        return {};
      }
      return projetado;
    },
  });
}
