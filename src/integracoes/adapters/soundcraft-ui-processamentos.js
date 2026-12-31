import {
  COMPRESSOR_ATTACK_SCALE,
  COMPRESSOR_RELEASE_SCALE,
  GATE_ATTACK_SCALE,
  GATE_HOLD_SCALE,
  GATE_RELEASE_SCALE,
  GEQ_BAND_COUNT,
  deesserFrequencyToValue,
  eqGainDBToFaderValue,
  faderValueToEqGainDB,
  faderValueToFrequency,
  faderValueToQ,
  valueToDeesserFrequency,
  valueToGateDepthDB,
  valueToGateThresholdDB,
  valueToOutputGainDB,
  valueToRatio,
  valueToThresholdDB,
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

// Unidade e passo são a resolução que o sistema aceita e devolve, não uma quantização medida na mesa.
const HZ = { unidade: "Hz", passo: 1 };
const Q = { unidade: "Q", passo: 0.01 };
const DB = { unidade: "dB", passo: 0.1 };
const MS = { unidade: "ms", passo: 0.1 };
const RAZAO = { unidade: ":1", passo: 0.01 };

const faixa = (variantes, minimo, maximo, converter, grandeza, ler) => ({
  variantes,
  valido: Number.isFinite,
  aceita: valor => valor >= minimo && valor <= maximo,
  converter,
  limite: grandeza && { tipo: "numero", ...grandeza, minimo, maximo },
  ler,
});
const inclinacao = variantes => ({
  variantes,
  valido: Number.isFinite,
  aceita: valor => INCLINACOES.includes(valor),
  converter: valor => INCLINACOES.indexOf(valor),
  limite: { tipo: "numero", unidade: "dB/oitava", valores: INCLINACOES },
  ler: normalizado => INCLINACOES[normalizado],
});
const chave = variantes => ({
  variantes,
  valido: valor => typeof valor === "boolean",
  aceita: () => true,
  converter: Number,
  limite: { tipo: "booleano" },
  ler: normalizado => normalizado === 0 ? false : normalizado === 1 ? true : undefined,
});
const tempo = (variantes, escala) =>
  faixa(variantes, escala.min, escala.max, escala.toValue, MS, normalizado => escala.fromValue(normalizado));
const limiar = variantes => faixa(variantes, -90, 6, thresholdDBToValue, DB, valueToThresholdDB);
const razao = variantes => faixa(variantes, 1, 50, ratioToValue, RAZAO, valueToRatio);

const GATE = [...CANAIS, "a"];
const COMPRESSOR = [...CANAIS, "a", "m"];

const CAMPOS = new Map([
  ...[1, 2, 3, 4].flatMap(banda => [
    [`eq.b${banda}.freq`, faixa(CANAIS, 20, 22050, frequencyToFaderValue, HZ, faderValueToFrequency)],
    [`eq.b${banda}.q`, faixa(CANAIS, 0.05, 15, qToFaderValue, Q, faderValueToQ)],
    [`eq.b${banda}.gain`, faixa(CANAIS, -20, 20, eqGainDBToFaderValue, DB, faderValueToEqGainDB)],
  ]),
  ["eq.hpf.freq", faixa(CANAIS, 20, 1000, frequencyToFaderValue, HZ, faderValueToFrequency)],
  ["eq.hpf.slope", inclinacao(CANAIS)],
  ["eq.lpf.freq", faixa(["i"], 1000, 22050, frequencyToFaderValue, HZ, faderValueToFrequency)],
  ["eq.lpf.slope", inclinacao(["i"])],
  ["eq.bypass", chave([...CANAIS, "a", "m"])],
  ...Array.from({ length: GEQ_BAND_COUNT }, (_, indice) =>
    [`eq.peak.${indice}`, faixa(["a", "m"], -15, 15, geqGainDBToValue)]),

  ["gate.bypass", chave(GATE)],
  ["gate.thresh", faixa(GATE, -90, 6, thresholdDBToValue, DB, valueToGateThresholdDB)],
  ["gate.attack", tempo(GATE, GATE_ATTACK_SCALE)],
  ["gate.hold", tempo(GATE, GATE_HOLD_SCALE)],
  ["gate.release", tempo(GATE, GATE_RELEASE_SCALE)],
  ["gate.depth", faixa(GATE, -60, 0, gateDepthDBToValue, DB, valueToGateDepthDB)],

  ["dyn.bypass", chave(COMPRESSOR)],
  ["dyn.softknee", chave(COMPRESSOR)],
  ["dyn.autogain", chave(["p"])],
  ["dyn.threshold", limiar(COMPRESSOR)],
  ["dyn.ratio", razao(COMPRESSOR)],
  ["dyn.attack", tempo(COMPRESSOR, COMPRESSOR_ATTACK_SCALE)],
  ["dyn.release", tempo(COMPRESSOR, COMPRESSOR_RELEASE_SCALE)],
  ["dyn.outgain", faixa(COMPRESSOR, -24, 48, outputGainDBToValue, DB, valueToOutputGainDB)],

  ["deesser.enabled", chave(["i"])],
  ["deesser.freq", faixa(["i"], 2000, 15000, deesserFrequencyToValue, HZ, valueToDeesserFrequency)],
  ["deesser.threshold", limiar(["i"])],
  ["deesser.ratio", razao(["i"])],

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

function arredondar(valor, passo) {
  const casas = String(passo).split(".")[1]?.length ?? 0;
  return Number((Math.round(valor / passo) * passo).toFixed(casas)) + 0;
}

/**
 * Limite e leitura de um campo com leitura mapeada, ou `null`. `ler` devolve o valor físico, o texto
 * `-infinito` ou `infinito` nos extremos sem número e `undefined` para estado não reconhecido.
 */
export function descreverParametroProcessamento({ variante, campo } = {}) {
  const regra = CAMPOS.get(campo);
  if (!regra?.variantes.includes(variante) || !regra.limite || !regra.ler) return null;
  const { limite } = regra;
  return {
    limite: { ...limite, ...(limite.valores ? { valores: [...limite.valores] } : {}) },
    ler(normalizado) {
      if (!Number.isFinite(normalizado)) return undefined;
      const valor = regra.ler(normalizado);
      if (valor === Infinity) return "infinito";
      if (valor === -Infinity) return "-infinito";
      return typeof valor === "number" && limite.passo ? arredondar(valor, limite.passo) : valor;
    },
  };
}
