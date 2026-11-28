import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function option(name, fallback) {
  const i = args.indexOf(name);
  if (i < 0) return fallback;
  if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Falta valor para ${name}`);
  return path.resolve(args[i + 1]);
}
const input = option('--input', path.join(project, 'docs/especificacoes/dominio'));
const customInputs = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] !== '--input') continue;
  if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error('Falta valor para --input');
  customInputs.push(path.resolve(args[++i]));
}
const inputs = customInputs.length ? customInputs : [path.join(project, 'docs/especificacoes'), path.join(project, 'docs/sistema-atual/dominio')];
const output = option('--output', path.join(input, 'mapa-gerado.md'));
const check = args.includes('--check');
const slash = (value) => value.split(path.sep).join('/');
const nodeId = (value) => `n${createHash('sha256').update(value).digest('hex').slice(0, 16)}`;
const label = (value) => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\n', ' ');
const cell = (value) => String(value).replaceAll('|', '&#124;').replaceAll('`', '&#96;').replaceAll('\n', ' ');
async function files(dir) {
  const result = [];
  for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const item = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await files(item));
    else if (entry.isFile() && entry.name.endsWith('.md') && path.resolve(item) !== output) result.push(item);
  }
  return result;
}
function fields(list, prefix = '') {
  if (!Array.isArray(list)) throw new Error('campos deve ser uma lista');
  return list.flatMap((f) => {
    if (!f || typeof f.nome !== 'string' || typeof (f.tipo ?? f.tipo_sqlite) !== 'string') throw new Error('campo sem nome ou tipo');
    const name = prefix + f.nome;
    return [`${name}: ${f.tipo ?? f.tipo_sqlite}`, ...(f.campos ? fields(f.campos, `${name}.`) : [])];
  });
}
async function generate() {
  const contracts = new Map();
  let latestDate = '1970-01-01';
  for (const file of (await Promise.all(inputs.map(files))).flat()) {
    const source = await readFile(file, 'utf8');
    const date = source.match(/^ultima_alteracao:\s*["']?(\d{4}-\d{2}-\d{2})/m)?.[1];
    if (date && date > latestDate) latestDate = date;
    for (const block of source.matchAll(/```json\s*\r?\n([\s\S]*?)\r?\n```/g)) {
      let data;
      try { data = JSON.parse(block[1]); } catch (error) { throw new Error(`${slash(path.relative(input, file))}: JSON inválido: ${error.message}`); }
      if (data.formato !== 'soundcraft.entidade.v1') continue;
      if (typeof data.id !== 'string' || !data.id || typeof data.estado !== 'string') throw new Error(`${file}: contrato sem id ou estado`);
      if (contracts.has(data.id)) throw new Error(`Identificador duplicado: ${data.id}`);
      for (const key of ['referencias_entidades', 'referencias_tabelas']) {
        if (data[key] !== undefined && (!Array.isArray(data[key]) || data[key].some((v) => typeof v !== 'string'))) throw new Error(`${data.id}: ${key} inválido`);
      }
      contracts.set(data.id, { ...data, file, fieldList: fields(data.campos) });
    }
  }
  const list = [...contracts.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const tables = new Map();
  for (const c of list) if (c.persistencia?.tabela) {
    if (tables.has(c.persistencia.tabela)) throw new Error(`Tabela documentada mais de uma vez: ${c.persistencia.tabela}`);
    tables.set(c.persistencia.tabela, c.id);
  }
  const edges = new Set();
  const missing = new Set();
  for (const c of list) {
    for (const ref of c.referencias_entidades ?? []) {
      if (!contracts.has(ref)) missing.add(`${c.id} → ${ref} (entidade)`);
      else edges.add(`${c.id}\0${ref}\0entidade`);
    }
    for (const ref of c.referencias_tabelas ?? []) {
      if (!tables.has(ref)) missing.add(`${c.id} → ${ref} (tabela)`);
      else edges.add(`${c.id}\0${tables.get(ref)}\0tabela`);
    }
  }
  const out = ['---', 'nome: "Mapa gerado dos contratos"', 'resumo: "Diagrama gerado dos contratos de domínio, componentes e persistência com referências declaradas."', 'status: "em_construcao"', `ultima_alteracao: "${latestDate}"`, 'links_referencia: ["formato.md", "../../sistema-atual/mapa-dados-sqlite.md"]', '---', '## Situação atual', '', '- Estado: Gerado automaticamente a partir dos contratos documentais; inclui propostas e persistência descritas em estados separados.', '- Integração: Execute `npm run docs:map` após alterar contratos; `npm run docs:map:check` detecta divergência no arquivo gerado.', '- Validação: Geração estrutural; não verifica código, banco, cardinalidade, autorização ou equipamento.', '', '# Mapa gerado dos contratos', '', 'Não edite este arquivo manualmente. As setas indicam apenas referências declaradas, não necessariamente campos, propriedade, cardinalidade ou fluxos. Os campos, inclusive embutidos, são listados abaixo com os tipos registrados. Consulte o contrato de origem para restrições e pendências.', '', '```mermaid', 'flowchart LR'];
  const states = [...new Set(list.map((c) => c.estado))].sort();
  for (const state of states) {
    out.push(`  subgraph ${nodeId(`estado:${state}`)}["${label(state)}"]`);
    for (const c of list.filter((c) => c.estado === state)) out.push(`    ${nodeId(c.id)}["${label(c.id)}"]`);
    out.push('  end');
  }
  for (const edge of [...edges].sort()) {
    const [from, to, type] = edge.split('\0');
    out.push(`  ${nodeId(from)} -. "${type}" .-> ${nodeId(to)}`);
  }
  out.push('```', '', '## Campos por contrato', '', '| Contrato | Estado | Campos e tipos declarados |', '| --- | --- | --- |');
  for (const c of list) {
    const relative = slash(path.relative(path.dirname(output), c.file));
    const link = encodeURI(relative).replaceAll('(', '%28').replaceAll(')', '%29');
    out.push(`| [${cell(c.id)}](${link}) | ${cell(c.estado)} | ${c.fieldList.map(cell).join('<br>')} |`);
  }
  out.push('', '## Referências não resolvidas', '', 'Referências declaradas sem contrato ou tabela correspondente no inventário; não são criadas entidades fictícias.', '');
  if (missing.size) for (const item of [...missing].sort()) out.push(`- ${cell(item)}`);
  else out.push('Nenhuma.');
  return out.join('\n') + '\n';
}
try {
  const content = await generate();
  if (check) {
    let previous;
    try { previous = await readFile(output, 'utf8'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    // Git pode materializar arquivos Markdown com CRLF no Windows. Normalize
    // somente a convenção de fim de linha; diferenças de conteúdo continuam falhando.
    if (previous?.replaceAll('\r\n', '\n') !== content) throw new Error('Mapa ausente ou desatualizado; execute npm run docs:map.');
    process.stdout.write('Mapa atualizado.\n');
  } else {
    await writeFile(output, content, 'utf8');
    process.stdout.write(`Mapa gerado: ${output}\n`);
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
