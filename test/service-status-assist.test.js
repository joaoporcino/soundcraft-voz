import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dispatchServiceStatusQuery,
  parseServiceStatusQuery,
  parseServiceStatusQueryIntent,
  projectServiceStatus,
  SERVICE_STATUS_QUERY_PROMPT,
  SERVICE_STATUS_TARGET,
  serviceStatusQueryPrompt,
} from '../src/service-status-assist.js';

const decision = (target = SERVICE_STATUS_TARGET) => ({
  intent: 'query', target, action: 'none', value: null, relative: false, clarification: null,
});

test('recognizes only explicit whole service-health queries and supplies fixed provider intent', () => {
  for (const text of ['status do serviço', 'consultar saúde do serviço', 'mostrar estado do serviço', 'qual é o estado do serviço?']) {
    assert.equal(parseServiceStatusQuery(text), SERVICE_STATUS_TARGET);
  }
  for (const text of ['', 'status', 'status da mesa', 'consultar saúde do serviço e listar pessoas',
    'status do serviço com IP', 'não consultar saúde do serviço', 'consultar saúde do serviço 192.0.2.1', '\nstatus do serviço']) {
    assert.equal(parseServiceStatusQuery(text), null, text);
  }
  assert.equal(parseServiceStatusQueryIntent(SERVICE_STATUS_QUERY_PROMPT), SERVICE_STATUS_TARGET);
  assert.equal(serviceStatusQueryPrompt(), SERVICE_STATUS_QUERY_PROMPT);
  assert.throws(() => serviceStatusQueryPrompt('llm'), /invalid_query/);
  assert.doesNotMatch(SERVICE_STATUS_QUERY_PROMPT, /192\.0\.2|secret|token|Ana|\bstatus\b/u);
});

test('projects only safe, allowlisted in-memory health fields', () => {
  const snapshot = {
    service: 'ativo', pid: 101,
    mixer: { status: 'conectada', connected: true, restartRequired: false, appliedIp: '192.0.2.10' },
    observation: { channels: { 3: { mute: false, text: 'private' } } },
    commands: { mode: 'passage', activeSessionId: 22, passageInputs: ['cantor'], masterInputId: 'main' },
    voice: { state: 'ready', error: 'private error' },
    voiceInputs: [{ inputId: 'Ana', deviceIdentity: ['private device'] }],
    llm: { selected: 'jev', model: 'private-model', credentialAvailable: true, used: 4 },
    token: 'secret', config: { path: 'private path' },
  };
  const before = JSON.stringify(snapshot);
  const projected = projectServiceStatus(snapshot);
  assert.deepEqual(projected, {
    service: 'ativo',
    mixer: { status: 'conectada', connected: true, restartRequired: false },
    mode: 'passage', voice: 'ready', physicalStateVerified: false,
  });
  assert.equal(JSON.stringify(snapshot), before);
  assert.doesNotMatch(JSON.stringify(projected), /192\.0\.2|private|secret|token|Ana|jev|model|22/u);
  assert.ok(Object.isFrozen(projected));
  assert.ok(Object.isFrozen(projected.mixer));
});

test('malicious and unknown snapshot values collapse to fixed safe enums or unknown', () => {
  const snapshot = {
    service: 'ativo; secret=abc',
    mixer: { status: 'conectada\nsecret', connected: 'true', restartRequired: { value: true } },
    commands: { mode: 'culto; token=abc' },
    voice: { state: 'ready, dispositivo: Ana' },
    secret: 'do not return',
  };
  assert.deepEqual(projectServiceStatus(snapshot), {
    service: 'unknown', mixer: { status: 'unknown', connected: null, restartRequired: null },
    mode: 'unknown', voice: 'unknown', physicalStateVerified: false,
  });
  assert.deepEqual(projectServiceStatus(null), {
    service: 'unknown', mixer: { status: 'unknown', connected: null, restartRequired: null },
    mode: 'unknown', voice: 'unknown', physicalStateVerified: false,
  });
});

test('dispatch requires authorization and an exact canonical provider decision before projection', () => {
  const snapshot = { service: 'ativo', mixer: { status: 'desconectada', connected: false }, commands: { mode: 'paused' }, voice: { state: 'idle' } };
  let authorizationCalls = 0;
  const authorize = target => { authorizationCalls++; return target === SERVICE_STATUS_TARGET; };
  assert.deepEqual(dispatchServiceStatusQuery({ text: 'consultar saúde do serviço', decision: decision(), snapshot, authorize }), {
    service: 'ativo', mixer: { status: 'desconectada', connected: false, restartRequired: null },
    mode: 'paused', voice: 'idle', physicalStateVerified: false,
  });
  assert.equal(authorizationCalls, 1);

  for (const invalid of [null, decision('backup'), { ...decision(), extra: true }, { ...decision(), value: 'IP' },
    { ...decision(), relative: true }, { ...decision(), action: 'configure' },
    Object.defineProperty({ ...decision() }, 'intent', { get() { return 'query'; } })]) {
    assert.throws(() => dispatchServiceStatusQuery({ text: 'status do serviço', decision: invalid, snapshot, authorize }), /invalid_query/);
  }
  assert.throws(() => dispatchServiceStatusQuery({ text: 'status do serviço', decision: decision(), snapshot, authorize: () => false }), /not_authorized/);
  assert.throws(() => dispatchServiceStatusQuery({ text: 'status da mesa', decision: decision(), snapshot, authorize }), /invalid_query/);
});
