import {
  adicionarIntegrante as adicionarIntegranteDominio,
  criarEquipe as criarEquipeDominio,
  substituirPapeisHabituais as substituirPapeisDominio,
} from '../dominio/pessoas/equipe.js';
import { criarPersistenciaPessoasSQLite } from './persistencia-pessoas-sqlite.js';
import { verificarFksSQLite } from './persistencia-equipamentos-sqlite.js';
import { verificarIndicesUnicos } from './sqlite-indices-unicos.js';

const TABELA_EQUIPE = 'equipe_local_experimental';
const TABELA_INTEGRANTE = 'equipe_integrante_experimental';
const TABELA_PAPEL_INTEGRANTE = 'equipe_integrante_papel_experimental';
const TABELA_PESSOA = 'pessoa_local_experimental';
const TABELA_PAPEL = 'papel_local_experimental';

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

function chavesPermitidas(valor, permitidas, nome) {
  objeto(valor, nome);
  if (Reflect.ownKeys(valor).some(chave => !permitidas.includes(chave))) {
    throw new TypeError(`${nome} contém campo não permitido`);
  }
}

function validarMembros(dados) {
  if (dados.integrantes === undefined) return;
  if (!Array.isArray(dados.integrantes)) throw new TypeError('integrantes deve ser lista');
  for (const integrante of dados.integrantes) {
    chavesPermitidas(integrante, ['pessoa', 'papeis'], 'integrante');
    if (!Object.hasOwn(integrante, 'pessoa') || !Object.hasOwn(integrante, 'papeis')) {
      throw new TypeError('integrante deve conter pessoa e papeis');
    }
  }
}

function validarColunas(db, tabela, esperadas) {
  const colunas = db.prepare(`PRAGMA table_info(${tabela})`).all();
  const forma = colunas.map(coluna => ({
    nome: coluna.name,
    tipo: coluna.type,
    obrigatorio: coluna.notnull === 1,
    chave: coluna.pk,
  }));
  if (JSON.stringify(forma) !== JSON.stringify(esperadas)) {
    throw new Error(`schema experimental incompatível para ${tabela}`);
  }
}

function transacionar(db, executar) {
  let iniciou = false;
  try {
    db.exec('BEGIN IMMEDIATE');
    iniciou = true;
    const resultado = executar();
    db.exec('COMMIT');
    iniciou = false;
    return resultado;
  } catch (erro) {
    if (iniciou) {
      try { db.exec('ROLLBACK'); } catch { /* preserva o erro original */ }
    }
    throw erro;
  }
}

function copiar(valor) {
  return structuredClone(valor);
}

/** Persistência experimental de equipe, com referências aos cadastros locais existentes. */
export function criarPersistenciaEquipesSQLite(db) {
  // Compõe os schemas existentes; não cria tabelas próprias de pessoa ou papel.
  const pessoas = criarPersistenciaPessoasSQLite(db);
  if (db.prepare('PRAGMA foreign_keys').get()?.foreign_keys !== 1) {
    throw new Error('chaves estrangeiras SQLite não estão ativas');
  }

  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_EQUIPE} (
    id TEXT NOT NULL PRIMARY KEY,
    codigo TEXT NOT NULL,
    nome TEXT NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_INTEGRANTE} (
    equipe_id TEXT NOT NULL,
    ordem INTEGER NOT NULL CHECK (ordem >= 0),
    pessoa_id TEXT NOT NULL,
    PRIMARY KEY (equipe_id, pessoa_id),
    UNIQUE (equipe_id, ordem),
    FOREIGN KEY (equipe_id) REFERENCES ${TABELA_EQUIPE}(id),
    FOREIGN KEY (pessoa_id) REFERENCES ${TABELA_PESSOA}(id)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_PAPEL_INTEGRANTE} (
    equipe_id TEXT NOT NULL,
    pessoa_id TEXT NOT NULL,
    ordem INTEGER NOT NULL CHECK (ordem >= 0),
    papel_id TEXT NOT NULL,
    PRIMARY KEY (equipe_id, pessoa_id, papel_id),
    UNIQUE (equipe_id, pessoa_id, ordem),
    FOREIGN KEY (equipe_id, pessoa_id)
      REFERENCES ${TABELA_INTEGRANTE}(equipe_id, pessoa_id),
    FOREIGN KEY (papel_id) REFERENCES ${TABELA_PAPEL}(id)
  )`);

  validarColunas(db, TABELA_EQUIPE, [
    { nome: 'id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'codigo', tipo: 'TEXT', obrigatorio: true, chave: 0 },
    { nome: 'nome', tipo: 'TEXT', obrigatorio: true, chave: 0 },
  ]);
  validarColunas(db, TABELA_INTEGRANTE, [
    { nome: 'equipe_id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'ordem', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
    { nome: 'pessoa_id', tipo: 'TEXT', obrigatorio: true, chave: 2 },
  ]);
  validarColunas(db, TABELA_PAPEL_INTEGRANTE, [
    { nome: 'equipe_id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'pessoa_id', tipo: 'TEXT', obrigatorio: true, chave: 2 },
    { nome: 'ordem', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
    { nome: 'papel_id', tipo: 'TEXT', obrigatorio: true, chave: 3 },
  ]);
  verificarFksSQLite(db, TABELA_INTEGRANTE, [
    { tabela: TABELA_EQUIPE, colunas: [['equipe_id', 'id']] },
    { tabela: TABELA_PESSOA, colunas: [['pessoa_id', 'id']] },
  ]);
  verificarFksSQLite(db, TABELA_PAPEL_INTEGRANTE, [
    { tabela: TABELA_INTEGRANTE, colunas: [['equipe_id', 'equipe_id'], ['pessoa_id', 'pessoa_id']] },
    { tabela: TABELA_PAPEL, colunas: [['papel_id', 'id']] },
  ]);
  verificarIndicesUnicos(db, TABELA_EQUIPE, [['id']]);
  verificarIndicesUnicos(db, TABELA_INTEGRANTE, [['equipe_id', 'pessoa_id'], ['equipe_id', 'ordem']]);
  verificarIndicesUnicos(db, TABELA_PAPEL_INTEGRANTE, [
    ['equipe_id', 'pessoa_id', 'papel_id'], ['equipe_id', 'pessoa_id', 'ordem'],
  ]);

  const inserirEquipe = db.prepare(`INSERT INTO ${TABELA_EQUIPE} (id, codigo, nome) VALUES (?, ?, ?)`);
  const consultarEquipeStmt = db.prepare(`SELECT id, codigo, nome FROM ${TABELA_EQUIPE} WHERE id = ?`);
  const inserirIntegrante = db.prepare(`INSERT INTO ${TABELA_INTEGRANTE} (equipe_id, ordem, pessoa_id) VALUES (?, ?, ?)`);
  const inserirPapel = db.prepare(`INSERT INTO ${TABELA_PAPEL_INTEGRANTE}
    (equipe_id, pessoa_id, ordem, papel_id) VALUES (?, ?, ?, ?)`);
  const listarIntegrantes = db.prepare(`SELECT pessoa_id FROM ${TABELA_INTEGRANTE}
    WHERE equipe_id = ? ORDER BY ordem`);
  const contarIntegrantes = db.prepare(`SELECT COUNT(*) AS total FROM ${TABELA_INTEGRANTE}
    WHERE equipe_id = ?`);
  const listarPapeis = db.prepare(`SELECT papel_id FROM ${TABELA_PAPEL_INTEGRANTE}
    WHERE equipe_id = ? AND pessoa_id = ? ORDER BY ordem`);
  const removerPapeis = db.prepare(`DELETE FROM ${TABELA_PAPEL_INTEGRANTE}
    WHERE equipe_id = ? AND pessoa_id = ?`);

  function lerEquipe(id) {
    if (db.prepare('PRAGMA foreign_key_check').all().length > 0) {
      throw new Error('foram encontradas referências órfãs no SQLite em memória');
    }
    const linha = consultarEquipeStmt.get(id);
    if (linha === undefined) return undefined;
    const integrantes = listarIntegrantes.all(id).map(({ pessoa_id: pessoaId }) => ({
      pessoa: pessoaId,
      papeis: listarPapeis.all(id, pessoaId).map(({ papel_id: papelId }) => papelId),
    }));
    return criarEquipeDominio({ id: linha.id, codigo: linha.codigo, nome: linha.nome, integrantes });
  }

  function exigirPessoa(id) {
    if (pessoas.consultarPessoa(id) === undefined) throw new ReferenceError(`pessoa não cadastrada: ${id}`);
    if (!pessoas.estaAtiva(id)) throw new RangeError(`pessoa inativa: ${id}`);
  }

  function exigirPapeis(papeis) {
    for (const papelId of papeis) {
      if (pessoas.consultarPapel(papelId) === undefined) throw new ReferenceError(`papel não cadastrado: ${papelId}`);
    }
  }

  function validarReferencias(integrantes) {
    for (const integrante of integrantes) {
      exigirPessoa(integrante.pessoa);
      exigirPapeis(integrante.papeis);
    }
  }

  function gravarIntegrantes(equipe) {
    equipe.integrantes.forEach((integrante, ordemIntegrante) => {
      inserirIntegrante.run(equipe.id, ordemIntegrante, integrante.pessoa);
      integrante.papeis.forEach((papelId, ordemPapel) => {
        inserirPapel.run(equipe.id, integrante.pessoa, ordemPapel, papelId);
      });
    });
  }

  return Object.freeze({
    criarEquipe(dados) {
      chavesPermitidas(dados, ['id', 'codigo', 'nome', 'integrantes'], 'dados da equipe');
      validarMembros(dados);
      const equipe = criarEquipeDominio(dados);
      return transacionar(db, () => {
        if (consultarEquipeStmt.get(equipe.id) !== undefined) throw new RangeError('ID de equipe já cadastrado');
        validarReferencias(equipe.integrantes);
        inserirEquipe.run(equipe.id, equipe.codigo, equipe.nome);
        gravarIntegrantes(equipe);
        return copiar(lerEquipe(equipe.id));
      });
    },

    consultarEquipe(equipeId) {
      const id = texto(equipeId, 'id da equipe');
      const equipe = lerEquipe(id);
      return equipe === undefined ? undefined : copiar(equipe);
    },

    listarEquipes() {
      return db.prepare(`SELECT id, codigo, nome FROM ${TABELA_EQUIPE} ORDER BY id`).all()
        .map(({ id, codigo, nome }) => ({ id, codigo, nome }));
    },

    atualizarEquipe(equipeId, dados) {
      const id = texto(equipeId, 'id da equipe');
      chavesPermitidas(dados, ['codigo', 'nome'], 'dados da equipe');
      return transacionar(db, () => {
        const atual = lerEquipe(id);
        if (atual === undefined) throw new RangeError('equipe não encontrada');
        const nova = criarEquipeDominio({
          id, codigo: dados.codigo ?? atual.codigo, nome: dados.nome ?? atual.nome, integrantes: atual.integrantes,
        });
        db.prepare(`UPDATE ${TABELA_EQUIPE} SET codigo = ?, nome = ? WHERE id = ?`).run(nova.codigo, nova.nome, id);
        return copiar(lerEquipe(id));
      });
    },

    removerIntegrante(equipeId, pessoaId) {
      const idEquipe = texto(equipeId, 'id da equipe');
      const idPessoa = texto(pessoaId, 'id da pessoa');
      return transacionar(db, () => {
        const atual = lerEquipe(idEquipe);
        if (atual === undefined) throw new RangeError('equipe não encontrada');
        if (!atual.integrantes.some(integrante => integrante.pessoa === idPessoa)) {
          throw new RangeError('pessoa não é integrante da equipe');
        }
        db.prepare(`DELETE FROM ${TABELA_PAPEL_INTEGRANTE} WHERE equipe_id = ?`).run(idEquipe);
        db.prepare(`DELETE FROM ${TABELA_INTEGRANTE} WHERE equipe_id = ?`).run(idEquipe);
        gravarIntegrantes({ id: idEquipe, integrantes: atual.integrantes.filter(integrante => integrante.pessoa !== idPessoa) });
        return copiar(lerEquipe(idEquipe));
      });
    },

    excluirEquipe(equipeId) {
      const id = texto(equipeId, 'id da equipe');
      return transacionar(db, () => {
        if (lerEquipe(id) === undefined) return false;
        db.prepare(`DELETE FROM ${TABELA_PAPEL_INTEGRANTE} WHERE equipe_id = ?`).run(id);
        db.prepare(`DELETE FROM ${TABELA_INTEGRANTE} WHERE equipe_id = ?`).run(id);
        db.prepare(`DELETE FROM ${TABELA_EQUIPE} WHERE id = ?`).run(id);
        return true;
      });
    },

    adicionarIntegrante(equipeId, pessoaId, papeis = []) {
      const idEquipe = texto(equipeId, 'id da equipe');
      const idPessoa = texto(pessoaId, 'id da pessoa');
      return transacionar(db, () => {
        const atual = lerEquipe(idEquipe);
        if (atual === undefined) throw new RangeError('equipe não encontrada');
        exigirPessoa(idPessoa);
        const equipe = adicionarIntegranteDominio(atual, idPessoa, papeis);
        const novoIntegrante = equipe.integrantes.at(-1);
        exigirPapeis(novoIntegrante.papeis);
        inserirIntegrante.run(idEquipe, contarIntegrantes.get(idEquipe).total, idPessoa);
        novoIntegrante.papeis.forEach((papelId, ordem) => inserirPapel.run(idEquipe, idPessoa, ordem, papelId));
        return copiar(lerEquipe(idEquipe));
      });
    },

    substituirPapeisHabituais(equipeId, pessoaId, papeis) {
      const idEquipe = texto(equipeId, 'id da equipe');
      const idPessoa = texto(pessoaId, 'id da pessoa');
      return transacionar(db, () => {
        const atual = lerEquipe(idEquipe);
        if (atual === undefined) throw new RangeError('equipe não encontrada');
        const equipe = substituirPapeisDominio(atual, idPessoa, papeis);
        const papeisNovos = equipe.integrantes.find(integrante => integrante.pessoa === idPessoa).papeis;
        exigirPapeis(papeisNovos);
        removerPapeis.run(idEquipe, idPessoa);
        papeisNovos.forEach((papelId, ordem) => inserirPapel.run(idEquipe, idPessoa, ordem, papelId));
        return copiar(lerEquipe(idEquipe));
      });
    },
  });
}
