import { JEV_ENDPOINT } from './jev-contract.js';
import { isSafeMixedBatchProjection } from './mixed-batch-contract.js';

const REGISTRY_CATEGORIES = Object.freeze({
  pessoa: 'Criar cadastro de pessoa.', equipamento: 'Criar cadastro de equipamento.',
  sessao: 'Criar cadastro de sessão.', grupo: 'Criar cadastro de grupo.',
  papel: 'Criar cadastro de papel.', dispositivo: 'Criar cadastro de dispositivo físico.',
  other: 'Outro pedido, dúvida, negação ou ação diferente.',
});
const MIXER_ACTIONS = Object.freeze({
  mute: 'Silenciar ou mutar o canal indicado.', unmute: 'Reativar ou desmutar o canal indicado.',
  set_level: 'Definir o nível absoluto do fader em dB.', set_points: 'Definir a posição absoluta em pontos.',
  adjust_points: 'Ajustar o fader pela quantidade indicada de pontos.',
  other: 'Outro pedido, dúvida, negação ou ação diferente.',
});
const REGISTRY_QUERIES = Object.freeze({
  pessoas: 'Listar pessoas cadastradas.', equipamentos: 'Listar equipamentos cadastrados.',
  sessoes: 'Listar sessões cadastradas.', grupos: 'Listar grupos cadastrados.', papeis: 'Listar papéis cadastrados.',
  pontos: 'Listar pontos físicos cadastrados.', dispositivos: 'Listar dispositivos físicos cadastrados.',
  aux: 'Consultar configuração AUX.', formacao: 'Consultar formação.', vinculos: 'Listar vínculos de fonte.',
  retornos: 'Listar retornos.', vinculos_retorno: 'Listar vínculos de retorno.', entradas_fonte: 'Listar entradas de fonte.',
  ligacoes: 'Listar ligações físicas.', propostas_voz: 'Listar propostas de voz.', passagem: 'Consultar passagem.',
  integrantes: 'Listar integrantes de grupo.', caminho: 'Consultar caminho físico.',
  other: 'Outro pedido, dúvida, negação ou ação diferente.',
});
const MIN_CONFIDENCE = 0.8;

function validateProjection(projection) {
  if (!isSafeMixedBatchProjection(projection) || projection.length < 2 || projection.length > 4) return false;
  return projection.every((item, index) => {
    if (!item || item.id !== `acao${index + 1}` || item.order !== index) return false;
    if (item.family === 'registry_creation') return Object.keys(item).length === 4 &&
      item.intent?.action === 'create_registry' && Object.hasOwn(REGISTRY_CATEGORIES, item.intent.target) &&
      Object.keys(item.intent).length === 2;
    if (item.family === 'registry_query') return Object.keys(item).length === 4 &&
      item.intent?.action === 'query_registry' && item.intent.target !== 'other' && Object.hasOwn(REGISTRY_QUERIES, item.intent.target) &&
      Object.keys(item.intent).length === 2;
    if (item.family !== 'mixer' || Object.keys(item).length !== 4 || !item.intent || typeof item.intent !== 'object') return false;
    const intent = item.intent;
    if (Object.keys(intent).length !== 4 || !Object.hasOwn(MIXER_ACTIONS, intent.action) || intent.action === 'other' ||
        !/^canal (?:[1-9]|1[0-9]|2[0-4])$/u.test(intent.target) || typeof intent.relative !== 'boolean') return false;
    if (intent.action === 'mute' || intent.action === 'unmute') return intent.value === null && intent.relative === false;
    return typeof intent.value === 'number' && Number.isFinite(intent.value);
  });
}

function questionFor(item) {
  const registry = item.family === 'registry_creation';
  const query = item.family === 'registry_query';
  const criteria = registry ? REGISTRY_CATEGORIES : query ? REGISTRY_QUERIES : MIXER_ACTIONS;
  const description = registry ? `criação da categoria ${item.intent.target}` :
    query ? `consulta da categoria ${item.intent.target}` :
    `${item.intent.action} para ${item.intent.target}${item.intent.value === null ? '' : ` com valor ${item.intent.value}`}`;
  return { type: 'choice', instructions: `Classifique somente a intenção canônica fornecida (${description}). Não acrescente ações.`, criteria };
}

/** Jev client for a safe mixed-batch projection; performs exactly one request. */
export function createJevMixedBatchClient({ enabled = false, model, fetchImpl = globalThis.fetch,
  env = process.env, timeoutMs = 10000 } = {}) {
  if (typeof model !== 'string' || !/^[\w.-]{1,100}$/u.test(model) || typeof fetchImpl !== 'function' ||
      !Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) throw new TypeError('Configuração Jev inválida.');

  async function interpretBatch({ projection, consent } = {}) {
    if (!enabled || consent !== true || !validateProjection(projection)) throw new Error('invalid_input');
    const key = env?.TYPESAFE_API_KEY;
    if (typeof key !== 'string' || !key.trim()) throw new Error('missing_api_key');
    const questions = Object.fromEntries(projection.map(item => [item.id, questionFor(item)]));
    const body = { model, state: { pedido: 'Classifique as intenções canônicas do lote.' }, questions };
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error('timeout')); }, timeoutMs);
      });
      const request = (async () => {
        const response = await fetchImpl(JEV_ENDPOINT, { method: 'POST', signal: controller.signal,
          headers: { authorization: `Bearer ${key.trim()}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
        if (!response?.ok) throw new Error('http_error');
        return response.json();
      })();
      const payload = await Promise.race([request, timeout]);
      const answers = payload?.answers;
      const expectedKeys = projection.map(item => item.id);
      if (!answers || typeof answers !== 'object' || Array.isArray(answers) ||
          Object.keys(answers).length !== expectedKeys.length || Object.keys(answers).some((id, index) => id !== expectedKeys[index])) {
        throw new Error('invalid_response');
      }
      return projection.map(item => {
        const answer = answers[item.id];
        const expected = item.family === 'registry_creation' || item.family === 'registry_query' ? item.intent.target : item.intent.action;
        const allowed = item.family === 'registry_creation' ? REGISTRY_CATEGORIES : item.family === 'registry_query' ? REGISTRY_QUERIES : MIXER_ACTIONS;
        if (!answer || answer.type !== 'choice' || !Object.hasOwn(allowed, answer.choice) ||
            answer.choice !== expected || typeof answer.confidence !== 'number' || !Number.isFinite(answer.confidence) ||
            answer.confidence < MIN_CONFIDENCE || answer.confidence > 1) throw new Error('invalid_response');
        return Object.freeze({ id: item.id, order: item.order, family: item.family,
          intent: item.intent, confidence: answer.confidence });
      });
    } catch { throw new Error('jev_unavailable'); }
    finally { clearTimeout(timer); }
  }

  return Object.freeze({ interpretBatch });
}
