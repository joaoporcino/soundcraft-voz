import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { checkDocumentation } from '../../scripts/check-docs.js';

const cabecalho = '---\nnome: "Doc"\nresumo: "Resumo."\nstatus: "em_construcao"\nultima_alteracao: "2026-11-30"\nlinks_referencia: []\n---\n';

async function raizCom(situacao, estado) {
  const raiz = await mkdtemp(path.join(os.tmpdir(), 'check-docs-'));
  await mkdir(path.join(raiz, 'docs', 'especificacoes'), { recursive: true });
  await writeFile(path.join(raiz, 'README.md'), `${cabecalho}# Raiz\n`);
  await writeFile(path.join(raiz, 'AGENTS.md'), `${cabecalho}# Regras\n`);
  await writeFile(path.join(raiz, 'docs', 'especificacoes', 'x.md'), `${cabecalho}## Situação atual\n\n${situacao}\n\n## Contrato\n`);
  if (estado !== undefined) {
    await mkdir(path.join(raiz, 'docs', 'estado'), { recursive: true });
    await writeFile(path.join(raiz, 'docs', 'estado', 'estado.json'), estado);
  }
  return raiz;
}

const estado = JSON.stringify({ entregas: [{ id: 'MESA-MUTE' }, { id: 'ACL-CONCESSOES' }] });

test('Situação atual aceita lista de entregas existentes no estado', async t => {
  const raiz = await raizCom('- Entregas: MESA-MUTE, `ACL-CONCESSOES`', estado);
  t.after(() => rm(raiz, { recursive: true, force: true }));
  assert.deepEqual(await checkDocumentation(raiz), []);
});

test('Situação atual recusa entrega inexistente no estado', async t => {
  const raiz = await raizCom('- Entregas: MESA-MUTE, MESA-INEXISTENTE', estado);
  t.after(() => rm(raiz, { recursive: true, force: true }));
  assert.deepEqual(await checkDocumentation(raiz), ['docs/especificacoes/x.md: entrega MESA-INEXISTENTE não existe em docs/estado/estado.json']);
});

test('Situação atual sem lista de entregas mantém exigência dos campos antigos', async t => {
  const raiz = await raizCom('- Estado: proposto.', estado);
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const erros = await checkDocumentation(raiz);
  assert.equal(erros.length, 2);
  assert.match(erros[0], /campo Integração ausente/);
});

test('estado.json inválido interrompe a verificação com mensagem clara', async t => {
  const raiz = await raizCom('- Entregas: MESA-MUTE', '{ inválido');
  t.after(() => rm(raiz, { recursive: true, force: true }));
  await assert.rejects(checkDocumentation(raiz), /docs\/estado\/estado\.json inválido/);
});
