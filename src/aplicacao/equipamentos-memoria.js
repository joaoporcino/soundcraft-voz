import { criarPortaEmbutida, localizarPorta } from '../dominio/equipamentos/porta-embutida.js';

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

function validarChaves(valor, chaves, nome) {
  objeto(valor, nome);
  if (Object.keys(valor).some((chave) => !chaves.includes(chave))) {
    throw new TypeError(`${nome} contém campo não permitido`);
  }
}

function copiar(valor) {
  return structuredClone(valor);
}

/** Protótipo local em memória; não executa operações em equipamentos físicos. */
export class RepositorioEquipamentosMemoria {
  #equipamentos = new Map();

  #conexoes = new Map();

  cadastrarEquipamento(dados) {
    validarChaves(dados, ['id', 'nome', 'tipo', 'portas'], 'equipamento');
    const id = textoNaoVazio(dados.id, 'id');
    const nome = textoNaoVazio(dados.nome, 'nome');
    const tipo = textoNaoVazio(dados.tipo, 'tipo');
    if (!Array.isArray(dados.portas)) {
      throw new TypeError('portas deve ser lista');
    }
    if (dados.portas.length === 0) {
      throw new RangeError('equipamento deve possuir ao menos uma porta');
    }
    if (this.#equipamentos.has(id)) {
      throw new RangeError('id de equipamento duplicado');
    }

    const equipamento = {
      id,
      nome,
      tipo,
      portas: dados.portas.map(criarPortaEmbutida),
    };
    // O domínio valida códigos únicos no escopo do equipamento.
    localizarPorta(equipamento, equipamento.portas[0].codigo);
    this.#equipamentos.set(id, equipamento);
    return copiar(equipamento);
  }

  consultarEquipamento(id) {
    const idValidado = textoNaoVazio(id, 'id');
    const equipamento = this.#equipamentos.get(idValidado);
    return equipamento === undefined ? undefined : copiar(equipamento);
  }

  conectarPortas(dados) {
    validarChaves(dados, ['id', 'extremidadeA', 'extremidadeB'], 'conexao');
    const id = textoNaoVazio(dados.id, 'id');
    if (this.#conexoes.has(id)) {
      throw new RangeError('id de conexao duplicado');
    }
    const extremidadeA = this.#validarExtremidade(dados.extremidadeA, 'extremidadeA');
    const extremidadeB = this.#validarExtremidade(dados.extremidadeB, 'extremidadeB');
    const conexao = { id, extremidadeA, extremidadeB };
    this.#conexoes.set(id, conexao);
    return copiar(conexao);
  }

  consultarConexao(id) {
    const idValidado = textoNaoVazio(id, 'id');
    const conexao = this.#conexoes.get(idValidado);
    return conexao === undefined ? undefined : copiar(conexao);
  }

  #validarExtremidade(valor, nome) {
    validarChaves(valor, ['equipamento', 'porta'], nome);
    const equipamentoId = textoNaoVazio(valor.equipamento, `${nome}.equipamento`);
    const codigoPorta = textoNaoVazio(valor.porta, `${nome}.porta`);
    const equipamento = this.#equipamentos.get(equipamentoId);
    if (equipamento === undefined) {
      throw new ReferenceError(`${nome}: equipamento inexistente`);
    }
    if (localizarPorta(equipamento, codigoPorta) === undefined) {
      throw new ReferenceError(`${nome}: porta inexistente no equipamento`);
    }
    return { equipamento: equipamentoId, porta: codigoPorta };
  }
}
