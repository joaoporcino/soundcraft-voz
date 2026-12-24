import { openSync, closeSync, existsSync, fstatSync, lstatSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { criarPersistenciaEventosSQLite } from './persistencia-eventos-sqlite.js';
import { criarPersistenciaEquipamentosSQLite } from './persistencia-equipamentos-sqlite.js';
import { criarPersistenciaPessoasSQLite } from './persistencia-pessoas-sqlite.js';
import { criarPersistenciaEquipesSQLite } from './persistencia-equipes-sqlite.js';
import { criarPersistenciaAcessoSQLite } from './persistencia-acesso-sqlite.js';
import { criarExclusaoCadastrosSQLite } from './exclusao-cadastros-sqlite.js';
import { aprovarConexao, revogarConexao } from './conexoes-sqlite-aprovadas.js';

import {
  criarRepositorioConexaoMesa, criarTabelaConexaoMesa, TABELA_CONEXAO_MESA, verificarTabelaConexaoMesa,
} from './repositorio-conexao-mesa-sqlite.js';

import {
  criarRepositorioEtapasEvento, criarTabelaEtapasEvento, criarTabelasAcessoEtapa, TABELA_ETAPA_ACESSO,
  TABELA_ETAPA_ATUAL, TABELA_ETAPAS_EVENTO, verificarTabelaEtapasEvento, verificarTabelasAcessoEtapa,
} from './repositorio-etapas-evento-sqlite.js';

const VERSAO_BASE = 2;
const VERSAO_CONEXAO = 3;
import {
  criarRepositorioPatchMesa, criarTabelaPatchMesa, TABELA_PATCH_MESA, verificarTabelaPatchMesa,
} from './repositorio-patch-mesa-sqlite.js';

const VERSAO_ETAPAS = 4;
const VERSAO_PATCH = 5;
const VERSAO = 6;
const identidadeEsquema = (versao) => 'soundcraft-banco-local-v' + versao;
const versaoBanco = (db) => db.prepare('PRAGMA user_version').get().user_version;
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
  try {
    criarPersistenciaEventosSQLite(db);
    criarPersistenciaAcessoSQLite(db);
    return {
      tabelas: nomesTabelas(db),
      triggers: db.prepare("SELECT name, sql FROM sqlite_schema WHERE type='trigger' ORDER BY name").all(),
    };
  } finally { db.close(); }
}
function normalizarSql(sql) { return sql.toLowerCase().replace(/\s+/g, ' ').trim().replace(/;?$/, ''); }
function inicializar(db, esquema) {
  db.exec('PRAGMA foreign_keys=ON');
  db.exec('PRAGMA recursive_triggers=ON');
  criarPersistenciaEventosSQLite(db, { inicializando: true });
  criarPersistenciaAcessoSQLite(db);
  criarTabelaConexaoMesa(db);
  criarTabelaEtapasEvento(db);
  criarTabelaPatchMesa(db);
  criarTabelasAcessoEtapa(db);
  db.exec(`CREATE TABLE ${META} (identidade TEXT NOT NULL, versao INTEGER NOT NULL)`);
  db.prepare(`INSERT INTO ${META} VALUES (?, ?)`).run(identidadeEsquema(VERSAO), VERSAO);
  db.exec(`PRAGMA user_version=${VERSAO}`);
  const tabelas = [...esquema.tabelas, META, TABELA_CONEXAO_MESA, TABELA_ETAPAS_EVENTO, TABELA_PATCH_MESA,
    TABELA_ETAPA_ACESSO, TABELA_ETAPA_ATUAL];
  if (JSON.stringify(nomesTabelas(db)) !== JSON.stringify(tabelas.sort())) {
    throw new Error('schema inicial inesperado');
  }
}
function validar(db, esquema) {
  verificarAttach(db);
  const versao = versaoBanco(db);
  if (![VERSAO_BASE, VERSAO_CONEXAO, VERSAO_ETAPAS, VERSAO_PATCH, VERSAO].includes(versao)) throw new Error('identidade ou versão do banco incompatível');
  const esperado = [...esquema.tabelas, META];
  if (versao >= VERSAO_CONEXAO) esperado.push(TABELA_CONEXAO_MESA);
  if (versao >= VERSAO_ETAPAS) esperado.push(TABELA_ETAPAS_EVENTO);
  if (versao >= VERSAO_PATCH) esperado.push(TABELA_PATCH_MESA);
  if (versao >= VERSAO) esperado.push(TABELA_ETAPA_ACESSO, TABELA_ETAPA_ATUAL);
  if (JSON.stringify(nomesTabelas(db)) !== JSON.stringify(esperado.sort())) throw new Error('conjunto de tabelas incompatível');
  if (versao >= VERSAO_CONEXAO) verificarTabelaConexaoMesa(db);
  if (versao >= VERSAO_ETAPAS) verificarTabelaEtapasEvento(db);
  if (versao >= VERSAO_PATCH) verificarTabelaPatchMesa(db);
  if (versao >= VERSAO) verificarTabelasAcessoEtapa(db);
  const triggers = db.prepare("SELECT name, sql FROM sqlite_schema WHERE type='trigger' ORDER BY name").all();
  if (triggers.length !== esquema.triggers.length || triggers.some((trigger, index) =>
    trigger.name !== esquema.triggers[index].name
      || normalizarSql(trigger.sql) !== normalizarSql(esquema.triggers[index].sql))) {
    throw new Error('triggers de revisão incompatíveis');
  }
  const meta = db.prepare(`SELECT identidade, versao FROM ${META}`).all();
  if (meta.length !== 1 || meta[0].identidade !== identidadeEsquema(versao) || meta[0].versao !== versao) throw new Error('identidade ou versão do banco incompatível');
  if (db.prepare('PRAGMA integrity_check').all().some(r => r.integrity_check !== 'ok')
      || db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('integridade SQLite inválida');
}

function migrarAte(db, destino) {
  const origem = versaoBanco(db);
  if (origem < VERSAO_CONEXAO && destino >= VERSAO_CONEXAO) criarTabelaConexaoMesa(db);
  if (origem < VERSAO_ETAPAS && destino >= VERSAO_ETAPAS) criarTabelaEtapasEvento(db);
  if (origem < VERSAO_PATCH && destino >= VERSAO_PATCH) criarTabelaPatchMesa(db);
  if (origem < VERSAO && destino >= VERSAO) criarTabelasAcessoEtapa(db);
  db.prepare(`UPDATE ${META} SET identidade = ?, versao = ?`).run(identidadeEsquema(destino), destino);
  db.exec(`PRAGMA user_version=${destino}`);
}

const OPCOES_STAT = { bigint: true };
function identidade(stat) { return `${stat.dev}:${stat.ino}:${stat.birthtimeNs}`; }

/** Abre somente arquivo existente (SQLITE_OPEN_READWRITE sem CREATE) por URI `mode=rw`. */
function abrirSemCriar(caminho) { return new DatabaseSync(`${pathToFileURL(caminho).href}?mode=rw`); }

/**
 * Prova, na plataforma e versão em execução, que `mode=rw` recusa arquivo ausente sem criá-lo e
 * abre arquivo existente. Qualquer desvio recusa o fluxo (falha fechada).
 */
export function sondarAberturaSemCriar(abrir = abrirSemCriar) {
  const dir = mkdtempSync(join(tmpdir(), 'soundcraft-sonda-'));
  try {
    const ausente = join(dir, 'ausente.sqlite');
    let abriu = false;
    try { abrir(ausente).close(); abriu = true; } catch { /* esperado: recusa de arquivo ausente */ }
    if (abriu || existsSync(ausente)) throw new Error('abertura sem criação não suportada neste ambiente');
    const existente = join(dir, 'existente.sqlite');
    writeFileSync(existente, '');
    try { abrir(existente).close(); } catch (e) {
      throw new Error('abertura gravável de arquivo existente não suportada neste ambiente', { cause: e });
    }
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
}
let sondaFeita = false;
function garantirSonda() { if (!sondaFeita) { sondarAberturaSemCriar(); sondaFeita = true; } }

/**
 * Cria exclusivamente um banco local vazio ou reabre somente um banco Soundcraft reconhecido.
 * A abertura nunca cria arquivo e a identidade do arquivo (dispositivo, inode, criação) deve ser a
 * mesma da reserva ou da conferência inicial; troca detectada recusa sem alterar o arquivo substituto.
 * `antesDeAbrir` é costura de teste para provocar a troca na janela entre conferência e abertura.
 */
export function criarBancoLocalSQLite(caminho, { criar = false, antesDeAbrir } = {}) {
  if (typeof caminho !== 'string' || !caminho.trim() || caminho === ':memory:') throw new TypeError('caminho de arquivo deve ser informado');
  if (typeof criar !== 'boolean') throw new TypeError('criar deve ser booleano');
  garantirSonda();
  const esquema = schemaMemoria();
  let reservado = false;
  let esperada;
  let fdReserva;
  if (criar) {
    try { fdReserva = openSync(caminho, 'wx'); reservado = true; } catch (e) { if (e.code === 'EEXIST') throw new Error('arquivo existente recusado', { cause: e }); throw e; }
    esperada = identidade(fstatSync(fdReserva, OPCOES_STAT));
  } else {
    if (!existsSync(caminho)) throw new Error('arquivo de banco reconhecido não existe');
    const ligacao = lstatSync(caminho, OPCOES_STAT);
    if (ligacao.isSymbolicLink() || !ligacao.isFile()) throw new Error('arquivo de banco reconhecido não existe');
    esperada = identidade(ligacao);
  }
  const conferirIdentidade = () => {
    if (identidade(statSync(caminho, OPCOES_STAT)) !== esperada) throw new Error('arquivo de banco trocado durante a abertura');
  };
  let db;
  try {
    antesDeAbrir?.(caminho);
    db = abrirSemCriar(caminho);
  } catch (e) {
    if (fdReserva !== undefined) closeSync(fdReserva);
    throw e;
  }
  try {
    conferirIdentidade();
    if (fdReserva !== undefined) { closeSync(fdReserva); fdReserva = undefined; }
    verificarAttach(db);
    if (!reservado) {
      db.exec('BEGIN');
      try {
        validar(db, esquema);
        db.exec('COMMIT');
      } catch (erro) {
        db.exec('ROLLBACK');
        throw erro;
      }
      conferirIdentidade();
    }
    aprovarConexao(db);
    if (reservado) inicializar(db, esquema);
    const repositorioEventos = criarPersistenciaEventosSQLite(db);
    const equipamentos = criarPersistenciaEquipamentosSQLite(db);
    const conexaoMesa = criarRepositorioConexaoMesa({
      db, equipamentos, esquemaDisponivel: () => versaoBanco(db) >= VERSAO_CONEXAO,
      migrar: () => migrarAte(db, VERSAO_CONEXAO),
    });
    const etapas = criarRepositorioEtapasEvento({
      db, esquemaDisponivel: () => versaoBanco(db) >= VERSAO_ETAPAS, migrar: () => migrarAte(db, VERSAO_ETAPAS),
      acessoDisponivel: () => versaoBanco(db) >= VERSAO, migrarAcesso: () => migrarAte(db, VERSAO),
      eventoAtual: () => repositorioEventos.consultarUltimoEvento(),
    });
    const patchMesa = criarRepositorioPatchMesa({
      db, esquemaDisponivel: () => versaoBanco(db) >= VERSAO_PATCH, migrar: () => migrarAte(db, VERSAO_PATCH),
      consultarConexao: conexaoMesa.consultar, equipamentos,
    });
    const pessoas = criarPersistenciaPessoasSQLite(db);
    const equipes = criarPersistenciaEquipesSQLite(db);
    const acesso = criarPersistenciaAcessoSQLite(db);
    const exclusoes = criarExclusaoCadastrosSQLite(db);
    let fechado = false;
    return Object.freeze({
      db,
      eventos: repositorioEventos,
      etapas,
      equipamentos,
      conexaoMesa,
      patchMesa,
      pessoas,
      equipes,
      acesso,
      exclusoes,
      fechar() { if (!fechado) { revogarConexao(db); db.close(); fechado = true; } },
    });
  } catch (e) {
    if (fdReserva !== undefined) closeSync(fdReserva);
    revogarConexao(db);
    try { db.close(); } catch { /* fechamento best-effort; o erro original e relancado */ }
    throw e;
  }
}
