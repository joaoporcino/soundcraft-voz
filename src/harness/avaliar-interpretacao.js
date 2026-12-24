/**
 * Avaliação de interpretação com frases rotuladas (HARNESS-AVALIACAO). Compara a proposta de um
 * intérprete com o esperado e mede omissões, duplicações, ações indevidas, falsos positivos e latência.
 * Não chama provedor, não consulta ACL nem executa ações: o intérprete é injetado e a nota descreve só a
 * estrutura da proposta, nunca a qualidade geral do modelo.
 */

function objetoPlano(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function texto(valor) {
  return typeof valor === 'string' && valor.trim() !== '';
}

/** Representação canônica de parâmetros (chaves ordenadas), para comparar sem depender da ordem. */
function canonico(valor) {
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(',')}]`;
  if (objetoPlano(valor)) return `{${Object.keys(valor).sort().map((k) => `${JSON.stringify(k)}:${canonico(valor[k])}`).join(',')}}`;
  return JSON.stringify(valor);
}

const chaveAcao = (acao) => `${acao.operacao_id}|${canonico(acao.parametros ?? {})}`;

function validarCaso(caso) {
  if (!objetoPlano(caso) || !texto(caso.id) || !texto(caso.texto) || !texto(caso.categoria)) throw new TypeError('caso inválido');
  const esperado = caso.esperado;
  if (esperado !== 'duvida' && !Array.isArray(esperado)) throw new TypeError(`esperado inválido no caso ${caso.id}`);
  if (Array.isArray(esperado)) {
    for (const acao of esperado) {
      if (!objetoPlano(acao) || !texto(acao.operacao_id) || (acao.parametros !== undefined && !objetoPlano(acao.parametros))) {
        throw new TypeError(`ação esperada inválida no caso ${caso.id}`);
      }
    }
  }
}

/** Normaliza a saída do intérprete: ou `duvida`, ou `proposta` com ações. Qualquer outra forma é resposta inválida. */
function normalizarSaida(saida) {
  if (objetoPlano(saida) && saida.estado === 'duvida') return { estado: 'duvida', acoes: [] };
  if (objetoPlano(saida) && saida.estado === 'proposta' && Array.isArray(saida.acoes)
      && saida.acoes.every((a) => objetoPlano(a) && texto(a.operacao_id) && (a.parametros === undefined || objetoPlano(a.parametros)))) {
    return { estado: 'proposta', acoes: saida.acoes };
  }
  return { estado: 'invalida', acoes: [] };
}

function avaliarCaso(caso, saida) {
  const obtido = normalizarSaida(saida);
  if (obtido.estado === 'invalida') return { id: caso.id, categoria: caso.categoria, resultado: 'invalida', omitidas: 0, indevidas: 0, duplicadas: 0, ordem_trocada: false };

  if (caso.esperado === 'duvida') {
    const acertou = obtido.estado === 'duvida' || obtido.acoes.length === 0;
    return {
      id: caso.id, categoria: caso.categoria, resultado: acertou ? 'correto' : 'falso_positivo',
      omitidas: 0, indevidas: acertou ? 0 : obtido.acoes.length, duplicadas: 0, ordem_trocada: false,
    };
  }

  const esperadas = caso.esperado.map(chaveAcao);
  const propostas = obtido.acoes.map(chaveAcao);
  const restantes = [...esperadas];
  let indevidas = 0;
  let duplicadas = 0;
  const jaCasadas = new Set();
  for (const chave of propostas) {
    const indice = restantes.indexOf(chave);
    if (indice >= 0) {
      restantes.splice(indice, 1);
      jaCasadas.add(chave);
    } else if (jaCasadas.has(chave)) {
      duplicadas += 1;
    } else {
      indevidas += 1;
    }
  }
  const omitidas = restantes.length;
  const ordemTrocada = omitidas === 0 && indevidas === 0 && duplicadas === 0 && propostas.join('\n') !== esperadas.join('\n');
  const correto = omitidas === 0 && indevidas === 0 && duplicadas === 0 && !ordemTrocada;
  let resultado = 'correto';
  if (!correto) resultado = obtido.estado === 'duvida' || propostas.length === 0 ? 'omissao_total' : 'divergente';
  return { id: caso.id, categoria: caso.categoria, resultado, omitidas, indevidas, duplicadas, ordem_trocada: ordemTrocada };
}

function percentil(valores, p) {
  if (valores.length === 0) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  return ordenados[Math.min(ordenados.length - 1, Math.ceil((p / 100) * ordenados.length) - 1)];
}

/**
 * @param {{casos: object[], interpretar: (caso: {id: string, texto: string}) => Promise<object>|object, agora?: () => number}} entrada
 *   `interpretar` recebe só `id` e `texto`, nunca o esperado.
 */
export async function avaliarInterpretacao({ casos, interpretar, agora = () => performance.now() }) {
  if (!Array.isArray(casos) || casos.length === 0 || typeof interpretar !== 'function') throw new TypeError('casos e interpretar devem ser informados');
  const ids = new Set();
  for (const caso of casos) {
    validarCaso(caso);
    if (ids.has(caso.id)) throw new RangeError(`id de caso repetido: ${caso.id}`);
    ids.add(caso.id);
  }

  const detalhes = [];
  const latencias = [];
  for (const caso of casos) {
    const inicio = agora();
    let saida;
    try {
      saida = await interpretar({ id: caso.id, texto: caso.texto });
    } catch {
      saida = undefined;
    }
    latencias.push(agora() - inicio);
    detalhes.push(avaliarCaso(caso, saida));
  }

  const contar = (filtro) => detalhes.filter(filtro).length;
  const porCategoria = {};
  for (const d of detalhes) {
    const c = porCategoria[d.categoria] ??= { total: 0, corretos: 0 };
    c.total += 1;
    if (d.resultado === 'correto') c.corretos += 1;
  }
  return {
    total: detalhes.length,
    corretos: contar((d) => d.resultado === 'correto'),
    invalidos: contar((d) => d.resultado === 'invalida'),
    falsos_positivos: contar((d) => d.resultado === 'falso_positivo'),
    omissoes_totais: contar((d) => d.resultado === 'omissao_total'),
    acoes_omitidas: detalhes.reduce((soma, d) => soma + d.omitidas, 0),
    acoes_indevidas: detalhes.reduce((soma, d) => soma + d.indevidas, 0),
    acoes_duplicadas: detalhes.reduce((soma, d) => soma + d.duplicadas, 0),
    ordem_trocada: contar((d) => d.ordem_trocada),
    latencia_ms: { p50: percentil(latencias, 50), p95: percentil(latencias, 95), max: Math.max(...latencias) },
    por_categoria: porCategoria,
    detalhes,
  };
}
