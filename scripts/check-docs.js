import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ancoras, linhasForaDeCodigo } from './markdown.js';

async function markdownFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(entry => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? markdownFiles(target) : entry.isFile() && entry.name.endsWith('.md') ? [target] : [];
  }));
  return files.flat();
}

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

function readMetadata(content, display, errors) {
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
  if (Object.hasOwn(values, 'ultima_alteracao')) {
    const date = values.ultima_alteracao;
    const parsed = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    if (!parsed || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) errors.push(`${display}: data YAML inválida`);
  }
  if (Object.hasOwn(values, 'links_referencia') && (!Array.isArray(values.links_referencia) || values.links_referencia.some(link => typeof link !== 'string' || !link.trim()))) errors.push(`${display}: links_referencia deve ser lista de textos não vazios`);
  return { body: content.slice(match[0].length), links: Array.isArray(values.links_referencia) ? values.links_referencia.filter(link => typeof link === 'string' && link.trim()) : [] };
}

const estadoPorRaiz = new Map();

/** IDs de entregas do estado estruturado; null quando o arquivo não existe (validado por estado:check). */
async function entregasDoEstado(root) {
  if (!estadoPorRaiz.has(root)) {
    estadoPorRaiz.set(root, readFile(path.join(root, 'docs', 'estado', 'estado.json'), 'utf8')
      .then(text => new Set((JSON.parse(text).entregas ?? []).map(entrega => entrega.id)))
      .catch(error => {
        if (error.code === 'ENOENT') return null;
        throw new Error(`docs/estado/estado.json inválido: ${error.message}`, { cause: error });
      }));
  }
  return estadoPorRaiz.get(root);
}

/** Checks a deliberate subset of Markdown: inline links, anchors and required spec fields. */
export async function checkDocumentation(root) {
  const files = [path.join(root, 'README.md'), path.join(root, 'AGENTS.md'), ...await markdownFiles(path.join(root, 'docs'))];
  const errors = [];
  const cacheAncoras = new Map();
  const ancorasDe = (arquivo) => {
    if (!cacheAncoras.has(arquivo)) cacheAncoras.set(arquivo, readFile(arquivo, 'utf8').then(ancoras));
    return cacheAncoras.get(arquivo);
  };
  for (const file of files) {
    const display = path.relative(root, file).split(path.sep).join('/');
    const content = await readFile(file, 'utf8');
    const metadata = readMetadata(content, display, errors);
    const body = withoutCode(metadata.body);
    for (const target of metadata.links) {
      if (/^https?:\/\//i.test(target)) continue;
      const erro = await conferirDestino(file, target, ancorasDe);
      if (erro) errors.push(`${display}: referência YAML ${erro}`);
    }
    if (display.startsWith('docs/especificacoes/') && display !== 'docs/especificacoes/modelo.md') {
      if (!/^\s*## Situação atual[\t ]*(?:\r?\n|$)/.test(body)) {
        errors.push(`${display}: ## Situação atual deve ser a primeira seção`);
      }
      const section = /^## Situação atual\s*\r?\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/m.exec(body)?.[1] ?? '';
      // IDs podem vir em código inline, que `body` remove; por isso a lista é lida do texto original.
      const secaoOriginal = /^## Situação atual\s*\r?\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/m.exec(metadata.body)?.[1] ?? '';
      const entregas = display.startsWith('docs/especificacoes/') ? /^- Entregas:[^\S\r\n]*(\S.*?)\s*$/m.exec(secaoOriginal) : null;
      if (entregas) {
        const ids = entregas[1].split(',').map(id => id.trim().replace(/^`|`$/g, ''));
        const conhecidos = await entregasDoEstado(root);
        for (const id of ids) {
          if (!id) errors.push(`${display}: lista de Entregas com item vazio em Situação atual`);
          else if (conhecidos && !conhecidos.has(id)) errors.push(`${display}: entrega ${id} não existe em docs/estado/estado.json`);
        }
      } else {
        for (const field of ['Estado', 'Integração', 'Validação']) {
          if (!new RegExp(`^- ${field}:[^\\S\\r\\n]*\\S`, 'm').test(section)) errors.push(`${display}: campo ${field} ausente ou vazio em Situação atual`);
        }
      }
    }
    const links = /!?\[[^\]\n]*\]\((<[^>\n]+>|[^\s)]+)(?:\s+["'][^\n)]*["'])?\)/g;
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
  const errors = await checkDocumentation(process.cwd());
  if (errors.length) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  } else console.log('Documentação: campos e destinos locais verificados.');
}
