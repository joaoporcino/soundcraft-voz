import { criarParticipanteEvento } from '../dominio/eventos/participante-evento.js';
import { substituirUsosEquipamentoEvento } from '../dominio/eventos/uso-equipamento-evento.js';
import { criarPersistenciaEquipesSQLite } from './persistencia-equipes-sqlite.js';
import { verificarIndicesUnicos } from './sqlite-indices-unicos.js';
import { conexaoAprovada } from './conexoes-sqlite-aprovadas.js';

const T_EVENTO = 'evento_local_experimental';
const T_PARTICIPANTE = 'evento_participante_experimental';
const T_PAPEL = 'evento_participante_papel_experimental';
const T_USO = 'evento_uso_equipamento_experimental';
const T_ULTIMO_EVENTO = 'ultimo_evento_local_experimental';
const T_PESSOA = 'pessoa_local_experimental';
const T_FUNCAO = 'papel_local_experimental';
const T_EQUIPAMENTO = 'equipamento_local_experimental';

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

function chaves(valor, permitidas, nome) {
  objeto(valor, nome);
  if (Reflect.ownKeys(valor).some(chave => !permitidas.includes(chave))) {
    throw new TypeError(`${nome} contém campo não permitido`);
  }
}

function colunas(db, tabela, esperadas) {
  const forma = db.prepare(`PRAGMA table_info(${tabela})`).all().map(c => ({
    nome: c.name, tipo: c.type, obrigatorio: c.notnull === 1, chave: c.pk,
  }));
  if (JSON.stringify(forma) !== JSON.stringify(esperadas)) {
    throw new Error(`schema experimental incompatível para ${tabela}`);
  }
}

function fks(db, tabela, esperadas) {
  const linhas = db.prepare(`PRAGMA foreign_key_list(${tabela})`).all();
  const grupos = new Map();
  for (const linha of linhas) {
    if (!Number.isInteger(linha.id) || !Number.isInteger(linha.seq)) {
      throw new Error(`agrupamento de chave estrangeira experimental inválido para ${tabela}`);
    }
    let grupo = grupos.get(linha.id);
    if (grupo === undefined) {
      grupo = {
        tabela: linha.table,
        atualizacao: linha.on_update,
        exclusao: linha.on_delete,
        correspondencia: linha.match,
        colunas: [],
      };
      grupos.set(linha.id, grupo);
    }
    if (grupo.tabela !== linha.table || grupo.atualizacao !== linha.on_update
        || grupo.exclusao !== linha.on_delete || grupo.correspondencia !== linha.match
        || grupo.colunas[linha.seq] !== undefined) {
      throw new Error(`agrupamento de chave estrangeira experimental inválido para ${tabela}`);
    }
    grupo.colunas[linha.seq] = [linha.from, linha.to];
  }
  const ordenar = lista => lista.map(grupo => ({
    tabela: grupo.tabela,
    atualizacao: grupo.atualizacao ?? 'NO ACTION',
    exclusao: grupo.exclusao ?? 'NO ACTION',
    correspondencia: grupo.correspondencia ?? 'NONE',
    colunas: grupo.colunas,
  })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const gruposAtuais = [...grupos.values()];
  if (gruposAtuais.some(grupo => grupo.colunas.length === 0
      || grupo.colunas.some(coluna => !Array.isArray(coluna) || coluna.length !== 2))) {
    throw new Error(`agrupamento de chave estrangeira experimental inválido para ${tabela}`);
  }
  const forma = ordenar(gruposAtuais);
  const esperado = ordenar(esperadas);
  if (JSON.stringify(forma) !== JSON.stringify(esperado)) {
    throw new Error(`chaves estrangeiras experimentais incompatíveis para ${tabela}`);
  }
}

function validarOrdem(ordem, contexto) {
  if (!Number.isSafeInteger(ordem) || ordem < 0) {
    throw new Error(`ordem persistida inválida em ${contexto}`);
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

/** Persistência experimental de evento, escala e usos, somente em SQLite em memória. */
export function criarPersistenciaEventosSQLite(db) {
  if (!db || typeof db.exec !== 'function' || typeof db.prepare !== 'function') {
    throw new TypeError('conexão SQLite aberta deve ser fornecida');
  }
  const databases = db.prepare('PRAGMA database_list').all();
  if (databases.length === 0 || databases.some(banco => banco.name !== 'main' && banco.file !== '')
      || (databases.some(banco => banco.name === 'main' && banco.file !== '') && !conexaoAprovada(db))) {
    throw new TypeError('a conexão deve usar exclusivamente bancos SQLite em memória');
  }
  // A composição garante cadastros compartilhados na mesma conexão; não cria schemas paralelos.
  const equipes = criarPersistenciaEquipesSQLite(db);
  if (!equipes || db.prepare('PRAGMA foreign_keys').get()?.foreign_keys !== 1) {
    throw new Error('composição de cadastros ou chaves estrangeiras indisponível');
  }

  db.exec(`CREATE TABLE IF NOT EXISTS ${T_EVENTO} (
    id TEXT NOT NULL PRIMARY KEY
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${T_PARTICIPANTE} (
    id TEXT NOT NULL,
    evento_id TEXT NOT NULL,
    pessoa_id TEXT NOT NULL,
    ordem INTEGER NOT NULL CHECK (ordem >= 0),
    PRIMARY KEY (evento_id, id),
    UNIQUE (evento_id, ordem),
    FOREIGN KEY (evento_id) REFERENCES ${T_EVENTO}(id),
    FOREIGN KEY (pessoa_id) REFERENCES ${T_PESSOA}(id)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${T_PAPEL} (
    evento_id TEXT NOT NULL,
    participante_id TEXT NOT NULL,
    papel_id TEXT NOT NULL,
    ordem INTEGER NOT NULL CHECK (ordem >= 0),
    PRIMARY KEY (evento_id, participante_id, papel_id),
    UNIQUE (evento_id, participante_id, ordem),
    FOREIGN KEY (evento_id, participante_id)
      REFERENCES ${T_PARTICIPANTE}(evento_id, id),
    FOREIGN KEY (papel_id) REFERENCES ${T_FUNCAO}(id)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${T_USO} (
    id TEXT NOT NULL,
    evento_id TEXT NOT NULL,
    equipamento_id TEXT NOT NULL,
    participante_id TEXT,
    ordem INTEGER NOT NULL CHECK (ordem >= 0),
    PRIMARY KEY (evento_id, id),
    UNIQUE (evento_id, ordem),
    FOREIGN KEY (evento_id) REFERENCES ${T_EVENTO}(id),
    FOREIGN KEY (equipamento_id) REFERENCES ${T_EQUIPAMENTO}(id),
    FOREIGN KEY (evento_id, participante_id)
      REFERENCES ${T_PARTICIPANTE}(evento_id, id)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${T_ULTIMO_EVENTO} (
    chave TEXT NOT NULL PRIMARY KEY CHECK (chave = 'ultimo'),
    evento_id TEXT NOT NULL,
    FOREIGN KEY (evento_id) REFERENCES ${T_EVENTO}(id)
  )`);

  colunas(db, T_EVENTO, [{ nome: 'id', tipo: 'TEXT', obrigatorio: true, chave: 1 }]);
  colunas(db, T_PARTICIPANTE, [
    { nome: 'id', tipo: 'TEXT', obrigatorio: true, chave: 2 },
    { nome: 'evento_id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'pessoa_id', tipo: 'TEXT', obrigatorio: true, chave: 0 },
    { nome: 'ordem', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
  ]);
  colunas(db, T_PAPEL, [
    { nome: 'evento_id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'participante_id', tipo: 'TEXT', obrigatorio: true, chave: 2 },
    { nome: 'papel_id', tipo: 'TEXT', obrigatorio: true, chave: 3 },
    { nome: 'ordem', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
  ]);
  colunas(db, T_USO, [
    { nome: 'id', tipo: 'TEXT', obrigatorio: true, chave: 2 },
    { nome: 'evento_id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'equipamento_id', tipo: 'TEXT', obrigatorio: true, chave: 0 },
    { nome: 'participante_id', tipo: 'TEXT', obrigatorio: false, chave: 0 },
    { nome: 'ordem', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
  ]);
  colunas(db, T_ULTIMO_EVENTO, [
    { nome: 'chave', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'evento_id', tipo: 'TEXT', obrigatorio: true, chave: 0 },
  ]);
  fks(db, T_PARTICIPANTE, [
    { tabela: T_EVENTO, colunas: [['evento_id', 'id']] },
    { tabela: T_PESSOA, colunas: [['pessoa_id', 'id']] },
  ]);
  fks(db, T_PAPEL, [
    { tabela: T_PARTICIPANTE, colunas: [['evento_id', 'evento_id'], ['participante_id', 'id']] },
    { tabela: T_FUNCAO, colunas: [['papel_id', 'id']] },
  ]);
  fks(db, T_USO, [
    { tabela: T_EVENTO, colunas: [['evento_id', 'id']] },
    { tabela: T_EQUIPAMENTO, colunas: [['equipamento_id', 'id']] },
    { tabela: T_PARTICIPANTE, colunas: [['evento_id', 'evento_id'], ['participante_id', 'id']] },
  ]);
  fks(db, T_ULTIMO_EVENTO, [
    { tabela: T_EVENTO, colunas: [['evento_id', 'id']] },
  ]);
  verificarIndicesUnicos(db, T_EVENTO, [['id']]);
  verificarIndicesUnicos(db, T_PARTICIPANTE, [['evento_id', 'id'], ['evento_id', 'ordem']]);
  verificarIndicesUnicos(db, T_PAPEL, [
    ['evento_id', 'participante_id', 'papel_id'], ['evento_id', 'participante_id', 'ordem'],
  ]);
  verificarIndicesUnicos(db, T_USO, [['evento_id', 'id'], ['evento_id', 'ordem']]);
  verificarIndicesUnicos(db, T_ULTIMO_EVENTO, [['chave']]);
  if (db.prepare('PRAGMA foreign_key_check').all().length) {
    throw new Error('foram encontradas referências órfãs no SQLite em memória');
  }

  const inserirEvento = db.prepare(`INSERT INTO ${T_EVENTO} (id) VALUES (?)`);
  const acharEvento = db.prepare(`SELECT id FROM ${T_EVENTO} WHERE id = ?`);
  const inserirParticipante = db.prepare(`INSERT INTO ${T_PARTICIPANTE}
    (id, evento_id, pessoa_id, ordem) VALUES (?, ?, ?, ?)`);
  const inserirPapel = db.prepare(`INSERT INTO ${T_PAPEL}
    (evento_id, participante_id, papel_id, ordem) VALUES (?, ?, ?, ?)`);
  const inserirUso = db.prepare(`INSERT INTO ${T_USO}
    (id, evento_id, equipamento_id, participante_id, ordem) VALUES (?, ?, ?, ?, ?)`);
  const excluirUsos = db.prepare(`DELETE FROM ${T_USO} WHERE evento_id = ?`);
  const excluirPapeis = db.prepare(`DELETE FROM ${T_PAPEL} WHERE evento_id = ?`);
  const excluirParticipantes = db.prepare(`DELETE FROM ${T_PARTICIPANTE} WHERE evento_id = ?`);
  const excluirEventoStmt = db.prepare(`DELETE FROM ${T_EVENTO} WHERE id = ?`);
  const acharUltimoEvento = db.prepare(`SELECT chave, evento_id FROM ${T_ULTIMO_EVENTO}`);
  const gravarUltimoEvento = db.prepare(`INSERT INTO ${T_ULTIMO_EVENTO} (chave, evento_id)
    VALUES ('ultimo', ?) ON CONFLICT(chave) DO UPDATE SET evento_id = excluded.evento_id`);
  const limparUltimoEvento = db.prepare(`DELETE FROM ${T_ULTIMO_EVENTO} WHERE evento_id = ?`);

  function consultarUltimoEvento() {
    const selecoes = acharUltimoEvento.all();
    if (selecoes.length === 0) return undefined;
    if (selecoes.length !== 1 || selecoes[0].chave !== 'ultimo'
        || typeof selecoes[0].evento_id !== 'string' || selecoes[0].evento_id.trim() === ''
        || acharEvento.get(selecoes[0].evento_id) === undefined) {
      throw new Error('referência persistida ao último evento inválida');
    }
    return selecoes[0].evento_id;
  }

  function consultar(id) {
    if (acharEvento.get(id) === undefined) return undefined;
    const participantes = db.prepare(`SELECT id, evento_id, pessoa_id, ordem FROM ${T_PARTICIPANTE}
      WHERE evento_id = ? ORDER BY ordem`).all(id).map(row => {
      validarOrdem(row.ordem, T_PARTICIPANTE);
      const papeis = db.prepare(`SELECT papel_id, ordem FROM ${T_PAPEL}
        WHERE evento_id = ? AND participante_id = ? ORDER BY ordem`).all(id, row.id).map(papel => {
        validarOrdem(papel.ordem, T_PAPEL);
        return papel.papel_id;
      });
      return { id: row.id, evento: row.evento_id, pessoa: row.pessoa_id, papeis };
    });
    const usosEquipamento = db.prepare(`SELECT id, evento_id, equipamento_id, participante_id, ordem
      FROM ${T_USO} WHERE evento_id = ? ORDER BY ordem`).all(id).map(row => {
      validarOrdem(row.ordem, T_USO);
      return {
        id: row.id,
        evento: row.evento_id,
        equipamento: row.equipamento_id,
        ...(row.participante_id === null ? {} : { participante: row.participante_id }),
      };
    });
    return { id, participantes, usosEquipamento };
  }

  return Object.freeze({
    criarEvento(dados) {
      chaves(dados, ['id', 'participantes', 'usosEquipamento'], 'dados do evento');
      const id = texto(dados.id, 'id do evento');
      const participantesRaw = dados.participantes === undefined ? [] : dados.participantes;
      const usosRaw = dados.usosEquipamento === undefined ? [] : dados.usosEquipamento;
      if (!Array.isArray(participantesRaw)) throw new TypeError('participantes deve ser lista');
      if (!Array.isArray(usosRaw)) throw new TypeError('usosEquipamento deve ser lista');
      const participantes = participantesRaw.map((p) => {
        chaves(p, ['id', 'evento', 'pessoa', 'papeis'], 'participante');
        const participante = criarParticipanteEvento(p);
        if (participante.evento !== id) throw new RangeError('participante pertence a outro evento');
        return participante;
      });
      const idsParticipantes = new Set();
      for (const participante of participantes) {
        if (idsParticipantes.has(participante.id)) throw new RangeError('id de participante repetido no evento');
        idsParticipantes.add(participante.id);
      }
      for (const uso of usosRaw) chaves(uso, ['id', 'evento', 'equipamento', 'participante'], 'uso de equipamento');
      const usosEquipamento = substituirUsosEquipamentoEvento(id, usosRaw);
      const participantesPorId = new Map(participantes.map(p => [p.id, p]));
      for (const uso of usosEquipamento) {
        if (Object.hasOwn(uso, 'participante')) {
          const participante = participantesPorId.get(uso.participante);
          if (!participante) throw new ReferenceError(`participante não existe na escala do evento: ${uso.participante}`);
        }
      }
      return transacionar(db, () => {
        if (acharEvento.get(id) !== undefined) throw new RangeError('ID de evento já cadastrado');
        for (const p of participantes) {
          if (db.prepare(`SELECT id FROM ${T_PESSOA} WHERE id = ?`).get(p.pessoa) === undefined) {
            throw new ReferenceError(`pessoa não cadastrada: ${p.pessoa}`);
          }
          for (const papelId of p.papeis) {
            if (db.prepare(`SELECT id FROM ${T_FUNCAO} WHERE id = ?`).get(papelId) === undefined) {
              throw new ReferenceError(`papel não cadastrado: ${papelId}`);
            }
          }
        }
        for (const uso of usosEquipamento) {
          if (db.prepare(`SELECT id FROM ${T_EQUIPAMENTO} WHERE id = ?`).get(uso.equipamento) === undefined) {
            throw new ReferenceError(`equipamento não cadastrado: ${uso.equipamento}`);
          }
        }
        inserirEvento.run(id);
        participantes.forEach((p, ordem) => {
          inserirParticipante.run(p.id, id, p.pessoa, ordem);
          p.papeis.forEach((papelId, ordemPapel) => inserirPapel.run(id, p.id, papelId, ordemPapel));
        });
        usosEquipamento.forEach((uso, ordem) => inserirUso.run(
          uso.id, id, uso.equipamento, uso.participante ?? null, ordem,
        ));
        return copiar(consultar(id));
      });
    },

    consultarEvento(eventoId) {
      const id = texto(eventoId, 'id do evento');
      if (db.prepare('PRAGMA foreign_key_check').all().length) {
        throw new Error('foram encontradas referências órfãs no SQLite em memória');
      }
      const evento = consultar(id);
      return evento === undefined ? undefined : copiar(evento);
    },

    excluirEvento(eventoId) {
      const id = texto(eventoId, 'id do evento');
      return transacionar(db, () => {
        if (acharEvento.get(id) === undefined) return false;
        limparUltimoEvento.run(id);
        excluirUsos.run(id);
        excluirPapeis.run(id);
        excluirParticipantes.run(id);
        const resultado = excluirEventoStmt.run(id);
        if (resultado.changes !== 1) throw new Error('evento não foi removido conforme esperado');
        if (db.prepare('PRAGMA foreign_key_check').all().length) {
          throw new Error('exclusão deixou referências órfãs no SQLite em memória');
        }
        return true;
      });
    },

    registrarUltimoEvento(eventoId) {
      const id = texto(eventoId, 'id do último evento');
      return transacionar(db, () => {
        if (db.prepare('PRAGMA foreign_key_check').all().length) {
          throw new Error('foram encontradas referências órfãs no SQLite em memória');
        }
        consultarUltimoEvento();
        if (acharEvento.get(id) === undefined) {
          throw new ReferenceError(`evento não cadastrado: ${id}`);
        }
        gravarUltimoEvento.run(id);
        return id;
      });
    },

    consultarUltimoEvento() {
      if (db.prepare('PRAGMA foreign_key_check').all().length) {
        throw new Error('foram encontradas referências órfãs no SQLite em memória');
      }
      return consultarUltimoEvento();
    },
  });
}
