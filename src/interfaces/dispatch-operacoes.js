function objeto(valor, nome) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError(`${nome} deve ser objeto`);
  }
  return valor;
}

function textoNaoVazio(valor, nome) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${nome} deve ser texto não vazio`);
  }
  return valor;
}

function validarChaves(valor, permitidas, nome) {
  objeto(valor, nome);
  if (Object.keys(valor).some((chave) => !permitidas.includes(chave))) {
    throw new TypeError(`${nome} contém campo não permitido`);
  }
}

/** Despacho experimental em processo; não autentica nem implementa ACL. */
export class DespachanteOperacoes {
  #operacoes = new Map();

  constructor(registros) {
    if (!Array.isArray(registros)) throw new TypeError('registros deve ser lista');
    for (const registro of registros) {
      validarChaves(registro, ['id', 'autorizar', 'executar'], 'registro de operação');
      const id = textoNaoVazio(registro.id, 'id da operação');
      if (typeof registro.autorizar !== 'function' || typeof registro.executar !== 'function') {
        throw new TypeError('autorizar e executar devem ser funções');
      }
      if (this.#operacoes.has(id)) throw new RangeError(`operação duplicada: ${id}`);
      this.#operacoes.set(id, { autorizar: registro.autorizar, executar: registro.executar });
    }
  }

  async despachar(solicitacao) {
    validarChaves(solicitacao, ['ator', 'operacao', 'parametros'], 'solicitação');
    if (!Object.hasOwn(solicitacao, 'ator') || solicitacao.ator === null || solicitacao.ator === undefined) {
      throw new TypeError('ator confiável deve ser fornecido separadamente');
    }
    const operacao = textoNaoVazio(solicitacao.operacao, 'operação');
    objeto(solicitacao.parametros, 'parâmetros');
    const registro = this.#operacoes.get(operacao);
    if (registro === undefined) throw new ReferenceError(`operação não registrada: ${operacao}`);

    const ator = structuredClone(solicitacao.ator);
    const parametros = structuredClone(solicitacao.parametros);
    const contexto = {
      ator: structuredClone(ator),
      operacao,
      parametros: structuredClone(parametros),
    };
    if (await registro.autorizar(contexto) !== true) return { estado: 'negado' };
    const resultado = await registro.executar({ ator: structuredClone(ator), operacao, parametros: structuredClone(parametros) });
    return { estado: 'executado', resultado };
  }
}
