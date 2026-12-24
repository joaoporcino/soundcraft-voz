function objetoPlano(valor) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function campoProprio(valor, nome) {
  const descritor = Object.getOwnPropertyDescriptor(valor, nome);
  return descritor && Object.hasOwn(descritor, 'value') ? descritor.value : undefined;
}

function nomeCampoValido(nome) {
  return typeof nome === 'string' && nome.trim().length > 0 && nome.trim() === nome;
}

function resultadoVazio() {
  return {};
}

/** Projeta campos de nível superior; não autentica o contexto nem avalia filtros. */
export function filtrarCamposAutorizados(entrada) {
  try {
    if (!objetoPlano(entrada)) return resultadoVazio();
    const dados = campoProprio(entrada, 'dados');
    const campos = campoProprio(entrada, 'campos');
    const contextoConfiavel = campoProprio(entrada, 'contextoConfiavel');
    const avaliarCampo = campoProprio(entrada, 'avaliarCampo');
    if (!objetoPlano(dados) || !Array.isArray(campos) || !objetoPlano(contextoConfiavel)
        || typeof avaliarCampo !== 'function') return resultadoVazio();

    const lista = [];
    const unicos = new Set();
    for (const nome of campos) {
      if (!nomeCampoValido(nome)) return resultadoVazio();
      if (!unicos.has(nome)) {
        unicos.add(nome);
        lista.push(nome);
      }
    }

    const projetado = {};
    for (const nome of lista) {
      const descritor = Object.getOwnPropertyDescriptor(dados, nome);
      if (!descritor || !Object.hasOwn(descritor, 'value')) continue;
      let concedido;
      try {
        concedido = avaliarCampo({ contextoConfiavel, campo: nome, acao: 'ler' });
      } catch {
        return resultadoVazio();
      }
      if (concedido !== true) continue;
      Object.defineProperty(projetado, nome, {
        configurable: true,
        enumerable: true,
        writable: true,
        value: descritor.value,
      });
    }
    return projetado;
  } catch {
    return resultadoVazio();
  }
}
