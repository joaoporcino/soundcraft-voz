import { enviarNivelAbsolutoCanalSoundcraft } from "../integracoes/adapters/soundcraft-ui-fader-canal.js";
import { enviarNivelAbsolutoEnvioSoundcraft } from "../integracoes/adapters/soundcraft-ui-fader-envio.js";
import { enviarMuteCanalSoundcraft, enviarMuteEnvioSoundcraft } from "../integracoes/adapters/soundcraft-ui-mute.js";
import { criarPortaOperacoesMesaSoundcraft } from "../integracoes/adapters/soundcraft-ui-operacoes-mesa.js";

// Mesa física exige autorização por execução: a montagem só abre a mesa simulada em loopback.
const LOOPBACK = /^127\.0\.0\.1:([1-9]\d{0,4})$/;
export const enderecoSimulado = (endereco) => Number(LOOPBACK.exec(endereco)?.[1]) <= 65535;
const ESCRITAS = Object.freeze({
  nivelCanal: enviarNivelAbsolutoCanalSoundcraft, nivelEnvio: enviarNivelAbsolutoEnvioSoundcraft,
  muteCanal: enviarMuteCanalSoundcraft, muteEnvio: enviarMuteEnvioSoundcraft,
});

/** Monta a porta das operações de nível e mute a partir da conexão cadastrada de cada mesa. */
export function criarComposicaoMesaOperacoes({ consultarConexao, prazoObservacaoMs, prazoConfirmacaoMs, conexoes }) {
  const portas = new Map();

  function portaDe(mesa) {
    let endereco;
    try { endereco = consultarConexao?.(mesa)?.endereco; } catch { return { motivo: "falha_consulta_conexao" }; }
    if (!endereco) return { motivo: "conexao_mesa_indisponivel" };
    if (!enderecoSimulado(endereco)) return { motivo: "mesa_fora_da_simulacao" };
    if (!portas.has(endereco)) {
      portas.set(endereco, criarPortaOperacoesMesaSoundcraft({
        endereco, escritas: ESCRITAS, prazoObservacaoMs, prazoConfirmacaoMs, conexoes,
      }));
    }
    return { porta: portas.get(endereco) };
  }

  return Object.freeze({
    async observar(alvo) {
      const { porta, motivo } = portaDe(alvo?.mesa);
      return porta ? porta.observar(alvo) : { suportado: false, motivo, topologia: { estado: "indisponivel" } };
    },
    // Sem porta nada é emitido; `conflito` é o desfecho sem escrita que o executor conhece.
    async aplicarNivel(pedido) {
      const { porta } = portaDe(pedido?.alvo?.mesa);
      return porta ? porta.aplicarNivel(pedido) : "conflito";
    },
    async aplicarMute(pedido) {
      const { porta } = portaDe(pedido?.alvo?.mesa);
      return porta ? porta.aplicarMute(pedido) : "conflito";
    },
    async encerrar() {
      await Promise.allSettled([...portas.values()].map((porta) => porta.encerrar()));
      portas.clear();
    },
  });
}
