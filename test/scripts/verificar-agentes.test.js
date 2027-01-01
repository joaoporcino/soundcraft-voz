import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { verificarAgentes } from '../../scripts/verificar-agentes.js';

const raizSkill = '.agents/skills';
const skill = raizSkill + '/revisar/SKILL.md';
const agente = '.codex/agents/revisor.toml';
const manifesto = '.codex/hooks.json';
const hook = 'scripts/lembrar.mjs';
const estado = 'docs/estado/estado.json';
const instrucao = '---\nnome: "Regras"\nresumo: "Fluxo"\nstatus: "em_construcao"\nultima_alteracao: "2026-12-15"\nlinks_referencia: ["docs/contrato.md#regra"]\n---\n# Regras\n## Fontes de verdade\n## Por tipo de tarefa\n## Definição de pronto\n## Code Review Rules\n## Segurança e ações externas\n';
const ficha = '---\nname: revisar\ndescription: Revise uma entrega.\n---\n# Roteiro\nLeia [a regra](../../../docs/contrato.md#regra) e use npm run qualidade.\n';
const perfil = 'name = "revisor"\ndescription = "Revisor de exemplo"\ndeveloper_instructions = \'\'\'\nLeia [a regra](../../docs/contrato.md#regra).\n\'\'\'\n';

function config(script = hook) {
  return { hooks: { UserPromptSubmit: [{ hooks: [{
    type: 'command',
    command: 'node "$(git rev-parse --show-toplevel)/' + script + '"',
    commandWindows: 'powershell -NoProfile -Command "$p = Join-Path (git rev-parse --show-toplevel) \'' + script + '\'; node $p"',
    timeout: 10,
  }] }] } };
}

function fixture(t) {
  const raiz = mkdtempSync(path.join(os.tmpdir(), 'soundcraft agentes '));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  execFileSync('git', ['init', '-q'], { cwd: raiz });
  const absoluto = p => path.join(raiz, p);
  const escrever = (p, dados) => {
    mkdirSync(path.dirname(absoluto(p)), { recursive: true });
    writeFileSync(absoluto(p), typeof dados === 'string' ? dados : JSON.stringify(dados));
  };
  const ler = p => readFileSync(absoluto(p), 'utf8');
  const fichaEstado = {
    formato: 'soundcraft.estado.v1',
    entregas: [{ id: 'REGRAS', spec: ['AGENTS.md'],
      codigo: ['AGENTS.md', skill, agente, manifesto, hook, '.githooks/pre-commit'] }],
  };
  const alterarEstado = (mudar) => {
    mudar(fichaEstado.entregas);
    escrever(estado, fichaEstado);
  };
  const alterarHook = (mudar) => {
    const cfg = config();
    mudar(cfg, cfg.hooks.UserPromptSubmit[0], cfg.hooks.UserPromptSubmit[0].hooks[0]);
    escrever(manifesto, cfg);
  };
  escrever('AGENTS.md', instrucao + '\n' + '\x60skill:revisar\x60 \x60agente:revisor\x60 \x60entrega:REGRAS\x60\n');
  escrever('docs/contrato.md', '# Regra\n');
  escrever('package.json', { scripts: { qualidade: 'node scripts/lembrar.mjs' } });
  escrever(estado, fichaEstado);
  escrever(skill, ficha.replaceAll('\n', '\r\n'));
  escrever(agente, perfil);
  escrever(manifesto, config());
  escrever(hook, 'import fs from "node:fs"; fs.writeFileSync("executado.txt", "indevido");');
  escrever('.githooks/pre-commit', '#!/bin/sh\nnpm run qualidade\n');
  return { raiz, absoluto, escrever, ler, alterarEstado, alterarHook, remover: p => rmSync(absoluto(p)) };
}

function executar(raiz, ...args) {
  const bin = fileURLToPath(new URL('../../scripts/verificar-agentes.js', import.meta.url));
  return spawnSync(process.execPath, [bin, ...args], { cwd: raiz, encoding: 'utf8' });
}

test('inventário válido aceita referências opcionais ausentes, CRLF e exemplos e jamais executa hooks', t => {
  const f = fixture(t);
  f.escrever(agente, perfil + '# comentário TOML\n');
  f.escrever('.gitignore', '/dados/\n');
  f.escrever('dados/AGENTS.md', 'arquivo privado e ignorado');
  const exemplo = '~~~bash\nnpm run futuro\n[exemplo](./ainda-nao-existe.md)\n~~~\n<!-- npm run futuro -->\nSugestão: pesquisar-integracao, se adotada.\n';
  f.escrever('AGENTS.md', f.ler('AGENTS.md') + exemplo);
  const antes = f.ler(manifesto);
  const resultado = executar(f.raiz);
  assert.equal(resultado.status, 0, resultado.stderr);
  assert.match(resultado.stdout, /vínculos estruturais verificados/);
  assert.equal(resultado.stderr, '');
  assert.equal(f.ler(manifesto), antes);
  assert.throws(() => f.ler('executado.txt'), { code: 'ENOENT' });
});

test('revisor opcional pode estar ausente quando não existe referência ativa', t => {
  const f = fixture(t);
  f.remover(agente);
  f.alterarEstado(([e]) => { e.codigo = e.codigo.filter(p => p !== agente); });
  f.escrever('AGENTS.md', instrucao);
  assert.deepEqual(verificarAgentes(f.raiz), []);
});

test('referência em spec pode coexistir com dono único em codigo', t => {
  const f = fixture(t);
  f.alterarEstado(es => es.push({ id: 'LINT', spec: ['AGENTS.md'] }));
  assert.deepEqual(verificarAgentes(f.raiz), []);
});

test('configuração de compactação aceita percentual e recusa outros campos ou limites', t => {
  const f = fixture(t);
  const arquivo = '.codex/config.toml';
  f.alterarEstado(([e]) => { e.codigo.push(arquivo); });
  for (const valor of ['0', '60', '100']) {
    f.escrever(arquivo, `model_post_turn_compact_threshold_percent = ${valor}\n`);
    assert.deepEqual(verificarAgentes(f.raiz), []);
  }
  for (const conteudo of ['model_post_turn_compact_threshold_percent = 101', 'model_post_turn_compact_threshold_percent = -1', 'sandbox_mode = "danger-full-access"', 'model_post_turn_compact_threshold_percent = 60\nsandbox_mode = "danger-full-access"']) {
    f.escrever(arquivo, conteudo);
    assert.ok(verificarAgentes(f.raiz).some(d => d.regra === 'configuracao-codex'));
  }
});

const claude = {
  regras: 'CLAUDE.md', copia: '.claude/skills/revisar/SKILL.md', agente: '.claude/agents/revisor.md', hooks: '.claude/settings.json',
};
const perfilClaude = '---\nname: revisor\ndescription: "Revisa o diff"\ntools: Read, Grep, Glob\n---\n\nLeia [o roteiro](../../.codex/agents/revisor.toml).\n';
function comClaude(f) {
  f.alterarEstado(([e]) => e.codigo.push(...Object.values(claude)));
  f.escrever(claude.regras, '# Claude Code\n\n@AGENTS.md\n');
  f.escrever(claude.copia, f.ler(skill));
  f.escrever(claude.agente, perfilClaude);
  const cfg = config();
  delete cfg.hooks.UserPromptSubmit[0].hooks[0].commandWindows;
  delete cfg.description;
  f.escrever(claude.hooks, cfg);
  return f;
}

test('configuração do Claude Code é conferida com as mesmas regras e exige cópia fiel e revisor em leitura', t => {
  const regras = mudar => {
    const f = comClaude(fixture(t));
    mudar(f);
    return verificarAgentes(f.raiz).map(({ arquivo, regra }) => arquivo + ' ' + regra);
  };
  assert.deepEqual(regras(() => {}), []);
  for (const [mudar, esperado] of [
    [f => f.escrever(claude.regras, '# Claude Code\n'), 'CLAUDE.md claude-importacao'],
    [f => f.escrever(claude.copia, ficha + 'Passo a mais.\n'), claude.copia + ' claude-copia'],
    [f => f.remover(claude.copia), claude.copia + ' claude-copia'],
    [f => f.escrever('.claude/skills/orfa/SKILL.md', ficha), '.claude/skills/orfa/SKILL.md claude-copia'],
    [f => f.escrever(claude.agente, perfilClaude.replace('Glob', 'Glob, Bash')), claude.agente + ' claude-agente'],
    [f => f.escrever(claude.agente, perfilClaude.replace('name: revisor', 'name: outro')), claude.agente + ' claude-agente'],
    [f => f.escrever(claude.agente, perfilClaude.replace(/^tools.*\n/m, '')), claude.agente + ' claude-agente'],
    [f => f.escrever(claude.hooks, config()), claude.hooks + ' hook-comando'],
    [f => f.escrever(claude.hooks, { permissions: { allow: ['Bash'] }, hooks: {} }), claude.hooks + ' hook-formato'],
    [f => f.escrever('.claude/rules/nova.md', '# Nova\n'), '.claude/rules/nova.md configuracao-escopo'],
  ]) assert.ok(regras(mudar).includes(esperado), esperado);
});

const violacoes = [
  ['raiz-ausente', f => f.remover('AGENTS.md')],
  ['instrucao-cabecalho', f => f.escrever('AGENTS.md', '# Regras\n')],
  ['instrucao-secoes', f => f.escrever('AGENTS.md', instrucao.replace('## Code Review Rules', '## Revisão'))],
  ['instrucao-spec', f => f.alterarEstado(([e]) => { e.spec = []; })],
  ['instrucao-sobreposta', f => f.escrever('AGENTS.override.md', instrucao)],
  ['skill-arquivo', f => f.escrever(raizSkill + '/incompleta/roteiro.md', '# Roteiro')],
  ['skill-formato', f => f.escrever(skill, ficha.replace('name: revisar', 'name: revisar\nname: revisar'))],
  ['skill-nome', f => f.escrever(skill, ficha.replace('name: revisar', 'name: "Revisar"'))],
  ['skill-descricao', f => f.escrever(skill, ficha.replace('description: Revise uma entrega.', 'description: " "'))],
  ['skill-caminho', f => f.escrever(skill, ficha.replace('name: revisar', 'name: diferente'))],
  ['skill-duplicado', f => f.escrever(raizSkill + '/segundo/SKILL.md', ficha)],
  ['agente-toml', f => f.escrever(agente, perfil + 'sandbox_mode = "danger-full-access"\n')],
  ['agente-campo', f => f.escrever(agente, perfil.replace('description = "Revisor de exemplo"\n', ''))],
  ['agente-nome', f => f.escrever(agente, perfil.replace('"revisor"', '"Revisor"'))],
  ['agente-caminho', f => f.escrever(agente, perfil.replace('"revisor"', '"outro"'))],
  ['agente-duplicado', f => f.escrever('.codex/agents/outro.toml', perfil)],
  ['responsavel', f => f.alterarEstado(([e]) => { e.codigo = e.codigo.filter(p => p !== skill); })],
  ['responsavel', f => f.alterarEstado(es => es.push({ id: 'OUTRA', codigo: [skill] }))],
  ['vinculo-ausente', f => f.alterarEstado(([e]) => e.codigo.push('.codex/agents/inexistente.toml'))],
  ['vinculo-ausente', f => f.alterarEstado(([e]) => e.spec.push('src/AGENTS.md'))],
  ['link-local', f => f.escrever(skill, ficha.replace('contrato.md', 'semente-privada.md'))],
  ['link-ancora', f => f.escrever(skill, ficha.replace('#regra)', '#errada)'))],
  ['link-local', f => f.escrever(skill, ficha.replace('../../../docs/contrato.md', '../../../../fora.md'))],
  ['npm-comando', f => f.escrever(skill, ficha.replace('npm run qualidade', 'npm run oculto'))],
  ['npm-comando', f => f.escrever(skill, ficha + '\nnpm test')],
  ['referencia-ativa', f => f.escrever('AGENTS.md', instrucao + '\x60agente:opcional-mas-referenciado\x60')],
  ['referencia-ativa', f => f.escrever(skill, ficha + '\x60entrega:INEXISTENTE\x60')],
  ['referencia-ativa', f => f.escrever(agente, perfil.replace('Leia ', 'Leia \x60skill:outra\x60 e '))],
  ['hook-formato', f => f.escrever(manifesto, '{"hooks":')],
  ['hook-evento', f => f.escrever(manifesto, { hooks: { EventoFuturo: [] } })],
  ['hook-grupo', f => f.alterarHook((_cfg, grupo) => { grupo.hooks = []; })],
  ['hook-matcher', f => f.alterarHook((_cfg, grupo) => { grupo.matcher = '('; })],
  ['hook-handler', f => f.alterarHook((_cfg, _grupo, item) => { item.timeout = -1; })],
  ['hook-comando', f => f.alterarHook((_cfg, _grupo, item) => { item.commandWindows = item.commandWindows.replace(hook, 'scripts/outro.js'); })],
  ['hook-destino', f => f.escrever(manifesto, config('scripts/inexistente.mjs'))],
  ['hook-vinculo', f => f.alterarEstado(es => {
    es[0].codigo = es[0].codigo.filter(p => p !== hook);
    es.push({ id: 'OUTRA', codigo: [hook] });
  })],
  ['hook-duplicado', f => f.alterarHook((_cfg, grupo, item) => grupo.hooks.push(item))],
  ['hook-git', f => f.escrever('.githooks/pre-commit', 'npm run qualidade\n')],
  ['configuracao-escopo', f => f.escrever('.codex/rules/operacoes.rules', 'regra não adotada')],
];

test('cada regra estrutural identifica a violação no arquivo e sugere correção', async t => {
  for (const [i, [regra, mudar]] of violacoes.entries()) {
    await t.test(regra + ' ' + (i + 1), sub => {
      const f = fixture(sub);
      mudar(f);
      const achado = verificarAgentes(f.raiz).find(d => d.regra === regra);
      assert.ok(achado, regra);
      assert.ok(achado.arquivo);
      assert.ok(achado.correcao);
      assert.doesNotMatch(JSON.stringify(achado), /semente-privada/);
    });
  }
});

test('CLI retorna 1 para violação sem reproduzir o alvo inválido', t => {
  const f = fixture(t);
  f.escrever(skill, ficha.replace('contrato.md', 'semente-privada.md'));
  const resultado = executar(f.raiz);
  assert.equal(resultado.status, 1, resultado.stderr);
  assert.match(resultado.stderr, /\[link-local\]/);
  assert.doesNotMatch(resultado.stderr, /semente-privada/);
  assert.equal(resultado.stdout, '');
});
test('CLI retorna 2 quando a leitura dos insumos fica incompleta', t => {
  const f = fixture(t);
  f.remover('package.json');
  const resultado = executar(f.raiz);
  assert.equal(resultado.status, 2, resultado.stderr);
  assert.match(resultado.stderr, /verificação incompleta.*package\.json/);
  assert.equal(resultado.stdout, '');
});

test('modo diagnóstico mantém achados visíveis e preserva erro operacional', t => {
  const f = fixture(t);
  f.escrever(skill, ficha.replace('contrato.md', 'inexistente.md'));
  const diagnostico = executar(f.raiz, '--diagnostico');
  assert.equal(diagnostico.status, 0, diagnostico.stderr);
  assert.match(diagnostico.stderr, /\[link-local\]/);
  f.remover('package.json');
  assert.equal(executar(f.raiz, '--diagnostico').status, 2);
});
