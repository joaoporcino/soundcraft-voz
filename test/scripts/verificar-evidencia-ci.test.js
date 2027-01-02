import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gerarEntregas, validarEstado } from '../../scripts/estado.js';
import { verificarEvidenciaCI, verificarMatrizCI } from '../../scripts/verificar-evidencia-ci.js';

const REPO = 'joaoporcino/soundcraft-voz';
const FORK = 'org/soundcraft-ui';
const REF = `https://github.com/${REPO}/actions/runs/123`;
const SHA = 'a'.repeat(40);
const PONTA = 'b'.repeat(40);
const JOBS = [
  'Testes, lint, documentação e estado (ubuntu-latest)',
  'Testes, lint, documentação e estado (windows-latest)',
  'Qualidade Python (ubuntu-latest)',
  'Qualidade Python (windows-latest)',
];
const PARTES = ['ubuntu-latest', 'windows-latest'].flatMap((os) => [1, 2, 3].map((parte) => `Suíte Node (${os}, ${parte})`));
const script = fileURLToPath(new URL('../../scripts/verificar-evidencia-ci.js', import.meta.url));

function fixture(evento = 'push') {
  const candidato = { ref: REF, repositorio: REPO, revisao: SHA, jobs: JOBS };
  const consulta = {
    execucao: {
      id: 123, repositorio: REPO, evento, tentativa: 2, head_sha: evento === 'push' ? SHA : PONTA,
      status: 'completed', conclusion: 'success',
    },
    jobs: JOBS.map((nome) => ({ nome, execucao: 123, tentativa: 2, status: 'completed', conclusion: 'success' })),
  };
  return { candidato, consulta };
}

test('agregado exige cada job e cada parte da suíte com sucesso explícito na tentativa atual', (t) => {
  const jobs = [...JOBS, ...PARTES].map((name) => ({ name, run_id: 123, run_attempt: 2, status: 'completed', conclusion: 'success' }));
  const verificar = (lista) => verificarMatrizCI([{ jobs: lista.slice(0, 2) }, { jobs: lista.slice(2) }], '123', 2);
  assert.deepEqual(verificar(jobs), { estado: 'verificada' });
  for (const [lista, motivo] of [
    [jobs.slice(1), 'job_ausente'],
    [[...jobs, jobs[0]], 'job_ambiguo'],
    [[{ ...jobs[0], run_attempt: 1 }, ...jobs.slice(1)], 'job_de_outra_tentativa'],
    [[{ ...jobs[0], run_id: 456 }, ...jobs.slice(1)], 'job_de_outra_tentativa'],
  ]) {
    assert.deepEqual(verificar(lista), { estado: 'recusada', motivo, job: JOBS[0] });
  }
  for (const conclusion of ['skipped', 'failure', 'cancelled', 'neutral', null]) {
    assert.deepEqual(verificar([{ ...jobs[0], conclusion }, ...jobs.slice(1)]), {
      estado: 'recusada', motivo: 'job_sem_sucesso', job: JOBS[0],
    });
  }
  for (const [indice, nome] of PARTES.entries()) {
    const posicao = JOBS.length + indice;
    assert.deepEqual(verificar(jobs.toSpliced(posicao, 1)), { estado: 'recusada', motivo: 'job_ausente', job: nome });
    assert.deepEqual(verificar(jobs.with(posicao, { ...jobs[posicao], conclusion: 'failure' })), {
      estado: 'recusada', motivo: 'job_sem_sucesso', job: nome });
  }
  assert.equal(verificarMatrizCI(undefined, 123, 2).estado, 'indisponivel');
  assert.equal(verificarMatrizCI([{ jobs: [null] }], 123, 2).estado, 'indisponivel');

  const dir = mkdtempSync(join(tmpdir(), 'soundcraft-matriz-ci-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const arquivo = join(dir, 'jobs.json');
  for (const [paginas, status] of [[[{ jobs }], 0], [[{ jobs: jobs.slice(1) }], 1], [{ erro: 'consulta' }, 2]]) {
    writeFileSync(arquivo, JSON.stringify(paginas));
    const execucao = spawnSync(process.execPath, [script, '--matriz', arquivo, '123', '2'], { encoding: 'utf8' });
    assert.equal(execucao.status, status, execucao.stderr || execucao.stdout);
  }
});

test('evidência de push aceita apenas a revisão e os jobs obrigatórios da execução', () => {
  const { candidato, consulta } = fixture();
  assert.deepEqual(verificarEvidenciaCI(candidato, consulta), { estado: 'verificada' });

  const fork = { ...candidato, ref: `https://github.com/${FORK}/actions/runs/123?check_suite_focus=true#summary`, repositorio: FORK };
  assert.deepEqual(verificarEvidenciaCI(fork, consulta), { estado: 'recusada', motivo: 'repositorio_divergente' });
  consulta.execucao.repositorio = FORK.toUpperCase();
  assert.deepEqual(verificarEvidenciaCI(fork, consulta), { estado: 'verificada' });
  assert.deepEqual(verificarEvidenciaCI({ ...fork, ref: REF }, consulta), {
    estado: 'recusada', motivo: 'repositorio_divergente',
  });

  for (const sufixo of ['/runs/456', '/runs/123/attempts/1']) {
    const ref = `https://github.com/${FORK}/actions${sufixo}`;
    assert.deepEqual(verificarEvidenciaCI({ ...fork, ref }, consulta), { estado: 'recusada', motivo: 'execucao_divergente' });
  }
  const refTentativa = `https://github.com/${FORK}/actions/runs/123/attempts/2`;
  assert.deepEqual(verificarEvidenciaCI({ ...fork, ref: refTentativa }, consulta), { estado: 'verificada' });
  assert.equal(verificarEvidenciaCI({ ...fork, ref: REF.replace('github.com', 'github.com.example.invalid') }, consulta).estado,
    'indisponivel');
  assert.equal(verificarEvidenciaCI({ ...fork, jobs: [JOBS[0], JOBS[0]] }, consulta).estado, 'indisponivel');
});

test('evidência de PR comprova o checkout de merge com dados da mesma tentativa', () => {
  const { candidato, consulta } = fixture('pull_request');
  assert.deepEqual(verificarEvidenciaCI(candidato, consulta), { estado: 'recusada', motivo: 'checkout_ausente' });
  const checkout = { execucao: '123', tentativa: 2, revisao: SHA, ponta_pr: PONTA };
  assert.deepEqual(verificarEvidenciaCI(candidato, { ...consulta, checkout }), { estado: 'verificada' });
  assert.deepEqual(verificarEvidenciaCI({ ...candidato, revisao: PONTA }, { ...consulta, checkout }), {
    estado: 'recusada', motivo: 'revisao_divergente',
  });
  for (const divergencia of [{ execucao: 321 }, { tentativa: 1 }, { ponta_pr: SHA }]) {
    assert.deepEqual(verificarEvidenciaCI(candidato, { ...consulta, checkout: { ...checkout, ...divergencia } }), {
      estado: 'recusada', motivo: 'checkout_divergente',
    });
  }
  assert.deepEqual(verificarEvidenciaCI({ ...candidato, revisao: PONTA }, {
    ...consulta, checkout: { ...checkout, revisao: PONTA },
  }), { estado: 'recusada', motivo: 'checkout_divergente' });
});

test('evidência do Soundcraft exige as quatro combinações mesmo com lista candidata parcial', () => {
  const { candidato, consulta } = fixture();
  candidato.repositorio = REPO.toUpperCase();
  candidato.jobs = [JOBS[0]];
  assert.deepEqual(verificarEvidenciaCI(candidato, { ...consulta, jobs: consulta.jobs.slice(0, 1) }), {
    estado: 'recusada', motivo: 'job_ausente', job: JOBS[1],
  });
  for (const job of JOBS) {
    const ausente = consulta.jobs.filter(({ nome }) => nome !== job);
    assert.deepEqual(verificarEvidenciaCI(candidato, { ...consulta, jobs: ausente }), {
      estado: 'recusada', motivo: 'job_ausente', job,
    });
    for (const conclusion of ['skipped', 'neutral', 'failure']) {
      const jobs = consulta.jobs.map((item) => item.nome === job ? { ...item, conclusion } : item);
      assert.deepEqual(verificarEvidenciaCI(candidato, { ...consulta, jobs }), {
        estado: 'recusada', motivo: 'job_sem_sucesso', job,
      });
    }
  }
  assert.deepEqual(verificarEvidenciaCI(candidato, consulta), { estado: 'verificada' });
});

test('execução vermelha, revisão divergente e jobs ausentes recusam a evidência', () => {
  const { candidato, consulta } = fixture();
  for (const conclusao of ['failure', 'skipped', 'cancelled', null]) {
    const execucao = { ...consulta.execucao, conclusion: conclusao };
    assert.deepEqual(verificarEvidenciaCI(candidato, { ...consulta, execucao }), {
      estado: 'recusada', motivo: 'execucao_sem_sucesso',
    });
  }
  assert.deepEqual(verificarEvidenciaCI({ ...candidato, revisao: PONTA }, consulta), {
    estado: 'recusada', motivo: 'revisao_divergente',
  });

  const { jobs } = consulta;
  assert.deepEqual(verificarEvidenciaCI(candidato, { ...consulta, jobs: jobs.slice(1) }), {
    estado: 'recusada', motivo: 'job_ausente', job: JOBS[0],
  });
  assert.deepEqual(verificarEvidenciaCI(candidato, { ...consulta, jobs: [jobs[0], ...jobs] }), {
    estado: 'recusada', motivo: 'job_ambiguo', job: JOBS[0],
  });
  for (const [alteracao, motivo] of [
    [{ conclusion: 'failure' }, 'job_sem_sucesso'],
    [{ conclusion: 'skipped' }, 'job_sem_sucesso'],
    [{ tentativa: 1 }, 'job_de_outra_tentativa'],
    [{ execucao: 321 }, 'job_de_outra_tentativa'],
  ]) {
    assert.deepEqual(verificarEvidenciaCI(candidato, { ...consulta, jobs: [{ ...jobs[0], ...alteracao }, ...jobs.slice(1)] }), {
      estado: 'recusada', motivo, job: JOBS[0],
    });
  }
  assert.equal(verificarEvidenciaCI(candidato, { ...consulta, jobs: [{ nome: JOBS[0] }] }).estado, 'indisponivel');
});

test('consulta indisponível não promove a entrega nem altera arquivos', (t) => {
  const raiz = mkdtempSync(join(tmpdir(), 'soundcraft-evidencia-ci-'));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const candidatoArquivo = 'evidência candidata.json';
  const consultaArquivo = 'consulta da execução.json';
  const executar = (...args) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], { cwd: raiz, encoding: 'utf8' });
    assert.equal(stderr, '');
    return { status, relatorio: JSON.parse(stdout) };
  };
  const { candidato, consulta } = fixture();
  const texto = JSON.stringify(candidato);
  writeFileSync(join(raiz, candidatoArquivo), texto);
  assert.deepEqual(executar(candidatoArquivo, consultaArquivo), {
    status: 2, relatorio: { estado: 'indisponivel', motivo: 'consulta_ilegivel' },
  });
  writeFileSync(join(raiz, consultaArquivo), 'null');
  assert.deepEqual(executar(candidatoArquivo, consultaArquivo), {
    status: 2, relatorio: { estado: 'indisponivel', motivo: 'consulta_indisponivel' },
  });
  const consultaVermelha = { ...consulta, execucao: { ...consulta.execucao, conclusion: 'failure' } };
  writeFileSync(join(raiz, consultaArquivo), JSON.stringify(consultaVermelha));
  assert.deepEqual(executar(candidatoArquivo, consultaArquivo), {
    status: 1, relatorio: { estado: 'recusada', motivo: 'execucao_sem_sucesso' },
  });
  const resposta = JSON.stringify(consulta);
  writeFileSync(join(raiz, consultaArquivo), resposta);
  assert.deepEqual(executar(candidatoArquivo, consultaArquivo), { status: 0, relatorio: { estado: 'verificada' } });
  assert.equal(readFileSync(join(raiz, candidatoArquivo), 'utf8'), texto);
  assert.equal(readFileSync(join(raiz, consultaArquivo), 'utf8'), resposta);
  assert.deepEqual(readdirSync(raiz).sort(), [consultaArquivo, candidatoArquivo].sort());
});

test('estado valida a revisão de CI preservando evidências históricas', () => {
  const anterior = { tipo: 'ci', data: '2026-12-16', descricao: 'Execução anterior', ref: REF };
  const atual = { ...anterior, descricao: 'Nova execução', revisao: SHA };
  const entrega = {
    id: 'INFRA-ESTADO', titulo: 'Estado', area: 'infra', nivel: 'ci', andamento: 'concluido',
    spec: ['docs/estado/README.md'], codigo: ['scripts/estado.js'], testes: ['test/scripts/estado.test.js'],
    evidencias: [anterior, atual],
  };
  const estado = {
    formato: 'soundcraft.estado.v1', atualizado_em: '2026-12-16', limite_em_andamento: 1,
    marcos: [], entregas: [entrega],
  };
  const opcoes = { existe: () => true, codigoFonte: [] };
  assert.deepEqual(validarEstado(estado, opcoes), []);
  const vista = gerarEntregas(estado);
  assert.match(vista, /Execução anterior/);
  assert.ok(vista.includes(`· revisão \`${SHA}\``));
  for (const mutacao of [
    { revisao: SHA.slice(0, 7) },
    { revisao: '0'.repeat(40) },
    { revisao: null },
    { tipo: 'teste_local' },
    { ref: 'https://github.com.example.invalid/org/repo/actions/runs/123' },
    { ref: undefined },
  ]) {
    entrega.evidencias[1] = { ...atual, ...mutacao };
    const erros = validarEstado(estado, opcoes);
    assert.ok(erros.some((erro) => /^entregas\[INFRA-ESTADO\]\.evidencias\[1\]\.(?:ref|revisao):/.test(erro)), erros.join('\n'));
  }
});
