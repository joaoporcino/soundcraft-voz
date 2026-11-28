import { criarPersistenciaEventosSQLite } from '../integracoes/persistencia-eventos-sqlite.js';

const TABELAS = [
  'equipamento_local_experimental',
  'porta_local_embutida_experimental',
  'papel_local_experimental',
  'pessoa_local_experimental',
  'pessoa_opcao_papel_experimental',
  'pessoa_opcao_equipamento_experimental',
  'equipe_local_experimental',
  'equipe_integrante_experimental',
  'equipe_integrante_papel_experimental',
  'evento_local_experimental',
  'evento_participante_experimental',
  'evento_participante_papel_experimental',
  'evento_uso_equipamento_experimental',
];

function validarEntrada(db, equipamentoId) {
  if (!db || typeof db.exec !== 'function' || typeof db.prepare !== 'function') {
    throw new TypeError('conexão SQLite aberta deve ser fornecida');
  }
  if (typeof equipamentoId !== 'string' || equipamentoId.trim().length === 0) {
    throw new TypeError('id do equipamento deve ser texto não vazio');
  }
  const bancos = db.prepare('PRAGMA database_list').all();
  if (bancos.length === 0 || bancos.some(banco => banco.file !== '')) {
    throw new TypeError('a conexão deve usar exclusivamente bancos SQLite em memória');
  }
  const faltantes = TABELAS.filter((nome) => db.prepare(`SELECT 1 FROM sqlite_master
    WHERE type = 'table' AND name = ?`).get(nome) === undefined);
  if (faltantes.length) {
    throw new Error(`schemas SQLite experimentais devem estar inicializados: ${faltantes.join(', ')}`);
  }
  if (db.prepare('PRAGMA foreign_keys').get()?.foreign_keys !== 1) {
    throw new Error('chaves estrangeiras SQLite devem estar ativas');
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
      try { db.exec('ROLLBACK'); } catch { /* mantém o erro original */ }
    }
    throw erro;
  }
}

/** Remove um equipamento e suas associações somente na base experimental em memória. */
export function excluirEquipamentoSimulado({ db, equipamentoId } = {}) {
  validarEntrada(db, equipamentoId);
  // Confere a composição dos schemas sem inicializar tabelas ausentes.
  criarPersistenciaEventosSQLite(db);

  const localizar = db.prepare('SELECT id FROM equipamento_local_experimental WHERE id = ?');
  const removerOpcoes = db.prepare('DELETE FROM pessoa_opcao_equipamento_experimental WHERE equipamento_id = ?');
  const removerUsos = db.prepare('DELETE FROM evento_uso_equipamento_experimental WHERE equipamento_id = ?');
  const removerPortas = db.prepare('DELETE FROM porta_local_embutida_experimental WHERE equipamento_id = ?');
  const removerEquipamento = db.prepare('DELETE FROM equipamento_local_experimental WHERE id = ?');

  return transacionar(db, () => {
    if (localizar.get(equipamentoId) === undefined) return false;
    removerOpcoes.run(equipamentoId);
    removerUsos.run(equipamentoId);
    removerPortas.run(equipamentoId);
    const removido = removerEquipamento.run(equipamentoId);
    if (removido.changes !== 1) throw new Error('equipamento não foi removido conforme esperado');
    if (db.prepare('PRAGMA foreign_key_check').all().length > 0) {
      throw new Error('exclusão deixou referências órfãs no SQLite em memória');
    }
    return true;
  });
}
