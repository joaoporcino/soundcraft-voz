import { criarPortaProcessamentoCanalSoundcraft } from "../integracoes/adapters/soundcraft-ui-processamento-escrita.js";

// Mesa física exige autorização por execução: a montagem só abre a mesa simulada em loopback.
const LOOPBACK = /^127\.0\.0\.1:([1-9]\d{0,4})$/;

/** Monta a porta dos processamentos e controles a partir da conexão cadastrada de cada mesa. */
export function criarComposicaoProcessamentos({ consultarConexao, prazoObservacaoMs, prazoConfirmacaoMs, conexoes }) {
  const portas = new Map();

  function portaDe(mesa) {
    let endereco;
    try { endereco = consultarConexao?.(mesa)?.endereco; } catch { return { motivo: "falha_consulta_conexao" }; }
    if (!endereco) return { motivo: "conexao_mesa_indisponivel" };
    if (!(Number(LOOPBACK.exec(endereco)?.[1]) <= 65535)) return { motivo: "mesa_fora_da_simulacao" };
    if (!portas.has(endereco)) {
      portas.set(endereco, criarPortaProcessamentoCanalSoundcraft({
        endereco, prazoObservacaoMs, prazoConfirmacaoMs, conexoes,
      }));
    }
    return { porta: portas.get(endereco) };
  }

  return Object.freeze({
    async observar(alvo) {
      const { porta, motivo } = portaDe(alvo?.mesa);
      return porta ? porta.observar(alvo) : { estado: "indisponivel", motivo };
    },
    async aplicar(pedido) {
      const { porta, motivo } = portaDe(pedido?.alvo?.mesa);
      return porta ? porta.aplicar(pedido) : { estado: "recusado", motivo };
    },
    async observarControles(pedido) {
      const { porta, motivo } = portaDe(pedido?.itens?.[0]?.alvo?.mesa);
      return porta ? porta.observarControles(pedido) : { estado: "indisponivel", motivo };
    },
    async aplicarControle(pedido) {
      const { porta, motivo } = portaDe(pedido?.item?.alvo?.mesa);
      return porta ? porta.aplicarControle(pedido) : { estado: "recusado", motivo };
    },
    async encerrar() {
      await Promise.allSettled([...portas.values()].map((porta) => porta.encerrar()));
      portas.clear();
    },
  });
}
