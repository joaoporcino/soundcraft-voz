import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readMetadata } from './check-docs.js';
import { FORMATO } from './estado.js';
import { ancoras, linhasForaDeCodigo, linksMarkdown, titulos } from './markdown.js';

const INSTRUCAO = /(?:^|\/)AGENTS(?:\.override)?\.md$/;
const SKILL = /^\.agents\/skills\/([^/]+)\/SKILL\.md$/;
const AGENTE = /^\.codex\/agents\/([^/]+)\.toml$/;
const COPIA = /^\.claude\/skills\//;
const AGENTE_CLAUDE = /^\.claude\/agents\/([^/]+)\.md$/;
const HOOKS_CLAUDE = '.claude/settings.json';
const CLAUDE = 'CLAUDE.md';
const SO_LEITURA = new Set(['Read', 'Grep', 'Glob']);
const OPERACIONAL = /^(?:\.agents\/skills\/|\.codex\/|\.githooks\/|\.claude\/|CLAUDE\.md$)/;
const HOOKS = '.codex/hooks.json';
const ESTADO = 'docs/estado/estado.json';
const EVENTOS = new Set([
  'SessionStart', 'SessionEnd', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse',
  'PermissionRequest', 'PreCompact', 'PostCompact', 'PreModelRequest', 'PostModelRequest',
  'SubagentStart', 'SubagentStop', 'Stop', 'Interrupt',
]);
const UNIX = /^node "\$\(git rev-parse --show-toplevel\)\/([\w./-]+)"$/;
const WINDOWS = /^powershell -NoProfile -Command "\$p = Join-Path \(git rev-parse --show-toplevel\) '([\w./-]+)'; node \$p"$/;
const objeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const texto = v => typeof v === 'string' && Boolean(v.trim());
const nomeValido = v => texto(v) && v.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const chaves = (v, permitidas) => objeto(v) && Object.keys(v).every(c => permitidas.includes(c));
const operacional = p => INSTRUCAO.test(p) || OPERACIONAL.test(p);

class ErroOperacional extends Error {}

function inventariar(raiz) {
  try {
    const git = args => execFileSync('git', args, {
      cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024,
    });
    const candidatos = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0');
    const removidos = new Set(git(['ls-files', '-z', '--deleted']).split('\0'));
    return new Set(candidatos.filter(p => !removidos.has(p)).sort());
  } catch {
    throw new ErroOperacional('Git: confira a raiz e a disponibilidade do inventário.');
  }
}

function leitor(raiz) {
  const cache = new Map();
  const base = realpathSync(raiz);
  return (arquivo) => {
    if (cache.has(arquivo)) return cache.get(arquivo);
    try {
      const destino = realpathSync(path.join(base, arquivo));
      const rel = path.relative(base, destino);
      if (!rel || path.isAbsolute(rel) || rel.split(path.sep)[0] === '..' || !statSync(destino).isFile()) {
        throw new Error('arquivo externo');
      }
      const conteudo = readFileSync(destino, 'utf8').replace(/\r\n/g, '\n');
      cache.set(arquivo, conteudo);
      return conteudo;
    } catch {
      throw new ErroOperacional(arquivo + ': confira o acesso de leitura a um arquivo local do repositório.');
    }
  };
}

function lerJson(ler, arquivo) {
  const dados = ler(arquivo);
  try { return JSON.parse(dados); } catch { return null; }
}

function lerSkill(conteudo, erro) {
  const frontmatter = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(conteudo);
  if (!frontmatter || !texto(conteudo.slice(frontmatter[0].length))) {
    erro('skill-formato', 'Inclua cabeçalho YAML entre delimitadores e um corpo com o procedimento.', 1);
    return {};
  }
  const campos = new Map();
  for (const [i, linha] of frontmatter[1].split('\n').entries()) {
    if (!linha.trim() || linha.trimStart().startsWith('#')) continue;
    const m = /^(name|description):[ \t]+(.+)$/.exec(linha);
    if (!m || campos.has(m[1])) {
      erro('skill-formato', 'Use os campos name e description uma vez, em linhas próprias.', i + 2);
      continue;
    }
    const valor = m[2].trim();
    let escalar = valor;
    try {
      if (valor.startsWith('"')) escalar = JSON.parse(valor);
      else if (/^'(?:[^']|'')*'$/.test(valor)) escalar = valor.slice(1, -1).replaceAll("''", "'");
      else if (/^[[\]{'|>!*&@]|:\s|\s#/.test(valor) || /^(?:null|true|false|~|[-+]?\d+(?:\.\d+)?)$/i.test(valor)) escalar = '';
    } catch { escalar = ''; }
    campos.set(m[1], escalar);
  }
  if (!nomeValido(campos.get('name'))) erro('skill-nome', 'Defina name em minúsculas, com hífens entre palavras.');
  const descricao = campos.get('description');
  if (!texto(descricao) || descricao.length > 1024) erro('skill-descricao', 'Defina description como texto YAML de até 1024 caracteres.');
  return { nome: campos.get('name'), corpo: conteudo.slice(frontmatter[0].length), deslocamento: frontmatter[0].split('\n').length - 1 };
}

function lerAgente(conteudo, erro) {
  const campos = new Map();
  const linhas = conteudo.split('\n');
  let deslocamento = 0;
  for (let i = 0; i < linhas.length; i += 1) {
    const linha = linhas[i].trim();
    if (!linha || linha.startsWith('#')) continue;
    const m = /^(name|description|developer_instructions)\s*=\s*(.*)$/.exec(linha);
    if (!m || campos.has(m[1])) {
      erro('agente-toml', 'Use os três campos do revisor, sem repetir ou adicionar parâmetros de execução.', i + 1);
      continue;
    }
    const [, campo, valor] = m;
    if (campo === 'developer_instructions' && valor === "'''") {
      const fim = linhas.indexOf("'''", i + 1);
      if (fim < 0) {
        erro('agente-toml', 'Feche a string literal multilinha de developer_instructions.', i + 1);
        break;
      }
      deslocamento = i + 1;
      campos.set(campo, linhas.slice(i + 1, fim).join('\n'));
      i = fim;
    } else if (campo !== 'developer_instructions' && /^"[^"\\]*"$/.test(valor)) {
      campos.set(campo, valor.slice(1, -1));
    } else erro('agente-toml', 'Use strings básicas para nome e descrição e literal multilinha para instruções.', i + 1);
  }
  if (!['name', 'description', 'developer_instructions'].every(c => texto(campos.get(c)))) {
    erro('agente-campo', 'Preencha name, description e developer_instructions.');
  }
  if (!nomeValido(campos.get('name'))) erro('agente-nome', 'Use um name minúsculo no padrão do arquivo.');
  const corpo = campos.get('developer_instructions') ?? '';
  if (corpo.includes("'''")) erro('agente-toml', 'Remova delimitadores TOML das instruções.');
  return { nome: campos.get('name'), corpo, deslocamento };
}

/** Perfil do Claude Code: a lista de ferramentas é a garantia de leitura, porque a sessão pode ignorar o modo de permissão. */
function conferirAgenteClaude(conteudo, nome, erro) {
  const frontmatter = /^---\nname: ([^\n]+)\ndescription: "[^"\n]+"\ntools: ([^\n]+)\n---\n/.exec(conteudo);
  if (!frontmatter || !texto(conteudo.slice(frontmatter[0].length))) {
    erro('claude-agente', 'Use name, description entre aspas e tools, nessa ordem, e um corpo com o roteiro.', 1);
    return;
  }
  if (frontmatter[1] !== nome) erro('claude-agente', 'Alinhe name ao nome do arquivo.', 2);
  if (!frontmatter[2].split(',').every(f => SO_LEITURA.has(f.trim()))) erro('claude-agente', 'Mantenha o revisor em leitura: use somente Read, Grep e Glob.', 4);
}

function conferirCopias(inventario, ler, em) {
  if (!inventario.has(CLAUDE)) return;
  const fontes = new Set([...inventario].filter(p => p.startsWith('.agents/skills/')).map(p => p.slice('.agents/'.length)));
  const copias = new Set([...inventario].filter(p => COPIA.test(p)).map(p => p.slice('.claude/'.length)));
  for (const arquivo of new Set([...fontes, ...copias])) {
    if (!fontes.has(arquivo) || !copias.has(arquivo) || ler('.agents/' + arquivo) !== ler('.claude/' + arquivo)) {
      em('.claude/' + arquivo)('claude-copia', 'Altere a fonte em .agents/skills e rode npm run agentes:sincronizar.');
    }
  }
}

function verificarHooks(config, inventario, donos, ler, erro, manifesto = HOOKS) {
  const claude = manifesto === HOOKS_CLAUDE;
  if (!chaves(config, ['description', 'hooks']) || !objeto(config.hooks) || !Object.keys(config.hooks).length
    || (config.description !== undefined && !texto(config.description))) {
    erro('hook-formato', 'Declare hooks por evento e description opcional.');
    return;
  }
  const registros = new Set();
  for (const [evento, grupos] of Object.entries(config.hooks)) {
    if (!EVENTOS.has(evento) || !Array.isArray(grupos) || !grupos.length) {
      erro('hook-evento', 'Use um evento reconhecido com pelo menos um grupo.');
      continue;
    }
    for (const grupo of grupos) {
      if (!chaves(grupo, ['matcher', 'hooks']) || !Array.isArray(grupo.hooks) || !grupo.hooks.length) {
        erro('hook-grupo', 'Cada grupo requer uma lista de handlers e pode declarar matcher.');
        continue;
      }
      if (grupo.matcher !== undefined) {
        try {
          if (!texto(grupo.matcher)) throw new Error('matcher');
          new RegExp(grupo.matcher);
        } catch { erro('hook-matcher', 'Forneça uma expressão regular não vazia e válida.'); }
      }
      for (const hook of grupo.hooks) {
        if (!chaves(hook, ['type', 'command', 'commandWindows', 'timeout', 'statusMessage'])
          || hook.type !== 'command' || (hook.timeout !== undefined && (!Number.isSafeInteger(hook.timeout)
          || hook.timeout < 1 || (['SessionEnd', 'Interrupt'].includes(evento) && hook.timeout > 3)))
          || (hook.statusMessage !== undefined && !texto(hook.statusMessage))) {
          erro('hook-handler', 'Use handler command, timeout válido para o evento e statusMessage opcional.');
          continue;
        }
        const unix = texto(hook.command) && UNIX.exec(hook.command)?.[1];
        const windows = texto(hook.commandWindows) && WINDOWS.exec(hook.commandWindows)?.[1];
        if (!unix || (claude ? hook.commandWindows !== undefined : unix !== windows) || !/^scripts\/(?:[\w-]+\/)*[\w-]+\.m?js$/.test(unix)) {
          erro('hook-comando', claude ? 'Use a forma portável do projeto, sem commandWindows, para um script Node sob scripts/.'
            : 'Use as duas formas portáveis do projeto para o mesmo script Node sob scripts/.');
          continue;
        }
        if (!inventario.has(unix)) erro('hook-destino', 'Inclua o script referenciado no inventário Git.');
        else if (donos.get(unix)?.size !== 1 || donos.get(manifesto)?.size !== 1
          || [...donos.get(unix)][0] !== [...donos.get(manifesto)][0]) {
          erro('hook-vinculo', 'Vincule o script e a configuração à mesma entrega.');
        }
        if (inventario.has(unix)) ler(unix);
        const chave = JSON.stringify([evento, grupo.matcher ?? '', unix]);
        if (registros.has(chave)) erro('hook-duplicado', 'Remova o handler repetido no mesmo evento e matcher.');
        registros.add(chave);
      }
    }
  }
}

function conferirLink(alvo, arquivo, { inventario, diretorios, ler }, erro, linha) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(alvo)) return;
  let destino;
  let fragmento;
  try {
    const [p, ancora] = alvo.split('#', 2);
    const local = decodeURIComponent(p.split('?')[0]);
    if (local.includes('\\') || local.startsWith('/') || local.includes(':')) throw new Error('caminho');
    destino = local ? path.posix.join(path.posix.dirname(arquivo), local).replace(/\/$/, '') : arquivo;
    fragmento = ancora && decodeURIComponent(ancora);
  } catch {
    erro('link-local', 'Use um destino relativo com codificação válida dentro do repositório.', linha);
    return;
  }
  if (!inventario.has(destino) && !diretorios.has(destino)) {
    erro('link-local', 'Corrija o destino local ou inclua o arquivo no inventário Git.', linha);
  } else if (fragmento && inventario.has(destino) && destino.endsWith('.md') && !ancoras(ler(destino)).has(fragmento)) {
    erro('link-ancora', 'Corrija a âncora do destino Markdown.', linha);
  }
}

function conferirTexto({ corpo, arquivo, links = [], deslocamento = 0, erro }, contexto) {
  for (const alvo of links) conferirLink(alvo, arquivo, contexto, erro, 1);
  const visivel = corpo.replace(/<!--[\s\S]*?-->/g, trecho => trecho.replace(/[^\n]/g, ' '));
  for (const [indice, { linha, codigo }] of linhasForaDeCodigo(visivel).entries()) {
    if (codigo) continue;
    const numero = deslocamento + indice + 1;
    for (const m of linha.matchAll(linksMarkdown())) conferirLink(m[1].replace(/^<|>$/g, ''), arquivo, contexto, erro, numero);
    for (const [, comando, atalho] of linha.matchAll(/\bnpm[ \t]+(?:--silent[ \t]+)?(?:run[ \t]+(?:--silent[ \t]+)?([\w:-]+)|(test|start|stop|restart)\b)/g)) {
      if (!Object.hasOwn(contexto.scripts, comando ?? atalho)) erro('npm-comando', 'Use um script definido em package.json.', numero);
    }
    for (const [, tipo, referencia] of linha.matchAll(/\x60(skill|agente|entrega):([^ \t\x60]+)\x60/g)) {
      if (!contexto.referencias[tipo].has(referencia)) {
        erro('referencia-ativa', 'Corrija a referência explícita à skill, ao agente ou à entrega.', numero);
      }
    }
  }
}

function indexarDonos(entregas) {
  const donos = new Map();
  for (const entrega of entregas) {
    for (const arquivo of entrega.codigo ?? []) {
      if (!donos.has(arquivo)) donos.set(arquivo, new Set());
      donos.get(arquivo).add(entrega.id);
    }
  }
  return donos;
}

function conferirInstrucao(conteudo, arquivo, entregas, erro) {
  if (arquivo.endsWith('AGENTS.override.md')) erro('instrucao-sobreposta', 'Use AGENTS.md para preservar a descoberta do projeto.');
  const erros = [];
  const { body: corpo, links } = readMetadata(conteudo, arquivo, erros);
  for (const mensagem of erros) erro('instrucao-cabecalho', mensagem.slice(arquivo.length + 2), 1);
  const secoes = ancoras(corpo);
  if (!titulos(corpo).some(t => t.nivel === 1) || (arquivo === 'AGENTS.md' && ![
    'fontes-de-verdade', 'por-tipo-de-tarefa', 'definição-de-pronto', 'code-review-rules', 'segurança-e-ações-externas',
  ].every(a => secoes.has(a)))) {
    erro('instrucao-secoes', 'Inclua o título e, na raiz, todas as seções operacionais obrigatórias.');
  }
  if (!entregas.some(e => e.codigo?.includes(arquivo) && e.spec?.includes(arquivo))) {
    erro('instrucao-spec', 'Inclua a instrução em codigo e spec da mesma entrega responsável.');
  }
  return { corpo, links, deslocamento: conteudo.slice(0, conteudo.length - corpo.length).split('\n').length - 1 };
}

export function verificarAgentes(raiz = process.cwd()) {
  const inventario = inventariar(raiz);
  const ler = leitor(raiz);
  const estado = lerJson(ler, ESTADO);
  if (estado?.formato !== FORMATO || !Array.isArray(estado.entregas)
    || estado.entregas.some(e => !texto(e?.id) || ['spec', 'codigo'].some(c => e[c] !== undefined
      && (!Array.isArray(e[c]) || e[c].some(p => !texto(p)))))
    || new Set(estado.entregas.map(e => e.id)).size !== estado.entregas.length) {
    throw new ErroOperacional(ESTADO + ': execute estado:check e corrija a fonte de vínculos.');
  }
  const pacote = lerJson(ler, 'package.json');
  if (!objeto(pacote?.scripts) || Object.values(pacote.scripts).some(v => !texto(v))) {
    throw new ErroOperacional('package.json: corrija a definição dos scripts npm.');
  }
  const diagnosticos = [];
  const em = arquivo => (regra, correcao, linha) => diagnosticos.push({ arquivo, regra, correcao, linha });
  const donos = indexarDonos(estado.entregas);
  const diretorios = new Set(['.']);
  for (const arquivo of inventario) {
    for (let d = path.posix.dirname(arquivo); d !== '.'; d = path.posix.dirname(d)) diretorios.add(d);
  }
  const referencias = { skill: new Set(), agente: new Set(), entrega: new Set(estado.entregas.map(e => e.id)) };
  const textos = [];
  const instrucoesCitadas = estado.entregas.flatMap(e => (e.spec ?? []).filter(p => INSTRUCAO.test(p)));
  for (const arquivo of new Set([...donos.keys(), ...instrucoesCitadas])) {
    if (operacional(arquivo) && !inventario.has(arquivo)) {
      em(arquivo)('vinculo-ausente', 'Remova o vínculo obsoleto ou restaure o arquivo operacional.');
    }
  }
  if (!inventario.has('AGENTS.md')) em('AGENTS.md')('raiz-ausente', 'Inclua as instruções da raiz no inventário Git.');
  for (const arquivo of [...inventario].filter(operacional)) {
    const erro = em(arquivo);
    const conteudo = ler(arquivo);
    const contexto = { arquivo, erro };
    if (donos.get(arquivo)?.size !== 1) erro('responsavel', 'Associe o arquivo a exatamente uma entrega.');
    const skill = SKILL.exec(arquivo);
    const agente = AGENTE.exec(arquivo);
    if (INSTRUCAO.test(arquivo)) textos.push({ ...contexto, ...conferirInstrucao(conteudo, arquivo, estado.entregas, erro) });
    else if (skill || agente) {
      const tipo = skill ? 'skill' : 'agente';
      const { nome, corpo, deslocamento } = skill ? lerSkill(conteudo, erro) : lerAgente(conteudo, erro);
      if (nome !== (skill ?? agente)[1]) erro(tipo + '-caminho', 'Alinhe name ao nome da pasta da skill ou do arquivo TOML.');
      if (nomeValido(nome)) {
        if (referencias[tipo].has(nome)) erro(tipo + '-duplicado', 'Identifique cada configuração por um nome único.');
        referencias[tipo].add(nome);
      }
      if (corpo) textos.push({ ...contexto, corpo, deslocamento });
    } else if (arquivo === HOOKS || arquivo === HOOKS_CLAUDE) {
      verificarHooks(lerJson(ler, arquivo), inventario, donos, ler, erro, arquivo);
    } else if (arquivo === CLAUDE) {
      if (!/^@AGENTS\.md$/m.test(conteudo)) erro('claude-importacao', 'Importe as regras com uma linha @AGENTS.md.');
      textos.push({ ...contexto, corpo: conteudo });
    } else if (AGENTE_CLAUDE.test(arquivo)) {
      conferirAgenteClaude(conteudo, AGENTE_CLAUDE.exec(arquivo)[1], erro);
      textos.push({ ...contexto, corpo: conteudo });
    } else if (COPIA.test(arquivo)) continue;
    else if (arquivo === '.codex/config.toml') {
      if (!/^\s*model_post_turn_compact_threshold_percent\s*=\s*(?:100|[1-9]?\d)\s*$/.test(conteudo)) {
        erro('configuracao-codex', 'Use apenas model_post_turn_compact_threshold_percent com inteiro de 0 a 100.');
      }
    }
    else if (/^\.githooks\/(?:pre-commit|pre-push)$/.test(arquivo)) {
      if (!conteudo.startsWith('#!/bin/sh\n')) erro('hook-git', 'Use a entrada portátil com shebang /bin/sh.');
      textos.push({ ...contexto, corpo: conteudo });
    } else if (arquivo.startsWith('.codex/') || arquivo.startsWith('.claude/') || arquivo.endsWith('/SKILL.md')) {
      erro('configuracao-escopo', 'Defina o contrato e a verificação deste tipo antes de adotá-lo no projeto.');
    } else if (arquivo.endsWith('.md')) textos.push({ ...contexto, corpo: conteudo });
  }
  conferirCopias(inventario, ler, em);
  for (const pasta of diretorios) {
    if (/^\.agents\/skills\/[^/]+$/.test(pasta) && !inventario.has(pasta + '/SKILL.md')) {
      em(pasta)('skill-arquivo', 'Inclua SKILL.md na pasta da skill.');
    }
  }
  for (const item of textos) conferirTexto(item, { inventario, diretorios, ler, scripts: pacote.scripts, referencias });
  return diagnosticos;
}

export function principal(raiz = process.cwd(), saida = console) {
  try {
    const itens = verificarAgentes(raiz);
    for (const { arquivo, regra, correcao, linha } of itens) {
      saida.error(arquivo + (linha ? ':' + linha : '') + ' [' + regra + '] ' + correcao);
    }
    if (itens.length) return 1;
    saida.log('Agentes: instruções, configurações e vínculos estruturais verificados.');
    return 0;
  } catch (erro) {
    const detalhe = erro instanceof ErroOperacional ? erro.message : 'Confira acesso aos insumos e à raiz do projeto.';
    saida.error('Agentes: verificação incompleta. ' + detalhe);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--diagnostico')) {
    console.error('Uso: npm run agentes:check -- [--diagnostico]');
    process.exitCode = 2;
  } else {
    const codigo = principal();
    process.exitCode = args.length && codigo === 1 ? 0 : codigo;
  }
}
