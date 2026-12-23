import { executarFilaSimulada } from '../harness/executar-fila-simulada.js';
import { projetarOperacoesHarness } from '../harness/projetar-catalogo.js';
import { validarSemanticaLote } from '../harness/validar-semantica-lote.js';
import { criarCatalogoOperacoesMesa } from './catalogo-operacoes-mesa.js';

const ESTADOS_DA_FILA = Object.freeze({
  negado: 'negado',
  escopo_negado: 'negado',
  indisponivel: 'indisponivel',
  mesa_indisponivel: 'indisponivel',
  resultado_desconhecido: 'resultado_desconhecido',
  cancelado: 'cancelado',
});

/**
 * Reduz as referências já resolvidas pelo preflight aos IDs do executor e confere a regra da operação.
 * Retorna `null` quando a referência é de outra mesa ou a regra não é atendida.
 */
function parametrosDoExecutor(registro, parametros) {
  const reduzidos = structuredClone(parametros);
  for (const nome of Object.keys(registro.exposicao.harness.referencias ?? {})) {
    if (reduzidos[nome]?.escopo !== reduzidos.mesa) return null;
    reduzidos[nome] = reduzidos[nome].id;
  }
  return registro.regra && registro.regra(reduzidos) !== true ? null : reduzidos;
}

function respostaDaFila(resultado) {
  if (resultado?.estado === 'aplicado_simulado') return { estado: 'concluido', retorno: resultado };
  return { estado: Object.hasOwn(ESTADOS_DA_FILA, resultado?.estado) ? ESTADOS_DA_FILA[resultado.estado] : 'falha' };
}

/**
 * Compõe a fila do harness com os registros do catálogo comum que despacham pelo executor de operações.
 * Operador, porta de mesa e ACL vêm da composição de mesa; o lote só fornece operação e parâmetros.
 */
export function criarComposicaoFilaHarness({ operacoesMesa, revalidarContexto } = {}) {
  if (typeof revalidarContexto !== 'function') throw new TypeError('revalidarContexto deve ser função');
  const registros = criarCatalogoOperacoesMesa().filter(({ exposicao }) => exposicao.harness);
  const operacoes = projetarOperacoesHarness(registros);

  async function executar({ preflight, signal } = {}) {
    const execucoes = [];
    if (validarSemanticaLote({ preflight, catalogo: { operacoes } }).estado !== 'valido_no_recorte') {
      return { estado: 'invalido', resultados: [], erro: 'lote_nao_validado', execucoes };
    }
    // Todas as ações são conferidas antes do primeiro despacho.
    const preparados = new Map();
    for (const acao of preflight.plano.acoes) {
      const registro = registros.find(({ id }) => id === acao.operacao_id);
      const parametros = parametrosDoExecutor(registro, acao.parametros);
      if (!parametros) return { estado: 'invalido', resultados: [], erro: 'lote_nao_validado', execucoes };
      preparados.set(acao.posicao, parametros);
    }
    const despachantes = Object.fromEntries(registros.map((registro) => [registro.id, async (acao, sinal) => {
      const contexto = {
        operador: operacoesMesa?.operador,
        mesaOperacoes: operacoesMesa?.mesa,
        fabricaAcesso: operacoesMesa?.fabricaAcesso,
        historicoAjustes: operacoesMesa?.historico,
        sinalAbortar: sinal,
      };
      const parametros = preparados.get(acao.posicao);
      const solicitacao = { ator: contexto.operador, operacao: registro.id, parametros: structuredClone(parametros) };
      if (await registro.autorizar(solicitacao, contexto) !== true) return { estado: 'negado' };
      const resultado = await registro.executar(parametros, contexto);
      execucoes.push({ posicao: acao.posicao, operacao_id: registro.id, resultado });
      return respostaDaFila(resultado);
    }]));
    const fila = await executarFilaSimulada(preflight, {
      despachantes,
      signal,
      autorizarAcao: async (acao) => (await revalidarContexto(acao))?.valido === true,
    });
    return { ...fila, execucoes };
  }

  return Object.freeze({ operacoes, executar });
}
