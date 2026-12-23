import test from "node:test";
import assert from "node:assert/strict";
import { LIMIARES_MICROFONIA, avisarMicrofonia } from "../../../src/dominio/analise/aviso-microfonia.js";

const POR_OITAVA = 12;
const frequenciasHz = Array.from({ length: 85 }, (_, i) => 100 * 2 ** (i / POR_OITAVA));
const PASSO_S = 0.1;

/** Gerador determinístico (mulberry32). */
function semente(valor) {
  let estado = valor >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = Math.imul(estado ^ (estado >>> 15), estado | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const bin = (hz) => Math.round(Math.log2(hz / 100) * POR_OITAVA);
const fundo = (sorte, centro = -65, variacao = 6) => frequenciasHz.map(() => centro + (sorte() * 2 - 1) * variacao);

function* sequencia(duracaoS, desenhar, sorte = semente(7)) {
  for (let i = 0; i * PASSO_S <= duracaoS; i++) {
    const niveisDb = fundo(sorte);
    desenhar(niveisDb, i * PASSO_S);
    yield { instanteS: i * PASSO_S, niveisDb };
  }
}
const analisar = (quadros) => avisarMicrofonia({ resolucaoPorOitava: POR_OITAVA, frequenciasHz, quadros });

test("pico persistente e crescente gera um único aviso", () => {
  const { situacao, avisos } = analisar(sequencia(4, (niveis, t) => {
    if (t >= 1) niveis[bin(2000)] = -40 + 8 * (t - 1);
  }));
  assert.equal(situacao, "analisada");
  assert.equal(avisos.length, 1);
  const [aviso] = avisos;
  assert.equal(aviso.tendencia, "crescente");
  assert.ok(Math.abs(Math.log2(aviso.frequenciaHz / 2000)) <= 1 / 24);
  assert.ok(Math.abs(aviso.crescimentoDbPorS - 8) < 0.5);
  assert.ok(aviso.instanteS >= 2.5 - 1e-9 && aviso.instanteS <= 2.7, String(aviso.instanteS));
  assert.deepEqual(Object.keys(aviso).sort(),
    ["crescimentoDbPorS", "frequenciaHz", "instanteS", "nivelDb", "persistenciaS", "tendencia"]);
});

test("pico estável e persistente não dispara", () => {
  assert.deepEqual(analisar(sequencia(10, (niveis) => { niveis[bin(2000)] = -20; })).avisos, []);
});

test("pico crescente curto não dispara", () => {
  const { avisos } = analisar(sequencia(5, (niveis, t) => {
    if (t >= 1 && t < 2.2) niveis[bin(2000)] = -40 + 20 * (t - 1);
  }));
  assert.deepEqual(avisos, []);
});

test("nota com harmônicos em crescendo não dispara", () => {
  const { avisos } = analisar(sequencia(5, (niveis, t) => {
    const nivel = -35 + 5 * t;
    [1, 2, 3, 4].forEach((n) => { niveis[bin(220 * n)] = nivel - 4 * (n - 1); });
  }));
  assert.deepEqual(avisos, []);
});

test("ruído forte não dispara", () => {
  const sorte = semente(11);
  const { avisos } = analisar(sequencia(120, (niveis) => {
    fundo(sorte, -30, 8).forEach((v, i) => { niveis[i] = v; });
  }));
  assert.deepEqual(avisos, []);
});

test("buraco na sequência reinicia a persistência e trecho curto é recusado", () => {
  const quadro = (instanteS) => {
    const niveisDb = frequenciasHz.map(() => -65);
    niveisDb[bin(2000)] = -40 + 8 * instanteS;
    return { instanteS, niveisDb };
  };
  const trechos = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 1.5, 1.6, 1.7, 1.8, 1.9, 2].map(quadro);
  assert.deepEqual(analisar(trechos), { situacao: "recusada", motivo: "medicao_insuficiente", avisos: [] });
});

test("dados malformados são rejeitados", () => {
  assert.throws(() => avisarMicrofonia(), /quadros_invalidos/);
  assert.throws(() => avisarMicrofonia({ resolucaoPorOitava: 3, frequenciasHz, quadros: [] }), /quadros_invalidos/);
  assert.throws(() => analisar([{ instanteS: 0, niveisDb: [-30] }]), /quadros_invalidos/);
  const niveisDb = frequenciasHz.map(() => -65);
  assert.throws(() => analisar([{ instanteS: 1, niveisDb }, { instanteS: 1, niveisDb }]), /quadros_invalidos/);
});

test("uma hora sintética com semente fixa fica dentro do limite de falsos alarmes", () => {
  const sorte = semente(2026);
  // Sem uivo: ruído, notas com harmônicos e tons puros sustentados com oscilação e nível variável.
  const eventos = [];
  for (let inicio = 0; inicio < 3600; inicio += 2 + sorte() * 4) {
    eventos.push({
      inicio, fim: inicio + 0.5 + sorte() * 7, hz: 150 * 2 ** (sorte() * 4),
      nivel: -35 + sorte() * 20, ataque: 0.1 + sorte() * 0.4, harmonicos: sorte() < 0.7 ? 4 : 1,
      oscilacao: sorte() * 3, taxa: 0.3 + sorte() * 5,
    });
  }
  let ativos = [];
  let proximo = 0;
  const { avisos } = analisar(sequencia(3600, (niveis, t) => {
    while (proximo < eventos.length && eventos[proximo].inicio <= t) ativos.push(eventos[proximo++]);
    ativos = ativos.filter((e) => e.fim > t);
    for (const e of ativos) {
      const nivel = e.nivel - 20 * Math.max(0, 1 - (t - e.inicio) / e.ataque)
        + e.oscilacao * Math.sin(2 * Math.PI * e.taxa * t) + (sorte() * 2 - 1);
      for (let n = 1; n <= e.harmonicos; n++) {
        const i = bin(e.hz * n);
        if (i < niveis.length) niveis[i] = Math.max(niveis[i], nivel - 5 * (n - 1));
      }
    }
  }, sorte));
  assert.ok(avisos.length <= LIMIARES_MICROFONIA.falsosAlarmesMaximosPorHora, `${avisos.length} avisos`);
});
