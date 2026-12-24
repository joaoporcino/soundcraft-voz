/**
 * Roteiro do piloto de retorno simulado: cada frase, áudio ou captura passa por transcrição, escolha do
 * comando e sessão de retorno, e termina registrada. Sessão, transcritor e intérprete chegam por porta.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/piloto-retorno-simulado.md.
 */
import { iniciarCiclosDoPedido, registrarDesfechoPiloto } from "./registrar-desfecho-piloto.js";
import { registrarPedidoSimulado } from "./registrar-pedido-simulado.js";

export function criarRoteiroRetornoSimulado({ config, autorizarAjuste, registrar, gravarHistorico }, {
  criarSessao, criarTranscritor, interpretar, novoPedidoId, fonteCaptura,
}) {
  if (typeof interpretar !== "function" || typeof autorizarAjuste !== "function" || (typeof registrar !== "function" && typeof gravarHistorico !== "function")) {
    throw new TypeError("simulacao_exige_provedor_autorizador_e_registro");
  }
  const configuracao = structuredClone(config);
  const sessao = criarSessao(configuracao);
  if (!sessao) return null;
  const transcritor = criarTranscritor();

  async function executarFrase({ pessoa, texto, autorizarJev, prazoMs, sinal }, anotar, pedidoId) {
    const escolha = await interpretar({ config: configuracao, pessoa, texto, autorizarJev, prazoMs, sinal });
    anotar("interpretacao", escolha);
    const comando = escolha.comando;
    if (!comando) return { resultado: escolha };
    const resultado = await sessao.executarVozSimulada(comando, sinal, pedidoId);
    anotar("execucao", resultado);
    return { comando, resultado };
  }

  async function executarComRegistro(pessoa, executar, evento) {
    const { data, inicio, ciclos, anotar, pedidoId } = iniciarCiclosDoPedido(novoPedidoId());
    const { comando, resultado } = await executar(anotar, pedidoId);
    const pessoaRegistrada = configuracao.pessoas.some(({ id }) => id === pessoa) ? pessoa : undefined;
    const persistido = await registrarDesfechoPiloto({
      data, comando, resultado, ciclos, pedidoId, origem: "simulacao", pessoa: pessoaRegistrada, evento,
    }, gravarHistorico);
    if (!registrar) return persistido;
    return registrarPedidoSimulado({
      data, duracaoMs: performance.now() - inicio, comando, resultado: persistido, pessoa: pessoaRegistrada,
    }, registrar);
  }

  function processarAudio({ audio, solicitacao, consentimento, ...pedido }, evento) {
    return executarComRegistro(pedido.pessoa, async (anotar, pedidoId) => {
      if (!transcritor) {
        const resultado = { estado: "motor_indisponivel" };
        anotar("transcricao", resultado);
        return { resultado };
      }
      const resposta = await transcritor.transcrever({ audio, solicitacao, consentimento, signal: pedido.sinal });
      const { estado, motivo, texto } = resposta;
      anotar("transcricao", resposta);
      if (estado !== "transcrito") return { resultado: motivo ? { estado, motivo } : { estado } };
      return executarFrase({ ...pedido, texto }, anotar, pedidoId);
    }, evento);
  }

  return Object.freeze({
    processarFrase: (pedido) => executarComRegistro(pedido.pessoa, (anotar, pedidoId) => executarFrase(pedido, anotar, pedidoId)),
    processarAudio: (pedido) => processarAudio(pedido),
    ...(fonteCaptura && { processarCaptura({ trecho, consentimento, autorizarJev, prazoMs, sinal } = {}) {
      const origem = fonteCaptura.consumir(trecho);
      if (origem.estado !== "capturado") return executarComRegistro(undefined, async () => ({ resultado: origem }));
      const sinalVigente = sinal ? AbortSignal.any([origem.sinal, sinal]) : origem.sinal;
      return processarAudio({
        pessoa: origem.pessoa, audio: origem.audio, solicitacao: origem.solicitacao,
        consentimento, autorizarJev, prazoMs, sinal: sinalVigente,
      }, origem.evento);
    } }),
    restaurar(pessoa, sinal) {
      return executarComRegistro(undefined, async (anotar, pedidoId) => {
        const comando = { acao: "restaurar", pessoa };
        const resultado = await sessao.executar(comando, sinal, pedidoId);
        anotar("execucao", resultado);
        return { comando, resultado };
      });
    },
    consultar: (pedido, sinal) => sessao.executar({ ...pedido, acao: "consultar" }, sinal),
  });
}
