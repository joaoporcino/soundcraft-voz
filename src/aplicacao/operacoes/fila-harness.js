import { AJUSTES_CONTROLE, CONTROLES_MESA } from '../../dominio/mesa/controle-mesa.js';
import { AJUSTES_PROCESSAMENTO } from '../../dominio/mesa/processamento-canal.js';
import { executarFilaSimulada } from '../../harness/executar-fila-simulada.js';
import { projetarOperacoesHarness } from '../../harness/projetar-catalogo.js';
import { validarSemanticaLote } from '../../harness/validar-semantica-lote.js';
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

function respostaDaFila(operacao, resultado) {
  // Processamento ou controle já no valor pedido não interrompe as ações seguintes.
  const concluido = resultado?.estado === 'aplicado_simulado'
    || (resultado?.estado === 'sem_alteracao' && (AJUSTES_PROCESSAMENTO.includes(operacao) || AJUSTES_CONTROLE.includes(operacao)));
  if (concluido) return { estado: 'concluido', retorno: resultado };
  return { estado: Object.hasOwn(ESTADOS_DA_FILA, resultado?.estado) ? ESTADOS_DA_FILA[resultado.estado] : 'falha' };
}

/**
 * Compõe a fila do harness com os registros do catálogo comum que despacham pelo executor de operações.
 * Operador, porta de mesa e ACL vêm da composição de mesa; o lote só fornece operação e parâmetros.
 * Os processamentos de canal só são registrados quando a porta deles é entregue, e os controles de canal,
 * envio, efeito e grupo de mute quando ela também os lê.
 */
export function criarComposicaoFilaHarness({ operacoesMesa, revalidarContexto, processamentos, continuarNegados = false, limitesNivel, confirmar } = {}) {
  if (typeof revalidarContexto !== 'function') throw new TypeError('revalidarContexto deve ser função');
  const controles = typeof processamentos?.observarControles === 'function';
  const registros = criarCatalogoOperacoesMesa().filter(({ id, exposicao }) => exposicao.harness
    && (processamentos || !AJUSTES_PROCESSAMENTO.includes(id))
    && (controles || !AJUSTES_CONTROLE.includes(id)));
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
        processamentos,
        ...(limitesNivel && { limitesNivel: { ...limitesNivel, ...(confirmar && {
          confirmar: (parametros) => confirmar({ posicao: acao.posicao, operacao: registro.id, parametros }),
        }) } }),
        sinalAbortar: sinal,
      };
      const parametros = preparados.get(acao.posicao);
      const solicitacao = { ator: contexto.operador, operacao: registro.id, parametros: structuredClone(parametros) };
      if (await registro.autorizar(solicitacao, contexto) !== true) {
        execucoes.push({ posicao: acao.posicao, operacao_id: registro.id, resultado: { estado: 'negado' } });
        return { estado: 'negado' };
      }
      const resultado = await registro.executar(parametros, contexto);
      // Por voz o phantom só liga com o pedido dito: o desfazer nunca o religa.
      if (registro.id === CONTROLES_MESA.phantom_canal.operacao && resultado?.estado === 'aplicado_simulado') {
        operacoesMesa?.historico?.delete(operacoesMesa.operador);
      }
      execucoes.push({ posicao: acao.posicao, operacao_id: registro.id, resultado });
      return respostaDaFila(registro.id, resultado);
    }]));
    const fila = await executarFilaSimulada(preflight, {
      despachantes,
      signal,
      continuarNegados,
      autorizarAcao: async (acao) => (await revalidarContexto(acao))?.valido === true,
    });
    return { ...fila, execucoes };
  }

  return Object.freeze({ operacoes, executar });
}
