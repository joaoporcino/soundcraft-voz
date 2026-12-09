import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { reviewHook } from '../scripts/goal-review-hook.mjs';

test('orienta uma proposta de meta sem reproduzir seu conteúdo privado', () => {
  const secret = 'nome-privado-4791'; // segredo-ficticio: texto inventado para o teste
  const result = reviewHook({ hook_event_name: 'UserPromptSubmit', prompt: `/goal implementar ${secret}` });
  assert.equal(result.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  assert.match(result.hookSpecificOutput.additionalContext, /parada e bloqueios/u);
  assert.doesNotMatch(JSON.stringify(result), new RegExp(secret));
});

test('analisa uma chamada create_goal e fornece orientações consultivas', () => {
  const result = reviewHook({ hook_event_name: 'PreToolUse', tool_name: 'create_goal', tool_input: {
    objective: 'Objetivo: documentar. Aceite e testes: revisar. Escopo: docs. Tentativas: registrar. Parada: bloqueio.',
  } });
  assert.match(result.hookSpecificOutput.additionalContext, /não comprova qualidade/u);
  assert.equal(result.hookSpecificOutput.permissionDecision, undefined);
});

test('não intervém em pedidos comuns ou comandos de ciclo de vida', () => {
  for (const prompt of ['bom dia', '/goal', '/goal pause', '/goal resume', '/goal clear']) {
    assert.equal(reviewHook({ hook_event_name: 'UserPromptSubmit', prompt }), null);
  }
  assert.equal(reviewHook({ hook_event_name: 'PreToolUse', tool_name: 'update_goal', tool_input: {} }), null);
});

test('protocolo stdin retorna JSON sem vazar entrada e trata entrada inválida', () => {
  const command = ['scripts/goal-review-hook.mjs'];
  const input = JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'create_goal', tool_input: { objective: 'segredo-teste-78' } });
  const valid = spawnSync(process.execPath, command, { input, encoding: 'utf8' });
  assert.equal(valid.status, 0);
  assert.equal(JSON.parse(valid.stdout).hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.doesNotMatch(valid.stdout, /segredo-teste-78/u);
  const invalid = spawnSync(process.execPath, command, { input: '{dado-privado', encoding: 'utf8' });
  assert.equal(invalid.status, 1);
  assert.doesNotMatch(invalid.stderr, /dado-privado/u);
});
