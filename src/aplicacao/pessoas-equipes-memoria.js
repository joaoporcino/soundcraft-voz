import {
  adicionarOpcaoEquipamento,
  adicionarOpcaoPapel,
  criarPessoa,
} from '../dominio/pessoas/pessoa.js';
import {
  adicionarIntegrante as adicionarIntegranteDominio,
  criarEquipe,
  substituirPapeisHabituais as substituirPapeisDominio,
} from '../dominio/pessoas/equipe.js';

function objeto(valor, nome) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError(`${nome} deve ser objeto`);
  }
  return valor;
}

function id(valor, nome) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${nome} deve ser ID textual não vazio`);
  }
  return valor;
}

function idsSemeados(valores, nome) {
  if (!Array.isArray(valores)) throw new TypeError(`${nome} deve ser lista`);
  const resultado = new Set();
  for (const valor of valores) {
    const referencia = id(valor, nome);
    if (resultado.has(referencia)) throw new RangeError(`${nome} contém ID duplicado`);
    resultado.add(referencia);
  }
  return resultado;
}

function chavesPermitidas(valor, permitidas, nome) {
  objeto(valor, nome);
  for (const chave of Object.keys(valor)) {
    if (!permitidas.includes(chave)) throw new TypeError(`${nome} contém campo não permitido: ${chave}`);
  }
  if (Object.keys(valor).length === 0) throw new TypeError(`${nome} não pode estar vazio`);
}

function copia(valor) {
  return structuredClone(valor);
}

export class RepositorioPessoasEquipesMemoria {
  #pessoas = new Map();
  #equipes = new Map();
  #papeis;
  #equipamentos;

  constructor(referencias = {}) {
    const valor = objeto(referencias, 'referências');
    for (const chave of Object.keys(valor)) {
      if (!['papeis', 'equipamentos'].includes(chave)) {
        throw new TypeError(`referências contém campo não permitido: ${chave}`);
      }
    }
    this.#papeis = idsSemeados(valor.papeis === undefined ? [] : valor.papeis, 'papéis semeados');
    this.#equipamentos = idsSemeados(valor.equipamentos === undefined ? [] : valor.equipamentos, 'equipamentos semeados');
  }

  #validarReferenciasPessoa(pessoa) {
    for (const papel of pessoa.papeis) {
      if (!this.#papeis.has(papel)) throw new ReferenceError(`papel não encontrado nas referências em memória: ${papel}`);
    }
    for (const equipamento of pessoa.equipamentos) {
      if (!this.#equipamentos.has(equipamento)) {
        throw new ReferenceError(`equipamento não encontrado nas referências em memória: ${equipamento}`);
      }
    }
  }

  #validarReferenciasEquipe(equipe) {
    for (const integrante of equipe.integrantes) {
      if (!this.#pessoas.has(integrante.pessoa)) {
        throw new ReferenceError(`pessoa não encontrada no repositório em memória: ${integrante.pessoa}`);
      }
      for (const papel of integrante.papeis) {
        if (!this.#papeis.has(papel)) {
          throw new ReferenceError(`papel não encontrado nas referências em memória: ${papel}`);
        }
      }
    }
  }

  criarPessoa(dados) {
    chavesPermitidas(dados, ['id', 'nome', 'papeis', 'equipamentos'], 'dados da pessoa');
    const pessoa = criarPessoa(dados);
    if (this.#pessoas.has(pessoa.id)) throw new RangeError('ID de pessoa já cadastrado');
    this.#validarReferenciasPessoa(pessoa);
    this.#pessoas.set(pessoa.id, copia(pessoa));
    return copia(pessoa);
  }

  consultarPessoa(pessoaId) {
    const chave = id(pessoaId, 'id da pessoa');
    const pessoa = this.#pessoas.get(chave);
    return pessoa === undefined ? undefined : copia(pessoa);
  }

  alterarPessoa(pessoaId, alteracoes) {
    const chave = id(pessoaId, 'id da pessoa');
    chavesPermitidas(alteracoes, ['nome'], 'alterações da pessoa');
    const atual = this.#pessoas.get(chave);
    if (atual === undefined) throw new RangeError('pessoa não encontrada');
    const pessoa = criarPessoa({ ...atual, ...alteracoes });
    this.#validarReferenciasPessoa(pessoa);
    this.#pessoas.set(chave, copia(pessoa));
    return copia(pessoa);
  }

  associarOpcaoPapel(pessoaId, papelId) {
    const chave = id(pessoaId, 'id da pessoa');
    const papel = id(papelId, 'id do papel');
    const atual = this.#pessoas.get(chave);
    if (atual === undefined) throw new RangeError('pessoa não encontrada');
    if (!this.#papeis.has(papel)) throw new ReferenceError(`papel não encontrado nas referências em memória: ${papel}`);
    const pessoa = adicionarOpcaoPapel(atual, papel);
    this.#pessoas.set(chave, copia(pessoa));
    return copia(pessoa);
  }

  associarOpcaoEquipamento(pessoaId, equipamentoId) {
    const chave = id(pessoaId, 'id da pessoa');
    const equipamento = id(equipamentoId, 'id do equipamento');
    const atual = this.#pessoas.get(chave);
    if (atual === undefined) throw new RangeError('pessoa não encontrada');
    if (!this.#equipamentos.has(equipamento)) {
      throw new ReferenceError(`equipamento não encontrado nas referências em memória: ${equipamento}`);
    }
    const pessoa = adicionarOpcaoEquipamento(atual, equipamento);
    this.#pessoas.set(chave, copia(pessoa));
    return copia(pessoa);
  }

  criarEquipe(dados) {
    chavesPermitidas(dados, ['id', 'codigo', 'nome', 'integrantes'], 'dados da equipe');
    const equipe = criarEquipe(dados);
    if (this.#equipes.has(equipe.id)) throw new RangeError('ID de equipe já cadastrado');
    this.#validarReferenciasEquipe(equipe);
    this.#equipes.set(equipe.id, copia(equipe));
    return copia(equipe);
  }

  consultarEquipe(equipeId) {
    const chave = id(equipeId, 'id da equipe');
    const equipe = this.#equipes.get(chave);
    return equipe === undefined ? undefined : copia(equipe);
  }

  alterarEquipe(equipeId, alteracoes) {
    const chave = id(equipeId, 'id da equipe');
    chavesPermitidas(alteracoes, ['codigo', 'nome', 'integrantes'], 'alterações da equipe');
    const atual = this.#equipes.get(chave);
    if (atual === undefined) throw new RangeError('equipe não encontrada');
    const equipe = criarEquipe({ ...atual, ...alteracoes });
    this.#validarReferenciasEquipe(equipe);
    this.#equipes.set(chave, copia(equipe));
    return copia(equipe);
  }

  adicionarIntegrante(equipeId, pessoaId, papeis) {
    const chave = id(equipeId, 'id da equipe');
    const pessoa = id(pessoaId, 'id da pessoa');
    const atual = this.#equipes.get(chave);
    if (atual === undefined) throw new RangeError('equipe não encontrada');
    if (!this.#pessoas.has(pessoa)) throw new ReferenceError(`pessoa não encontrada no repositório em memória: ${pessoa}`);
    const equipe = adicionarIntegranteDominio(atual, pessoa, papeis);
    this.#validarReferenciasEquipe(equipe);
    this.#equipes.set(chave, copia(equipe));
    return copia(equipe);
  }

  substituirPapeisHabituais(equipeId, pessoaId, papeis) {
    const chave = id(equipeId, 'id da equipe');
    const pessoa = id(pessoaId, 'id da pessoa');
    const atual = this.#equipes.get(chave);
    if (atual === undefined) throw new RangeError('equipe não encontrada');
    if (!this.#pessoas.has(pessoa)) throw new ReferenceError(`pessoa não encontrada no repositório em memória: ${pessoa}`);
    const equipe = substituirPapeisDominio(atual, pessoa, papeis);
    this.#validarReferenciasEquipe(equipe);
    this.#equipes.set(chave, copia(equipe));
    return copia(equipe);
  }
}
