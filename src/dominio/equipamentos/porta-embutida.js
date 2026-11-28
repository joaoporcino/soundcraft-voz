import { validarFuncaoAudio } from './funcao-audio.js';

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

function validarPorta(porta) {
  objeto(porta, 'porta');
  return {
    codigo: textoNaoVazio(porta.codigo, 'codigo'),
    nome: textoNaoVazio(porta.nome, 'nome'),
    funcaoAudio: validarFuncaoAudio(porta.funcaoAudio),
  };
}

/** Cria uma representação local mínima de porta; campos adicionais são ignorados. */
export function criarPortaEmbutida(porta) {
  return validarPorta(porta);
}

function validarEquipamento(equipamento) {
  objeto(equipamento, 'equipamento');
  if (!Array.isArray(equipamento.portas)) {
    throw new TypeError('equipamento.portas deve ser uma lista');
  }
  if (equipamento.portas.length === 0) {
    throw new RangeError('equipamento deve possuir ao menos uma porta');
  }

  const codigos = new Set();
  const portas = equipamento.portas.map((porta) => {
    const portaValidada = validarPorta(porta);
    if (codigos.has(portaValidada.codigo)) {
      throw new RangeError('codigo de porta duplicado no equipamento');
    }
    codigos.add(portaValidada.codigo);
    return portaValidada;
  });
  return portas;
}

/** Localiza uma porta somente pelo código local do equipamento fornecido. */
export function localizarPorta(equipamento, codigo) {
  const codigoProcurado = textoNaoVazio(codigo, 'codigo');
  const portas = validarEquipamento(equipamento);
  return portas.find((porta) => porta.codigo === codigoProcurado);
}
