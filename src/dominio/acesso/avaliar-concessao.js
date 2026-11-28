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

function chaveEscopoValida(chave) {
  return typeof chave === 'string' && chave.trim().length > 0 && chave.trim() === chave;
}

function chavesExatas(valor, esperadas) {
  const chaves = Reflect.ownKeys(valor);
  return chaves.length === esperadas.length && esperadas.every(chave => chaves.includes(chave));
}

function escopoValido(escopo) {
  if (!objetoPlano(escopo) || Reflect.ownKeys(escopo).some(chave => !chaveEscopoValida(chave))) return false;
  const chaves = Reflect.ownKeys(escopo);
  return chaves.length > 0 && chaves.every(chave => {
    const descritor = Object.getOwnPropertyDescriptor(escopo, chave);
    return Object.hasOwn(descritor, 'value') && texto(descritor.value);
  });
}

function escoposIguais(escopo, alvo) {
  const chavesEscopo = Reflect.ownKeys(escopo);
  const chavesAlvo = Reflect.ownKeys(alvo);
  return chavesEscopo.length === chavesAlvo.length
    && chavesEscopo.every(chave => Object.hasOwn(alvo, chave)
      && propriedade(escopo, chave) === propriedade(alvo, chave));
}

/** Avalia apenas concessões explícitas já carregadas; não autentica nem resolve papéis. */
function avaliar(pedido) {
  if (!objetoPlano(pedido)) return false;
  const papeis = propriedade(pedido, 'papeis');
  const regras = propriedade(pedido, 'regras');
  const permissao = propriedade(pedido, 'permissao');
  const contexto = propriedade(pedido, 'contexto');
  const alvo = propriedade(pedido, 'alvo');
  if (!Array.isArray(papeis) || !papeis.every(texto) || !Array.isArray(regras)
      || !texto(permissao) || !texto(contexto) || !escopoValido(alvo)) return false;

  const papeisAtor = new Set(papeis);
  return regras.some(regra => {
    if (!objetoPlano(regra) || !chavesExatas(regra, ['papel', 'permissao', 'contexto', 'escopo'])) return false;
    const papel = propriedade(regra, 'papel');
    const permissaoRegra = propriedade(regra, 'permissao');
    const contextoRegra = propriedade(regra, 'contexto');
    const escopo = propriedade(regra, 'escopo');
    return texto(papel) && papeisAtor.has(papel)
      && permissaoRegra === permissao && contextoRegra === contexto
      && escopoValido(escopo) && escoposIguais(escopo, alvo);
  });
}

export function avaliarConcessao(pedido) {
  try {
    return avaliar(pedido);
  } catch {
    return false;
  }
}
