function objetoPlano(valor) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function propriedade(valor, nome) {
  const descritor = Object.getOwnPropertyDescriptor(valor, nome);
  return descritor && Object.hasOwn(descritor, 'value') ? descritor.value : undefined;
}

function texto(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function copiarRegra(regra) {
  if (!objetoPlano(regra)) return null;
  const esperadas = ['papel', 'permissao', 'contexto', 'escopo'];
  const chaves = Reflect.ownKeys(regra);
  if (chaves.length !== esperadas.length || chaves.some(chave => !esperadas.includes(chave))) return null;

  const copia = Object.create(null);
  for (const chave of ['papel', 'permissao', 'contexto']) {
    const valor = propriedade(regra, chave);
    if (!texto(valor)) return null;
    copia[chave] = valor;
  }

  const escopo = propriedade(regra, 'escopo');
  if (!objetoPlano(escopo)) return null;
  const chavesEscopo = Reflect.ownKeys(escopo);
  if (chavesEscopo.length === 0 || chavesEscopo.some(chave => typeof chave !== 'string'
    || chave.trim().length === 0 || chave.trim() !== chave)) return null;

  const escopoCopiado = Object.create(null);
  for (const chave of chavesEscopo) {
    const valor = propriedade(escopo, chave);
    if (!texto(valor)) return null;
    escopoCopiado[chave] = valor;
  }
  copia.escopo = escopoCopiado;
  return copia;
}

/** Composição interna: autorização administrativa é uma dependência confiável injetada. */
export function criarAdministracaoConcessoes(contextoConfiavel, dependencias) {
  if (!objetoPlano(dependencias)) throw new TypeError('dependências administrativas inválidas');
  const autorizarAdministracao = propriedade(dependencias, 'autorizarAdministracao');
  const repositorio = propriedade(dependencias, 'repositorio');
  if (typeof autorizarAdministracao !== 'function' || !objetoPlano(repositorio)) {
    throw new TypeError('dependências administrativas inválidas');
  }
  const conceder = propriedade(repositorio, 'conceder');
  const revogar = propriedade(repositorio, 'revogar');
  if (typeof conceder !== 'function' || typeof revogar !== 'function') {
    throw new TypeError('repositório administrativo inválido');
  }

  async function executar(acao, regraRecebida) {
    let regra;
    try {
      regra = copiarRegra(regraRecebida);
    } catch {
      regra = null;
    }
    if (!regra) return { estado: 'invalido' };

    try {
      const pedidoAutorizacao = copiarRegra(regra);
      if (await autorizarAdministracao({ contextoConfiavel, acao, regra: pedidoAutorizacao }) !== true) {
        return { estado: 'negado' };
      }
    } catch {
      return { estado: 'negado' };
    }

    try {
      const alterar = acao === 'conceder' ? conceder : revogar;
      const regraPersistencia = copiarRegra(regra);
      if (!regraPersistencia) return { estado: 'invalido' };
      const resultado = alterar.call(repositorio, regraPersistencia);
      if (resultado !== true && resultado !== false) return { estado: 'resultado_desconhecido' };
      return { estado: resultado ? 'alterada' : 'inalterada' };
    } catch {
      return { estado: 'falha_persistencia' };
    }
  }

  return Object.freeze({
    conceder: regra => executar('conceder', regra),
    revogar: regra => executar('revogar', regra),
  });
}
