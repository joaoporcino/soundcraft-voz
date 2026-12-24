/**
 * Ciclo de vida do piloto de voz: a transcrição carrega antes de a mesa conectar, nada é atendido fora da
 * sessão iniciada e o encerramento, único, encerra as duas. Transcrição, mesa e roteiro chegam por porta.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/sessao-piloto-voz.md.
 */
export function criarSessaoPilotoVoz({ transcricao, mesa, roteiro }) {
  let iniciarPromise;
  let encerrarPromise;
  let iniciado = false;
  let encerrado = false;
  const estadoNaoDisponivel = () => ({ estado: encerrado ? "sessao_encerrada" : "sessao_nao_iniciada" });
  return Object.freeze({
    iniciar() {
      if (encerrado) return Promise.resolve({ estado: "falha", motivo: "sessao_encerrada" });
      iniciarPromise ??= (async () => {
        const carga = await transcricao.iniciar();
        if (carga?.estado !== "pronto") return carga;
        if (encerrado) return { estado: "falha", motivo: "sessao_encerrada" };
        if (!mesa.iniciar()) return { estado: "falha", motivo: "conexao_indisponivel" };
        iniciado = true;
        return carga;
      })();
      return iniciarPromise;
    },
    aguardarObservacao(pedido) {
      return !iniciado || encerrado
        ? Promise.resolve(estadoNaoDisponivel()) : mesa.aguardarObservacao(pedido);
    },
    processarAudio(pedido) {
      return iniciado && !encerrado ? roteiro.processarAudio(pedido) : Promise.resolve(estadoNaoDisponivel());
    },
    processarCaptura(pedido) {
      if (!iniciado || encerrado) return Promise.resolve(estadoNaoDisponivel());
      return roteiro.processarCaptura?.(pedido)
        ?? Promise.resolve({ estado: "recusado", motivo: "captura_indisponivel" });
    },
    restaurar(pessoa, sinal) {
      return iniciado && !encerrado ? roteiro.restaurar(pessoa, sinal) : Promise.resolve(estadoNaoDisponivel());
    },
    consultar(pedido, sinal) {
      return iniciado && !encerrado ? roteiro.consultar(pedido, sinal) : Promise.resolve(estadoNaoDisponivel());
    },
    encerrar() {
      if (encerrarPromise) return encerrarPromise;
      encerrado = true;
      encerrarPromise = (async () => {
        const [resultadoTranscricao, resultadoMesa] = await Promise.allSettled([
          Promise.resolve().then(() => transcricao.encerrar()),
          Promise.resolve().then(() => mesa.encerrar()),
        ]);
        return {
          transcricao: resultadoTranscricao.status === "fulfilled" ? resultadoTranscricao.value : "incerto",
          mesa: !iniciado ? "nao_iniciada" : resultadoMesa.status === "fulfilled" ? resultadoMesa.value : "incerto",
        };
      })();
      return encerrarPromise;
    },
  });
}
