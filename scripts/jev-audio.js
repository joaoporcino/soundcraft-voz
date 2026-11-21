import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { audioCases, audioVoices, audioConditions } from '../fixtures/jev-audio.js';
import { askJev } from '../src/jev-poc.js';
import { evaluateAudioCase, parseAudioManifest, summarizeAudio } from '../src/jev-audio-eval.js';

const args = process.argv.slice(2);
const options = {};
let valid = true;
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (['--transcrever', '--real', '--aceito-custos'].includes(arg) && !Object.hasOwn(options, arg)) options[arg] = true;
  else if (['--python', '--modelo', '--manifesto', '--relatorio'].includes(arg) && !Object.hasOwn(options, arg) && args[i + 1] && !args[i + 1].startsWith('--')) options[arg] = args[++i];
  else { valid = false; break; }
}
const live = options['--real'] === true && options['--aceito-custos'] === true && !options['--transcrever'];
const transcribeOnly = options['--transcrever'] === true && !options['--real'] && !options['--aceito-custos'];
if (!valid || (!live && !transcribeOnly)) {
  console.error('Uso: node scripts/jev-audio.js --transcrever | --real --aceito-custos [--python CAMINHO] [--modelo base] [--manifesto ARQUIVO] [--relatorio ARQUIVO]');
  process.exitCode = 2;
} else if (live && !process.env.TYPESAFE_API_KEY?.trim()) {
  console.error('Defina TYPESAFE_API_KEY na sessão; nenhuma gravação ou chamada foi iniciada.');
  process.exitCode = 2;
} else {
  if (options['--relatorio'] && existsSync(options['--relatorio'])) {
    console.error('O relatório já existe; escolha outro nome. Nenhum teste foi iniciado.');
    process.exit(2);
  }
  const python = options['--python'] ?? (process.platform === 'win32' ? '.venv/voice312/Scripts/python.exe' : 'python3');
  const model = options['--modelo'] ?? 'base';
  const external = Boolean(options['--manifesto']);
  let jobs;
  try {
    if (external) {
      const manifest = path.resolve(options['--manifesto']);
      if (statSync(manifest).size > 100_000) throw new Error('Manifesto excede o limite.');
      jobs = parseAudioManifest(JSON.parse(readFileSync(manifest, 'utf8').replace(/^\uFEFF/u, '')), path.dirname(manifest), audioCases);
    } else jobs = audioCases.flatMap(item => audioVoices.map(voice => ({ id: item.id, text: item.text, ...voice })));
  } catch {
    console.error('Manifesto indisponível ou inválido; confira os caminhos e rótulos.');
    process.exit(2);
  }
  const sampleCount = jobs.length * (external ? 1 : audioConditions.length);
  const childEnv = { ...process.env };
  delete childEnv.TYPESAFE_API_KEY;
  childEnv.PYTHONIOENCODING = 'utf-8';
  const script = fileURLToPath(new URL('./jev-audio-whisper.py', import.meta.url));
  const child = spawn(python, [script], { env: childEnv, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', chunk => { output += chunk; if (output.length > 2_000_000) child.kill(); });
  child.stderr.pipe(process.stderr);
  child.stdin.on('error', () => {});
  child.stdin.end(JSON.stringify({ model, jobs, mode: external ? 'files' : 'synthetic' }));
  console.error(`Bateria: ${sampleCount} arquivos ${external ? 'fornecidos' : 'sintéticos'}; sem microfone ou mesa.`);
  const code = await new Promise(resolve => { child.once('error', () => resolve(null)); child.once('close', resolve); });
  try {
    if (code !== 0) throw new Error('Não foi possível gerar ou transcrever o áudio sintético.');
    const data = JSON.parse(output);
    if (!Array.isArray(data.results) || data.results.length !== sampleCount) throw new Error('A bateria retornou resultados incompletos.');
    console.log(JSON.stringify({ model: data.model, initializationMs: data.initMs, samples: data.results.length, mode: live ? 'jev-real' : 'whisper-apenas' }));
    const results = [];
    for (const record of data.results) {
      const item = audioCases.find(entry => entry.id === record.id);
      const validSource = external ? record.condition === 'arquivo' && jobs.some(job => job.id === record.id && job.voice === record.voice)
        : audioVoices.some(voice => voice.voice === record.voice && voice.rate === record.rate) && audioConditions.includes(record.condition);
      if (!item || !validSource) throw new Error('Resultado de áudio inesperado.');
      const result = await evaluateAudioCase(record, item, live ? { infer: askJev, apiKey: process.env.TYPESAFE_API_KEY } : {});
      results.push(result);
      console.log(JSON.stringify(result));
    }
    const summary = { ...summarizeAudio(results, live ? 'jev-real' : 'whisper-apenas'),
      note: 'Áudio de arquivo; não mede captura de microfone ou mesa. Compare as condições reais de cada fonte.' };
    console.log(JSON.stringify(summary));
    if (options['--relatorio']) {
      writeFileSync(options['--relatorio'], JSON.stringify({ whisperModel: data.model, initializationMs: data.initMs, results, summary }, null, 2), { encoding: 'utf8', flag: 'wx' });
      console.error(`Relatório salvo em ${options['--relatorio']}.`);
    }
    if (live && results.some(item => item.correct !== true)) process.exitCode = 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
