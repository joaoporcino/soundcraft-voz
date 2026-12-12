import assert from "node:assert/strict";
import test from "node:test";
import { diagnosticarT2 } from "../../scripts/diagnostico-t2.js";

const opcoes = {
  python: "falso", pythonCaptura: "falso", modelo: "fake", dispositivo: "USB fictício",
  api: "ASIO", canal: 29, taxa: 16000, duracao: 250, entradaMesa: 19, consentimento: true,
};
function pcmValido() {
  const wav = Buffer.alloc(8044);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(8036, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24);
  wav.writeUInt32LE(32000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(8000, 40);
  wav.writeInt16LE(-123, 44);
  return wav;
}
function captura() {
  return {
    resultado: "ok", dispositivo: { indice: 2, nome: "USB fictício", api: "ASIO" },
    canal: 29, taxa_hz: 16000, quadros: 4000, captura_ms: 251, wav_base64: pcmValido().toString("base64"),
  };
}

test("T2 encaminha a via selecionada pela porta e publica origem e tempos sem conteúdo", async () => {
  const ordem = [];
  const r = await diagnosticarT2(opcoes, {
    criarSessao: () => ({
      async iniciar() { ordem.push("carga"); return { estado: "pronto" }; },
      async motor({ audio }) {
        ordem.push("motor");
        assert.deepEqual(audio, pcmValido());
        return { estado: "transcrito", texto: "conteúdo privado fictício" };
      },
      async encerrar() { ordem.push("saída"); },
    }),
    async capturarAudio(pedido) {
      ordem.push("captura");
      assert.equal(pedido.canal, 29);
      return captura();
    },
  });
  assert.deepEqual(ordem, ["carga", "captura", "motor", "saída"]);
  assert.equal(r.estado, "transcrito");
  assert.deepEqual(r.origem_observada, { indice: 2, nome: "USB fictício", api: "ASIO", via_usb: 29 });
  assert.equal(r.alvo_informado.entrada_mesa, 19);
  assert.equal(r.etapas_ms.captura, 251);
  assert.ok(r.etapas_ms.transcricao >= 0);
  assert.doesNotMatch(JSON.stringify(r), /conteúdo|wav_base64|texto/);
});

test("T2 bloqueia captura sem consentimento e bloqueia transcrição após perda, via trocada ou formato inválido", async () => {
  const recusa = await diagnosticarT2({ ...opcoes, consentimento: false }, {
    criarSessao() { assert.fail("sessão antes de consentimento"); },
  });
  assert.equal(recusa.estado, "recusado");
  const exemplos = [
    [{ estado: "falha", motivo: "descontinuidade_de_captura" }, "descontinuidade_de_captura"],
    [{ ...captura(), canal: 30 }, "formato_ou_origem_de_captura_invalida"],
    [{ ...captura(), wav_base64: Buffer.alloc(8044).toString("base64") }, "formato_ou_origem_de_captura_invalida"],
  ];
  for (const [dados, motivo] of exemplos) {
    let fechou = false;
    const resultado = await diagnosticarT2(opcoes, {
      criarSessao: () => ({
        async iniciar() { return { estado: "pronto" }; },
        async motor() { assert.fail("transcrição de captura inválida"); },
        async encerrar() { fechou = true; },
      }),
      async capturarAudio() { return dados; },
    });
    assert.equal(resultado.motivo, motivo);
    assert.equal(fechou, true);
  }
});
