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
      // Fica fora de `contexto`: a revisão da ACL não faz parte da projeção.
      revisoes: { fonte: revisaoDepois.fonte, acl: revisaoDepois.acl },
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

/** Confere, antes da etapa seguinte, se a autorização e as revisões do retrato continuam vigentes. */
export async function revalidarRetratoEvento(entrada = {}) {
  let eventoId, escopo, revisoes, autorizarConsulta, autorizarCampo, lerRevisoes;
  try {
    if (!objetoPlano(entrada)) return recusado('entrada_invalida');
    ({ eventoId, escopo, revisoes, autorizarConsulta, autorizarCampo, lerRevisoes } =
      Object.fromEntries(['eventoId', 'escopo', 'revisoes', 'autorizarConsulta', 'autorizarCampo', 'lerRevisoes']
        .map(nome => [nome, valorProprio(entrada, nome)])));
    revisoes = copiarJson(revisoes);
    if (!texto(eventoId) || !texto(escopo) || !revisoesValidas(revisoes)
        || typeof autorizarConsulta !== 'function' || typeof autorizarCampo !== 'function'
        || typeof lerRevisoes !== 'function') return recusado('entrada_invalida');
  } catch { return recusado('entrada_invalida'); }

  try {
    if (await autorizarConsulta(solicitacao(eventoId, escopo)) !== true
        || await autorizarCampo({ ...solicitacao(eventoId, escopo), campo: 'id', acao: 'ler' }) !== true) {
      return recusado('negado');
    }
    const atual = copiarJson(await lerRevisoes(solicitacao(eventoId, escopo)));
    if (!revisoesValidas(atual)) return recusado('indisponivel');
    if (atual.fonte !== revisoes.fonte || atual.acl !== revisoes.acl) return recusado('conflito');
    return { valido: true };
  } catch {
    return recusado('indisponivel');
  }
}

const ATRIBUTOS_COMPARTILHAVEIS = {
  nome: () => true,
  rotulo: tipo => tipo === 'modelo.canal',
  ip: tipo => tipo === 'modelo.equipamento_mesa',
};

function projetarEntidade({ ref: { tipo, id, escopo }, fonte: { origem, revisao, observado_em }, atributos }) {
  return {
    ref: { tipo, id, escopo },
    fonte: { origem, revisao, observado_em },
    atributos: Object.fromEntries(Object.entries(atributos).filter(([nome, valor]) =>
      Object.hasOwn(ATRIBUTOS_COMPARTILHAVEIS, nome) && ATRIBUTOS_COMPARTILHAVEIS[nome](tipo) && texto(valor))),
    relacoes: [],
  };
}

/** Aplica a política de compartilhamento ao retrato; não chama provedor nem envia dados. */
export async function projetarContextoParaEnvio({ contexto, pedidoId, autorizarEnvio } = {}) {
  let projecao;
  try {
    const copia = copiarJson(contexto);
    if (!texto(pedidoId) || typeof autorizarEnvio !== 'function' || copia?.versao !== 'harness.v1') {
      return recusado('entrada_invalida');
    }
    projecao = criarRetratoContexto({
      retratoId: copia.retrato_id, geradoEm: copia.gerado_em, escopo: copia.escopo,
      completude: copia.completude, entidades: copia.entidades.map(projetarEntidade),
    });
  } catch { return recusado('entrada_invalida'); }

  try {
    const pedido = { pedidoId, retratoId: projecao.retrato_id, escopo: projecao.escopo };
    if (await autorizarEnvio(pedido) !== true) return recusado('negado');
  } catch {
    return recusado('indisponivel');
  }
  return { valido: true, contexto: projecao };
}
