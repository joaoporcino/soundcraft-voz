import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

const E2E = 'test/interfaces/cli-leitura-e2e.test.js';
const TESTE_CANDIDATO = 'test/interfaces/cli-leitura-ensaio.test.js';
const PERMITIDOS = new Set([
  'src/interfaces/cli-leitura.js',
  'src/interfaces/cli-leitura-worker.js',
  TESTE_CANDIDATO,
]);

export function foraDoEscopo(listaGit) {
  return listaGit.split('\0').filter((arquivo) => arquivo && !PERMITIDOS.has(arquivo));
}

export function resumoTeste({ status, stdout = '', signal }, duracaoMs) {
  const totais = Object.fromEntries(
    [...stdout.matchAll(/^# (tests|pass|fail|skipped) (\d+)\r?$/gm)].map(([, chave, total]) => [chave, Number(total)]),
  );
  const passou = status === 0 && totais.tests > 0 && totais.tests === totais.pass
    && totais.fail === 0 && totais.skipped === 0;
  const falhas = [...stdout.matchAll(/^\s*not ok \d+ - ([^\r\n]+)\r?$/gm)]
    .slice(0, 15).map(([, nome]) => nome.slice(0, 200));
  return { passou, duracaoMs, ...totais, falhas, codigo: status, sinal: signal ?? null };
}

function git(args) {
  const resultado = spawnSync('git', args, { encoding: 'utf8', timeout: 10_000 });
  if (resultado.status !== 0) throw new Error('Git recusou a operação ' + args[0]);
  return resultado.stdout;
}

function rodarTeste(arquivos) {
  const ambiente = Object.fromEntries(Object.entries(process.env).filter(([chave]) =>
    /^(path|systemroot|windir|temp|tmp|tmpdir|comspec|pathext|lang|lc_all)$/i.test(chave),
  ));
  const inicio = performance.now();
  const resultado = spawnSync(process.execPath, [
    '--test', '--test-reporter=tap', '--test-concurrency=1', ...arquivos,
  ], { encoding: 'utf8', env: ambiente, timeout: 45_000 });
  return { arquivos, ...resumoTeste(resultado, Math.round(performance.now() - inicio)) };
}

export function medir(base, repeticoes) {
  if (!base || !Number.isInteger(repeticoes) || repeticoes < 1 || repeticoes > 20) {
    throw new Error('Uso: node scripts/avaliar-ensaio-m1.js BASE [1–20 repetições, padrão 5]');
  }
  const origem = git(['rev-parse', '--verify', '--end-of-options', base + '^{commit}']).trim();
  const candidato = git(['rev-parse', 'HEAD']).trim();
  git(['merge-base', '--is-ancestor', origem, candidato]);
  if (git(['status', '--porcelain', '-z'])) throw new Error('A revisão precisa estar limpa e registrada em commit');
  const alterados = git(['diff', '--name-only', '--no-renames', '-z', origem, candidato, '--']);
  const indevidos = foraDoEscopo(alterados);
  if (indevidos.length) throw new Error('Arquivos fora do ensaio: ' + indevidos.join(', '));

  const regressao = rodarTeste([
    'test/interfaces/cli-leitura.test.js',
    'test/aplicacao/consulta-limitada-mesa.test.js',
    'test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js',
  ]);
  const leituras = Array.from({ length: repeticoes }, () => rodarTeste([E2E]));
  const testeNovo = existsSync(TESTE_CANDIDATO) ? rodarTeste([TESTE_CANDIDATO]) : null;
  return {
    base: origem, candidato, node: process.version, plataforma: process.platform, arquitetura: process.arch,
    caminhosAlterados: alterados.split('\0').filter(Boolean),
    regressao, leituras, testeNovo,
    provaDaRodada: testeNovo?.passou ?? false,
    aprovou: regressao.passou && leituras.every((r) => r.passou) && (testeNovo?.passou ?? candidato === origem),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const resultado = medir(process.argv[2], Number(process.argv[3] ?? 5));
    console.log(JSON.stringify(resultado, null, 2));
    process.exitCode = resultado.aprovou ? 0 : 1;
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 2;
  }
}
