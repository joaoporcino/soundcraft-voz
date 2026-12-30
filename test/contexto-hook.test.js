import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { orientarContexto } from '../scripts/contexto-hook.mjs';

const input = (event, command, response) => ({ hook_event_name: event, tool_name: 'Bash', tool_input: { command }, tool_response: response });

test('alerta sobre leitura integral sem revelar comando ou caminho', () => {
  const result = orientarContexto(input('PreToolUse', 'cat dados-privados.log'));
  assert.match(result.hookSpecificOutput.additionalContext, /possivelmente extensa/u);
  assert.doesNotMatch(JSON.stringify(result), /dados-privados/u);
  assert.equal(result.hookSpecificOutput.permissionDecision, undefined);
});

test('ignora leitura limitada e comandos que não são leitura integral', () => {
  for (const command of ['cat teste.log | head -n 20', 'Get-Content teste.log -Tail 20', 'rg falha teste.log', 'npm test']) {
    assert.equal(orientarContexto(input('PreToolUse', command)), null);
  }
});

test('avisa conclusão de teste apenas com código de saída conhecido', () => {
  for (const code of [0, 1]) {
    const result = orientarContexto(input('PostToolUse', 'npm run qualidade > logs/privado.log', { exit_code: code }));
    assert.match(result.systemMessage, new RegExp(`código ${code}`));
    assert.doesNotMatch(JSON.stringify(result), /privado/u);
  }
  assert.equal(orientarContexto(input('PostToolUse', 'npm test', { session_id: 123 })), null);
  assert.equal(orientarContexto(input('PostToolUse', 'npm test', {})), null);
  assert.equal(orientarContexto(input('PostToolUse', 'git status', { exit_code: 0 })), null);
  for (const command of ['npm test; true', 'npm test || true', 'false && npm test', 'npm test | cat']) {
    assert.equal(orientarContexto(input('PostToolUse', command, { exit_code: 0 })), null);
  }
  assert.match(orientarContexto(input('PostToolUse', 'npm test > logs/teste.log 2>&1', { exit_code: 1 })).systemMessage,
    /código 1/u);
});

test('protocolo de hook não expõe entrada inválida', () => {
  const result = spawnSync(process.execPath, ['scripts/contexto-hook.mjs'], { input: '{privado', encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stderr, /privado/u);
});
