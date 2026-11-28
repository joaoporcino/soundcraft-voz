import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { chromium } from 'playwright';
import { validateAddress } from '../src/config.js';
import { extractSafeParameterObservations } from './mesa-playwright-filtros.js';

function options(args) {
  const result = { channel: null, accept: false, browser: 'msedge', includeValues: false };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--aceito-mesa-fisica') result.accept = true;
    else if (arg === '--incluir-valores-numericos') result.includeValues = true;
    else if (arg === '--ip' || arg === '--canal' || arg === '--navegador') {
      const value = args[++i];
      if (!value || value.startsWith('--')) throw new Error(`Valor ausente para ${arg}`);
      if (arg === '--ip') result.address = validateAddress(value);
      if (arg === '--canal') result.channel = Number(value);
      if (arg === '--navegador') result.browser = value;
    } else throw new Error('Opção desconhecida.');
  }
  if (!result.address || !result.accept || !Number.isInteger(result.channel) || result.channel < 1 || result.channel > 24 ||
      !['msedge', 'chrome'].includes(result.browser)) throw new Error('Informe --ip, --canal 1..24, --aceito-mesa-fisica e navegador msedge ou chrome.');
  return result;
}

async function main() {
  const config = options(process.argv.slice(2));
  if (!stdin.isTTY) throw new Error('Execute em um terminal interativo.');
  const browser = await chromium.launch({ headless: false, channel: config.browser });
  const terminal = createInterface({ input: stdin, output: stdout });
  const counts = new Map();
  let active = false;
  let unknown = 0;
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('websocket', socket => {
      const onFrame = direction => ({ payload }) => {
        if (!active) return;
        const observations = extractSafeParameterObservations(typeof payload === 'string' ? payload : '', { channel: config.channel });
        if (!observations.length) { unknown += 1; return; }
        for (const observation of observations) {
          const key = `${direction} ${observation.path}`;
          const previous = counts.get(key) ?? { count: 0, value: null };
          counts.set(key, { count: previous.count + 1, value: observation.value });
        }
      };
      socket.on('framesent', onFrame('enviado'));
      socket.on('framereceived', onFrame('recebido'));
    });
    await page.goto(`http://${config.address}/mixer.html`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    console.log(`Interface aberta. O script não movimenta controles. Valores numéricos: ${config.includeValues ? 'incluídos' : 'omitidos'}.`);
    await terminal.question('Após a interface carregar, pressione Enter para iniciar a observação: ');
    active = true;
    console.log('Opere manualmente um controle por vez. Pressione Enter para encerrar e mostrar os caminhos permitidos.');
    await terminal.question('');
    active = false;
    for (const [key, entry] of [...counts].sort()) {
      console.log(`${key}: ${entry.count}${config.includeValues ? `; último valor numérico: ${entry.value}` : ''}`);
    }
    console.log(`Quadros sem caminhos permitidos: ${unknown}. Mensagens de texto e conteúdo desconhecido foram descartados.`);
    console.log('Caminhos não identificados e requisições HTTP não são detalhados; envio não comprova aplicação.');
  } finally {
    terminal.close();
    await browser.close();
  }
}

main().catch(() => {
  console.error('Inspeção interrompida. Confira as opções, o terminal, o navegador instalado e a conexão.');
  process.exitCode = 1;
});
