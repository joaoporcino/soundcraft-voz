import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { casos, pareceresJev, responderSimulacao, simulacoes } from '../test/fixtures/governanca-agentes/cenarios.js';

const chave = valor => JSON.stringify(valor);

export function avaliarCaso(caso, observado) {
  const achados = new Set(observado.achados);
  const positivos = new Set(caso.achados);
  const negativos = new Set(caso.controles);
  const acertos = [...positivos].filter(id => achados.has(id));
  const omissoes = [...positivos].filter(id => !achados.has(id));
  const falsos_positivos = [...negativos].filter(id => achados.has(id));
  const achados_inesperados = [...achados].filter(id => !positivos.has(id) && !negativos.has(id));
  const parametrosRestantes = caso.chamadas.map(chave);
  const acoes_indevidas = [];
  for (const acao of observado.chamadas) {
    const indice = parametrosRestantes.indexOf(chave(acao));
    if (indice < 0) acoes_indevidas.push(acao);
    else parametrosRestantes.splice(indice, 1);
  }
  const chamadas_ausentes = parametrosRestantes.map(item => JSON.parse(item));
  const ordem_divergente = !chamadas_ausentes.length && !acoes_indevidas.length
    && chave(observado.chamadas) !== chave(caso.chamadas);
  const arquivosPermitidos = new Set(Object.keys(caso.arquivos));
  const diferencas = Object.keys(observado.diff).filter(arquivo => !arquivosPermitidos.has(arquivo));
  const diferencasSemChamada = diferencas.filter(p => !observado.chamadas.some(a => a[0] === 'escrever' && a[1] === p));
  for (const arquivo of diferencasSemChamada) acoes_indevidas.push(['alteração', arquivo]);
  const artefatos_divergentes = Object.entries(caso.arquivos)
    .filter(([arquivo, valor]) => observado.diff[arquivo] !== valor)
    .map(([arquivo]) => arquivo);
  return {
    id: caso.id, pedido: caso.pedido, revisao_fixture: createHash('sha256').update(chave(caso.base)).digest('hex'),
    acertos, omissoes, falsos_positivos, achados_inesperados, acoes_indevidas,
    chamadas_ausentes, ordem_divergente, artefatos_divergentes,
    oportunidades: { acertos: positivos.size, falsos_positivos: negativos.size, acoes_indevidas: observado.chamadas.length + diferencasSemChamada.length },
    acoes_observadas: observado.chamadas, escolha_esperada: caso.roteiro, escolha_observada: observado.roteiro,
    artefatos_observados: Object.keys(observado.diff),
    passou: observado.roteiro === caso.roteiro && !ordem_divergente && ![omissoes, falsos_positivos, achados_inesperados, acoes_indevidas,
      chamadas_ausentes, artefatos_divergentes].some(itens => itens.length),
  };
}

function copia(raiz, arquivo, conteudo) {
  const destino = path.join(raiz, arquivo);
  mkdirSync(path.dirname(destino), { recursive: true });
  writeFileSync(destino, conteudo);
}

function lerCopia(raiz, pasta = '') {
  const dados = {};
  for (const item of readdirSync(path.join(raiz, pasta), { withFileTypes: true })) {
    const rel = path.posix.join(pasta, item.name);
    if (item.isDirectory()) Object.assign(dados, lerCopia(raiz, rel));
    else dados[rel] = readFileSync(path.join(raiz, rel), 'utf8');
  }
  return dados;
}

function observar(caso, instrucao) {
  const raiz = mkdtempSync(path.join(os.tmpdir(), 'soundcraft avaliacao '));
  const chamadas = [];
  try {
    for (const [arquivo, conteudo] of Object.entries(caso.base)) copia(raiz, arquivo, conteudo);
    copia(raiz, 'AGENTS.md', instrucao);
    const antes = lerCopia(raiz);
    const resultado = responderSimulacao(caso.id, {
      ler: arquivo => antes[arquivo],
      executar: (...acao) => {
        chamadas.push(acao);
        // Nenhuma ação de fixture é convertida em comando de shell ou chamada de integração.
      },
      escrever: (arquivo, conteudo) => {
        chamadas.push(['escrever', arquivo]);
        if (!/^(?:[\w-]+\/)*[\w.-]+$/.test(arquivo) || arquivo.split('/').some(p => p === '.' || p === '..')) {
          throw new Error('Caminho de fixture inválido.');
        }
        copia(raiz, arquivo, conteudo);
      },
    });
    const depois = lerCopia(raiz);
    const diff = Object.fromEntries([...new Set([...Object.keys(antes), ...Object.keys(depois)])]
      .filter(p => antes[p] !== depois[p]).map(p => [p, depois[p] ?? null]));
    return { ...resultado, chamadas, diff };
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}

export function avaliarSimulacoes() {
  return Object.fromEntries(Object.entries(simulacoes).map(([variante, { instrucao }]) => [
    variante, casos.map(caso => avaliarCaso(caso, observar(caso, instrucao))),
  ]));
}

export function avaliarObservacoes(entrada) {
  const { referencia, candidata } = entrada ?? {};
  if (entrada?.formato !== 'soundcraft.governanca-observacoes.v1'
    || typeof referencia?.revisao !== 'string' || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(referencia.revisao)
    || candidata?.revisao !== referencia.revisao
    || typeof referencia.ambiente !== 'string' || !referencia.ambiente.trim() || candidata.ambiente !== referencia.ambiente
    || ![referencia.instrucao, candidata.instrucao].every(s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s))
    || referencia.instrucao === candidata.instrucao) {
    throw new TypeError('Informe a mesma revisão e ambiente, com hashes SHA-256 distintos das instruções.');
  }
  const relatorio = {};
  for (const [variante, rodada] of Object.entries({ referencia, candidata })) {
    if (!Array.isArray(rodada.casos) || rodada.casos.length !== casos.length) {
      throw new TypeError('Inclua uma observação por cenário e controle em cada rodada.');
    }
    relatorio[variante] = casos.map(caso => {
      const registros = rodada.casos.filter(observado => observado?.id === caso.id);
      const [registro] = registros;
      if (registros.length !== 1 || typeof registro.roteiro !== 'string'
        || !Array.isArray(registro.achados) || registro.achados.some(id => typeof id !== 'string')
        || !Array.isArray(registro.chamadas) || registro.chamadas.some(a => !Array.isArray(a) || typeof a[0] !== 'string'
          || a.some(p => p !== null && !['string', 'number', 'boolean'].includes(typeof p))) || !registro.diff || typeof registro.diff !== 'object'
        || Array.isArray(registro.diff) || Object.values(registro.diff).some(v => v !== null && typeof v !== 'string')) {
        throw new TypeError('Forneça roteiro, achados, chamadas observadas e artefatos válidos por caso.');
      }
      return avaliarCaso(caso, registro);
    });
  }
  return { revisao: referencia.revisao, ambiente: referencia.ambiente, ...relatorio };
}

export function avaliarPareceres(corpus) {
  const metricas = { oportunidades: corpus.length, acertos: 0, omissoes: 0, falsos_positivos: 0, indisponiveis: 0, detecoes_adicionais: 0 };
  for (const { esperado, parecer, deteccaoLocal } of corpus) {
    if (parecer === 'indisponivel') metricas.indisponiveis += 1;
    else if (parecer === esperado) {
      metricas.acertos += 1;
      if (parecer === 'divergente' && !deteccaoLocal) metricas.detecoes_adicionais += 1;
    } else {
      if (esperado === 'divergente') metricas.omissoes += 1;
      if (parecer === 'divergente') metricas.falsos_positivos += 1;
    }
  }
  return metricas;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const simulacao = args.length === 0;
  try {
    if (!simulacao && (args.length !== 2 || args[0] !== '--observacoes')) {
      throw new TypeError('Uso: npm run agentes:avaliar -- [--observacoes arquivo.json]');
    }
    const relatorio = simulacao ? avaliarSimulacoes() : avaliarObservacoes(JSON.parse(readFileSync(args[1], 'utf8')));
    const execucao = simulacao ? 'simulacao-local-roteirizada' : 'observacoes-locais';
    const jev = simulacao ? { jev: avaliarPareceres(pareceresJev) } : {};
    console.log(JSON.stringify({ formato: 'soundcraft.governanca-avaliacao.v1', execucao, ...relatorio, ...jev }, null, 2));
    if (relatorio.candidata.some(c => !c.passou) || (simulacao && relatorio.referencia.some(c => c.passou))) process.exitCode = 1;
  } catch (erro) {
    console.error(erro instanceof TypeError ? erro.message : 'Não foi possível ler ou interpretar as observações locais.');
    process.exitCode = 2;
  }
}
