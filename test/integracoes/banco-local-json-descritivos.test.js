import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirBancoJsonTeste, criarBancoJsonTeste } from '../fixtures/banco-local-json.js';

const PORTA = { codigo: 'p1', nome: 'p1', funcaoAudio: 'saida' };

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-descritivos-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  const arquivo = path.join(dir, 'banco.json');
  return { arquivo, banco: criarBancoJsonTeste(arquivo) };
}

function editarDocumento(arquivo, editar) {
  const documento = JSON.parse(readFileSync(arquivo, 'utf8'));
  editar(documento);
  writeFileSync(arquivo, JSON.stringify(documento));
}

test('nome do evento e atributos do equipamento sobrevivem à reabertura', (t) => {
  const { arquivo, banco } = preparar(t);
  const atributos = { cor: 'azul', conexao: 'sem_fio', modelo: 'SM58', fabricante: 'Shure' };
  banco.equipamentos.cadastrarEquipamento({ id: 'mic', tipo: 'microfone', nome: 'Voz', portas: [PORTA], ...atributos });
  banco.eventos.criarEvento({ id: 'natal', nome: 'Cantata de Natal' });
  const reaberto = abrirBancoJsonTeste(arquivo);
  assert.deepEqual(reaberto.equipamentos.consultarEquipamento('mic'),
    { id: 'mic', tipo: 'microfone', nome: 'Voz', ...atributos, portas: [PORTA] });
  assert.equal(reaberto.eventos.consultarEvento('natal').nome, 'Cantata de Natal');
  assert.deepEqual(reaberto.eventos.listarEventos(), [{ id: 'natal', nome: 'Cantata de Natal' }]);
  assert.equal(reaberto.equipamentos.atualizarEquipamento('mic', { cor: 'preto' }).cor, 'preto');
  assert.equal(abrirBancoJsonTeste(arquivo).equipamentos.consultarEquipamento('mic').modelo, 'SM58');
});

test('recusas de nome e de atributo não alteram o arquivo', (t) => {
  const { arquivo, banco } = preparar(t);
  banco.equipamentos.cadastrarEquipamento({ id: 'mic', tipo: 'microfone', nome: 'Voz', portas: [PORTA] });
  banco.eventos.criarEvento({ id: 'natal', nome: 'Cantata de Natal' });
  banco.eventos.criarEvento({ id: 'outro', nome: 'Outro' });
  const antes = readFileSync(arquivo, 'utf8');
  assert.throws(() => banco.eventos.criarEvento({ id: 'sem-nome' }), { message: 'nome_invalido' });
  assert.throws(() => banco.eventos.criarEvento({ id: 'n2', nome: 'CANTATA  de natal' }), { message: 'nome_duplicado' });
  assert.throws(() => banco.eventos.atualizarEvento('outro', { nome: 'cantata de natal' }), { message: 'nome_duplicado' });
  assert.throws(() => banco.equipamentos.cadastrarEquipamento(
    { id: 'm2', tipo: 'microfone', nome: 'Voz 2', portas: [PORTA], conexao: 'radio' }), { message: 'atributo_invalido: conexao' });
  assert.throws(() => banco.equipamentos.atualizarEquipamento('mic', { nome: 'Novo', cor: ' azul' }),
    { message: 'atributo_invalido: cor' });
  assert.throws(() => banco.equipamentos.atualizarEquipamento('mesa-topologia', { modelo: 'Outro' }),
    { message: 'atributo_da_instalacao' });
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
  assert.equal(banco.eventos.atualizarEvento('natal', { nome: 'CANTATA de Natal' }).nome, 'CANTATA de Natal');
});

test('dados anteriores sem os campos continuam legíveis e recebem nome depois', (t) => {
  const { arquivo, banco } = preparar(t);
  banco.equipamentos.cadastrarEquipamento({ id: 'mic', tipo: 'microfone', nome: 'Voz', portas: [PORTA] });
  banco.eventos.criarEvento({ id: 'culto', nome: 'Culto' });
  editarDocumento(arquivo, (documento) => {
    delete documento.cadastros.eventos[0].nome;
    documento.equipamentos[0].cor = 7;
  });
  const reaberto = abrirBancoJsonTeste(arquivo);
  assert.deepEqual(reaberto.eventos.consultarEvento('culto'), { id: 'culto', participantes: [], usosEquipamento: [] });
  assert.deepEqual(reaberto.eventos.listarEventos(), [{ id: 'culto' }]);
  assert.deepEqual(reaberto.equipamentos.consultarEquipamento('mic'),
    { id: 'mic', tipo: 'microfone', nome: 'Voz', portas: [PORTA] });
  assert.deepEqual(reaberto.equipamentos.consultarEquipamento('mesa-topologia'),
    { id: 'mesa-topologia', tipo: 'mesa_digital', nome: 'Mesa base', portas: [{ codigo: 'entrada-1', nome: 'entrada-1' }] });
  reaberto.eventos.atualizarEvento('culto', { nome: 'Culto de domingo' });
  assert.equal(abrirBancoJsonTeste(arquivo).eventos.consultarEvento('culto').nome, 'Culto de domingo');
});

test('documento com nomes de evento repetidos é recusado na leitura', (t) => {
  const { arquivo, banco } = preparar(t);
  banco.eventos.criarEvento({ id: 'a', nome: 'Culto' });
  banco.eventos.criarEvento({ id: 'b', nome: 'Ensaio' });
  editarDocumento(arquivo, (documento) => { documento.cadastros.eventos[1].nome = 'CULTO'; });
  assert.throws(() => abrirBancoJsonTeste(arquivo).eventos.listarEventos());
});
