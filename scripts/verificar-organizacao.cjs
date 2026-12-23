/**
 * Regras de organização da camada de aplicação que o grafo de dependências não cobre: raiz congelada,
 * composição sem reexportação, profundidade da cadeia de casos de uso, documento por caso de uso e
 * linhas de base que só diminuem.
 * Contrato: docs/especificacoes/infra/aderencia.md#organização-da-camada-de-aplicação.
 */
const { execFileSync } = require('node:child_process');
const { existsSync, readdirSync, readFileSync } = require('node:fs');
const { join, posix, relative, sep } = require('node:path');

const ARQUIVO_REGRAS = 'scripts/modulos-aplicacao.cjs';
const ARQUIVO_CONHECIDAS = '.dependency-cruiser-known-violations.json';
const LISTAS = ['SOLTOS', 'SEM_DOCUMENTO'];
const DOCS = 'docs/especificacoes/aplicacao/casos';
const CASOS = 'src/aplicacao/casos-de-uso/';
const SECOES = ['Objetivo', 'Entrada', 'Fluxo', 'Autorização', 'Resultado e falhas', 'Casos de uso usados', 'Critérios de aceite'];
const USO = 'Uso: node scripts/verificar-organizacao.cjs [--base REV]';

function listar(raiz, pasta) {
  if (!existsSync(join(raiz, pasta))) return [];
  return readdirSync(join(raiz, pasta), { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile())
    .map((entrada) => relative(raiz, join(entrada.parentPath, entrada.name)).split(sep).join('/'))
    .sort();
}

const fontes = (raiz, pasta) => listar(raiz, pasta).filter((arquivo) => /\.[cm]?js$/.test(arquivo));
const ler = (raiz, arquivo) => readFileSync(join(raiz, arquivo), 'utf8');

/** Todo arquivo da aplicação tem lugar declarado: módulo, operacoes/ ou a lista de soltos. */
function conferirRaiz(aplicacao, { MODULOS, SOLTOS }) {
  const modulos = Object.keys(MODULOS).join('|');
  const lugar = new RegExp(`^src/aplicacao/(casos-de-uso/(${modulos})/(apoio/)?[^/]+|operacoes/[^/]+)\\.js$`);
  return [
    ...aplicacao.filter((a) => !lugar.test(a) && !SOLTOS.includes(a)).map((a) => `fora da estrutura: ${a}`),
    ...SOLTOS.filter((a) => !aplicacao.includes(a)).map((a) => `retire de SOLTOS: ${a}`),
  ];
}

/** Composição monta e devolve o que montou; não repassa o que importou. */
function conferirComposicao(arquivo, arvore, fonte) {
  const importados = new Set(arvore.body.filter((no) => no.type === 'ImportDeclaration')
    .flatMap((no) => no.specifiers.map((especificador) => especificador.local.name)));
  const vemDeImport = (no) => (no?.type === 'MemberExpression' ? vemDeImport(no.object)
    : no?.type === 'Identifier' && importados.has(no.name));
  return arvore.body.filter((no) => no.type === 'ExportAllDeclaration'
    || (no.type === 'ExportDefaultDeclaration' && vemDeImport(no.declaration))
    || (no.type === 'ExportNamedDeclaration' && (Boolean(no.source)
      || no.specifiers.some((especificador) => importados.has(especificador.local.name))
      || Boolean(no.declaration?.declarations?.some((declaracao) => vemDeImport(declaracao.init))))))
    .map((no) => `composição reexporta import: ${arquivo}:${fonte.slice(0, no.start).split('\n').length}`);
}

/** Caminhos relativos importados por um arquivo, inclusive por import() literal e reexportação. */
function referencias(no, achadas = []) {
  if (Array.isArray(no)) for (const filho of no) referencias(filho, achadas);
  else if (no && typeof no.type === 'string') {
    if (/^(ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration|ImportExpression)$/.test(no.type)
      && typeof no.source?.value === 'string' && no.source.value.startsWith('.')) achadas.push(no.source.value);
    // A árvore do ESLint guarda o pai de cada nó; seguir essa chave daria voltas.
    for (const [nome, valor] of Object.entries(no)) {
      if (nome !== 'parent' && valor && typeof valor === 'object') referencias(valor, achadas);
    }
  }
  return achadas;
}

/** index.js e apoio/ ligam arquivos da cadeia, mas não são casos de uso. */
const ehCaso = (arquivo) => arquivo.startsWith(CASOS) && !arquivo.endsWith('/index.js') && !arquivo.includes('/apoio/');

function conferirProfundidade(arvores, { PROFUNDIDADE_MAXIMA }) {
  const arestas = new Map([...arvores].map(([arquivo, arvore]) => [arquivo, referencias(arvore)
    .map((referencia) => posix.join(posix.dirname(arquivo), referencia))
    .filter((destino) => arvores.has(destino))]));
  function cadeia(arquivo, visitados) {
    if (visitados.has(arquivo)) return []; // Ciclo: quem acusa é o dependency-cruiser.
    visitados.add(arquivo);
    let maior = [];
    for (const destino of arestas.get(arquivo)) {
      const candidata = cadeia(destino, visitados);
      if (candidata.length > maior.length) maior = candidata;
    }
    visitados.delete(arquivo);
    return ehCaso(arquivo) ? [arquivo, ...maior] : maior;
  }
  return [...arvores.keys()].filter(ehCaso)
    .map((arquivo) => cadeia(arquivo, new Set()))
    .filter((achada) => achada.length > PROFUNDIDADE_MAXIMA)
    .map((achada) => `cadeia com ${achada.length} casos de uso (máximo ${PROFUNDIDADE_MAXIMA}): ${achada.join(' -> ')}`);
}

/** Cada caso de uso tem o seu documento, no mesmo caminho relativo, e cada documento tem o seu código. */
function conferirDocumentos(raiz, aplicacao, { SEM_DOCUMENTO }) {
  const exigidos = new Map(aplicacao.filter(ehCaso)
    .map((a) => [a, a.replace(CASOS, `${DOCS}/`).replace(/\.js$/, '.md')]));
  const erros = SEM_DOCUMENTO.filter((a) => !exigidos.has(a)).map((a) => `retire de SEM_DOCUMENTO: ${a}`);
  for (const [arquivo, documento] of exigidos) {
    const existe = existsSync(join(raiz, documento));
    if (SEM_DOCUMENTO.includes(arquivo)) {
      if (existe) erros.push(`retire de SEM_DOCUMENTO: ${arquivo}`);
      continue;
    }
    if (!existe) {
      erros.push(`sem documento: ${arquivo} (esperado ${documento})`);
      continue;
    }
    const texto = ler(raiz, documento);
    for (const titulo of SECOES) {
      if (!new RegExp(`^## ${titulo}\\r?$`, 'm').test(texto)) erros.push(`${documento}: falta a seção "${titulo}"`);
    }
    if (!texto.includes(`](${posix.relative(posix.dirname(documento), arquivo)})`)) {
      erros.push(`${documento}: falta o link para ${arquivo}`);
    }
  }
  const conhecidos = new Set([...exigidos.values(), `${DOCS}/MODELO.md`]);
  for (const documento of listar(raiz, DOCS)) {
    if (documento.endsWith('.md') && !conhecidos.has(documento)) erros.push(`documento sem código: ${documento}`);
  }
  return erros;
}

const chave = ({ rule, from, to }) => `${rule.name}: ${from} -> ${to}`;

/** Violação conhecida que deixou de existir sai do arquivo, para não poder voltar. */
function conferirObsoletas(raiz, atuais) {
  if (!existsSync(join(raiz, ARQUIVO_CONHECIDAS))) return [];
  const presentes = new Set(atuais.map(chave));
  return JSON.parse(ler(raiz, ARQUIVO_CONHECIDAS)).map(chave).filter((item) => !presentes.has(item))
    .map((item) => `violação já corrigida, rode npm run organizacao:base: ${item}`);
}

async function verificarOrganizacao({ raiz, regras, atuais }) {
  const { lerArvoreJS } = await import('./analisar-fronteiras.js');
  const aplicacao = fontes(raiz, 'src/aplicacao');
  const composicoes = [
    ...fontes(raiz, 'src/composicao'),
    ...aplicacao.filter((a) => a.startsWith('src/aplicacao/composicao-')),
  ];
  const casos = new Map(aplicacao.filter((a) => a.startsWith(CASOS))
    .map((a) => [a, lerArvoreJS(ler(raiz, a), a)]));
  return [
    ...conferirRaiz(aplicacao, regras),
    ...composicoes.flatMap((a) => conferirComposicao(a, lerArvoreJS(ler(raiz, a), a), ler(raiz, a))),
    ...conferirProfundidade(casos, regras),
    ...conferirDocumentos(raiz, aplicacao, regras),
    ...(atuais ? conferirObsoletas(raiz, atuais) : []),
  ];
}

const git = (raiz, args) => execFileSync('git', args, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function naRevisao(raiz, revisao, arquivo) {
  if (!git(raiz, ['ls-tree', '--name-only', revisao, '--', arquivo]).trim()) return null;
  return git(raiz, ['cat-file', 'blob', `${revisao}:${arquivo}`]);
}

/** Lê uma lista literal da revisão de base sem executar o arquivo. */
function listaLiteral(arvore, nome) {
  const declaracao = arvore.body.filter((no) => no.type === 'VariableDeclaration')
    .flatMap((no) => no.declarations).find((no) => no.id.name === nome);
  const itens = declaracao?.init?.type === 'ArrayExpression' ? declaracao.init.elements : null;
  if (!itens || !itens.every((item) => item?.type === 'Literal' && typeof item.value === 'string')) {
    throw new Error(`${ARQUIVO_REGRAS} na base: lista literal inválida: ${nome}`);
  }
  return new Set(itens.map((item) => item.value));
}

/** As listas e as violações conhecidas não podem ganhar itens desde o ancestral comum com a base. */
async function compararComBase({ raiz, base, regras }) {
  const { lerArvoreJS } = await import('./analisar-fronteiras.js');
  let revisao;
  try {
    revisao = git(raiz, ['merge-base', base, 'HEAD']).trim();
  } catch {
    throw new Error(`Base de comparação indisponível: ${base}. Rode git fetch origin ou informe --base REV.`);
  }
  const erros = [];
  const fonte = naRevisao(raiz, revisao, ARQUIVO_REGRAS);
  if (fonte !== null) {
    const arvore = lerArvoreJS(fonte, ARQUIVO_REGRAS);
    for (const nome of LISTAS) {
      const antes = listaLiteral(arvore, nome);
      erros.push(...regras[nome].filter((item) => !antes.has(item))
        .map((item) => `${nome} só pode diminuir desde ${base}: ${item}`));
    }
  }
  const conhecidas = naRevisao(raiz, revisao, ARQUIVO_CONHECIDAS);
  if (conhecidas !== null && existsSync(join(raiz, ARQUIVO_CONHECIDAS))) {
    const antes = new Set(JSON.parse(conhecidas).map(chave));
    erros.push(...JSON.parse(ler(raiz, ARQUIVO_CONHECIDAS)).map(chave).filter((item) => !antes.has(item))
      .map((item) => `${ARQUIVO_CONHECIDAS} só pode diminuir desde ${base}: ${item}`));
  }
  return erros;
}

function violacoesAtuais(raiz) {
  const executavel = join(raiz, 'node_modules', 'dependency-cruiser', 'bin', 'dependency-cruiser.mjs');
  return JSON.parse(execFileSync(process.execPath,
    [executavel, 'src', '--config', '.dependency-cruiser.cjs', '--output-type', 'baseline'],
    { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024 }));
}

async function principal(args) {
  if (args.length && (args.length !== 2 || args[0] !== '--base')) throw new Error(USO);
  const raiz = process.cwd();
  const regras = require('./modulos-aplicacao.cjs');
  const erros = [
    ...await verificarOrganizacao({ raiz, regras, atuais: violacoesAtuais(raiz) }),
    ...await compararComBase({ raiz, base: args[1] ?? 'origin/main', regras }),
  ];
  for (const erro of erros) console.error(erro);
  console.log(`Organização: ${erros.length} violações; ${regras.SOLTOS.length} arquivos soltos; `
    + `${regras.SEM_DOCUMENTO.length} casos de uso sem documento.`);
  return erros.length ? 1 : 0;
}

module.exports = { compararComBase, verificarOrganizacao };

if (require.main === module) {
  principal(process.argv.slice(2)).then(
    (codigo) => { process.exitCode = codigo; },
    (erro) => {
      console.error(erro.message);
      process.exitCode = 2;
    },
  );
}
