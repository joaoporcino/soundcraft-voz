import { exigirPermissaoDoPerfil, ID_PAPEL_ADMINISTRADOR } from '../dominio/acesso/perfis.js';
import { exigirEventoEditavel, ID_EVENTO_PADRAO } from '../dominio/eventos/evento-padrao.js';
import { criarParticipanteEvento } from '../dominio/eventos/participante-evento.js';
import { substituirUsosEquipamentoEvento } from '../dominio/eventos/uso-equipamento-evento.js';
import { criarPersistenciaEquipesSQLite } from './persistencia-equipes-sqlite.js';
import { verificarIndicesUnicos } from './sqlite-indices-unicos.js';
import { conexaoAprovada } from './conexoes-sqlite-aprovadas.js';

function exigirSuporte(id) {
  if (id === ID_EVENTO_PADRAO) throw new RangeError('armazenamento_sem_suporte');
}

const T_EVENTO = 'evento_local_experimental';
const T_PARTICIPANTE = 'evento_participante_experimental';
const T_PAPEL = 'evento_participante_papel_experimental';
const T_USO = 'evento_uso_equipamento_experimental';
const T_ULTIMO_EVENTO = 'ultimo_evento_local_experimental';
const T_REVISAO = 'evento_revisao_experimental';
import { garantirInativos, estaInativo } from './inativos-sqlite.js';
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

const MAX_REVISAO_SEGURA = Number.MAX_SAFE_INTEGER;

function sqlTriggersRevisao() {
  const incrementar = (eventoId) => `
    UPDATE ${T_REVISAO} SET contador = contador + 1
      WHERE evento_id = ${eventoId} AND contador < ${MAX_REVISAO_SEGURA};
    SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'revisao de evento ausente ou esgotada') END;`;
  const triggers = [
    [`${T_EVENTO}_revisao_ai`, `CREATE TRIGGER ${T_EVENTO}_revisao_ai AFTER INSERT ON ${T_EVENTO} BEGIN
      INSERT INTO ${T_REVISAO} (evento_id, contador) VALUES (NEW.id, 0);
      SELECT CASE WHEN last_insert_rowid() < 1 OR last_insert_rowid() > ${MAX_REVISAO_SEGURA}
        THEN RAISE(ABORT, 'incarnacao de evento esgotada') END;
    END`],
    [`${T_EVENTO}_revisao_bd`, `CREATE TRIGGER ${T_EVENTO}_revisao_bd BEFORE DELETE ON ${T_EVENTO} BEGIN
      DELETE FROM ${T_REVISAO} WHERE evento_id = OLD.id;
      SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'revisao de evento ausente') END;
    END`],
  ];

  for (const tabela of [T_PARTICIPANTE, T_PAPEL, T_USO]) {
    triggers.push([`${tabela}_revisao_ai`, `CREATE TRIGGER ${tabela}_revisao_ai AFTER INSERT ON ${tabela} BEGIN
      ${incrementar('NEW.evento_id')}
    END`]);
    triggers.push([`${tabela}_revisao_ad`, `CREATE TRIGGER ${tabela}_revisao_ad AFTER DELETE ON ${tabela} BEGIN
      ${incrementar('OLD.evento_id')}
    END`]);
    triggers.push([`${tabela}_revisao_au`, `CREATE TRIGGER ${tabela}_revisao_au AFTER UPDATE ON ${tabela} BEGIN
      ${incrementar('OLD.evento_id')}
      ${incrementar('NEW.evento_id')}
    END`]);
  }
  return triggers;
}

function normalizarSql(sql) {
  return sql.toLowerCase().replace(/\s+/g, ' ').trim().replace(/;?$/, '');
}

function garantirTriggersRevisao(db) {
  for (const [nome, sql] of sqlTriggersRevisao()) {
    const atual = db.prepare("SELECT sql FROM sqlite_schema WHERE type = 'trigger' AND name = ?").get(nome);
    if (atual === undefined) db.exec(sql);
    else if (normalizarSql(atual.sql) !== normalizarSql(sql)) {
      throw new Error(`definição de trigger incompatível: ${nome}`);
    }
  }
}

function lerRevisao(db, id) {
  const linha = db.prepare(`SELECT encarnacao, contador FROM ${T_REVISAO} WHERE evento_id = ?`).get(id);
  if (linha === undefined || !Number.isSafeInteger(linha.encarnacao) || linha.encarnacao < 1
      || !Number.isSafeInteger(linha.contador) || linha.contador < 0) {
    throw new Error('revisao ou incarnacao persistida de evento invalida');
  }
  return { encarnacao: linha.encarnacao, contador: linha.contador };
}

function emSnapshot(db, executar) {
  let iniciou = false;
  try {
    db.exec('BEGIN');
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

/** Persistência experimental de evento, escala e usos, somente em SQLite em memória. */
export function criarPersistenciaEventosSQLite(db, { inicializando = false } = {}) {
  if (!db || typeof db.exec !== 'function' || typeof db.prepare !== 'function') {
    throw new TypeError('conexão SQLite aberta deve ser fornecida');
  }
  const databases = db.prepare('PRAGMA database_list').all();
  if (databases.length === 0 || databases.some(banco => banco.name !== 'main' && banco.file !== '')
      || (databases.some(banco => banco.name === 'main' && banco.file !== '') && !conexaoAprovada(db))) {
    throw new TypeError('a conexão deve usar exclusivamente bancos SQLite em memória');
  }
  if (typeof inicializando !== 'boolean') throw new TypeError('inicializando deve ser booleano');
  const arquivo = databases.some(banco => banco.name === 'main' && banco.file !== '');
  if (arquivo && !inicializando) {
    const versao = db.prepare('PRAGMA user_version').get()?.user_version;
    const identidade = db.prepare("SELECT identidade, versao FROM _soundcraft_identidade").all();
    if (![2, 3, 4, 5, 6].includes(versao) || identidade.length !== 1 || identidade[0].identidade !== 'soundcraft-banco-local-v' + versao
        || identidade[0].versao !== versao) {
      throw new Error('banco em arquivo deve ter versão reconhecida antes de inicializar o adapter');
    }
  }
  db.exec('PRAGMA recursive_triggers=ON');
  if (db.prepare('PRAGMA recursive_triggers').get()?.recursive_triggers !== 1) {
    throw new Error('recursive_triggers precisa estar habilitado');
  }
  // A composição garante cadastros compartilhados na mesma conexão; não cria schemas paralelos.
  const equipes = criarPersistenciaEquipesSQLite(db);
  if (!equipes || db.prepare('PRAGMA foreign_keys').get()?.foreign_keys !== 1) {
    throw new Error('composição de cadastros ou chaves estrangeiras indisponível');
  }

  db.exec(`CREATE TABLE IF NOT EXISTS ${T_EVENTO} (
    id TEXT NOT NULL PRIMARY KEY
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${T_REVISAO} (
    encarnacao INTEGER PRIMARY KEY AUTOINCREMENT CHECK (encarnacao BETWEEN 1 AND ${MAX_REVISAO_SEGURA}),
    evento_id TEXT NOT NULL UNIQUE,
    contador INTEGER NOT NULL CHECK (typeof(contador) = 'integer' AND contador BETWEEN 0 AND ${MAX_REVISAO_SEGURA}),
    FOREIGN KEY (evento_id) REFERENCES ${T_EVENTO}(id)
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

  garantirTriggersRevisao(db);
  garantirInativos(db);

  colunas(db, T_EVENTO, [{ nome: 'id', tipo: 'TEXT', obrigatorio: true, chave: 1 }]);
  colunas(db, T_REVISAO, [
    { nome: 'encarnacao', tipo: 'INTEGER', obrigatorio: false, chave: 1 },
    { nome: 'evento_id', tipo: 'TEXT', obrigatorio: true, chave: 0 },
    { nome: 'contador', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
  ]);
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
  fks(db, T_REVISAO, [{ tabela: T_EVENTO, colunas: [['evento_id', 'id']] }]);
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
  verificarIndicesUnicos(db, T_REVISAO, [['evento_id']]);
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

  /** Se `alvo` tem o perfil e nenhuma outra pessoa ativa do evento o tem. */
  function ultimoAdministrador(evento, alvo) {
    return alvo.papeis.includes(ID_PAPEL_ADMINISTRADOR) && !evento.participantes.some((item) =>
      item.pessoa !== alvo.pessoa && item.papeis.includes(ID_PAPEL_ADMINISTRADOR)
      && !estaInativo(db, 'pessoa', item.pessoa));
  }

  return Object.freeze({
    criarEvento(dados) {
      if (dados?.id === ID_EVENTO_PADRAO) throw new RangeError('id_reservado');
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
          if (estaInativo(db, 'pessoa', p.pessoa)) throw new RangeError(`pessoa inativa: ${p.pessoa}`);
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
          if (estaInativo(db, 'equipamento', uso.equipamento)) throw new RangeError(`equipamento inativo: ${uso.equipamento}`);
        }
        inserirEvento.run(id);
        participantes.forEach((p, ordem) => {
          inserirParticipante.run(p.id, id, p.pessoa, ordem);
          p.papeis.forEach((papelId, ordemPapel) => inserirPapel.run(id, p.id, papelId, ordemPapel));
        });
        usosEquipamento.forEach((uso, ordem) => inserirUso.run(
          uso.id, id, uso.equipamento, uso.participante ?? null, ordem,
        ));
        const evento = consultar(id);
        lerRevisao(db, id);
        return copiar(evento);
      });
    },

    consultarEvento(eventoId) {
      exigirSuporte(eventoId);
      const id = texto(eventoId, 'id do evento');
      const retrato = emSnapshot(db, () => {
        if (db.prepare('PRAGMA foreign_key_check').all().length) {
          throw new Error('foram encontradas referências órfãs no SQLite em memória');
        }
        const evento = consultar(id);
        if (evento === undefined) return undefined;
        return { evento, revisao: lerRevisao(db, id) };
      });
      return retrato === undefined ? undefined : copiar(retrato.evento);
    },

    consultarEventoComRevisao(eventoId) {
      exigirSuporte(eventoId);
      const id = texto(eventoId, 'id do evento');
      const retrato = emSnapshot(db, () => {
        if (db.prepare('PRAGMA foreign_key_check').all().length) {
          throw new Error('foram encontradas referências órfãs no SQLite em memória');
        }
        const evento = consultar(id);
        if (evento === undefined) return undefined;
        return { evento, revisao: lerRevisao(db, id) };
      });
      return retrato === undefined ? undefined : copiar(retrato);
    },

    papeisDaPessoaNoEvento(evento, pessoa) {
      exigirSuporte(evento);
      const papeis = db.prepare(`SELECT DISTINCT papel_id FROM ${T_PAPEL} AS atribuicao
        JOIN ${T_PARTICIPANTE} AS participante
        ON participante.evento_id = atribuicao.evento_id AND participante.id = atribuicao.participante_id
        WHERE participante.evento_id = ? AND participante.pessoa_id = ? ORDER BY papel_id`);
      return papeis.all(evento, pessoa).map(({ papel_id }) => papel_id);
    },

    usaEquipamento(evento, equipamento) {
      exigirSuporte(evento);
      return db.prepare(`SELECT 1 FROM ${T_USO} WHERE evento_id = ? AND equipamento_id = ?`)
        .get(evento, equipamento) !== undefined;
    },

    pessoaEhUltimaComPapel(pessoa, papel) {
      const atribuicoes = db.prepare(`SELECT DISTINCT participante.evento_id FROM ${T_PAPEL} AS atribuicao
        JOIN ${T_PARTICIPANTE} AS participante
        ON participante.evento_id = atribuicao.evento_id AND participante.id = atribuicao.participante_id
        WHERE participante.pessoa_id = ? AND atribuicao.papel_id = ?`).all(pessoa, papel);
      return atribuicoes.some(({ evento_id }) => !consultar(evento_id).participantes.some((item) =>
        item.pessoa !== pessoa && item.papeis.includes(papel) && !estaInativo(db, "pessoa", item.pessoa)));
    },

    restaurarPapelOperador(evento, pessoa, papel) {
      exigirSuporte(evento);
      return transacionar(db, () => {
        const atual = consultar(evento);
        if (!atual) throw new RangeError("evento não encontrado");
        if (estaInativo(db, "pessoa", pessoa) || !db.prepare(`SELECT 1 FROM ${T_PESSOA} WHERE id = ?`).get(pessoa)) {
          throw new RangeError("pessoa ausente ou inativa");
        }
        if (atual.participantes.some((item) => item.papeis.includes(papel) && !estaInativo(db, "pessoa", item.pessoa))) {
          return false;
        }
        const encontrados = atual.participantes.filter((item) => item.pessoa === pessoa);
        if (encontrados.length > 1) throw new RangeError("participação ambígua");
        const participante = encontrados[0];
        const id = participante?.id ?? evento + "-" + pessoa;
        if (!participante) inserirParticipante.run(id, evento, pessoa, atual.participantes.length);
        inserirPapel.run(evento, id, papel, participante?.papeis.length ?? 0);
        return true;
      });
    },

    listarEventos() {
      return db.prepare(`SELECT id FROM ${T_EVENTO} ORDER BY id`).all().map(({ id }) => id);
    },

    adicionarParticipante(eventoId, dados) {
      exigirSuporte(eventoId);
      const id = texto(eventoId, 'id do evento');
      chaves(dados, ['id', 'pessoa', 'papeis'], 'participante');
      const participante = criarParticipanteEvento({
        id: dados.id, evento: id, pessoa: dados.pessoa, papeis: dados.papeis === undefined ? [] : dados.papeis,
      });
      return transacionar(db, () => {
        const atual = consultar(id);
        if (atual === undefined) throw new RangeError('evento não encontrado');
        if (atual.participantes.some(existente => existente.id === participante.id)) {
          throw new RangeError('id de participante repetido no evento');
        }
        if (db.prepare(`SELECT id FROM ${T_PESSOA} WHERE id = ?`).get(participante.pessoa) === undefined) {
          throw new ReferenceError(`pessoa não cadastrada: ${participante.pessoa}`);
        }
        if (estaInativo(db, 'pessoa', participante.pessoa)) throw new RangeError(`pessoa inativa: ${participante.pessoa}`);
        for (const papelId of participante.papeis) {
          if (db.prepare(`SELECT id FROM ${T_FUNCAO} WHERE id = ?`).get(papelId) === undefined) {
            throw new ReferenceError(`papel não cadastrado: ${papelId}`);
          }
        }
        inserirParticipante.run(participante.id, id, participante.pessoa, atual.participantes.length);
        participante.papeis.forEach((papelId, ordem) => inserirPapel.run(id, participante.id, papelId, ordem));
        return copiar(consultar(id));
      });
    },

    removerParticipante(eventoId, participanteId, { podeAtribuirAdministrador } = {}) {
      exigirSuporte(eventoId);
      const id = texto(eventoId, 'id do evento');
      const participante = texto(participanteId, 'id do participante');
      return transacionar(db, () => {
        const atual = consultar(id);
        if (atual === undefined) throw new RangeError('evento não encontrado');
        const alvo = atual.participantes.find((item) => item.id === participante);
        if (!alvo) throw new RangeError("participante não encontrado");
        for (const papel of alvo.papeis) exigirPermissaoDoPerfil(papel, podeAtribuirAdministrador);
        if (ultimoAdministrador(atual, alvo)) throw new RangeError("ultimo_administrador");
        db.prepare(`UPDATE ${T_USO} SET participante_id = NULL WHERE evento_id = ? AND participante_id = ?`).run(id, participante);
        db.prepare(`DELETE FROM ${T_PAPEL} WHERE evento_id = ? AND participante_id = ?`).run(id, participante);
        db.prepare(`DELETE FROM ${T_PARTICIPANTE} WHERE evento_id = ? AND id = ?`).run(id, participante);
        atual.participantes.filter(item => item.id !== participante).forEach((item, ordem) => {
          db.prepare(`UPDATE ${T_PARTICIPANTE} SET ordem = ? WHERE evento_id = ? AND id = ?`).run(ordem + 1000000, id, item.id);
        });
        atual.participantes.filter(item => item.id !== participante).forEach((item, ordem) => {
          db.prepare(`UPDATE ${T_PARTICIPANTE} SET ordem = ? WHERE evento_id = ? AND id = ?`).run(ordem, id, item.id);
        });
        return copiar(consultar(id));
      });
    },

    adicionarPapelParticipante(eventoId, participanteId, papel) {
      exigirSuporte(eventoId);
      return transacionar(db, () => {
        const atual = consultar(eventoId);
        const alvo = atual?.participantes.find((item) => item.id === participanteId);
        if (!alvo) throw new RangeError('participante não encontrado');
        if (db.prepare(`SELECT id FROM ${T_FUNCAO} WHERE id = ?`).get(papel) === undefined) {
          throw new ReferenceError(`papel não cadastrado: ${papel}`);
        }
        if (alvo.papeis.includes(papel)) throw new RangeError('papel já atribuído no evento');
        inserirPapel.run(eventoId, participanteId, papel, alvo.papeis.length);
        return copiar(consultar(eventoId));
      });
    },

    removerPapelParticipante(eventoId, participanteId, papel) {
      exigirSuporte(eventoId);
      return transacionar(db, () => {
        const atual = consultar(eventoId);
        const alvo = atual?.participantes.find((item) => item.id === participanteId);
        if (!alvo?.papeis.includes(papel)) throw new RangeError('papel não atribuído no evento');
        if (papel === ID_PAPEL_ADMINISTRADOR && ultimoAdministrador(atual, alvo)) {
          throw new RangeError('ultimo_administrador');
        }
        db.prepare(`DELETE FROM ${T_PAPEL} WHERE evento_id = ? AND participante_id = ?`).run(eventoId, participanteId);
        alvo.papeis.filter((item) => item !== papel)
          .forEach((item, ordem) => inserirPapel.run(eventoId, participanteId, item, ordem));
        return copiar(consultar(eventoId));
      });
    },

    removerUsoEquipamento(eventoId, usoId) {
      exigirSuporte(eventoId);
      const id = texto(eventoId, 'id do evento');
      const uso = texto(usoId, 'id do uso de equipamento');
      return transacionar(db, () => {
        const atual = consultar(id);
        if (atual === undefined) throw new RangeError('evento não encontrado');
        if (!atual.usosEquipamento.some(item => item.id === uso)) throw new RangeError('uso de equipamento não encontrado');
        db.prepare(`DELETE FROM ${T_USO} WHERE evento_id = ? AND id = ?`).run(id, uso);
        const restantes = atual.usosEquipamento.filter(item => item.id !== uso);
        restantes.forEach((item, ordem) => db.prepare(`UPDATE ${T_USO} SET ordem = ? WHERE evento_id = ? AND id = ?`).run(ordem + 1000000, id, item.id));
        restantes.forEach((item, ordem) => db.prepare(`UPDATE ${T_USO} SET ordem = ? WHERE evento_id = ? AND id = ?`).run(ordem, id, item.id));
        return copiar(consultar(id));
      });
    },

    adicionarUsoEquipamento(eventoId, dados) {
      exigirSuporte(eventoId);
      const id = texto(eventoId, 'id do evento');
      chaves(dados, ['id', 'equipamento', 'participante'], 'uso de equipamento');
      return transacionar(db, () => {
        const atual = consultar(id);
        if (atual === undefined) throw new RangeError('evento não encontrado');
        const novo = { id: dados.id, evento: id, equipamento: dados.equipamento };
        if (dados.participante !== undefined) novo.participante = dados.participante;
        const usos = substituirUsosEquipamentoEvento(id, [...atual.usosEquipamento, novo]);
        const uso = usos.at(-1);
        if (db.prepare(`SELECT id FROM ${T_EQUIPAMENTO} WHERE id = ?`).get(uso.equipamento) === undefined) {
          throw new ReferenceError(`equipamento não cadastrado: ${uso.equipamento}`);
        }
        if (estaInativo(db, 'equipamento', uso.equipamento)) throw new RangeError(`equipamento inativo: ${uso.equipamento}`);
        if (Object.hasOwn(uso, 'participante')
          && !atual.participantes.some(participante => participante.id === uso.participante)) {
          throw new ReferenceError(`participante não existe na escala do evento: ${uso.participante}`);
        }
        inserirUso.run(uso.id, id, uso.equipamento, uso.participante ?? null, atual.usosEquipamento.length);
        return copiar(consultar(id));
      });
    },

    excluirEvento(eventoId) {
      exigirEventoEditavel(eventoId);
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
      exigirEventoEditavel(eventoId);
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
        // A etapa trocada é do evento que era o atual: outro evento começa em passagem de som (etapa.md).
        if (db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'evento_etapa_atual_local'").get()) {
          db.prepare('DELETE FROM evento_etapa_atual_local WHERE evento <> ?').run(id);
        }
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

export { T_EVENTO, T_REVISAO, emSnapshot, lerRevisao, transacionar };
