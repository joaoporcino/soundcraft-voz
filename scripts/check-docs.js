import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { indexarEntregasPorDocumento, listarDocumentos, MAPA_GERADO } from './documentacao.js';
import { ancoras, linhasForaDeCodigo, linksMarkdown, titulos } from './markdown.js';

const ID_ENTREGA = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*$/;

function withoutCode(content) {
  return linhasForaDeCodigo(content).map(({ linha, codigo }) => (codigo ? '' : linha.replace(/`+[^`\n]*`+/g, ''))).join('\n');
}

/** Confere o arquivo local e, em destino Markdown, a âncora; devolve a mensagem de erro ou null. */
async function conferirDestino(file, target, ancorasDe) {
  const [semAncora, ...resto] = target.split('#');
  const pathname = semAncora.split('?', 1)[0];
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return `link local com codificação inválida: ${target}`; }
  const destino = decoded ? path.resolve(path.dirname(file), decoded) : file;
  let info;
  try { info = await stat(destino); } catch { return `destino local não encontrado: ${target}`; }
  if (!resto.length || !info.isFile() || !destino.endsWith('.md')) return null;
  let ancora;
  try { ancora = decodeURIComponent(resto.join('#')); } catch { return `âncora com codificação inválida: ${target}`; }
  return (await ancorasDe(destino)).has(ancora) ? null : `âncora não encontrada: ${target}`;
}

const metadataKeys = ['nome', 'resumo', 'status', 'ultima_alteracao', 'links_referencia'];
const documentStatuses = new Set(['nao_avaliado', 'em_construcao', 'implementado', 'validado', 'bloqueado', 'substituido']);

export function readMetadata(content, display, errors) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
  if (!match) {
    errors.push(`${display}: cabeçalho YAML ausente ou incompleto`);
    return { body: content, links: [] };
  }
  const values = {};
  for (const line of match[1].split(/\r?\n/)) {
    const entry = /^([a-z_]+):\s*(.+)$/.exec(line);
    if (!entry || !metadataKeys.includes(entry[1]) || Object.hasOwn(values, entry[1])) {
      errors.push(`${display}: campo YAML inválido ou duplicado`);
      continue;
    }
    try { values[entry[1]] = JSON.parse(entry[2]); } catch { errors.push(`${display}: valor YAML inválido: ${entry[1]}`); }
  }
  for (const key of metadataKeys) {
    if (!Object.hasOwn(values, key)) errors.push(`${display}: campo YAML ausente: ${key}`);
  }
  for (const key of ['nome', 'resumo']) {
    if (Object.hasOwn(values, key) && (typeof values[key] !== 'string' || !values[key].trim())) errors.push(`${display}: ${key} deve ser texto não vazio`);
  }
  if (Object.hasOwn(values, 'status') && !documentStatuses.has(values.status)) errors.push(`${display}: status YAML inválido`);
  let data;
  if (Object.hasOwn(values, 'ultima_alteracao')) {
    const date = values.ultima_alteracao;
    const parsed = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    if (!parsed || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) errors.push(`${display}: data YAML inválida`);
    else data = date;
  }
  if (Object.hasOwn(values, 'links_referencia') && (!Array.isArray(values.links_referencia) || values.links_referencia.some(link => typeof link !== 'string' || !link.trim()))) errors.push(`${display}: links_referencia deve ser lista de textos não vazios`);
  return {
    body: content.slice(match[0].length),
    links: Array.isArray(values.links_referencia) ? values.links_referencia.filter(link => typeof link === 'string' && link.trim()) : [],
    data,
  };
}

async function entregasDoEstado(root) {
  let arquivo;
  try {
    arquivo = await readFile(path.join(root, 'docs', 'estado', 'estado.json'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error('docs/estado/estado.json ilegível', { cause: error });
  }
  try {
    const entregas = JSON.parse(arquivo)?.entregas;
    if (!Array.isArray(entregas)) throw new Error('lista de entregas ausente');
    const ids = new Set();
    for (const entrega of entregas) {
      if (typeof entrega?.id !== 'string' || !ID_ENTREGA.test(entrega.id) || ids.has(entrega.id)) {
        throw new Error('ID de entrega inválido ou duplicado');
      }
      if (entrega.spec !== undefined && (!Array.isArray(entrega.spec) || entrega.spec.some(arquivo => typeof arquivo !== 'string' || !arquivo.trim()))) {
        throw new Error('lista spec inválida');
      }
      ids.add(entrega.id);
    }
    return { ids, porDocumento: indexarEntregasPorDocumento(entregas) };
  } catch (error) {
    throw new Error('docs/estado/estado.json inválido', { cause: error });
  }
}

function conferirSituacao(arquivo, conteudo, estado, erros, diagnosticos) {
  const linhas = linhasForaDeCodigo(conteudo);
  const secoes = titulos(conteudo);
  const posicao = secoes.findIndex(({ nivel, texto }) => nivel === 2 && texto === 'Situação atual');
  const secao = secoes[posicao];
  const primeiroTexto = linhas.findIndex(({ linha, codigo }) => !codigo && linha.trim());
  if (!secao || secao.indice !== primeiroTexto) {
    erros.push(`${arquivo}: ## Situação atual deve ser a primeira seção`);
  }
  const corpo = secao
    ? linhas.slice(secao.indice + 1, secoes[posicao + 1]?.indice).filter(({ codigo }) => !codigo).map(({ linha }) => linha)
    : [];
  const listas = corpo.filter(linha => /^ {0,3}- Entregas:/.test(linha));
  if (!listas.length) {
    const ausentes = ['Estado', 'Integração', 'Validação'].filter(campo =>
      !corpo.some(linha => new RegExp(`^ {0,3}- ${campo}:[^\\S\\r\\n]*\\S`).test(linha)));
    for (const campo of ausentes) erros.push(`${arquivo}: campo ${campo} ausente ou vazio em Situação atual`);
    if (secao && !ausentes.length) diagnosticos.push({ tipo: 'secao_legada', arquivo });
    return;
  }
  if (listas.length > 1) erros.push(`${arquivo}: mais de uma lista de Entregas em Situação atual`);
  const previstos = estado?.porDocumento.get(arquivo);
  const ids = new Set();
  for (const item of listas[0].slice(listas[0].indexOf(':') + 1).split(',')) {
    const id = item.trim().replace(/^`([^`]+)`$/, '$1');
    if (!id) erros.push(`${arquivo}: lista de Entregas com item vazio em Situação atual`);
    else if (!ID_ENTREGA.test(id)) erros.push(`${arquivo}: ID de entrega inválido em Situação atual`);
    else if (ids.has(id)) erros.push(`${arquivo}: entrega ${id} duplicada em Situação atual`);
    else if (estado && !estado.ids.has(id)) erros.push(`${arquivo}: entrega ${id} não existe em docs/estado/estado.json`);
    else if (estado && !previstos?.has(id)) diagnosticos.push({ tipo: 'vinculo_ausente_no_estado', arquivo, entrega: id });
    ids.add(id);
  }
  for (const id of previstos?.keys() ?? []) {
    if (!ids.has(id)) diagnosticos.push({ tipo: 'vinculo_ausente_no_documento', arquivo, entrega: id });
  }
}

/** Checks a deliberate subset of Markdown: inline links, anchors and required spec fields. */
export async function checkDocumentation(root, { diagnosticos = [] } = {}) {
  const estado = await entregasDoEstado(root);
  const files = ['README.md', 'AGENTS.md', ...listarDocumentos(root).filter(arquivo => arquivo.endsWith('.md'))];
  const errors = [];
  const cacheAncoras = new Map();
  const ancorasDe = (arquivo) => {
    if (!cacheAncoras.has(arquivo)) cacheAncoras.set(arquivo, readFile(arquivo, 'utf8').then(ancoras));
    return cacheAncoras.get(arquivo);
  };
  for (const display of files) {
    const file = path.join(root, display);
    const content = await readFile(file, 'utf8');
    const metadata = readMetadata(content, display, errors);
    const body = withoutCode(metadata.body);
    for (const target of metadata.links) {
      if (/^https?:\/\//i.test(target)) continue;
      const erro = await conferirDestino(file, target, ancorasDe);
      if (erro) errors.push(`${display}: referência YAML ${erro}`);
    }
    if (display.startsWith('docs/especificacoes/') && !['docs/especificacoes/modelo.md', MAPA_GERADO].includes(display)) {
      conferirSituacao(display, metadata.body, estado, errors, diagnosticos);
    }
    const links = linksMarkdown();
    for (const match of body.matchAll(links)) {
      const target = match[1].replace(/^<|>$/g, '');
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) continue;
      const erro = await conferirDestino(file, target, ancorasDe);
      if (erro) errors.push(`${display}: ${erro}`);
    }
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const diagnosticos = [];
  const rotulos = {
    secao_legada: 'migrar Situação atual para lista Entregas',
    vinculo_ausente_no_estado: 'vínculo ausente em entregas[].spec',
    vinculo_ausente_no_documento: 'vínculo ausente na lista Entregas do documento',
  };
  try {
    const errors = await checkDocumentation(process.cwd(), { diagnosticos });
    for (const { tipo, arquivo, entrega } of diagnosticos) {
      console.log(`Diagnóstico documental: ${arquivo}: ${rotulos[tipo]}${entrega ? ` (${entrega})` : ''}`);
    }
    if (errors.length) {
      for (const error of errors) console.error(error);
      process.exitCode = 1;
    } else console.log('Documentação: campos e destinos locais verificados.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
