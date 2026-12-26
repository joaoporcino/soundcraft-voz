import { criarPortaInterpretacao, copiarJson, dadosProprios, gravarUso, lerMedicao, registroDeUso, texto } from './porta-interpretacao.js';

const CAMPOS_RODADA = ['selecao', 'consentimentoId', 'pedidoId', 'contexto', 'plano', 'operacao', 'signal'];
const FUNCOES_PROVEDOR = ['montar', 'consultar', 'validar', 'traduzir'];

/**
 * Porta de uma rodada do laço sobre a projeção pela ACL. O provedor recebe só a projeção, o catálogo
 * reduzido e o plano em IDs opacos; o mapa local não entra aqui. Uma chamada por rodada, sem nova tentativa.
 */
export function criarPortaInterpretacaoAcl({
  provedores, autorizarEnvio, revalidarContexto, registrarUso, limiteBytes, prazoMs, agora = Date.now,
} = {}) {
  if (!provedores || typeof provedores !== 'object' || Array.isArray(provedores)
      || [autorizarEnvio, revalidarContexto, registrarUso, agora].some(f => typeof f !== 'function')
      || !Number.isSafeInteger(limiteBytes) || limiteBytes < 1
      || !Number.isSafeInteger(prazoMs) || prazoMs < 1 || prazoMs > 2147483647) {
    throw new TypeError('configuração da porta inválida');
  }
  const registro = new Map();
  for (const nome of Reflect.ownKeys(provedores)) {
    const provedor = dadosProprios(provedores, nome);
    if (!texto(nome) || !provedor || FUNCOES_PROVEDOR.some(f => typeof provedor[f] !== 'function')) {
      throw new TypeError('provedor inválido');
    }
    registro.set(nome, provedor);
  }

  return Object.freeze({
    async interpretar(entrada) {
      let selecao, consentimentoId, pedidoId, rodada, revisoes, signal;
      try {
        if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)
            || Reflect.ownKeys(entrada).some(k => !CAMPOS_RODADA.includes(k))) return { estado: 'entrada_invalida' };
        selecao = copiarJson(dadosProprios(entrada, 'selecao'));
        consentimentoId = dadosProprios(entrada, 'consentimentoId');
        pedidoId = dadosProprios(entrada, 'pedidoId');
        const contexto = dadosProprios(entrada, 'contexto');
        revisoes = copiarJson(dadosProprios(contexto, 'revisoes'));
        rodada = copiarJson({
          projecao: dadosProprios(contexto, 'projecao'), catalogo: dadosProprios(contexto, 'catalogo'),
          plano: dadosProprios(entrada, 'plano'),
          ...(Object.hasOwn(entrada, 'operacao') && entrada.operacao !== undefined
            ? { operacao: dadosProprios(entrada, 'operacao') } : {}),
        });
        signal = Object.hasOwn(entrada, 'signal') ? dadosProprios(entrada, 'signal') : undefined;
        if (!selecao || Array.isArray(selecao) || Object.keys(selecao).sort().join(',') !== 'id,revisao'
            || !texto(selecao.id) || !texto(selecao.revisao) || !texto(consentimentoId) || !texto(pedidoId)
            || !Array.isArray(rodada.catalogo) || !Array.isArray(rodada.plano)
            || (rodada.operacao !== undefined && !rodada.catalogo.some(({ id }) => id === rodada.operacao))
            || (signal !== undefined && !(signal instanceof AbortSignal))) return { estado: 'entrada_invalida' };
      } catch { return { estado: 'entrada_invalida' }; }
      const provedor = registro.get(selecao.id);
      if (!provedor) return { estado: 'provedor_indisponivel' };
      if (signal?.aborted) return { estado: 'cancelado' };

      let envio;
      try {
        const montado = provedor.montar(copiarJson(rodada));
        if (montado.erro) return { estado: montado.erro, ...(montado.motivo && { motivo: montado.motivo }) };
        envio = copiarJson(montado);
      } catch { return { estado: 'falha' }; }

      let recusa, chamada;
      const porta = criarPortaInterpretacao({
        provedores: {
          async [selecao.id](projecao, opcoes) {
            chamada = { inicio: agora(), bytes: Buffer.byteLength(JSON.stringify(projecao), 'utf8'), medicao: lerMedicao() };
            const saida = await provedor.consultar(projecao, opcoes);
            chamada.medicao = lerMedicao(saida);
            return dadosProprios(saida, 'resposta');
          },
        },
        async verificarVigencia() {
          try {
            if (await revalidarContexto({ ...revisoes }) !== true) recusa = 'contexto_obsoleto';
            else if (await autorizarEnvio({ pedidoId, consentimentoId, revisoes: { ...revisoes } }) !== true) recusa = 'negado';
            else return true;
          } catch { recusa = 'indisponivel'; }
          return false;
        },
        validarResultado: (projecao, resposta) => provedor.validar(projecao, resposta),
        limiteBytes, prazoMs,
      });
      const retorno = await porta.interpretar({ selecao, consentimentoId, projecao: envio, signal });
      let final = retorno.estado === 'recusado' ? { estado: recusa ?? 'indisponivel' } : retorno;
      if (final.estado === 'interpretado') {
        try { final = { estado: 'interpretado', resultado: copiarJson(provedor.traduzir(rodada, final.resposta)) }; }
        catch { final = { estado: 'falha' }; }
      }
      if (!chamada) return final;

      const uso = registroDeUso({ pedidoId, retratoId: null, selecao, chamada, final, agora });
      if (!await gravarUso(registrarUso, uso, prazoMs)) return { estado: 'falha_registro', uso };
      return { ...final, uso };
    },
  });
}

/**
 * Liga a porta ao laço de escolha e argumentos. A mesa é preenchida localmente e retirada do plano
 * enviado. O preflight, a tradução dos IDs opacos pelo mapa e o executor seguem com o chamador.
 */
export function criarEtapasInterpretacao(porta, { selecao, consentimentoId, pedidoId, contexto, signal } = {}) {
  const { projecao, catalogo, mapa } = contexto;
  const comMesa = new Set(catalogo.filter(({ parametros }) => parametros.some(({ nome }) => nome === 'mesa'))
    .map(({ id }) => id));
  const consultar = async (acoes, operacao) => {
    const retorno = await porta.interpretar({
      selecao, consentimentoId, pedidoId, contexto, operacao, ...(signal ? { signal } : {}),
      plano: acoes.map(({ posicao, operacao_id, parametros: { mesa: _local, ...parametros } }) =>
        ({ posicao, operacao_id, parametros })),
    });
    if (retorno.estado === 'interpretado') return retorno.resultado;
    return { estado: retorno.estado, ...(retorno.motivo && { motivo: retorno.motivo }) };
  };
  return {
    dados: {
      catalogo: { operacoes: catalogo },
      // Cadastro traz as opções locais prontas; a mesa usa destinos e canais da projeção.
      opcoes: contexto.opcoes ?? new Map([...projecao.destinos, ...projecao.canais].map((item) => [item.id, item])),
      ...(projecao.trechos ? { trechos: projecao.trechos } : {}),
    },
    etapas: {
      escolher: (acoes) => consultar(acoes),
      async resolver(acoes, operacao) {
        const resultado = await consultar(acoes, operacao);
        if (resultado.estado !== 'argumentos' || !comMesa.has(operacao)) return resultado;
        return { estado: 'argumentos', parametros: { mesa: mapa.mesa, ...resultado.parametros } };
      },
    },
  };
}
