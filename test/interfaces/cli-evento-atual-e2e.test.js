import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { consultarEventoAtual } from '../../src/aplicacao/casos-de-uso/eventos/consultar-evento-atual.js';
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
const PADRAO = { estado: 'recuperado', origem: 'padrao', evento: {
  id: 'evento-padrao', nome: 'Evento sem nome', participantes: [], usosEquipamento: [],
} };

test('o executável recupera o evento selecionado e os vínculos em um novo processo e só renova a marca do pedido', { timeout: 60_000 }, async (t) => {
  const arquivo = path.join(diretorio(t), 'banco.json');
  preparar(criarBancoJsonTeste(arquivo));
  assert.equal((await soundcraft(['evento', 'selecionar', '--id', 'culto'], arquivo)).codigo, 0);
  const semMarca = () => {
    const documento = JSON.parse(readFileSync(arquivo, 'utf8'));
    delete documento.cadastros.selecaoEvento.ultimoPedidoEm;
    return documento;
  };
  const antes = semMarca();

  const r = await soundcraft(['evento', 'atual'], arquivo);
  const { selecionadoEm, expiraEm, ...resultado } = r.resultado;

  assert.deepEqual([r.codigo, resultado],
    [0, { estado: 'recuperado', origem: 'manual', evento: { ...ESPERADO, nome: 'Evento culto' } }]);
  assert.ok(selecionadoEm < expiraEm);
  assert.deepEqual(semMarca(), antes);
});

test('sem seleção ou após excluir o evento selecionado o executável responde o padrão', { timeout: 60_000 }, async (t) => {
  const arquivo = path.join(diretorio(t), 'banco.json');
  preparar(criarBancoJsonTeste(arquivo));
  let r = await soundcraft(['evento', 'atual'], arquivo);
  assert.deepEqual([r.codigo, r.resultado], [0, PADRAO]);

  await soundcraft(['evento', 'selecionar', '--id', 'culto'], arquivo);
  assert.equal((await soundcraft(['evento', 'excluir', '--id', 'culto'], arquivo)).codigo, 0);
  const antes = readFileSync(arquivo, 'utf8');
  r = await soundcraft(['evento', 'atual'], arquivo);
  assert.deepEqual([r.codigo, r.resultado], [0, PADRAO]);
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

test('SOUNDCRAFT_OPERADOR não é lida: a consulta do evento atual responde com qualquer valor', { timeout: 30_000 }, async (t) => {
  const arquivo = path.join(diretorio(t), 'banco.json');
  preparar(criarBancoJsonTeste(arquivo));
  for (const valor of ['', 'ninguem']) {
    const r = await soundcraft(['evento', 'atual'], arquivo, valor);
    assert.deepEqual([r.codigo, r.resultado.estado], [0, 'recuperado']);
  }
});

test('a recuperação lê a seleção e os vínculos de um SQLite em arquivo reaberto', (t) => {
  const arquivo = path.join(diretorio(t), 'banco.sqlite');
  let banco = criarBancoLocalSQLite(arquivo, { criar: true });
  t.after(() => banco.fechar());
  assert.deepEqual(consultarEventoAtual(banco), PADRAO);
  preparar(banco);
  banco.eventos.registrarUltimoEvento('culto');
  banco.fechar();

  banco = criarBancoLocalSQLite(arquivo);

  assert.deepEqual(consultarEventoAtual(banco), { estado: 'recuperado', origem: 'manual', evento: ESPERADO });
});

test('a recuperação não escolhe outro evento quando a porta perde a referência ou falha', () => {
  const chamadas = [];
  const porta = (ultimo, evento) => ({
    consultarUltimoEvento: () => { chamadas.push('ultimo'); return ultimo(); },
    consultarEvento: (id) => { chamadas.push(id); return evento(); },
  });
  const falhar = () => { throw new Error('caminho e conteúdo do banco'); };

  const consultar = (eventos) => consultarEventoAtual({ eventos });

  assert.deepEqual(consultar(porta(() => 'removido', () => undefined)),
    { estado: 'selecao_necessaria', motivo: 'referencia_invalida' });
  assert.deepEqual(consultar(porta(falhar, falhar)), { estado: 'falha_leitura' });
  assert.deepEqual(consultar(porta(() => 'culto', falhar)), { estado: 'falha_leitura' });
  assert.deepEqual(chamadas, ['ultimo', 'removido', 'ultimo', 'ultimo', 'culto']);
});
