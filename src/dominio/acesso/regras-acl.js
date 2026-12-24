import { ALCANCES } from './alcances.js';

function objetoPlano(valor) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function texto(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function chaveEscopoValida(chave) {
  return typeof chave === 'string' && chave.trim().length > 0 && chave.trim() === chave;
}

export function validarEscopo(escopo) {
  if (!objetoPlano(escopo)) throw new TypeError('escopo deve ser objeto plano');
  const chaves = Reflect.ownKeys(escopo);
  if (chaves.length === 0 || chaves.some(chave => !chaveEscopoValida(chave))) {
    throw new TypeError('escopo deve ter chaves texto não vazias sem espaços nas bordas');
  }
  const entradas = chaves.map(chave => {
    const descritor = Object.getOwnPropertyDescriptor(escopo, chave);
    if (!Object.hasOwn(descritor, 'value') || !texto(descritor.value)) {
      throw new TypeError('escopo deve conter apenas valores texto não vazios');
    }
    return [chave, descritor.value];
  }).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const validado = Object.fromEntries(entradas);
  if (chaves.includes('alcance') && (chaves.length !== 1 || !ALCANCES.includes(validado.alcance))) {
    throw new TypeError('alcance inválido');
  }
  return validado;
}

export function validarRegra(regra) {
  if (!objetoPlano(regra)) throw new TypeError('regra deve ser objeto plano');
  const chaves = Reflect.ownKeys(regra);
  const esperadas = ['papel', 'permissao', 'contexto', 'escopo'];
  if (chaves.length !== esperadas.length || esperadas.some(chave => !chaves.includes(chave))) {
    throw new TypeError('regra deve conter somente papel, permissao, contexto e escopo');
  }
  const valores = {};
  for (const chave of ['papel', 'permissao', 'contexto']) {
    const descritor = Object.getOwnPropertyDescriptor(regra, chave);
    if (!Object.hasOwn(descritor, 'value') || !texto(descritor.value)) {
      throw new TypeError(`${chave} deve ser texto não vazio`);
    }
    valores[chave] = descritor.value;
  }
  valores.escopo = validarEscopo(Object.getOwnPropertyDescriptor(regra, 'escopo').value);
  if (valores.permissao === 'todas' && valores.escopo.alcance !== 'qualquer') {
    throw new TypeError('todas exige alcance qualquer');
  }
  return valores;
}

export function validarFiltro({ papeis, contexto }) {
  if (!Array.isArray(papeis) || !papeis.every(texto) || !texto(contexto)) {
    throw new TypeError('filtro de política inválido');
  }
  return { papeis: [...new Set(papeis)], contexto };
}
