import {
  COMPRESSOR_ATTACK_SCALE,
  COMPRESSOR_RELEASE_SCALE,
  GATE_ATTACK_SCALE,
  GATE_HOLD_SCALE,
  GATE_RELEASE_SCALE,
  GEQ_BAND_COUNT,
  deesserFrequencyToValue,
  eqGainDBToFaderValue,
  frequencyToFaderValue,
  gateDepthDBToValue,
  geqGainDBToValue,
  outputGainDBToValue,
  qToFaderValue,
  ratioToValue,
  thresholdDBToValue,
} from "soundcraft-ui-fork";

// Somente o que o contrato documenta. Os conversores do fork limitam ao extremo;
// a faixa é conferida antes para recusar em vez de ajustar o pedido.
// As escalas são as da interface web oficial, sem verificação na mesa física.
const CANAIS = ["i", "l", "p", "f", "s"];
const INCLINACOES = [12, 24, 36];

const faixa = (variantes, minimo, maximo, converter) => ({
  variantes,
  valido: Number.isFinite,
  aceita: valor => valor >= minimo && valor <= maximo,
  converter,
});
const inclinacao = variantes => ({
  variantes,
  valido: Number.isFinite,
  aceita: valor => INCLINACOES.includes(valor),
  converter: valor => INCLINACOES.indexOf(valor),
});
const chave = variantes => ({
  variantes,
  valido: valor => typeof valor === "boolean",
  aceita: () => true,
  converter: Number,
});
const tempo = (variantes, escala) => faixa(variantes, escala.min, escala.max, escala.toValue);

const GATE = [...CANAIS, "a"];
const COMPRESSOR = [...CANAIS, "a", "m"];

const CAMPOS = new Map([
  ...[1, 2, 3, 4].flatMap(banda => [
    [`eq.b${banda}.freq`, faixa(CANAIS, 20, 22050, frequencyToFaderValue)],
    [`eq.b${banda}.q`, faixa(CANAIS, 0.05, 15, qToFaderValue)],
    [`eq.b${banda}.gain`, faixa(CANAIS, -20, 20, eqGainDBToFaderValue)],
  ]),
  ["eq.hpf.freq", faixa(CANAIS, 20, 1000, frequencyToFaderValue)],
  ["eq.hpf.slope", inclinacao(CANAIS)],
  ["eq.lpf.freq", faixa(["i"], 1000, 22050, frequencyToFaderValue)],
  ["eq.lpf.slope", inclinacao(["i"])],
  ["eq.bypass", chave([...CANAIS, "a", "m"])],
  ...Array.from({ length: GEQ_BAND_COUNT }, (_, indice) =>
    [`eq.peak.${indice}`, faixa(["a", "m"], -15, 15, geqGainDBToValue)]),

  ["gate.bypass", chave(GATE)],
  ["gate.thresh", faixa(GATE, -90, 6, thresholdDBToValue)],
  ["gate.attack", tempo(GATE, GATE_ATTACK_SCALE)],
  ["gate.hold", tempo(GATE, GATE_HOLD_SCALE)],
  ["gate.release", tempo(GATE, GATE_RELEASE_SCALE)],
  ["gate.depth", faixa(GATE, -60, 0, gateDepthDBToValue)],

  ["dyn.bypass", chave(COMPRESSOR)],
  ["dyn.softknee", chave(COMPRESSOR)],
  ["dyn.autogain", chave(["p"])],
  ["dyn.threshold", faixa(COMPRESSOR, -90, 6, thresholdDBToValue)],
  ["dyn.ratio", faixa(COMPRESSOR, 1, 50, ratioToValue)],
  ["dyn.attack", tempo(COMPRESSOR, COMPRESSOR_ATTACK_SCALE)],
  ["dyn.release", tempo(COMPRESSOR, COMPRESSOR_RELEASE_SCALE)],
  ["dyn.outgain", faixa(COMPRESSOR, -24, 48, outputGainDBToValue)],

  ["deesser.enabled", chave(["i"])],
  ["deesser.freq", faixa(["i"], 2000, 15000, deesserFrequencyToValue)],
  ["deesser.threshold", faixa(["i"], -90, 6, thresholdDBToValue)],
  ["deesser.ratio", faixa(["i"], 1, 50, ratioToValue)],

  ["digitech.enabled", chave(["i"])],
  ...["bass", "mid", "treble"].map(tom =>
    [`digitech.${tom}`, faixa(["i"], -100, 100, percentual => (percentual + 100) / 200)]),

  ["invert", chave(["i", "l", "a", "m"])],
]);

export function converterParametroProcessamento({ variante, campo, valor } = {}) {
  const regra = CAMPOS.get(campo);
  if (!regra || !regra.variantes.includes(variante)) {
    return { ok: false, motivo: "campo_sem_conversao" };
  }
  if (!regra.valido(valor)) return { ok: false, motivo: "valor_invalido" };
  if (!regra.aceita(valor)) return { ok: false, motivo: "fora_da_faixa" };
  return { ok: true, valorNormalizado: regra.converter(valor) };
}
