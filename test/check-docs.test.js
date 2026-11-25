import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkDocumentation } from '../scripts/check-docs.js';

const metadata = '---\nnome: "Exemplo"\nresumo: "Documento de teste"\nstatus: "nao_avaliado"\nultima_alteracao: "2026-11-23"\nlinks_referencia: []\n---\n';

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'soundcraft-docs-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, 'docs', 'especificacoes'), { recursive: true });
  await fs.writeFile(path.join(root, 'README.md'), metadata + '[Guia](docs/guia.md) [externo](https://example.com)\n');
  await fs.writeFile(path.join(root, 'AGENTS.md'), metadata + '[seção](#local)\n');
  await fs.writeFile(path.join(root, 'docs', 'guia.md'), metadata + 'Guia\n');
  return root;
}

test('aceita campos completos, links existentes, externos e exemplos de código', async t => {
  const root = await fixture(t);
  const spec = '## Situação atual\n\n- Estado: parcial\n- Integração: serviço\n- Validação: simulada\n\n# Exemplo\n\n' +
    '[guia](../guia.md#secao)\n`[exemplo](inexistente.md)`\n```md\n[exemplo](inexistente.md)\n```\n';
  await fs.writeFile(path.join(root, 'docs', 'especificacoes', 'exemplo.md'), metadata + spec);
  assert.deepEqual(await checkDocumentation(root), []);
});

test('informa campo vazio ou ausente e link local quebrado', async t => {
  const root = await fixture(t);
  await fs.writeFile(path.join(root, 'docs', 'especificacoes', 'falha.md'),
    metadata + '## Situação atual\n- Estado:\n- Integração: serviço\n\n[arquivo](ausente.md)\n');
  const errors = await checkDocumentation(root);
  assert.equal(errors.length, 3);
  assert.ok(errors.some(error => error.includes('Estado ausente ou vazio')));
  assert.ok(errors.some(error => error.includes('Validação ausente ou vazio')));
  assert.ok(errors.some(error => error.includes('destino local não encontrado: ausente.md')));
});

test('exige situação atual no início, inclusive quando há título ou outra seção antes', async t => {
  const root = await fixture(t);
  const dir = path.join(root, 'docs', 'especificacoes');
  const fields = '## Situação atual\n- Estado: parcial\n- Integração: serviço\n- Validação: simulada\n';
  await fs.writeFile(path.join(dir, 'titulo.md'), metadata + '# Título\n\n' + fields);
  await fs.writeFile(path.join(dir, 'secao.md'), metadata + '## Outra seção\n\n' + fields);
  await fs.writeFile(path.join(dir, 'modelo.md'), metadata + '# Modelo\n');
  const errors = await checkDocumentation(root);
  assert.equal(errors.length, 2);
  assert.ok(errors.every(error => error.includes('deve ser a primeira seção')));
});

test('rejeita cabeçalho ausente, estado, data e referência inválidos', async t => {
  const root = await fixture(t);
  await fs.writeFile(path.join(root, 'docs', 'sem.md'), '# Sem cabeçalho\n');
  const invalid = metadata.replace('nao_avaliado', 'desconhecido').replace('2026-11-23', '2026-02-30').replace('links_referencia: []', 'links_referencia: ["ausente.md"]');
  await fs.writeFile(path.join(root, 'docs', 'invalido.md'), invalid + '# Inválido\n');
  const errors = await checkDocumentation(root);
  assert.ok(errors.some(error => error.includes('cabeçalho YAML ausente')));
  assert.ok(errors.some(error => error.includes('status YAML inválido')));
  assert.ok(errors.some(error => error.includes('data YAML inválida')));
  assert.ok(errors.some(error => error.includes('referência YAML local não encontrada')));
});


test('mantém validação das especificações do sistema atual', async t => {
  const root = await fixture(t);
  const dir = path.join(root, 'docs', 'sistema-atual', 'especificacoes');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'antiga.md'), metadata + '# Sem situação atual\n');
  const errors = await checkDocumentation(root);
  assert.ok(errors.some(error => error.includes('sistema-atual') && error.includes('deve ser a primeira seção')));
  await fs.writeFile(path.join(dir, 'antiga.md'), metadata + '## Situação atual\n- Estado: implementado\n- Integração: local\n- Validação: simulada\n');
  assert.deepEqual(await checkDocumentation(root), []);
});


test('valida também documentos de domínio do banco atual', async t => {
  const root = await fixture(t);
  const dir = path.join(root, 'docs', 'sistema-atual', 'dominio', 'pessoas');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'pessoa.md'), metadata + '# Sem situação atual\n');
  const errors = await checkDocumentation(root);
  assert.ok(errors.some(error => error.includes('sistema-atual') && error.includes('deve ser a primeira seção')));
});
