const T_INATIVO = 'cadastro_inativo_experimental';

/**
 * Inativação de pessoa e equipamento (PU-22): o cadastro permanece, mas deixa de ser oferecido em
 * novos eventos, equipes e associações. Eventos já existentes mantêm seus vínculos.
 */
export function garantirInativos(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS ${T_INATIVO} (
    tipo TEXT NOT NULL CHECK (tipo IN ('pessoa', 'equipamento')),
    id TEXT NOT NULL,
    PRIMARY KEY (tipo, id)
  )`);
}

export function estaInativo(db, tipo, id) {
  return db.prepare(`SELECT 1 AS x FROM ${T_INATIVO} WHERE tipo = ? AND id = ?`).get(tipo, id) !== undefined;
}

export function listarInativos(db, tipo) {
  return new Set(db.prepare(`SELECT id FROM ${T_INATIVO} WHERE tipo = ?`).all(tipo).map(({ id }) => id));
}

/** Devolve true se mudou o estado; atua numa transação do chamador. */
export function definirInativo(db, tipo, id, inativo) {
  const sql = inativo
    ? `INSERT OR IGNORE INTO ${T_INATIVO} (tipo, id) VALUES (?, ?)`
    : `DELETE FROM ${T_INATIVO} WHERE tipo = ? AND id = ?`;
  return db.prepare(sql).run(tipo, id).changes === 1;
}
