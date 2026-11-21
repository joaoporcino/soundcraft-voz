import { performance } from 'node:perf_hooks';
import { askJev, evaluateJev, jevDecision } from './jev-poc.js';

// Standalone experiment only: there is no connection to a service or mixer.
export async function runJevVoicePoc({ worker, question, write, interpret = askJev, now = () => performance.now(), apiKey } = {}) {
  if (!worker || typeof worker.start !== 'function' || typeof worker.transcribe !== 'function' || typeof worker.close !== 'function' ||
      typeof question !== 'function' || typeof write !== 'function' || typeof interpret !== 'function' ||
      typeof apiKey !== 'string' || !apiKey.trim()) throw new Error('Configuração de teste incompleta.');
  try {
    write('Preparando Whisper; o modelo pode ser baixado na primeira execução.');
    let started = now();
    await worker.start();
    write(`Inicialização: ${Math.round(now() - started)} ms.`);
    const ready = await question('Enter para gravar por 5 segundos; digite sair para cancelar: ');
    if (ready === null || ready.trim().toLowerCase() === 'sair') return { status: 'cancelled' };
    write('Gravando agora por 5 segundos...');
    started = now();
    const transcript = await worker.transcribe();
    const transcriptionMs = Math.round(now() - started);
    if (typeof transcript !== 'string' || !transcript.trim()) { write('Nenhuma fala reconhecida; nada foi enviado.'); return { status: 'empty' }; }
    write(`Transcrição: ${transcript}`);
    write(`Gravação e transcrição: ${transcriptionMs} ms.`);
    const consent = await question('Enviar esta transcrição ao Jev? Pode gerar custo. Digite SIM: ');
    if (consent === null || consent.trim().toUpperCase() !== 'SIM') { write('Envio cancelado.'); return { status: 'cancelled' }; }
    started = now();
    const response = await interpret(transcript, { apiKey });
    const interpretationMs = Math.round(now() - started);
    const outcome = evaluateJev(transcript, response, { authorized: true });
    write(`Interpretação Jev: ${interpretationMs} ms.`);
    const decision = jevDecision(response);
    if (decision) write(`Escolha Jev: ${decision.choice} | Confiança: ${decision.confidence} (limiar provisório: 0.8)`);
    else write('A resposta do Jev não contém escolha e confiança válidas.');
    write(`Resultado: ${JSON.stringify(outcome)}`);
    write('Experimento: autorização simulada; nenhum comando foi enviado à mesa.');
    return { status: 'completed', transcriptionMs, interpretationMs, outcome };
  } finally { await worker.close(); }
}
