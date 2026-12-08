function objetoPlano(valor) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function texto(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function dataUtc(valor) {
  return typeof valor === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(valor)
    && Number.isFinite(Date.parse(valor));
}

function valorProprio(objeto, nome) {
  const descritor = Object.getOwnPropertyDescriptor(objeto, nome);
  return descritor && Object.hasOwn(descritor, 'value') ? descritor.value : undefined;
}

function copiarJson(valor, vistos = new Set()) {
  if (valor === null || typeof valor === 'string' || typeof valor === 'boolean') return valor;
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
  if (typeof valor !== 'object' || vistos.has(valor)) throw new TypeError('snapshot inválido');
  vistos.add(valor);
  let copia;
  if (Array.isArray(valor)) {
    copia = [];
    for (let indice = 0; indice < valor.length; indice += 1) {
      const descritor = Object.getOwnPropertyDescriptor(valor, String(indice));
      if (!descritor || !Object.hasOwn(descritor, 'value')) throw new TypeError('snapshot inválido');
      copia.push(copiarJson(descritor.value, vistos));
    }
  } else {
    if (!objetoPlano(valor)) throw new TypeError('snapshot inválido');
    copia = {};
    for (const chave of Reflect.ownKeys(valor)) {
      if (typeof chave !== 'string') throw new TypeError('snapshot inválido');
      const descritor = Object.getOwnPropertyDescriptor(valor, chave);
      if (!descritor || !Object.hasOwn(descritor, 'value')) throw new TypeError('snapshot inválido');
      Object.defineProperty(copia, chave, {
        enumerable: true, configurable: true, writable: true,
        value: copiarJson(descritor.value, vistos),
      });
    }
  }
  vistos.delete(valor);
  return copia;
}

function canonico(valor) {
  if (Array.isArray(valor)) return valor.map(canonico);
  if (objetoPlano(valor)) {
    return Object.fromEntries(Object.keys(valor).sort().map(chave => [chave, canonico(valor[chave])]));
  }
  return valor;
}

function recusado(erro) {
  return { valido: false, erro };
}

function solicitacao(eventoId, escopo) {
  return { eventoId, escopo };
}

function revisoesValidas(valor) {
  return objetoPlano(valor) && texto(valor.fonte) && texto(valor.acl);
}

export function criarRetratoContexto({ retratoId, geradoEm, escopo, completude, entidades }) {
  return {
    versao: 'harness.v1', retrato_id: retratoId, gerado_em: geradoEm,
    escopo, completude, entidades, observacoes: [],
  };
}

/** Monta apenas a referência do evento; dependências de acesso vêm do chamador confiável. */
export async function montarRetratoEvento(entrada = {}) {
  let eventoId, retratoId, geradoEm, escopo, leitor, consultarEvento, autorizarConsulta, autorizarCampo, lerRevisoes;
  try {
    if (!objetoPlano(entrada)) return recusado('entrada_invalida');
    ({ eventoId, retratoId, geradoEm, escopo, leitor, autorizarConsulta, autorizarCampo, lerRevisoes } =
      Object.fromEntries(['eventoId', 'retratoId', 'geradoEm', 'escopo', 'leitor', 'autorizarConsulta', 'autorizarCampo', 'lerRevisoes']
        .map(nome => [nome, valorProprio(entrada, nome)])));
    if (!texto(eventoId) || !texto(retratoId) || !dataUtc(geradoEm) || !texto(escopo)
        || !objetoPlano(leitor) || typeof valorProprio(leitor, 'consultarEvento') !== 'function'
        || typeof autorizarConsulta !== 'function' || typeof autorizarCampo !== 'function'
        || typeof lerRevisoes !== 'function') return recusado('entrada_invalida');
    consultarEvento = valorProprio(leitor, 'consultarEvento');
  } catch { return recusado('entrada_invalida'); }

  try {
    if (await autorizarConsulta(solicitacao(eventoId, escopo)) !== true) return recusado('negado');
    if (await autorizarCampo({ ...solicitacao(eventoId, escopo), campo: 'id', acao: 'ler' }) !== true) {
      return recusado('negado');
    }

    const revisaoAntes = copiarJson(await lerRevisoes(solicitacao(eventoId, escopo)));
    if (!revisoesValidas(revisaoAntes)) return recusado('indisponivel');
    const evento = await consultarEvento.call(leitor, eventoId);
    if (!objetoPlano(evento)) return recusado('indisponivel');
    const idEvento = valorProprio(evento, 'id');
    if (!texto(idEvento) || idEvento !== eventoId) return recusado('indisponivel');

    // Solicitações independentes impedem callbacks de alterar dados usados na chamada seguinte.
    if (await autorizarConsulta(solicitacao(eventoId, escopo)) !== true
        || await autorizarCampo({ ...solicitacao(eventoId, escopo), campo: 'id', acao: 'ler' }) !== true) {
      return recusado('negado');
    }
    const revisaoDepois = copiarJson(await lerRevisoes(solicitacao(eventoId, escopo)));
    if (!revisoesValidas(revisaoDepois)) return recusado('indisponivel');
    if (JSON.stringify(canonico(revisaoAntes)) !== JSON.stringify(canonico(revisaoDepois))) {
      return recusado('conflito');
    }

    return {
      valido: true,
      contexto: criarRetratoContexto({
        retratoId, geradoEm, escopo,
        completude: 'parcial',
        entidades: [{
          ref: { tipo: 'modelo.evento', id: idEvento, escopo },
          fonte: { origem: 'cadastro', revisao: revisaoDepois.fonte, observado_em: null },
          atributos: {},
          relacoes: [],
        }],
      }),
    };
  } catch {
    return recusado('indisponivel');
  }
}
