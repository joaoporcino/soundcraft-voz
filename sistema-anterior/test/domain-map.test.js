import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/generate-domain-map.js');
const contract = (id, refs = []) => ({ formato: 'soundcraft.entidade.v1', id, estado: 'proposto', campos: [{ nome: 'nome', tipo: 'texto' }], referencias_entidades: refs });
const document = (c) => `# Exemplo\n\n\`\`\`json\n${JSON.stringify(c)}\n\`\`\`\n`;
const run = (dir, ...flags) => spawnSync(process.execPath, [script, '--input', dir, '--output', path.join(dir, 'map.md'), ...flags], { encoding: 'utf8' });

test('gera mapa determinístico, registra referência ausente e detecta alteração', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'domain-map-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'a.md'), document(contract('modelo.a', ['modelo.b', 'modelo.ausente'])));
  await writeFile(path.join(dir, 'b.md'), document(contract('modelo.b')));
  assert.equal(run(dir).status, 0);
  const first = await readFile(path.join(dir, 'map.md'), 'utf8');
  assert.match(first, /modelo\.a/);
  assert.match(first, /nome: texto/);
  assert.match(first, /modelo\.a → modelo\.ausente/);
  assert.equal(run(dir, '--check').status, 0);
  assert.equal(run(dir).status, 0);
  assert.equal(await readFile(path.join(dir, 'map.md'), 'utf8'), first);
  await writeFile(path.join(dir, 'b.md'), document(contract('modelo.b', ['modelo.a'])));
  assert.notEqual(run(dir, '--check').status, 0);
});

test('rejeita contratos duplicados e JSON inválido', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'domain-map-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'a.md'), document(contract('modelo.a')));
  await writeFile(path.join(dir, 'b.md'), document(contract('modelo.a')));
  assert.match(run(dir).stderr, /Identificador duplicado/);
  await writeFile(path.join(dir, 'b.md'), '# Inválido\n\n```json\n{ quebrado\n```\n');
  assert.match(run(dir).stderr, /JSON inválido/);
});


test('reúne contratos e resolve referências entre diretórios distintos', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'domain-map-roots-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const first = path.join(dir, 'proposta');
  const second = path.join(dir, 'atual');
  await mkdir(first);
  await mkdir(second);
  await writeFile(path.join(first, 'a.md'), document(contract('modelo.a', ['cadastro.b'])));
  await writeFile(path.join(second, 'b.md'), document({ ...contract('cadastro.b'), estado: 'persistido' }));
  const output = path.join(dir, 'map.md');
  const result = spawnSync(process.execPath, [script, '--input', first, '--input', second, '--output', output], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const map = await readFile(output, 'utf8');
  assert.match(map, /modelo\.a/);
  assert.match(map, /cadastro\.b/);
  assert.match(map, /Referências não resolvidas[\s\S]*Nenhuma/);
});
