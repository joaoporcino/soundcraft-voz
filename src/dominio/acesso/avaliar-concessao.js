import { permissaoCobre, TODOS_OS_EVENTOS } from './alcances.js';
import { validarEscopo, validarFiltro, validarRegra } from './regras-acl.js';

function escoposIguais(escopo, alvo) {
  const chaves = Object.keys(escopo);
  return chaves.length === Object.keys(alvo).length && chaves.every(chave => escopo[chave] === alvo[chave]);
}

function vinculado(lista, mesa, campo, valor) {
  return lista?.some(item => escoposIguais(validarEscopo(item), { mesa, [campo]: valor }));
}

function avaliar(pedido) {
  if (!pedido || typeof pedido !== 'object' || Array.isArray(pedido)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(pedido))) return {};
  for (const campo of ['regras', 'papeis', 'permissao', 'contexto', 'alvo', 'proprios']) {
    const descritor = Object.getOwnPropertyDescriptor(pedido, campo);
    if (descritor ? !Object.hasOwn(descritor, 'value') : campo !== 'proprios') return {};
  }
  const { papeis, contexto } = validarFiltro(pedido);
  const { regras, permissao, proprios } = pedido;
  const alvo = validarEscopo(pedido.alvo);
  if (!Array.isArray(regras) || typeof permissao !== 'string' || !permissao.trim() || alvo.alcance) return {};
  const { mesa, canal, destino } = alvo;
  const saida = alvo.saida ?? destino;
  let motivo;
  for (const regra of regras) {
    let valida;
    try {
      valida = validarRegra(regra);
    } catch {
      continue;
    }
    if (!papeis.includes(valida.papel) || (valida.contexto !== contexto && valida.contexto !== TODOS_OS_EVENTOS)) continue;
    if (!permissaoCobre(valida.permissao, permissao)) continue;
    const { escopo } = valida;
    if (escopo.alcance === 'qualquer' || escoposIguais(escopo, alvo)) return { permitido: true };
    if (!mesa || (destino && alvo.saida)) continue;
    if (escopo.alcance === 'proprio_canal') {
      if (!canal) continue;
      if (proprios?.canais?.length === 0) motivo ??= 'canal_nao_vinculado';
      if (!vinculado(proprios?.canais, mesa, 'canal', canal)) continue;
      if (!saida) return { permitido: true };
    } else if (escopo.alcance !== 'proprio_retorno' || !saida) continue;
    if (proprios?.saidas?.length === 0) motivo ??= 'retorno_nao_vinculado';
    if (vinculado(proprios?.saidas, mesa, 'saida', saida)) return { permitido: true };
  }
  return { motivo };
}

export function avaliarConcessao(pedido) {
  try {
    return avaliar(pedido).permitido === true;
  } catch {
    return false;
  }
}

export function motivoVinculoAusente(pedido) {
  try {
    return avaliar(pedido).motivo;
  } catch {
    return undefined;
  }
}
