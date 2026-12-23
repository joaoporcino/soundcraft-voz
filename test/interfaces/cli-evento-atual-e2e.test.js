import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { recuperarUltimoEvento } from '../../src/aplicacao/casos-de-uso/eventos/recuperar-ultimo-evento.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';

const EXECUTAVEL = fileURLToPath(new URL('../../src/interfaces/soundcraft.js', import.meta.url));
const executar = promisify(execFile);

async function soundcraft(argv, banco, operador = 'tecnico') {
  const env = { ...process.env, SOUNDCRAFT_BANCO: banco, SOUNDCRAFT_OPERADOR: operador, SOUNDCRAFT_REGISTRO: '' };
  let saida;
  try { saida = { code: 0, ...await executar(process.execPath, [EXECUTAVEL, ...argv, '--json'], { env, windowsHide: true }) }; }
  catch (erro) { saida = erro; }
  return { codigo: saida.code, resultado: saida.stdout.trim() ? JSON.parse(saida.stdout) : null, stderr: saida.stderr };
}

function diretorio(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-atual-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  return dir;
}

// Só o banco JSON grava o nome do evento.
function preparar(banco) {
  const nomeado = (nome) => (banco.eventos.atualizarEvento ? { nome } : {});
  banco.pessoas.cadastrarPapel({ id: 'baixo', codigo: 'bx', nome: 'Baixo' });
  banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana' });
  banco.equipamentos.cadastrarEquipamento({
    id: 'mic', tipo: 'entrada', nome: 'Microfone', portas: [{ id: 'p1', codigo: 'p1', nome: 'Porta 1', funcaoAudio: 'entrada' }],
  });
  banco.eventos.criarEvento({
    id: 'culto', ...nomeado('Evento culto'),
    participantes: [{ id: 'culto-ana', evento: 'culto', pessoa: 'ana', papeis: ['baixo'] }],
    usosEquipamento: [{ id: 'culto-mic', evento: 'culto', equipamento: 'mic', participante: 'culto-ana' }],
  });
  banco.eventos.criarEvento({ id: 'outro', ...nomeado('Evento outro') });
}

const ESPERADO = {
  id: 'culto',
  participantes: [{ id: 'culto-ana', evento: 'culto', pessoa: 'ana', papeis: ['baixo'] }],
  usosEquipamento: [{ id: 'culto-mic', evento: 'culto', equipamento: 'mic', participante: 'culto-ana' }],
};
const SEM_SELECAO = { estado: 'selecao_necessaria', motivo: 'sem_selecao' };

test('o executável recupera o último evento e os vínculos em um novo processo sem alterar o banco', { timeout: 60_000 }, async (t) => {
  const arquivo = path.join(diretorio(t), 'banco.json');
  preparar(criarBancoJsonTeste(arquivo));
  assert.equal((await soundcraft(['evento', 'selecionar', '--id', 'culto'], arquivo)).codigo, 0);
  const antes = readFileSync(arquivo, 'utf8');

  const r = await soundcraft(['evento', 'atual'], arquivo);

  assert.deepEqual([r.codigo, r.resultado], [0, { estado: 'recuperado', evento: { ...ESPERADO, nome: 'Evento culto' } }]);
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
});

test('sem seleção ou após excluir o evento selecionado o executável pede nova seleção', { timeout: 60_000 }, async (t) => {
  const arquivo = path.join(diretorio(t), 'banco.json');
  preparar(criarBancoJsonTeste(arquivo));
  let r = await soundcraft(['evento', 'atual'], arquivo);
  assert.deepEqual([r.codigo, r.resultado], [1, SEM_SELECAO]);

  await soundcraft(['evento', 'selecionar', '--id', 'culto'], arquivo);
  assert.equal((await soundcraft(['evento', 'excluir', '--id', 'culto'], arquivo)).codigo, 0);
  const antes = readFileSync(arquivo, 'utf8');
  r = await soundcraft(['evento', 'atual'], arquivo);
  assert.deepEqual([r.codigo, r.resultado], [1, SEM_SELECAO]);
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
});

test('referência inválida, banco ilegível ou ausente falham na leitura sem reparar o arquivo', { timeout: 60_000 }, async (t) => {
  const dir = diretorio(t);
  const arquivo = path.join(dir, 'banco.json');
  preparar(criarBancoJsonTeste(arquivo));
  const documento = JSON.parse(readFileSync(arquivo, 'utf8'));
  documento.cadastros.ultimoEvento = 'removido';
  for (const conteudo of [JSON.stringify(documento), '{']) {
    writeFileSync(arquivo, conteudo);
    const r = await soundcraft(['evento', 'atual'], arquivo);
    assert.deepEqual([r.codigo, r.resultado], [1, { estado: 'falha_leitura' }]);
    assert.equal(readFileSync(arquivo, 'utf8'), conteudo);
  }
  const ausente = path.join(dir, 'ausente.json');
  const r = await soundcraft(['evento', 'atual'], ausente);
  assert.deepEqual([r.codigo, r.resultado], [1, { estado: 'falha_leitura' }]);
  assert.equal(existsSync(ausente), false);
});

test('sem operador a consulta do evento atual é negada', { timeout: 30_000 }, async (t) => {
  const arquivo = path.join(diretorio(t), 'banco.json');
  preparar(criarBancoJsonTeste(arquivo));
  const r = await soundcraft(['evento', 'atual'], arquivo, '');
  assert.equal(r.codigo, 1);
  assert.equal(r.resultado, null);
  assert.match(r.stderr, /negada/);
});

test('a recuperação lê a seleção e os vínculos de um SQLite em arquivo reaberto', (t) => {
  const arquivo = path.join(diretorio(t), 'banco.sqlite');
  let banco = criarBancoLocalSQLite(arquivo, { criar: true });
  t.after(() => banco.fechar());
  assert.deepEqual(recuperarUltimoEvento(banco.eventos), SEM_SELECAO);
  preparar(banco);
  banco.eventos.registrarUltimoEvento('culto');
  banco.fechar();

  banco = criarBancoLocalSQLite(arquivo);

  assert.deepEqual(recuperarUltimoEvento(banco.eventos), { estado: 'recuperado', evento: ESPERADO });
});

test('a recuperação não escolhe outro evento quando a porta perde a referência ou falha', () => {
  const chamadas = [];
  const porta = (ultimo, evento) => ({
    consultarUltimoEvento: () => { chamadas.push('ultimo'); return ultimo(); },
    consultarEvento: (id) => { chamadas.push(id); return evento(); },
  });
  const falhar = () => { throw new Error('caminho e conteúdo do banco'); };

  assert.deepEqual(recuperarUltimoEvento(porta(() => 'removido', () => undefined)),
    { estado: 'selecao_necessaria', motivo: 'referencia_invalida' });
  assert.deepEqual(recuperarUltimoEvento(porta(falhar, falhar)), { estado: 'falha_leitura' });
  assert.deepEqual(recuperarUltimoEvento(porta(() => 'culto', falhar)), { estado: 'falha_leitura' });
  assert.deepEqual(chamadas, ['ultimo', 'removido', 'ultimo', 'ultimo', 'culto']);
});
