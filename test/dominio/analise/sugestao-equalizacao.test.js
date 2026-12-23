import test from "node:test";
import assert from "node:assert/strict";
import {
  LIMITES_SUGESTAO, respostaBandaDb, respostaPassaAltasDb, sugerirEqualizacao,
} from "../../../src/dominio/analise/sugestao-equalizacao.js";

const frequencias = Array.from({ length: 28 }, (_, i) => 40 * 2 ** (i / 3));
const curva = (nivel) => frequencias.map((hz) => ({ frequenciaHz: hz, nivelDb: nivel(hz) }));
const alvo = curva(() => 0);
const medir = (nivel, extra = {}) => ({
  medicao: { resolucaoPorOitava: 3, duracaoAtivaS: 10, bandas: curva(nivel), ...extra },
  alvo,
});
const oitavas = (a, b) => Math.abs(Math.log2(a / b));

function conferirLimites(resultado) {
  const { bandas, hpf, diferenca } = resultado;
  assert.ok(bandas.length <= 4);
  for (const banda of bandas) {
    assert.ok(banda.ganhoDb >= -12 && banda.ganhoDb <= 6);
    assert.ok(banda.q >= 0.3 && banda.q <= 8);
    assert.ok(banda.frequenciaHz >= 40 && banda.frequenciaHz <= 16000);
  }
  if (hpf) {
    assert.ok(hpf.frequenciaHz >= 40 && hpf.frequenciaHz <= 400);
    assert.ok(LIMITES_SUGESTAO.inclinacoesHpf.includes(hpf.inclinacaoDbPorOitava));
  }
  assert.ok(diferenca.every((p) => Math.abs(p.db) <= 12));
}

test("curva plana não pede filtro, mesmo com outro nível", () => {
  const resultado = sugerirEqualizacao(medir(() => -30));
  assert.equal(resultado.situacao, "sugerida");
  assert.equal(resultado.hpf, null);
  assert.deepEqual(resultado.bandas, []);
  assert.equal(resultado.deslocamentoDb, 30);
  assert.equal(resultado.saturada, false);
});

test("realce em uma banda vira corte na mesma região", () => {
  const realce = { frequenciaHz: 1000, ganhoDb: 8, q: 1.4 };
  const resultado = sugerirEqualizacao(medir((hz) => -30 + respostaBandaDb(realce, hz)));
  conferirLimites(resultado);
  assert.equal(resultado.hpf, null);
  const corte = resultado.bandas.reduce((a, b) => (b.ganhoDb < a.ganhoDb ? b : a));
  assert.ok(oitavas(corte.frequenciaHz, 1000) <= 1 / 6, String(corte.frequenciaHz));
  assert.ok(Math.abs(corte.ganhoDb + 8) <= 2, String(corte.ganhoDb));
  assert.ok(resultado.erroRmsDepoisDb <= 0.5, String(resultado.erroRmsDepoisDb));
  assert.ok(resultado.erroRmsDepoisDb < resultado.erroRmsAntesDb);
});

test("excesso de graves é tratado por passa-altas", () => {
  const passaAltas = { frequenciaHz: 120, inclinacaoDbPorOitava: 12 };
  const resultado = sugerirEqualizacao(medir((hz) => -30 - respostaPassaAltasDb(passaAltas, hz)));
  conferirLimites(resultado);
  assert.ok(resultado.hpf);
  assert.ok(oitavas(resultado.hpf.frequenciaHz, 120) <= 1 / 2, String(resultado.hpf.frequenciaHz));
  assert.ok(resultado.erroRmsDepoisDb <= 1, String(resultado.erroRmsDepoisDb));
});

test("desvios grandes saturam na diferença e nos ganhos", () => {
  const resultado = sugerirEqualizacao(medir((hz) =>
    -30 + respostaBandaDb({ frequenciaHz: 500, ganhoDb: 30, q: 2 }, hz)
      + respostaBandaDb({ frequenciaHz: 4000, ganhoDb: -30, q: 2 }, hz)));
  conferirLimites(resultado);
  assert.equal(resultado.saturada, true);
  assert.equal(Math.min(...resultado.diferenca.map((p) => p.db)), -12);
  assert.equal(Math.max(...resultado.diferenca.map((p) => p.db)), 12);
  assert.ok(resultado.bandas.some((b) => b.ganhoDb < -8));
  assert.ok(resultado.bandas.some((b) => b.ganhoDb === 6));
});

test("medição insuficiente é recusada sem proposta", () => {
  const recusas = [
    [medir(() => -30, { duracaoAtivaS: 5.9 }), "duracao_insuficiente"],
    [medir(() => -90), "sinal_insuficiente"],
    [medir((hz) => (hz > 2000 ? null : -30)), "bandas_ausentes"],
    [medir(() => -30, { bandas: curva(() => -30).slice(6) }), "faixa_insuficiente"],
    [{ ...medir(() => -30), alvo: alvo.slice(3) }, "alvo_nao_cobre_medicao"],
  ];
  for (const [entrada, motivo] of recusas) {
    assert.deepEqual(sugerirEqualizacao(entrada), { situacao: "recusada", motivo });
  }
});

test("dados malformados são rejeitados", () => {
  assert.throws(() => sugerirEqualizacao(), /medicao_invalida/);
  assert.throws(() => sugerirEqualizacao(medir(() => -30, { resolucaoPorOitava: 6 })), /medicao_invalida/);
  assert.throws(() => sugerirEqualizacao(medir(() => Number.NaN)), /medicao_invalida/);
  assert.throws(() => sugerirEqualizacao({ ...medir(() => -30), alvo: curva(() => null) }), /alvo_invalido/);
});
