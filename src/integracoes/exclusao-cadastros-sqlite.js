import { ID_PAPEL_ADMINISTRADOR } from '../dominio/acesso/perfis.js';
const T_PAPEL = 'papel_local_experimental';
const T_OPCAO_PAPEL = 'pessoa_opcao_papel_experimental';
const T_INTEGRANTE_PAPEL = 'equipe_integrante_papel_experimental';
const T_PARTICIPANTE_PAPEL = 'evento_participante_papel_experimental';

function texto(valor, nome) {
  if (typeof valor !== 'string' || valor.trim() === '') throw new TypeError(`${nome} inválido`);
  return valor;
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

/** Reatribui `ordem` 0..n-1 por grupo, em duas fases para não colidir com o índice único. */
function renumerar(db, tabela, colunasGrupo) {
  const grupo = colunasGrupo.join(', ');
  const linhas = db.prepare(`SELECT rowid AS r, ${grupo}, ordem FROM ${tabela} ORDER BY ${grupo}, ordem`).all();
  db.prepare(`UPDATE ${tabela} SET ordem = ordem + 1000000`).run();
  const atualizar = db.prepare(`UPDATE ${tabela} SET ordem = ? WHERE rowid = ?`);
  let anterior;
  let contador = 0;
  for (const linha of linhas) {
    const chave = JSON.stringify(colunasGrupo.map(coluna => linha[coluna]));
    contador = chave === anterior ? contador + 1 : 0;
    anterior = chave;
    atualizar.run(contador, linha.r);
  }
}

function verificarIntegridade(db) {
  if (db.prepare('PRAGMA foreign_key_check').all().length) {
    throw new Error('exclusão deixaria referências órfãs no SQLite');
  }
}

/**
 * Exclusão de papel (PU-14): o papel sai das opções das pessoas, dos papéis habituais de integrantes de equipe e dos
 * papéis de participantes de evento, sem excluir pessoas. Pessoa e equipamento não são excluídos: são inativados (PU-22).
 */
export function criarExclusaoCadastrosSQLite(db) {
  return Object.freeze({
    excluirPapel(papelId) {
      const id = texto(papelId, 'id do papel');
      return transacionar(db, () => {
        if (db.prepare(`SELECT id FROM ${T_PAPEL} WHERE id = ?`).get(id) === undefined) return false;
        if (id === ID_PAPEL_ADMINISTRADOR
          && db.prepare(`SELECT 1 FROM ${T_PARTICIPANTE_PAPEL} WHERE papel_id = ? LIMIT 1`).get(id) !== undefined) {
          return { estado: 'recusado', motivo: 'ultimo_administrador' };
        }
        db.prepare(`DELETE FROM ${T_OPCAO_PAPEL} WHERE papel_id = ?`).run(id);
        db.prepare(`DELETE FROM ${T_INTEGRANTE_PAPEL} WHERE papel_id = ?`).run(id);
        db.prepare(`DELETE FROM ${T_PARTICIPANTE_PAPEL} WHERE papel_id = ?`).run(id);
        renumerar(db, T_OPCAO_PAPEL, ['pessoa_id']);
        renumerar(db, T_INTEGRANTE_PAPEL, ['equipe_id', 'pessoa_id']);
        renumerar(db, T_PARTICIPANTE_PAPEL, ['evento_id', 'participante_id']);
        if (db.prepare(`DELETE FROM ${T_PAPEL} WHERE id = ?`).run(id).changes !== 1) throw new Error('papel não foi removido');
        verificarIntegridade(db);
        return true;
      });
    },
  });
}
