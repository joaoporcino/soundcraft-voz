import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDocumentation } from '../../scripts/check-docs.js';

const cabecalho = '---\nnome: "Doc"\nresumo: "Resumo."\nstatus: "em_construcao"\nultima_alteracao: "2026-11-30"\nlinks_referencia: []\n---\n';
const documento = 'docs/especificacoes/x.md';
const arquivoEstado = 'docs/estado/estado.json';
const script = fileURLToPath(new URL('../../scripts/check-docs.js', import.meta.url));

async function raizCom(situacao, estado) {
  const raiz = await mkdtemp(path.join(os.tmpdir(), 'check-docs-'));
  const destino = path.join(raiz, documento);
  await mkdir(path.dirname(destino), { recursive: true });
  await writeFile(path.join(raiz, 'README.md'), `${cabecalho}# Raiz\n`);
  await writeFile(path.join(raiz, 'AGENTS.md'), `${cabecalho}# Regras\n`);
  await writeFile(destino, `${cabecalho}## Situação atual\n\n${situacao}\n\n## Contrato\n`);
  if (estado !== undefined) {
    const destinoEstado = path.join(raiz, arquivoEstado);
    await mkdir(path.dirname(destinoEstado), { recursive: true });
    await writeFile(destinoEstado, estado);
  }
  return raiz;
}

const estado = JSON.stringify({
  entregas: [{ id: 'MESA-MUTE', spec: [documento] }, { id: 'ACL-CONCESSOES', spec: [documento] }],
});

test('Situação atual aceita lista de entregas existentes no estado', async t => {
  const raiz = await raizCom('- Entregas: MESA-MUTE, `ACL-CONCESSOES`', estado);
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const diagnosticos = [];
  assert.deepEqual(await checkDocumentation(raiz, { diagnosticos }), []);
  assert.deepEqual(diagnosticos, []);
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

test('vínculos documentais diagnosticam pares ausentes nos dois sentidos', async t => {
  const outro = 'docs/especificacoes/y.md';
  const estadoDivergente = JSON.stringify({
    entregas: [{ id: 'MESA-MUTE', spec: [outro] }, { id: 'ACL-CONCESSOES', spec: [documento] }],
  });
  const raiz = await raizCom('- Entregas: MESA-MUTE', estadoDivergente);
  t.after(() => rm(raiz, { recursive: true, force: true }));
  await writeFile(path.join(raiz, documento), `${cabecalho}## Situação atual\n\n- Entregas: MESA-MUTE\n\n## Contexto\n\n- Entregas: ACL-CONCESSOES, CONTEXTO-SEM-REGISTRO\n`);
  await writeFile(path.join(raiz, outro), `${cabecalho}## Situação atual\n\n- Entregas: MESA-MUTE\n`);

  const diagnosticos = [];
  assert.deepEqual(await checkDocumentation(raiz, { diagnosticos }), []);
  assert.deepEqual(diagnosticos, [
    { tipo: 'vinculo_ausente_no_estado', arquivo: documento, entrega: 'MESA-MUTE' },
    { tipo: 'vinculo_ausente_no_documento', arquivo: documento, entrega: 'ACL-CONCESSOES' },
  ]);
  const resultado = spawnSync(process.execPath, [script], { cwd: raiz, encoding: 'utf8' });
  assert.equal(resultado.status, 0, resultado.stderr);
  assert.match(resultado.stdout, /vínculo ausente em entregas\[\]\.spec \(MESA-MUTE\)/);
  assert.match(resultado.stdout, /vínculo ausente na lista Entregas do documento \(ACL-CONCESSOES\)/);
});

test('Situação atual ignora listas e títulos de exemplo dentro de cercas', async t => {
  const raiz = await raizCom('- Entregas: MESA-MUTE', estado);
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const corpo = [
    '~~~~md', '## Situação atual', '- Entregas: EXEMPLO-INEXISTENTE', '~~~~',
    '## Situação atual', '~~~~md', '## Título falso', '- Entregas: OUTRO-EXEMPLO', '~~~~',
    '- Entregas: MESA-MUTE, `ACL-CONCESSOES`', '## Contrato',
  ].join('\n');
  await writeFile(path.join(raiz, documento), `${cabecalho}${corpo}\n`.replaceAll('\n', '\r\n'));
  const diagnosticos = [];
  assert.deepEqual(await checkDocumentation(raiz, { diagnosticos }), []);
  assert.deepEqual(diagnosticos, []);

  await writeFile(path.join(raiz, documento), `${cabecalho}## Contexto anterior\n\n${corpo}\n`);
  assert.deepEqual(await checkDocumentation(raiz), [
    'docs/especificacoes/x.md: ## Situação atual deve ser a primeira seção',
  ]);
});

test('checagem relê os vínculos do estado e diagnostica migração legada', async t => {
  const raiz = await raizCom('- Estado: proposto.\n- Integração: em revisão.\n- Validação: local.', estado);
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const diagnosticos = [];
  assert.deepEqual(await checkDocumentation(raiz, { diagnosticos }), []);
  assert.deepEqual(diagnosticos, [{ tipo: 'secao_legada', arquivo: documento }]);

  await writeFile(path.join(raiz, arquivoEstado), JSON.stringify({ entregas: [{ id: 'MESA-MUTE', spec: [documento] }] }));
  await writeFile(path.join(raiz, documento), `${cabecalho}## Situação atual\n\n- Entregas: MESA-MUTE, ACL-CONCESSOES\n`);
  assert.deepEqual(await checkDocumentation(raiz), [
    'docs/especificacoes/x.md: entrega ACL-CONCESSOES não existe em docs/estado/estado.json',
  ]);
});

test('lista de Entregas inválida falha mesmo quando o estado está ausente', async t => {
  const raiz = await raizCom('- Entregas: MESA-MUTE, `MESA-MUTE`, ID inválido,');
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const diagnosticos = [];
  assert.deepEqual(await checkDocumentation(raiz, { diagnosticos }), [
    'docs/especificacoes/x.md: entrega MESA-MUTE duplicada em Situação atual',
    'docs/especificacoes/x.md: ID de entrega inválido em Situação atual',
    'docs/especificacoes/x.md: lista de Entregas com item vazio em Situação atual',
  ]);
  assert.deepEqual(diagnosticos, []);
});

test('links e referências YAML exigem âncora existente no Markdown de destino', async t => {
  const raiz = await raizCom('- Entregas: MESA-MUTE', estado);
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const yaml = cabecalho.replace('links_referencia: []', 'links_referencia: ["especificacoes/x.md#contrato", "especificacoes/x.md#sumiu"]');
  await writeFile(path.join(raiz, 'docs', 'guia.md'), `${yaml}# Guia\n\n## Seção própria\n\n`
    + '[ok](especificacoes/x.md#situação-atual) [codificada](especificacoes/x.md#situa%C3%A7%C3%A3o-atual) [local](#seção-própria)\n'
    + '[quebrada](especificacoes/x.md#estado) [local quebrada](#outra) [sem âncora](especificacoes/x.md)\n'
    + '```md\n[exemplo](#ignorado)\n```\n');
  assert.deepEqual(await checkDocumentation(raiz), [
    'docs/guia.md: referência YAML âncora não encontrada: especificacoes/x.md#sumiu',
    'docs/guia.md: âncora não encontrada: especificacoes/x.md#estado',
    'docs/guia.md: âncora não encontrada: #outra',
  ]);
});
