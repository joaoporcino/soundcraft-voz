const T_PESSOA = 'pessoa_local_experimental';
const T_PAPEL = 'papel_local_experimental';
const T_OPCAO_PAPEL = 'pessoa_opcao_papel_experimental';
const T_OPCAO_EQUIPAMENTO = 'pessoa_opcao_equipamento_experimental';
const T_EQUIPAMENTO = 'equipamento_local_experimental';
const T_PORTA = 'porta_local_embutida_experimental';
const T_INTEGRANTE = 'equipe_integrante_experimental';
const T_INTEGRANTE_PAPEL = 'equipe_integrante_papel_experimental';
const T_PARTICIPANTE = 'evento_participante_experimental';
const T_PARTICIPANTE_PAPEL = 'evento_participante_papel_experimental';
const T_USO = 'evento_uso_equipamento_experimental';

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
 * Exclusões que cruzam agregados (PU-14): excluir uma pessoa ou um equipamento esvazia os vínculos
 * que dependem dele e preserva as demais entidades. Em evento, o participante da pessoa é removido
 * e os usos de equipamento que o citavam ficam sem participante; o uso do equipamento excluído é removido.
 */
export function criarExclusaoCadastrosSQLite(db) {
  return Object.freeze({
    excluirPessoa(pessoaId) {
      const id = texto(pessoaId, 'id da pessoa');
      return transacionar(db, () => {
        if (db.prepare(`SELECT id FROM ${T_PESSOA} WHERE id = ?`).get(id) === undefined) return false;
        const equipes = db.prepare(`SELECT DISTINCT equipe_id FROM ${T_INTEGRANTE} WHERE pessoa_id = ?`).all(id);
        const participantes = db.prepare(`SELECT id, evento_id FROM ${T_PARTICIPANTE} WHERE pessoa_id = ?`).all(id);
        db.prepare(`DELETE FROM ${T_OPCAO_PAPEL} WHERE pessoa_id = ?`).run(id);
        db.prepare(`DELETE FROM ${T_OPCAO_EQUIPAMENTO} WHERE pessoa_id = ?`).run(id);
        db.prepare(`DELETE FROM ${T_INTEGRANTE_PAPEL} WHERE pessoa_id = ?`).run(id);
        db.prepare(`DELETE FROM ${T_INTEGRANTE} WHERE pessoa_id = ?`).run(id);
        for (const { id: participante, evento_id: evento } of participantes) {
          db.prepare(`UPDATE ${T_USO} SET participante_id = NULL WHERE evento_id = ? AND participante_id = ?`).run(evento, participante);
          db.prepare(`DELETE FROM ${T_PARTICIPANTE_PAPEL} WHERE evento_id = ? AND participante_id = ?`).run(evento, participante);
          db.prepare(`DELETE FROM ${T_PARTICIPANTE} WHERE evento_id = ? AND id = ?`).run(evento, participante);
        }
        if (equipes.length) renumerar(db, T_INTEGRANTE, ['equipe_id']);
        if (participantes.length) renumerar(db, T_PARTICIPANTE, ['evento_id']);
        if (db.prepare(`DELETE FROM ${T_PESSOA} WHERE id = ?`).run(id).changes !== 1) throw new Error('pessoa não foi removida');
        verificarIntegridade(db);
        return true;
      });
    },

    excluirPapel(papelId) {
      const id = texto(papelId, 'id do papel');
      return transacionar(db, () => {
        if (db.prepare(`SELECT id FROM ${T_PAPEL} WHERE id = ?`).get(id) === undefined) return false;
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

    excluirEquipamento(equipamentoId) {
      const id = texto(equipamentoId, 'id do equipamento');
      return transacionar(db, () => {
        if (db.prepare(`SELECT id FROM ${T_EQUIPAMENTO} WHERE id = ?`).get(id) === undefined) return false;
        const afetadas = db.prepare(`SELECT 1 FROM ${T_USO} WHERE equipamento_id = ?`).all(id).length;
        db.prepare(`DELETE FROM ${T_OPCAO_EQUIPAMENTO} WHERE equipamento_id = ?`).run(id);
        db.prepare(`DELETE FROM ${T_USO} WHERE equipamento_id = ?`).run(id);
        if (afetadas) renumerar(db, T_USO, ['evento_id']);
        db.prepare(`DELETE FROM ${T_PORTA} WHERE equipamento_id = ?`).run(id);
        if (db.prepare(`DELETE FROM ${T_EQUIPAMENTO} WHERE id = ?`).run(id).changes !== 1) throw new Error('equipamento não foi removido');
        verificarIntegridade(db);
        return true;
      });
    },
  });
}
