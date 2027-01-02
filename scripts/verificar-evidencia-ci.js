import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPOSITORIO = /^[a-z0-9-]+\/[a-z0-9._-]+(?![\s\S])/i;
const URL_EXECUCAO = /^https:\/\/github\.com\/(?<repositorio>[^/]+\/[^/]+)\/actions\/runs\/(?<id>[1-9]\d*)(?:\/attempts\/(?<tentativa>[1-9]\d*))?\/?(?:[?#][^\s\\]*)?(?![\s\S])/;
const CODIGO = { verificada: 0, recusada: 1, indisponivel: 2 };
const REPOSITORIO_PRINCIPAL = 'joaoporcino/soundcraft-voz';
// Nomes exibidos pelas duas matrizes em .github/workflows/ci.yml.
const JOBS_PRINCIPAIS = ['Testes, lint, documentação e estado', 'Qualidade Python']
  .flatMap((nome) => ['ubuntu-latest', 'windows-latest'].map((os) => `${nome} (${os})`));

// Partes da suíte Node. As evidências antigas não as têm, por isso só o agregado as exige.
const JOBS_DA_SUITE = ['ubuntu-latest', 'windows-latest']
  .flatMap((os) => [1, 2, 3].map((parte) => `Suíte Node (${os}, ${parte})`));

const objeto = (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const texto = (valor) => typeof valor === 'string' && valor.trim() !== '';
const inteiroPositivo = (valor) => Number.isSafeInteger(valor) && valor > 0;
const idExecucao = (valor) => inteiroPositivo(valor)
  || (typeof valor === 'string' && /^[1-9]\d*(?![\s\S])/.test(valor));
const repositorio = (valor) => typeof valor === 'string' && REPOSITORIO.test(valor)
  && !['.', '..'].includes(valor.split('/')[1]);

export function revisaoCompletaCI(valor) {
  return typeof valor === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})(?![\s\S])/i.test(valor) && !/^0+$/.test(valor);
}

export function referenciaExecucaoCI(ref) {
  if (typeof ref !== 'string') return null;
  const partes = URL_EXECUCAO.exec(ref)?.groups;
  return partes && repositorio(partes.repositorio) ? partes : null;
}

function resultado(estado, motivo, job) {
  return { estado, ...(motivo && { motivo }), ...(job && { job }) };
}

function identidade(dados, campoId) {
  return objeto(dados) && idExecucao(dados[campoId]) && inteiroPositivo(dados.tentativa);
}

function mesmaTentativa(registro, execucao) {
  return String(registro.execucao) === String(execucao.id) && registro.tentativa === execucao.tentativa;
}

function statusValido(dados) {
  return texto(dados.status) && (dados.conclusion === null || texto(dados.conclusion));
}

function sucesso(dados) {
  return dados.status === 'completed' && dados.conclusion === 'success';
}

function validarCheckout(checkout, execucao, revisaoEsperada) {
  if (execucao.evento === 'push') {
    return execucao.head_sha.toLowerCase() === revisaoEsperada
      ? null : resultado('recusada', 'revisao_divergente');
  }
  if (checkout == null) return resultado('recusada', 'checkout_ausente');
  if (!identidade(checkout, 'execucao') || !revisaoCompletaCI(checkout.revisao) || !revisaoCompletaCI(checkout.ponta_pr)) {
    return resultado('indisponivel', 'checkout_invalido');
  }
  const ponta = checkout.ponta_pr.toLowerCase();
  const merge = checkout.revisao.toLowerCase();
  if (!mesmaTentativa(checkout, execucao) || ponta !== execucao.head_sha.toLowerCase() || merge === ponta) {
    return resultado('recusada', 'checkout_divergente');
  }
  return merge === revisaoEsperada
    ? null : resultado('recusada', 'revisao_divergente');
}

function verificarJobs(jobs, nomes, execucao) {
  if (!Array.isArray(jobs) || jobs.some((job) => !identidade(job, 'execucao') || !texto(job.nome) || !statusValido(job))) {
    return resultado('indisponivel', 'lista_de_jobs_invalida');
  }
  const porNome = new Map();
  for (const job of jobs) {
    if (!mesmaTentativa(job, execucao)) return resultado('recusada', 'job_de_outra_tentativa', job.nome);
    if (!porNome.has(job.nome)) porNome.set(job.nome, []);
    porNome.get(job.nome).push(job);
  }
  for (const nome of nomes) {
    const encontrados = porNome.get(nome) ?? [];
    if (!encontrados.length) return resultado('recusada', 'job_ausente', nome);
    if (encontrados.length > 1) return resultado('recusada', 'job_ambiguo', nome);
    if (!sucesso(encontrados[0])) return resultado('recusada', 'job_sem_sucesso', nome);
  }
  return resultado('verificada');
}

export function verificarMatrizCI(paginas, id, tentativa) {
  const execucao = { id, tentativa };
  if (!identidade(execucao, 'id') || !Array.isArray(paginas) || !paginas.length
    || paginas.some((pagina) => !Array.isArray(pagina?.jobs))) {
    return resultado('indisponivel', 'consulta_de_jobs_invalida');
  }
  const jobs = paginas.flatMap((pagina) => pagina.jobs).map((job) => ({
    nome: job?.name,
    execucao: job?.run_id,
    tentativa: job?.run_attempt,
    status: job?.status,
    conclusion: job?.conclusion,
  }));
  return verificarJobs(jobs, [...JOBS_DA_SUITE, ...JOBS_PRINCIPAIS], execucao);
}

export function verificarEvidenciaCI(candidato, consulta) {
  const ref = referenciaExecucaoCI(candidato?.ref);
  const nomes = candidato?.jobs;
  if (!objeto(candidato) || !ref || !repositorio(candidato.repositorio) || !revisaoCompletaCI(candidato.revisao)
    || !Array.isArray(nomes) || !nomes.length || nomes.some((nome) => !texto(nome))
    || new Set(nomes).size !== nomes.length) {
    return resultado('indisponivel', 'candidato_invalido');
  }
  if (!objeto(consulta)) return resultado('indisponivel', 'consulta_indisponivel');
  const { execucao, jobs, checkout } = consulta;
  if (!identidade(execucao, 'id') || !repositorio(execucao.repositorio) || !statusValido(execucao)
    || !revisaoCompletaCI(execucao.head_sha) || !['push', 'pull_request'].includes(execucao.evento)) {
    return resultado('indisponivel', 'execucao_invalida');
  }
  const esperado = candidato.repositorio.toLowerCase();
  if (ref.repositorio.toLowerCase() !== esperado || execucao.repositorio.toLowerCase() !== esperado) {
    return resultado('recusada', 'repositorio_divergente');
  }
  if (String(execucao.id) !== ref.id || (ref.tentativa && String(execucao.tentativa) !== ref.tentativa)) {
    return resultado('recusada', 'execucao_divergente');
  }
  if (!sucesso(execucao)) return resultado('recusada', 'execucao_sem_sucesso');
  const obrigatorios = esperado === REPOSITORIO_PRINCIPAL ? new Set([...JOBS_PRINCIPAIS, ...nomes]) : nomes;
  return validarCheckout(checkout, execucao, candidato.revisao.toLowerCase())
    ?? verificarJobs(jobs, obrigatorios, execucao);
}

function lerJson(arquivo) {
  try { return JSON.parse(readFileSync(arquivo, 'utf8')); } catch { return undefined; }
}

function principal(argumentos) {
  if (argumentos[0] === '--matriz' && argumentos.length === 4) {
    const [, arquivo, execucao, tentativa] = argumentos;
    return verificarMatrizCI(lerJson(arquivo), execucao, Number(tentativa));
  }
  if (argumentos.length !== 2) return resultado('indisponivel', 'esperados_candidato_e_consulta');
  const candidato = lerJson(argumentos[0]);
  if (candidato === undefined) return resultado('indisponivel', 'candidato_ilegivel');
  const consulta = lerJson(argumentos[1]);
  return consulta === undefined
    ? resultado('indisponivel', 'consulta_ilegivel') : verificarEvidenciaCI(candidato, consulta);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const resposta = principal(process.argv.slice(2));
  process.stdout.write(`${JSON.stringify(resposta)}\n`);
  process.exitCode = CODIGO[resposta.estado];
}
