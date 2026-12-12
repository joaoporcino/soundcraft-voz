import {
  adicionarOpcaoEquipamento,
  adicionarOpcaoPapel,
  criarPessoa,
} from '../dominio/pessoas/pessoa.js';
import { criarPapel } from '../dominio/pessoas/papel.js';
import { criarPersistenciaEquipamentosSQLite, verificarFksSQLite } from './persistencia-equipamentos-sqlite.js';
import { garantirInativos, estaInativo, listarInativos, definirInativo } from './inativos-sqlite.js';
import { verificarIndicesUnicos } from './sqlite-indices-unicos.js';

const TABELA_PAPEL = 'papel_local_experimental';
const TABELA_PESSOA = 'pessoa_local_experimental';
const TABELA_OPCAO_PAPEL = 'pessoa_opcao_papel_experimental';
const TABELA_OPCAO_EQUIPAMENTO = 'pessoa_opcao_equipamento_experimental';
const TABELA_EQUIPAMENTO = 'equipamento_local_experimental';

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

function validarChavesOpcionais(valor, permitidas, nome) {
  objeto(valor, nome);
  if (Reflect.ownKeys(valor).some(chave => !permitidas.includes(chave))) {
    throw new TypeError(`${nome} contém campo não permitido`);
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
      try { db.exec('ROLLBACK'); } catch { /* preserva o erro que iniciou o rollback */ }
    }
    throw erro;
  }
}

function verificarColunas(db, tabela, esperadas) {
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

function verificarIntegridadeReferencial(db) {
  const violacoes = db.prepare('PRAGMA foreign_key_check').all();
  if (violacoes.length > 0) {
    throw new Error('foram encontradas referências órfãs no SQLite em memória');
  }
}

function copiar(valor) {
  return structuredClone(valor);
}

/** Persistência experimental de pessoa/papel, acoplada ao adapter de equipamento em memória. */
export function criarPersistenciaPessoasSQLite(db) {
  // Este adapter compõe o schema existente de equipamentos na mesma conexão; não o duplica.
  const equipamentos = criarPersistenciaEquipamentosSQLite(db);
  garantirInativos(db);
  if (db.prepare('PRAGMA foreign_keys').get()?.foreign_keys !== 1) {
    throw new Error('chaves estrangeiras SQLite não estão ativas');
  }

  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_PAPEL} (
    id TEXT NOT NULL PRIMARY KEY,
    codigo TEXT NOT NULL,
    nome TEXT NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_PESSOA} (
    id TEXT NOT NULL PRIMARY KEY,
    nome TEXT NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_OPCAO_PAPEL} (
    pessoa_id TEXT NOT NULL,
    ordem INTEGER NOT NULL CHECK (ordem >= 0),
    papel_id TEXT NOT NULL,
    PRIMARY KEY (pessoa_id, papel_id),
    UNIQUE (pessoa_id, ordem),
    FOREIGN KEY (pessoa_id) REFERENCES ${TABELA_PESSOA}(id),
    FOREIGN KEY (papel_id) REFERENCES ${TABELA_PAPEL}(id)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_OPCAO_EQUIPAMENTO} (
    pessoa_id TEXT NOT NULL,
    ordem INTEGER NOT NULL CHECK (ordem >= 0),
    equipamento_id TEXT NOT NULL,
    PRIMARY KEY (pessoa_id, equipamento_id),
    UNIQUE (pessoa_id, ordem),
    FOREIGN KEY (pessoa_id) REFERENCES ${TABELA_PESSOA}(id),
    FOREIGN KEY (equipamento_id) REFERENCES ${TABELA_EQUIPAMENTO}(id)
  )`);

  verificarColunas(db, TABELA_PAPEL, [
    { nome: 'id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'codigo', tipo: 'TEXT', obrigatorio: true, chave: 0 },
    { nome: 'nome', tipo: 'TEXT', obrigatorio: true, chave: 0 },
  ]);
  verificarColunas(db, TABELA_PESSOA, [
    { nome: 'id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'nome', tipo: 'TEXT', obrigatorio: true, chave: 0 },
  ]);
  verificarColunas(db, TABELA_OPCAO_PAPEL, [
    { nome: 'pessoa_id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'ordem', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
    { nome: 'papel_id', tipo: 'TEXT', obrigatorio: true, chave: 2 },
  ]);
  verificarColunas(db, TABELA_OPCAO_EQUIPAMENTO, [
    { nome: 'pessoa_id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'ordem', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
    { nome: 'equipamento_id', tipo: 'TEXT', obrigatorio: true, chave: 2 },
  ]);
  verificarFksSQLite(db, TABELA_OPCAO_PAPEL, [
    { tabela: TABELA_PESSOA, colunas: [['pessoa_id', 'id']] },
    { tabela: TABELA_PAPEL, colunas: [['papel_id', 'id']] },
  ]);
  verificarFksSQLite(db, TABELA_OPCAO_EQUIPAMENTO, [
    { tabela: TABELA_PESSOA, colunas: [['pessoa_id', 'id']] },
    { tabela: TABELA_EQUIPAMENTO, colunas: [['equipamento_id', 'id']] },
  ]);
  verificarIndicesUnicos(db, TABELA_PAPEL, [['id']]);
  verificarIndicesUnicos(db, TABELA_PESSOA, [['id']]);
  verificarIndicesUnicos(db, TABELA_OPCAO_PAPEL, [['pessoa_id', 'papel_id'], ['pessoa_id', 'ordem']]);
  verificarIndicesUnicos(db, TABELA_OPCAO_EQUIPAMENTO, [['pessoa_id', 'equipamento_id'], ['pessoa_id', 'ordem']]);
  verificarIntegridadeReferencial(db);

  const inserirPapel = db.prepare(`INSERT INTO ${TABELA_PAPEL} (id, codigo, nome) VALUES (?, ?, ?)`);
  const consultarPapelStmt = db.prepare(`SELECT id, codigo, nome FROM ${TABELA_PAPEL} WHERE id = ?`);
  const inserirPessoa = db.prepare(`INSERT INTO ${TABELA_PESSOA} (id, nome) VALUES (?, ?)`);
  const consultarPessoaStmt = db.prepare(`SELECT id, nome FROM ${TABELA_PESSOA} WHERE id = ?`);
  const inserirOpcaoPapel = db.prepare(`INSERT INTO ${TABELA_OPCAO_PAPEL} (pessoa_id, ordem, papel_id) VALUES (?, ?, ?)`);
  const inserirOpcaoEquipamento = db.prepare(`INSERT INTO ${TABELA_OPCAO_EQUIPAMENTO}
    (pessoa_id, ordem, equipamento_id) VALUES (?, ?, ?)`);
  const listarPapeis = db.prepare(`SELECT papel_id FROM ${TABELA_OPCAO_PAPEL}
    WHERE pessoa_id = ? ORDER BY ordem`);
  const listarEquipamentos = db.prepare(`SELECT equipamento_id FROM ${TABELA_OPCAO_EQUIPAMENTO}
    WHERE pessoa_id = ? ORDER BY ordem`);

  function lerPapel(id) {
    const linha = consultarPapelStmt.get(id);
    return linha === undefined ? undefined : criarPapel(linha);
  }

  function lerPessoa(id) {
    const linha = consultarPessoaStmt.get(id);
    if (linha === undefined) return undefined;
    const papeis = listarPapeis.all(id).map(({ papel_id: papelId }) => papelId);
    const equipamentosIds = listarEquipamentos.all(id).map(({ equipamento_id: equipamentoId }) => equipamentoId);
    if (papeis.some(papelId => consultarPapelStmt.get(papelId) === undefined)
        || equipamentosIds.some(equipamentoId => equipamentos.consultarEquipamento(equipamentoId) === undefined)) {
      throw new Error('pessoa persistida referencia papel ou equipamento inexistente');
    }
    return criarPessoa({ id: linha.id, nome: linha.nome, papeis, equipamentos: equipamentosIds });
  }

  function exigirPapel(id) {
    if (consultarPapelStmt.get(id) === undefined) throw new ReferenceError(`papel não cadastrado: ${id}`);
  }

  function exigirEquipamento(id) {
    if (equipamentos.consultarEquipamento(id) === undefined) {
      throw new ReferenceError(`equipamento não cadastrado: ${id}`);
    }
  }

  function alterarAtividade(pessoaId, inativar, autorizar) {
    const id = texto(pessoaId, 'id da pessoa');
    return transacionar(db, () => {
      if (lerPessoa(id) === undefined) throw new RangeError('pessoa não encontrada');
      if (autorizar && !autorizar(id)) throw new RangeError('ultimo_administrador');
      definirInativo(db, 'pessoa', id, inativar);
      return { id, ativa: !inativar };
    });
  }

  return Object.freeze({
    cadastrarPapel(dados) {
      const papel = criarPapel(dados);
      return transacionar(db, () => {
        if (consultarPapelStmt.get(papel.id) !== undefined) throw new RangeError('ID de papel já cadastrado');
        inserirPapel.run(papel.id, papel.codigo, papel.nome);
        return lerPapel(papel.id);
      });
    },

    listarPapeis() {
      return db.prepare(`SELECT id, codigo, nome FROM ${TABELA_PAPEL} ORDER BY id`).all()
        .map(({ id, codigo, nome }) => ({ id, codigo, nome }));
    },

    atualizarPapel(papelId, dados) {
      const id = texto(papelId, 'id do papel');
      if (dados === null || typeof dados !== 'object' || Array.isArray(dados)
        || Reflect.ownKeys(dados).some(chave => !['codigo', 'nome'].includes(chave))) {
        throw new TypeError('dados do papel contêm campo não permitido');
      }
      return transacionar(db, () => {
        const atual = lerPapel(id);
        if (atual === undefined) throw new RangeError('papel não encontrado');
        const novo = criarPapel({ id, codigo: dados.codigo ?? atual.codigo, nome: dados.nome ?? atual.nome });
        db.prepare(`UPDATE ${TABELA_PAPEL} SET codigo = ?, nome = ? WHERE id = ?`).run(novo.codigo, novo.nome, id);
        return lerPapel(id);
      });
    },

    consultarPapel(papelId) {
      const id = texto(papelId, 'id do papel');
      verificarIntegridadeReferencial(db);
      return lerPapel(id);
    },

    cadastrarPessoa(dados) {
      validarChavesOpcionais(dados, ['id', 'nome', 'papeis', 'equipamentos'], 'dados da pessoa');
      const pessoa = criarPessoa(dados);
      return transacionar(db, () => {
        if (consultarPessoaStmt.get(pessoa.id) !== undefined) throw new RangeError('ID de pessoa já cadastrado');
        for (const papelId of pessoa.papeis) exigirPapel(papelId);
        for (const equipamentoId of pessoa.equipamentos) exigirEquipamento(equipamentoId);
        inserirPessoa.run(pessoa.id, pessoa.nome);
        pessoa.papeis.forEach((papelId, ordem) => inserirOpcaoPapel.run(pessoa.id, ordem, papelId));
        pessoa.equipamentos.forEach((equipamentoId, ordem) => inserirOpcaoEquipamento.run(pessoa.id, ordem, equipamentoId));
        return lerPessoa(pessoa.id);
      });
    },

    consultarPessoa(pessoaId) {
      const id = texto(pessoaId, 'id da pessoa');
      verificarIntegridadeReferencial(db);
      const pessoa = lerPessoa(id);
      return pessoa === undefined ? undefined : copiar(pessoa);
    },

    listarPessoas({ incluirInativas = false } = {}) {
      verificarIntegridadeReferencial(db);
      const inativas = listarInativos(db, 'pessoa');
      return db.prepare(`SELECT id, nome FROM ${TABELA_PESSOA} ORDER BY id`).all()
        .map(({ id, nome }) => ({ id, nome, ativa: !inativas.has(id) }))
        .filter(({ ativa }) => incluirInativas || ativa);
    },

    estaAtiva(pessoaId) {
      const id = texto(pessoaId, 'id da pessoa');
      return lerPessoa(id) !== undefined && !estaInativo(db, 'pessoa', id);
    },

    inativarPessoa(pessoaId, { autorizar } = {}) {
      return alterarAtividade(pessoaId, true, autorizar);
    },

    reativarPessoa(pessoaId) {
      return alterarAtividade(pessoaId, false);
    },

    removerOpcaoPapel(pessoaId, papelId) {
      const idPessoa = texto(pessoaId, 'id da pessoa');
      const idPapel = texto(papelId, 'id do papel');
      return transacionar(db, () => {
        const pessoa = lerPessoa(idPessoa);
        if (pessoa === undefined) throw new RangeError('pessoa não encontrada');
        if (!pessoa.papeis.includes(idPapel)) throw new RangeError('papel não associado à pessoa');
        db.prepare(`DELETE FROM ${TABELA_OPCAO_PAPEL} WHERE pessoa_id = ?`).run(idPessoa);
        pessoa.papeis.filter(papel => papel !== idPapel)
          .forEach((papel, ordem) => inserirOpcaoPapel.run(idPessoa, ordem, papel));
        return lerPessoa(idPessoa);
      });
    },

    removerOpcaoEquipamento(pessoaId, equipamentoId) {
      const idPessoa = texto(pessoaId, 'id da pessoa');
      const idEquipamento = texto(equipamentoId, 'id do equipamento');
      return transacionar(db, () => {
        const pessoa = lerPessoa(idPessoa);
        if (pessoa === undefined) throw new RangeError('pessoa não encontrada');
        if (!pessoa.equipamentos.includes(idEquipamento)) throw new RangeError('equipamento não associado à pessoa');
        db.prepare(`DELETE FROM ${TABELA_OPCAO_EQUIPAMENTO} WHERE pessoa_id = ?`).run(idPessoa);
        pessoa.equipamentos.filter(equipamento => equipamento !== idEquipamento)
          .forEach((equipamento, ordem) => inserirOpcaoEquipamento.run(idPessoa, ordem, equipamento));
        return lerPessoa(idPessoa);
      });
    },

    atualizarPessoa(pessoaId, dados) {
      const id = texto(pessoaId, 'id da pessoa');
      validarChavesOpcionais(dados, ['nome'], 'dados da pessoa');
      return transacionar(db, () => {
        const atual = lerPessoa(id);
        if (atual === undefined) throw new RangeError('pessoa não encontrada');
        const nova = criarPessoa({ id, nome: dados.nome, papeis: atual.papeis, equipamentos: atual.equipamentos });
        db.prepare(`UPDATE ${TABELA_PESSOA} SET nome = ? WHERE id = ?`).run(nova.nome, id);
        return lerPessoa(id);
      });
    },

    associarOpcaoPapel(pessoaId, papelId) {
      const idPessoa = texto(pessoaId, 'id da pessoa');
      const idPapel = texto(papelId, 'id do papel');
      return transacionar(db, () => {
        const pessoa = lerPessoa(idPessoa);
        if (pessoa === undefined) throw new RangeError('pessoa não encontrada');
        exigirPapel(idPapel);
        const alterada = adicionarOpcaoPapel(pessoa, idPapel);
        inserirOpcaoPapel.run(idPessoa, alterada.papeis.length - 1, idPapel);
        return lerPessoa(idPessoa);
      });
    },

    associarOpcaoEquipamento(pessoaId, equipamentoId) {
      const idPessoa = texto(pessoaId, 'id da pessoa');
      const idEquipamento = texto(equipamentoId, 'id do equipamento');
      return transacionar(db, () => {
        const pessoa = lerPessoa(idPessoa);
        if (pessoa === undefined) throw new RangeError('pessoa não encontrada');
        exigirEquipamento(idEquipamento);
        if (estaInativo(db, 'equipamento', idEquipamento)) throw new RangeError('equipamento inativo');
        const alterada = adicionarOpcaoEquipamento(pessoa, idEquipamento);
        inserirOpcaoEquipamento.run(idPessoa, alterada.equipamentos.length - 1, idEquipamento);
        return lerPessoa(idPessoa);
      });
    },
  });
}
