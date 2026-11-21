import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { spawn } from 'node:child_process';
import { VoiceWorker } from '../src/voice-worker.js';
import { runJevVoicePoc } from '../src/jev-voice-poc.js';

const args = process.argv.slice(2);
const options = {};
let valid = args.shift() === '--aceito-custos';
while (valid && args.length) {
  const key = args.shift();
  if (!['--python', '--modelo', '--dispositivo', '--canal'].includes(key) || Object.hasOwn(options, key) || !args[0] || args[0].startsWith('--')) valid = false;
  else options[key] = args.shift();
}
if (!valid || (options['--canal'] && !/^[1-9]\d*$/u.test(options['--canal']))) {
  console.error('Uso: node scripts/jev-voz.js --aceito-custos [--python CAMINHO] [--modelo NOME] [--dispositivo ID] [--canal N]');
  process.exitCode = 2;
} else if (!process.env.TYPESAFE_API_KEY?.trim()) {
  console.error('Defina TYPESAFE_API_KEY no ambiente antes do teste.');
  process.exitCode = 2;
} else {
  const rl = createInterface({ input: stdin, output: stdout });
  const workerEnv = { ...process.env };
  delete workerEnv.TYPESAFE_API_KEY;
  const worker = new VoiceWorker({ python: options['--python'] ?? 'python', model: options['--modelo'] ?? 'tiny',
    device: options['--dispositivo'], channel: options['--canal'] ?? '1',
    spawn: (file, childArgs, childOptions) => spawn(file, childArgs, { ...childOptions, env: workerEnv }) });
  let closed = false;
  rl.on('close', () => { closed = true; });
  const question = async prompt => {
    if (closed) return null;
    try { return await rl.question(prompt); } catch (error) { if (closed || error.code === 'ERR_USE_AFTER_CLOSE') return null; throw error; }
  };
  try {
    await runJevVoicePoc({ worker, question, write: value => console.log(value), apiKey: process.env.TYPESAFE_API_KEY });
  } catch (error) { console.error(`Teste não concluído: ${error.message}`); process.exitCode = 1; }
  finally { rl.close(); await worker.close(); }
}
