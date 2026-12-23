import { eqGainDBToFaderValue, frequencyToFaderValue, qToFaderValue } from "soundcraft-ui-fork";

// Somente o que o contrato documenta. Os conversores do fork limitam ao extremo;
// a faixa é conferida antes para recusar em vez de ajustar o pedido.
const VARIANTES = ["i", "l", "p", "f", "s"];
const INCLINACOES = [12, 24, 36];

const faixa = (minimo, maximo, converter) => ({
  aceita: valor => valor >= minimo && valor <= maximo,
  converter,
});
const inclinacao = {
  aceita: valor => INCLINACOES.includes(valor),
  converter: valor => INCLINACOES.indexOf(valor),
};

const CAMPOS = new Map([
  ...[1, 2, 3, 4].flatMap(banda => [
    [`eq.b${banda}.freq`, faixa(20, 22050, frequencyToFaderValue)],
    [`eq.b${banda}.q`, faixa(0.05, 15, qToFaderValue)],
    [`eq.b${banda}.gain`, faixa(-20, 20, eqGainDBToFaderValue)],
  ]),
  ["eq.hpf.freq", faixa(20, 1000, frequencyToFaderValue)],
  ["eq.hpf.slope", inclinacao],
  ["eq.lpf.freq", { ...faixa(1000, 22050, frequencyToFaderValue), variantes: ["i"] }],
  ["eq.lpf.slope", { ...inclinacao, variantes: ["i"] }],
]);

export function converterParametroProcessamento({ variante, campo, valor } = {}) {
  const regra = CAMPOS.get(campo);
  if (!regra || !(regra.variantes ?? VARIANTES).includes(variante)) {
    return { ok: false, motivo: "campo_sem_conversao" };
  }
  if (!Number.isFinite(valor)) return { ok: false, motivo: "valor_invalido" };
  if (!regra.aceita(valor)) return { ok: false, motivo: "fora_da_faixa" };
  return { ok: true, valorNormalizado: regra.converter(valor) };
}
