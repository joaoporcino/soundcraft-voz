import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, copyFile, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const hooks = path.join(raiz, '.githooks');

function executar(bin, args, options = {}) {
  const env = Object.fromEntries(Object.entries(options.env ?? process.env).filter(([key]) => !/^GIT_/i.test(key)));
  const result = spawnSync(bin, args, { encoding: 'utf8', ...options, env });
  if (result.error) throw result.error;
  return result;
}

async function repoTemporario(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-hooks-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const hookDir = path.join(dir, '.githooks');
  const fakeBin = path.join(dir, 'bin');
  await mkdir(hookDir);
  await mkdir(fakeBin);
  for (const name of ['pre-commit', 'pre-push']) {
    await copyFile(path.join(hooks, name), path.join(hookDir, name));
    await chmod(path.join(hookDir, name), 0o755);
  }
  await copyFile(path.join(hooks, 'insumos-qualidade.sh'), path.join(hookDir, 'insumos-qualidade.sh'));
  const iniciado = executar('git', ['init', '-q', dir]);
  assert.equal(iniciado.status, 0, iniciado.stderr);
  const git = (args, options = {}) => executar('git', ['-C', dir, ...args], options);
  for (const [key, value] of [['user.name', 'Hook Test'], ['user.email', 'hook@example.invalid'], ['core.hooksPath', '.githooks']]) {
    const configurado = git(['config', '--local', key, value]);
    assert.equal(configurado.status, 0, configurado.stderr);
  }
  const preparouHooks = git(['add', '.githooks']);
  assert.equal(preparouHooks.status, 0, preparouHooks.stderr);
  const fakeNpm = path.join(fakeBin, 'npm');
  await writeFile(fakeNpm, '#!/bin/sh\nprintf "%s\\n" "$*" >> "$HOOK_LOG"\nexit "${HOOK_NPM_EXIT:-0}"\n', 'utf8');
  await chmod(fakeNpm, 0o755);
  const env = {
    ...process.env,
    PATH: `${fakeBin}${path.delimiter}${process.env.PATH}`,
    HOOK_LOG: path.join(dir, 'npm.log'),
    HOOK_NPM_EXIT: '0',
  };
  return { dir, git, env };
}

function remotoTemporario(repo) {
  const bare = path.join(repo.dir, 'remote.git');
  assert.equal(executar('git', ['init', '--bare', '-q', bare]).status, 0);
  assert.equal(repo.git(['remote', 'add', 'origin', bare]).status, 0);
  return bare;
}

test('pre-commit chama qualidade rápida e propaga falha real do comando', async (t) => {
  const repo = await repoTemporario(t);
  await writeFile(path.join(repo.dir, 'docs.txt'), 'staged\n');
  assert.equal(repo.git(['add', 'docs.txt']).status, 0);
  repo.env.HOOK_NPM_EXIT = '19';
  const result = repo.git(['commit', '-m', 'falha esperada'], { env: repo.env });
  assert.notEqual(result.status, 0);
  assert.match(await readFile(repo.env.HOOK_LOG, 'utf8'), /run qualidade:rapida/);
  assert.notEqual(repo.git(['rev-parse', '--verify', 'HEAD']).status, 0);
});

test('pre-commit permite alteração unstaged fora do escopo de qualidade', async (t) => {
  const repo = await repoTemporario(t);
  await writeFile(path.join(repo.dir, 'src.js'), 'const x = 1;\n');
  await writeFile(path.join(repo.dir, 'local.txt'), 'local\n');
  assert.equal(repo.git(['add', 'src.js']).status, 0);
  const result = repo.git(['commit', '-m', 'mudança staged'], { env: repo.env });
  assert.equal(result.status, 0, result.stderr);
  assert.match(await readFile(repo.env.HOOK_LOG, 'utf8'), /run qualidade:rapida/);
});

test('pre-commit bloqueia mistura staged e unstaged em entradas de qualidade', async (t) => {
  const repo = await repoTemporario(t);
  await mkdir(path.join(repo.dir, 'src'));
  await writeFile(path.join(repo.dir, 'src', 'a.js'), 'export const a = 1;\n');
  await writeFile(path.join(repo.dir, 'src', 'b.js'), 'export const b = 1;\n');
  assert.equal(repo.git(['add', 'src/a.js', 'src/b.js']).status, 0);
  assert.equal(repo.git(['commit', '-m', 'base'], { env: repo.env }).status, 0);
  await writeFile(path.join(repo.dir, 'src', 'a.js'), 'export const a = 2;\n');
  await writeFile(path.join(repo.dir, 'src', 'b.js'), 'export const b = 2;\n');
  assert.equal(repo.git(['add', 'src/a.js']).status, 0);
  const result = repo.git(['commit', '-m', 'índice inconsistente'], { env: repo.env });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /staged e unstaged/);
  assert.equal((await readFile(repo.env.HOOK_LOG, 'utf8')).trim().split('\n').length, 1);
});

test('pre-commit exige que uma vista nova faça parte do commit', async (t) => {
  const repo = await repoTemporario(t);
  await mkdir(path.join(repo.dir, 'docs'));
  await writeFile(path.join(repo.dir, 'docs', 'estado.json'), '{}\n');
  await writeFile(path.join(repo.dir, 'docs', 'plano.md'), '# plano\n');
  assert.equal(repo.git(['add', 'docs/estado.json']).status, 0);
  const result = repo.git(['commit', '-m', 'vista fora do índice'], { env: repo.env });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /staged e unstaged/);
  await assert.rejects(readFile(repo.env.HOOK_LOG, 'utf8'), { code: 'ENOENT' });
});

test('pre-push valida HEAD limpo e propaga falha do comando', async (t) => {
  const repo = await repoTemporario(t);
  await writeFile(path.join(repo.dir, 'file.txt'), 'commit\n');
  assert.equal(repo.git(['add', 'file.txt']).status, 0);
  assert.equal(repo.git(['commit', '-m', 'base'], { env: repo.env }).status, 0);
  const bare = remotoTemporario(repo);
  repo.env.HOOK_NPM_EXIT = '23';
  const result = repo.git(['push', 'origin', 'HEAD'], { env: repo.env });
  assert.notEqual(result.status, 0);
  assert.match(await readFile(repo.env.HOOK_LOG, 'utf8'), /run qualidade(?:\r?\n|$)/);
  const branch = repo.git(['branch', '--show-current']).stdout.trim();
  assert.notEqual(executar('git', ['--git-dir', bare, 'rev-parse', '--verify', `refs/heads/${branch}`]).status, 0);
});

test('pre-push aceita tag anotada no HEAD', async (t) => {
  const repo = await repoTemporario(t);
  await writeFile(path.join(repo.dir, 'file.txt'), 'commit\n');
  assert.equal(repo.git(['add', 'file.txt']).status, 0);
  assert.equal(repo.git(['commit', '-m', 'base'], { env: repo.env }).status, 0);
  remotoTemporario(repo);
  assert.equal(repo.git(['tag', '-a', 'v1', '-m', 'tag anotada']).status, 0);
  const result = repo.git(['push', 'origin', 'refs/tags/v1'], { env: repo.env });
  assert.equal(result.status, 0, result.stderr);
  assert.match(await readFile(repo.env.HOOK_LOG, 'utf8'), /run qualidade(?:\r?\n|$)/);
});

test('pre-push ignora operação que contém apenas exclusões', async (t) => {
  const repo = await repoTemporario(t);
  await writeFile(path.join(repo.dir, 'file.txt'), 'commit\n');
  assert.equal(repo.git(['add', 'file.txt']).status, 0);
  assert.equal(repo.git(['commit', '-m', 'base'], { env: repo.env }).status, 0);
  const bare = remotoTemporario(repo);
  assert.equal(executar('git', ['--git-dir', bare, 'config', 'receive.denyDeleteCurrent', 'ignore']).status, 0);
  assert.equal(repo.git(['push', 'origin', 'HEAD'], { env: repo.env }).status, 0);
  await rm(repo.env.HOOK_LOG, { force: true });
  const branch = repo.git(['branch', '--show-current']).stdout.trim();
  const result = repo.git(['push', 'origin', `:${branch}`], { env: repo.env });
  assert.equal(result.status, 0, result.stderr);
  await assert.rejects(readFile(repo.env.HOOK_LOG, 'utf8'), { code: 'ENOENT' });
});

test('hooks consideram configurações de agentes fora do índice', async (t) => {
  const repo = await repoTemporario(t);
  assert.equal(repo.git(['commit', '-m', 'base'], { env: repo.env }).status, 0);
  await mkdir(path.join(repo.dir, '.agents'));
  await writeFile(path.join(repo.dir, '.agents', 'referencia.md'), '# local\n');
  await writeFile(path.join(repo.dir, 'file.txt'), 'staged\n');
  assert.equal(repo.git(['add', 'file.txt']).status, 0);
  const commit = repo.git(['commit', '-m', 'índice inconsistente'], { env: repo.env });
  assert.notEqual(commit.status, 0);
  assert.match(commit.stderr, /staged e unstaged/);
  assert.equal(repo.git(['restore', '--staged', 'file.txt']).status, 0);
  await rm(path.join(repo.dir, '.agents'), { recursive: true });
  await mkdir(path.join(repo.dir, '.codex'));
  await writeFile(path.join(repo.dir, '.codex', 'hooks.json'), '{}\n');
  remotoTemporario(repo);
  const push = repo.git(['push', 'origin', 'HEAD'], { env: repo.env });
  assert.notEqual(push.status, 0);
  assert.match(push.stderr, /alterações locais/);
  assert.doesNotMatch(await readFile(repo.env.HOOK_LOG, 'utf8'), /run qualidade(?:\r?\n|$)/);
});

test('hooks recusam configurações novas de Node e Python fora do índice', async (t) => {
  const repo = await repoTemporario(t);
  assert.equal(repo.git(['commit', '-m', 'base'], { env: repo.env }).status, 0);
  remotoTemporario(repo);
  const alteracao = 'file.txt';
  await writeFile(path.join(repo.dir, alteracao), 'staged\n');
  const configs = [['.npmrc', 'audit=true\n'], ['pyproject.toml', '[tool.ruff]\n']];
  for (const [nome, conteudo] of configs) {
    const arquivo = path.join(repo.dir, nome);
    await writeFile(arquivo, conteudo);
    assert.equal(repo.git(['add', alteracao]).status, 0);
    const commit = repo.git(['commit', '-m', 'configuração fora do índice'], { env: repo.env });
    assert.notEqual(commit.status, 0, nome);
    assert.match(commit.stderr, /staged e unstaged/, nome);
    assert.equal(repo.git(['restore', '--staged', alteracao]).status, 0);
    const push = repo.git(['push', 'origin', 'HEAD'], { env: repo.env });
    assert.notEqual(push.status, 0, nome);
    assert.match(push.stderr, /alterações locais/, nome);
    await rm(arquivo);
  }
  assert.equal((await readFile(repo.env.HOOK_LOG, 'utf8')).trim(), 'run qualidade:rapida');
  for (const [nome, conteudo] of configs) await writeFile(path.join(repo.dir, nome), conteudo);
  assert.equal(repo.git(['add', ...configs.map(([nome]) => nome)]).status, 0);
  const commit = repo.git(['commit', '-m', 'configurações no índice'], { env: repo.env });
  assert.equal(commit.status, 0, commit.stderr);
  const push = repo.git(['push', 'origin', 'HEAD'], { env: repo.env });
  assert.equal(push.status, 0, push.stderr);
  assert.deepEqual((await readFile(repo.env.HOOK_LOG, 'utf8')).trim().split(/\r?\n/), [
    'run qualidade:rapida', 'run qualidade:rapida', 'run qualidade',
  ]);
});

test('pre-push recusa revisão diferente do HEAD antes de executar a qualidade', async (t) => {
  const repo = await repoTemporario(t);
  assert.equal(repo.git(['commit', '-m', 'base'], { env: repo.env }).status, 0);
  assert.equal(repo.git(['branch', 'anterior']).status, 0);
  await writeFile(path.join(repo.dir, 'file.txt'), 'candidata\n');
  assert.equal(repo.git(['add', 'file.txt']).status, 0);
  assert.equal(repo.git(['commit', '-m', 'candidata'], { env: repo.env }).status, 0);
  const bare = remotoTemporario(repo);
  const destino = 'refs/heads/destino';
  const push = repo.git(['push', 'origin', `refs/heads/anterior:${destino}`], { env: repo.env });
  assert.notEqual(push.status, 0);
  assert.match(push.stderr, /revisão enviada não é o HEAD/);
  assert.doesNotMatch(await readFile(repo.env.HOOK_LOG, 'utf8'), /^run qualidade\r?$/m);
  assert.notEqual(executar('git', ['--git-dir', bare, 'rev-parse', '--verify', destino]).status, 0);
});
