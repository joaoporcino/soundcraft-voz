import { pathToFileURL } from 'node:url';

const indicators = [
  ['resultado', /\b(objetivo|resultado|entreg[aá]vel|implemente|implementar|documente|documentar)\b/iu],
  ['aceite e evidências', /\b(aceite|verifica(?:r|ção|ções)|valid(?:ar|ação|ações)|evid[eê]ncia|teste(?:s)?|crit[eé]rio(?:s)?)\b/iu],
  ['limites e restrições', /\b(limite(?:s)?|restri(?:ção|ções)|escopo|exclus(?:ão|ões)|preserv(?:ar|e)|n[aã]o (?:execute|altere|inclua))\b/iu],
  ['iteração', /\b(itera(?:ção|ções)|tentativa(?:s)?|progresso|pr[oó]ximo passo|independente|corr(?:igir|eção))\b/iu],
  ['parada e bloqueios', /\b(parada|bloque(?:io|ado|ios)|interromp(?:er|a)|impasse|n[aã]o (?:houver|puder)|se falhar)\b/iu],
];

export function reviewHook(input) {
  if (!input || typeof input !== 'object') return null;
  const event = input.hook_event_name;
  let text;
  if (event === 'PreToolUse' && /(?:^|[._])create_goal$/u.test(input.tool_name ?? '')) {
    text = input.tool_input?.objective;
    if (typeof text !== 'string') text = '';
  } else if (event === 'UserPromptSubmit' && typeof input.prompt === 'string') {
    const match = input.prompt.trim().match(/^\/goal(?:\s+([\s\S]*))?$/iu);
    if (!match || !match[1] || /^(?:pause|resume|clear)\s*$/iu.test(match[1])) return null;
    text = match[1];
  } else {
    return null;
  }
  const missing = indicators.filter(([, pattern]) => !pattern.test(text)).map(([name]) => name);
  const summary = missing.length
    ? `Sinais textuais não identificados: ${missing.join(', ')}.`
    : 'Foram identificados sinais textuais dos grupos do roteiro.';
  const guidance = 'Use a skill modelar-metas e revise semanticamente resultado, aceite e evidências, limites, iteração, parada e bloqueios conforme AGENTS.md. Ajuste lacunas com o contexto e respeite a intenção do usuário. Indicadores são heurísticos: sua presença não comprova qualidade e sua ausência não prova defeito. Não registre o texto da meta.';
  const additionalContext = `${summary} ${guidance}`;
  return { hookSpecificOutput: { hookEventName: event, additionalContext } };
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  try {
    const result = reviewHook(JSON.parse(raw));
    if (result) process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch {
    // Input is intentionally not logged: a prompt can contain private data.
    process.stderr.write('Não foi possível analisar a entrada do hook de metas.\n');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
