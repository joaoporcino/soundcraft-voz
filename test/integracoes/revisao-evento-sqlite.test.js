import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarPersistenciaEquipamentosSQLite } from '../../src/integracoes/persistencia-equipamentos-sqlite.js';
import { criarPersistenciaEventosSQLite } from '../../src/integracoes/persistencia-eventos-sqlite.js';
import { criarPersistenciaPessoasSQLite } from '../../src/integracoes/persistencia-pessoas-sqlite.js';

function comBanco(testeFn) {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA foreign_keys=ON');
    const pessoas = criarPersistenciaPessoasSQLite(db);
    pessoas.cadastrarPapel({ id: 'papel', codigo: 'p', nome: 'Papel' });
    pessoas.cadastrarPessoa({ id: 'pessoa-1', nome: 'Pessoa 1' });
    pessoas.cadastrarPessoa({ id: 'pessoa-2', nome: 'Pessoa 2' });
    const equipamentos = criarPersistenciaEquipamentosSQLite(db);
    for (const id of ['eq-1', 'eq-2']) {
      equipamentos.cadastrarEquipamento({ id, tipo: 'entrada', nome: id, portas: [
        { codigo: 'porta', nome: 'Porta', funcaoAudio: 'entrada' },
      ] });
    }
    const eventos = criarPersistenciaEventosSQLite(db);
    testeFn({ db, eventos });
  } finally { db.close(); }
}

function token(eventos, id) {
  const resultado = eventos.consultarEventoComRevisao(id);
  assert.ok(resultado);
  return resultado.revisao;
}

function temporario(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-revisao-'));
  try { fn(dir); } finally { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows pode liberar handles SQLite logo após o fechamento */ } }
}

test('criação entrega agregado e revisão inicial no mesmo snapshot; selecionar último evento não muda revisão', () => comBanco(({ eventos }) => {
  eventos.criarEvento({ id: 'evento', participantes: [
    { id: 'participante', evento: 'evento', pessoa: 'pessoa-1', papeis: ['papel'] },
  ], usosEquipamento: [{ id: 'uso', evento: 'evento', equipamento: 'eq-1', participante: 'participante' }] });
  const retrato = eventos.consultarEventoComRevisao('evento');
  assert.deepEqual(retrato.evento, eventos.consultarEvento('evento'));
  assert.deepEqual(retrato.revisao, { encarnacao: 1, contador: 3 });
  eventos.registrarUltimoEvento('evento');
  assert.deepEqual(token(eventos, 'evento'), retrato.revisao);
}));

test('triggers INSERT UPDATE e DELETE cobrem linhas filhas e ambos os eventos ao mover vínculos', () => comBanco(({ db, eventos }) => {
  eventos.criarEvento({ id: 'evento-a' });
  eventos.criarEvento({ id: 'evento-b', participantes: [
    { id: 'participante-b', evento: 'evento-b', pessoa: 'pessoa-2', papeis: [] },
  ] });
  const aInicial = token(eventos, 'evento-a');
  const bInicial = token(eventos, 'evento-b');

  db.prepare(`INSERT INTO evento_participante_experimental (id, evento_id, pessoa_id, ordem)
    VALUES ('participante-a', 'evento-a', 'pessoa-1', 0)`).run();
  const aParticipante = token(eventos, 'evento-a');
  assert.equal(aParticipante.contador, aInicial.contador + 1);

  db.prepare(`INSERT INTO evento_participante_papel_experimental (evento_id, participante_id, papel_id, ordem)
    VALUES ('evento-a', 'participante-a', 'papel', 0)`).run();
  const aPapel = token(eventos, 'evento-a');
  assert.equal(aPapel.contador, aParticipante.contador + 1);

  db.prepare(`UPDATE evento_participante_papel_experimental
    SET evento_id='evento-b', participante_id='participante-b', ordem=0
    WHERE evento_id='evento-a' AND participante_id='participante-a'`).run();
  const aMovido = token(eventos, 'evento-a');
  const bMovido = token(eventos, 'evento-b');
  assert.equal(aMovido.contador, aPapel.contador + 1);
  assert.equal(bMovido.contador, bInicial.contador + 1);

  db.prepare(`INSERT INTO evento_uso_equipamento_experimental (id, evento_id, equipamento_id, participante_id, ordem)
    VALUES ('uso-a', 'evento-a', 'eq-1', NULL, 0)`).run();
  const aUso = token(eventos, 'evento-a');
  db.prepare(`UPDATE evento_uso_equipamento_experimental SET evento_id='evento-b', equipamento_id='eq-2', ordem=0
    WHERE evento_id='evento-a' AND id='uso-a'`).run();
  const aUsoMovido = token(eventos, 'evento-a');
  const bUsoMovido = token(eventos, 'evento-b');
  assert.equal(aUsoMovido.contador, aUso.contador + 1);
  assert.equal(bUsoMovido.contador, bMovido.contador + 1);

  db.prepare(`DELETE FROM evento_participante_papel_experimental
    WHERE evento_id='evento-b' AND participante_id='participante-b'`).run();
  assert.equal(token(eventos, 'evento-b').contador, bUsoMovido.contador + 1);
}));

test('exclusão indireta de equipamento muda revisão do evento na mesma transação', () => comBanco(({ db, eventos }) => {
  eventos.criarEvento({ id: 'evento', usosEquipamento: [
    { id: 'uso', evento: 'evento', equipamento: 'eq-1' },
  ] });
  const antes = token(eventos, 'evento');
  db.exec('BEGIN IMMEDIATE');
  db.prepare("DELETE FROM evento_uso_equipamento_experimental WHERE equipamento_id='eq-1'").run();
  db.prepare("DELETE FROM porta_local_embutida_experimental WHERE equipamento_id='eq-1'").run();
  db.prepare("DELETE FROM equipamento_local_experimental WHERE id='eq-1'").run();
  db.exec('COMMIT');
  const depois = eventos.consultarEventoComRevisao('evento');
  assert.equal(depois.revisao.contador, antes.contador + 1);
  assert.deepEqual(depois.evento.usosEquipamento, []);
}));

test('excluir e recriar o mesmo ID gera outra encarnação; REPLACE não preserva token antigo', () => comBanco(({ db, eventos }) => {
  eventos.criarEvento({ id: 'evento' });
  const primeiro = token(eventos, 'evento');
  assert.equal(eventos.excluirEvento('evento'), true);
  eventos.criarEvento({ id: 'evento' });
  const segundo = token(eventos, 'evento');
  assert.notEqual(segundo.encarnacao, primeiro.encarnacao);
  assert.equal(segundo.contador, 0);

  db.prepare("INSERT OR REPLACE INTO evento_local_experimental (id) VALUES ('evento')").run();
  const terceiro = token(eventos, 'evento');
  assert.notEqual(terceiro.encarnacao, segundo.encarnacao);
  assert.equal(db.prepare('PRAGMA recursive_triggers').get().recursive_triggers, 1);
}));

test('revisão ausente e contador no limite rejeitam leitura ou mutação sem efeito parcial', () => comBanco(({ db, eventos }) => {
  eventos.criarEvento({ id: 'evento' });
  db.prepare("DELETE FROM evento_revisao_experimental WHERE evento_id='evento'").run();
  assert.throws(() => eventos.consultarEventoComRevisao('evento'), /revisao ou incarnacao/);
  assert.throws(() => db.prepare(`INSERT INTO evento_participante_experimental
    (id, evento_id, pessoa_id, ordem) VALUES ('p', 'evento', 'pessoa-1', 0)`).run(), /revisao de evento ausente/);
  assert.equal(db.prepare("SELECT count(*) AS n FROM evento_participante_experimental WHERE evento_id='evento'").get().n, 0);

  eventos.criarEvento({ id: 'outro' });
  db.prepare(`UPDATE evento_revisao_experimental SET contador=? WHERE evento_id='outro'`).run(Number.MAX_SAFE_INTEGER);
  assert.throws(() => db.prepare(`INSERT INTO evento_participante_experimental
    (id, evento_id, pessoa_id, ordem) VALUES ('p2', 'outro', 'pessoa-1', 0)`).run(), /revisao de evento ausente ou esgotada/);
  assert.equal(token(eventos, 'outro').contador, Number.MAX_SAFE_INTEGER);
  assert.equal(db.prepare("SELECT count(*) AS n FROM evento_participante_experimental WHERE evento_id='outro'").get().n, 0);
}));

test('encarnação fora do intervalo seguro aborta criação integralmente', () => comBanco(({ db, eventos }) => {
  eventos.criarEvento({ id: 'semente' });
  eventos.excluirEvento('semente');
  db.prepare("UPDATE sqlite_sequence SET seq=? WHERE name='evento_revisao_experimental'").run(Number.MAX_SAFE_INTEGER);
  assert.throws(() => eventos.criarEvento({ id: 'evento' }), /incarnacao de evento esgotada|CHECK constraint failed/);
  assert.equal(eventos.consultarEvento('evento'), undefined);
  assert.equal(db.prepare("SELECT count(*) AS n FROM evento_revisao_experimental WHERE evento_id='evento'").get().n, 0);
}));

test('revisão e agregado sobrevivem a fechamento e reabertura', () => temporario((dir) => {
  const arquivo = path.join(dir, 'v2.sqlite');
  const banco = criarBancoLocalSQLite(arquivo, { criar: true });
  banco.eventos.criarEvento({ id: 'evento' });
  const antes = banco.eventos.consultarEventoComRevisao('evento');
  banco.fechar();
  const reaberto = criarBancoLocalSQLite(arquivo);
  assert.deepEqual(reaberto.eventos.consultarEventoComRevisao('evento'), antes);
  reaberto.fechar();
}));

test('reabertura rejeita trigger ausente ou adulterado', () => temporario((dir) => {
  const arquivo = path.join(dir, 'trigger.sqlite');
  const banco = criarBancoLocalSQLite(arquivo, { criar: true });
  banco.fechar();
  const db = new DatabaseSync(arquivo);
  db.exec('DROP TRIGGER evento_uso_equipamento_experimental_revisao_ai');
  db.exec(`CREATE TRIGGER evento_uso_equipamento_experimental_revisao_ai
    AFTER INSERT ON evento_uso_equipamento_experimental BEGIN SELECT 1; END`);
  db.close();
  assert.throws(() => criarBancoLocalSQLite(arquivo), /triggers de revisão incompatíveis/);
}));

test('banco v1 é recusado antes de DDL e preservado byte a byte', () => temporario((dir) => {
  const arquivo = path.join(dir, 'v1.sqlite');
  const banco = criarBancoLocalSQLite(arquivo, { criar: true });
  banco.fechar();
  const db = new DatabaseSync(arquivo);
  db.prepare("SELECT name FROM sqlite_schema WHERE type='trigger'").all()
    .forEach(({ name }) => db.exec(`DROP TRIGGER "${name}"`));
  db.exec('DROP TABLE evento_etapa_acesso_local; DROP TABLE evento_etapa_atual_local; DROP TABLE evento_revisao_experimental; DROP TABLE conexao_mesa_local; DROP TABLE evento_etapa_local; DROP TABLE patch_mesa_local');
  db.prepare('UPDATE _soundcraft_identidade SET identidade=?, versao=1').run('soundcraft-banco-local-v1');
  db.exec('PRAGMA user_version=1');
  db.close();
  const antes = readFileSync(arquivo);
  assert.throws(() => criarBancoLocalSQLite(arquivo), /identidade ou versão do banco incompatível/);
  assert.equal(existsSync(arquivo), true);
  assert.deepEqual(readFileSync(arquivo), antes);
}));
