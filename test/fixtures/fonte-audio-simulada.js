/** Backend de captura em memória: emite PCM int16 intercalado e registra cada abertura e fechamento. */
export function criarFonteAudioSimulada({
  entradas = [{ identificador: "usb-ficticia", nome: "Interface fictícia", api: "simulada", canais: 32, taxas: [48000] }],
} = {}) {
  const aberturas = [];
  const fonte = {
    entradas,
    aberturas,
    listagens: 0,
    negociar: (formato) => formato,
    abrirFalha: undefined,
    fecharFalha: false,
    aguardarAbertura: undefined,
    backend: {
      async listar() {
        fonte.listagens += 1;
        return fonte.entradas;
      },
      async abrir(pedido, eventos) {
        if (fonte.abrirFalha) throw Object.assign(new Error("diagnóstico bruto"), { motivo: fonte.abrirFalha });
        const abertura = { pedido, eventos, iniciado: 0, fechado: 0, sequencia: 0 };
        aberturas.push(abertura);
        await fonte.aguardarAbertura;
        return {
          formato: fonte.negociar({ ...pedido.formato, canais: pedido.canais.length }),
          iniciar() { abertura.iniciado += 1; },
          fechar() {
            abertura.fechado += 1;
            if (fonte.fecharFalha) throw new Error("fechamento recusado");
          },
        };
      },
    },
    /** Cada item de `vias` é a lista de amostras de uma via, na ordem pedida. */
    emitir(vias, { abertura = aberturas.at(-1), sequencia, perda = false } = {}) {
      const dados = Buffer.alloc(vias.length * vias[0].length * 2);
      vias.forEach((amostras, via) => amostras.forEach((amostra, quadro) => {
        dados.writeInt16LE(amostra, (quadro * vias.length + via) * 2);
      }));
      abertura.sequencia = sequencia ?? abertura.sequencia + 1;
      abertura.eventos.aoQuadros({ sequencia: abertura.sequencia, perda, dados });
      return dados;
    },
  };
  return fonte;
}
