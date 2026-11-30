import { openSync, closeSync, existsSync, statSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { criarPersistenciaEventosSQLite } from './persistencia-eventos-sqlite.js';
import { criarPersistenciaEquipamentosSQLite } from './persistencia-equipamentos-sqlite.js';
import { criarPersistenciaPessoasSQLite } from './persistencia-pessoas-sqlite.js';
import { criarPersistenciaEquipesSQLite } from './persistencia-equipes-sqlite.js';
import { aprovarConexao, revogarConexao } from './conexoes-sqlite-aprovadas.js';

const IDENTIDADE = 'soundcraft-banco-local-v1';
const VERSAO = 1;
const META = '_soundcraft_identidade';

function nomesTabelas(db) {
  return db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(x => x.name);
}
function verificarAttach(db) {
  const bases = db.prepare('PRAGMA database_list').all();
  if (bases.some(b => b.name !== 'main' && b.file !== '')) throw new Error('bancos SQLite anexados em arquivo não são aceitos');
}
function schemaMemoria() {
  const db = new DatabaseSync(':memory:');
  try { criarPersistenciaEventosSQLite(db); return nomesTabelas(db); } finally { db.close(); }
}
function inicializar(db, tabelas) {
  db.exec('PRAGMA foreign_keys=ON');
  criarPersistenciaEventosSQLite(db);
  db.exec(`CREATE TABLE ${META} (identidade TEXT NOT NULL, versao INTEGER NOT NULL)`);
  db.prepare(`INSERT INTO ${META} VALUES (?, ?)`).run(IDENTIDADE, VERSAO);
  db.exec(`PRAGMA user_version=${VERSAO}`);
  if (JSON.stringify(nomesTabelas(db)) !== JSON.stringify([...tabelas, META].sort())) throw new Error('schema inicial inesperado');
}
function validar(db, tabelas) {
  verificarAttach(db);
  const nomes = nomesTabelas(db);
  if (JSON.stringify(nomes) !== JSON.stringify([...tabelas, META].sort())) throw new Error('conjunto de tabelas incompatível');
  const meta = db.prepare(`SELECT identidade, versao FROM ${META}`).all();
  if (meta.length !== 1 || meta[0].identidade !== IDENTIDADE || meta[0].versao !== VERSAO
      || db.prepare('PRAGMA user_version').get().user_version !== VERSAO) throw new Error('identidade ou versão do banco incompatível');
  if (db.prepare('PRAGMA integrity_check').all().some(r => r.integrity_check !== 'ok')
      || db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('integridade SQLite inválida');
}

/** Cria exclusivamente um banco local vazio ou reabre somente um banco Soundcraft reconhecido. */
export function criarBancoLocalSQLite(caminho, { criar = false } = {}) {
  if (typeof caminho !== 'string' || !caminho.trim() || caminho === ':memory:') throw new TypeError('caminho de arquivo deve ser informado');
  if (typeof criar !== 'boolean') throw new TypeError('criar deve ser booleano');
  const tabelas = schemaMemoria();
  let reservado = false;
  if (criar) {
    let fd;
    try { fd = openSync(caminho, 'wx'); reservado = true; } catch (e) { if (e.code === 'EEXIST') throw new Error('arquivo existente recusado', { cause: e }); throw e; }
    finally { if (fd !== undefined) closeSync(fd); }
  } else {
    if (!existsSync(caminho) || !statSync(caminho).isFile()) throw new Error('arquivo de banco reconhecido não existe');
    // Validação inicial em modo somente leitura evita inicializar um banco estranho.
    const leitura = new DatabaseSync(caminho, { readOnly: true });
    try { validar(leitura, tabelas); } finally { leitura.close(); }
  }
  const db = new DatabaseSync(caminho);
  try {
    verificarAttach(db);
    aprovarConexao(db);
    if (reservado) inicializar(db, tabelas);
    else validar(db, tabelas);
    const repositorioEventos = criarPersistenciaEventosSQLite(db);
    const equipamentos = criarPersistenciaEquipamentosSQLite(db);
    const pessoas = criarPersistenciaPessoasSQLite(db);
    const equipes = criarPersistenciaEquipesSQLite(db);
    let fechado = false;
    return Object.freeze({
      db,
      eventos: repositorioEventos,
      equipamentos,
      pessoas,
      equipes,
      fechar() { if (!fechado) { revogarConexao(db); db.close(); fechado = true; } },
    });
  } catch (e) { revogarConexao(db); try { db.close(); } catch { /* fechamento best-effort; o erro original e relancado */ } throw e; }
}
