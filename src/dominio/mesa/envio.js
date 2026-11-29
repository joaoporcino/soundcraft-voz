// Intenções locais: não são comandos, observações ou autorização.
function texto(valor, nome) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${nome} deve ser texto não vazio`);
  }
  return valor;
}

function objeto(valor, nome) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError(`${nome} deve ser objeto`);
  }
  return valor;
}

function alvoValido(alvo) {
  objeto(alvo, 'alvo');
  return {
    mesa: texto(alvo.mesa, 'mesa'),
    canal: texto(alvo.canal, 'canal'),
    saida: texto(alvo.saida, 'saída'),
  };
}

function capacidadeSuportada(capacidade) {
  objeto(capacidade, 'capacidade');
  if (capacidade.suportado !== true) {
    throw new RangeError('capacidade indisponível ou desconhecida');
  }
}

export function criarIntencaoNivel(alvo, nivel, capacidade) {
  const destino = alvoValido(alvo);
  objeto(nivel, 'nível');
  capacidadeSuportada(capacidade);
  const unidade = texto(nivel.unidade, 'unidade do nível');
  const unidadeCapacidade = texto(capacidade.unidade, 'unidade da capacidade');
  if (!Number.isFinite(nivel.valor) || !Number.isFinite(capacidade.minimo)
      || !Number.isFinite(capacidade.maximo) || capacidade.minimo > capacidade.maximo) {
    throw new TypeError('nível ou limites inválidos');
  }
  if (unidade !== unidadeCapacidade || nivel.valor < capacidade.minimo || nivel.valor > capacidade.maximo) {
    throw new RangeError('nível incompatível com a capacidade');
  }
  return { tipo: 'nivel', alvo: destino, nivel: { valor: nivel.valor, unidade } };
}

export function criarIntencaoMute(alvo, mute, capacidade) {
  const destino = alvoValido(alvo);
  if (typeof mute !== 'boolean') throw new TypeError('mute deve ser booleano');
  capacidadeSuportada(capacidade);
  return { tipo: 'mute', alvo: destino, mute };
}

export function criarIntencaoPrePosFader(alvo, modo, capacidade) {
  const destino = alvoValido(alvo);
  capacidadeSuportada(capacidade);
  if (!['PRE', 'POST'].includes(modo)) throw new TypeError('modo deve ser PRE ou POST');
  if (!Array.isArray(capacidade.modosPermitidos) || !capacidade.modosPermitidos.every((item) => ['PRE', 'POST'].includes(item))) {
    throw new TypeError('modos de capacidade inválidos');
  }
  if (!capacidade.modosPermitidos.includes(modo)) throw new RangeError('modo incompatível com a capacidade');
  return { tipo: 'pre_pos_fader', alvo: destino, modo };
}
