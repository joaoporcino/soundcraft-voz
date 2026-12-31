import { pathToFileURL } from 'node:url';

const leituraIntegral = /(?:^|[;&|]\s*)(?:cat|type|more|Get-Content|gc)\s+[^\r\n]*(?:\.log|\.md|\.jsonl?|\.txt)\b/iu;
const limiteLeitura = /(?:\|\s*(?:head|tail|select(?:-object)?)\b|-(?:tail|totalcount|first|last)\s+\d+|\b(?:head|tail)\s+-n\s*\d+)/iu;
const teste = /^\s*(?:npm(?:\.cmd)?\s+(?:run\s+(?:qualidade(?::[\w-]+)?|test(?::[\w-]+)?|aderencia:check)|test\b)|node\s+--test\b|(?:python(?:3)?\s+-m\s+)?pytest\b)/iu;

function testeSemComposicao(command) {
  // Redirecionar stderr para stdout preserva o resultado; demais operadores podem mascará-lo ou pular o teste.
  return teste.test(command) && !/[;&|`()\r\n]/u.test(command.replace(/\b[12]>&[12]\b/gu, ""));
}

function codigoSaida(response) {
  if (response && typeof response === 'object') {
    if (response.session_id || response.sessionId) return null;
    const value = response.exit_code ?? response.exitCode;
    return Number.isInteger(value) ? value : null;
  }
  if (typeof response !== 'string' || /(?:session id|session_id|process still running)/iu.test(response)) return null;
  const match = response.match(/(?:exit(?:ed)? (?:with )?code|exit_code)\s*[:=]?\s*(-?\d+)/iu);
  return match ? Number(match[1]) : null;
}

export function orientarContexto(input) {
  if (!input || typeof input !== 'object' || input.tool_name !== 'Bash') return null;
  const command = input.tool_input?.command ?? input.tool_input?.cmd;
  if (typeof command !== 'string') return null;
  if (input.hook_event_name === 'PreToolUse' && leituraIntegral.test(command) && !limiteLeitura.test(command)) {
    return { hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: 'Leitura possivelmente extensa: procure o trecho relevante ou limite a saída. Consulte o arquivo completo se necessário; não exponha dados sensíveis.' } };
  }
  if (input.hook_event_name === 'PostToolUse' && testeSemComposicao(command)) {
    const code = codigoSaida(input.tool_response);
    if (code === null) return null;
    const message = `O comando associado a testes terminou com código ${code}. Confira o resultado e os diagnósticos no log, quando disponível.`;
    return { systemMessage: message, hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: message } };
  }
  return null;
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  try {
    const result = orientarContexto(JSON.parse(raw));
    if (result) process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch {
    process.stderr.write('Não foi possível analisar a entrada do hook de contexto.\n');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
