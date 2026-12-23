/**
 * Sugestão de EQ por curva-alvo. Regra pura: não lê áudio e não escreve na mesa.
 * Contrato: docs/especificacoes/dominio/analise/sugestao-equalizacao.md
 */
export const LIMITES_SUGESTAO = Object.freeze({
  duracaoAtivaMinimaS: 6,
  nivelMinimoDbfs: -60,
  coberturaHz: Object.freeze([100, 8000]),
  ajusteHz: Object.freeze([40, 16000]),
  fracaoAusenteMaxima: 0.1,
  diferencaMaximaDb: 12,
  suavizacaoOitavas: 0.5,
  maximoBandas: 4,
  ganhoDb: Object.freeze([-12, 6]),
  ganhoMinimoDb: 1,
  q: Object.freeze([0.3, 8]),
  hpfHz: Object.freeze([40, 400]),
  inclinacoesHpf: Object.freeze([12, 24, 36]),
  melhoraMinimaHpfDb: 0.5,
  melhoraMinimaBandaDb: 0.25,
});

const L = LIMITES_SUGESTAO;
const limitar = (valor, [minimo, maximo]) => Math.min(maximo, Math.max(minimo, valor));
const mediana = (valores) => {
  const ordem = [...valores].sort((a, b) => a - b);
  const meio = ordem.length >> 1;
  return ordem.length % 2 ? ordem[meio] : (ordem[meio - 1] + ordem[meio]) / 2;
};
const serie = (inicio, fim, porOitava) =>
  Array.from({ length: Math.floor(Math.log2(fim / inicio) * porOitava) + 1 }, (_, i) => inicio * 2 ** (i / porOitava));

/** Magnitude em dB de uma banda de pico (protótipo analógico). */
export function respostaBandaDb({ frequenciaHz, ganhoDb, q }, hz) {
  const a = 10 ** (ganhoDb / 40);
  const w = hz / frequenciaHz;
  const real = (1 - w * w) ** 2;
  return 10 * Math.log10((real + (w * a / q) ** 2) / (real + (w / (a * q)) ** 2));
}

/** Magnitude em dB de um passa-altas Butterworth na inclinação informada. */
export function respostaPassaAltasDb({ frequenciaHz, inclinacaoDbPorOitava }, hz) {
  return -10 * Math.log10(1 + (frequenciaHz / hz) ** (inclinacaoDbPorOitava / 3));
}

function exigir(condicao, codigo) {
  if (!condicao) throw new TypeError(codigo);
}

function conferirCurva(bandas, codigo) {
  exigir(Array.isArray(bandas) && bandas.length >= 2, codigo);
  let anterior = 0;
  for (const banda of bandas) {
    exigir(Number.isFinite(banda?.frequenciaHz) && banda.frequenciaHz > anterior, codigo);
    exigir(banda.nivelDb === null || Number.isFinite(banda.nivelDb), codigo);
    anterior = banda.frequenciaHz;
  }
}

function conferirResolucao({ resolucaoPorOitava, bandas }) {
  exigir(Number.isInteger(resolucaoPorOitava) && resolucaoPorOitava >= 3 && resolucaoPorOitava <= 24, "medicao_invalida");
  for (let i = 1; i < bandas.length; i++) {
    const passo = Math.log2(bandas[i].frequenciaHz / bandas[i - 1].frequenciaHz) * resolucaoPorOitava;
    exigir(Math.abs(passo - 1) <= 0.1, "medicao_invalida");
  }
}

/** Interpola o alvo em frequência logarítmica; devolve null fora da faixa do alvo. */
function alvoEm(alvo, hz) {
  if (hz < alvo[0].frequenciaHz * 0.97 || hz > alvo.at(-1).frequenciaHz * 1.03) return null;
  const i = alvo.findIndex((banda) => banda.frequenciaHz >= hz);
  if (i === 0) return alvo[0].nivelDb;
  if (i < 0) return alvo.at(-1).nivelDb;
  const [a, b] = [alvo[i - 1], alvo[i]];
  const t = Math.log2(hz / a.frequenciaHz) / Math.log2(b.frequenciaHz / a.frequenciaHz);
  return a.nivelDb + t * (b.nivelDb - a.nivelDb);
}

const recusa = (motivo) => ({ situacao: "recusada", motivo });

function suavizar(pontos) {
  return pontos.map(({ frequenciaHz }) => {
    let soma = 0;
    let peso = 0;
    for (const vizinho of pontos) {
      const w = 1 - Math.abs(Math.log2(vizinho.frequenciaHz / frequenciaHz)) / L.suavizacaoOitavas;
      if (w > 0) {
        soma += w * vizinho.db;
        peso += w;
      }
    }
    return { frequenciaHz, db: limitar(soma / peso, [-L.diferencaMaximaDb, L.diferencaMaximaDb]) };
  });
}

const rms = (valores) => Math.sqrt(valores.reduce((soma, v) => soma + v * v, 0) / valores.length);

/** Ajuste por mínimos quadrados: HPF e depois bandas, uma a uma, com refinamento conjunto. */
function ajustar(diferenca) {
  const hz = diferenca.map((p) => p.frequenciaHz);
  const alvo = diferenca.map((p) => p.db);
  const curvaHpf = (hpf) => hz.map((f) => (hpf ? Math.max(-L.diferencaMaximaDb, respostaPassaAltasDb(hpf, f)) : 0));
  const curvaBanda = (banda) => hz.map((f) => respostaBandaDb(banda, f));
  const erro = (residuo, curva) => {
    let soma = 0;
    for (let i = 0; i < residuo.length; i++) soma += (residuo[i] - curva[i]) ** 2;
    return Math.sqrt(soma / residuo.length);
  };
  const subtrair = (residuo, curva) => residuo.map((v, i) => v - curva[i]);

  let hpf = null;
  let melhorHpf = rms(alvo) - L.melhoraMinimaHpfDb;
  for (const frequenciaHz of serie(L.hpfHz[0], L.hpfHz[1], 6)) {
    for (const inclinacaoDbPorOitava of L.inclinacoesHpf) {
      const candidato = { frequenciaHz, inclinacaoDbPorOitava };
      const e = erro(alvo, curvaHpf(candidato));
      if (e < melhorHpf) [hpf, melhorHpf] = [candidato, e];
    }
  }

  const base = subtrair(alvo, curvaHpf(hpf));
  const residuoSem = (bandas, fora) =>
    bandas.reduce((residuo, banda, i) => (i === fora ? residuo : subtrair(residuo, curvaBanda(banda))), base);
  const refinar = (residuo, inicial) => {
    let banda = inicial;
    let melhor = erro(residuo, curvaBanda(banda));
    for (let passo = 1; passo > 0.02; passo /= 2) {
      let mudou = true;
      while (mudou) {
        mudou = false;
        for (const sinal of [-1, 1]) {
          for (const candidato of [
            { ...banda, frequenciaHz: limitar(banda.frequenciaHz * 2 ** (sinal * passo / 6), L.ajusteHz) },
            { ...banda, ganhoDb: limitar(banda.ganhoDb + sinal * passo * 2, L.ganhoDb) },
            { ...banda, q: limitar(banda.q * 2 ** (sinal * passo / 2), L.q) },
          ]) {
            const e = erro(residuo, curvaBanda(candidato));
            if (e < melhor - 1e-6) [banda, melhor, mudou] = [candidato, e, true];
          }
        }
      }
    }
    return banda;
  };

  const bandas = [];
  while (bandas.length < L.maximoBandas) {
    const residuo = residuoSem(bandas, -1);
    let escolhida = null;
    let melhor = Infinity;
    for (const frequenciaHz of serie(L.ajusteHz[0], L.ajusteHz[1], 6)) {
      for (const q of serie(L.q[0], L.q[1], 2)) {
        for (let ganhoDb = L.ganhoDb[0]; ganhoDb <= L.ganhoDb[1]; ganhoDb += 1) {
          if (ganhoDb === 0) continue;
          const candidato = { frequenciaHz, ganhoDb, q };
          const e = erro(residuo, curvaBanda(candidato));
          if (e < melhor) [escolhida, melhor] = [candidato, e];
        }
      }
    }
    const banda = refinar(residuo, escolhida);
    if (rms(residuo) - erro(residuo, curvaBanda(banda)) < L.melhoraMinimaBandaDb
      || Math.abs(banda.ganhoDb) < L.ganhoMinimoDb) break;
    bandas.push(banda);
    for (let volta = 0; volta < 2; volta++) {
      for (let i = 0; i < bandas.length; i++) bandas[i] = refinar(residuoSem(bandas, i), bandas[i]);
    }
  }
  const uteis = bandas.filter((banda) => Math.abs(banda.ganhoDb) >= L.ganhoMinimoDb)
    .sort((a, b) => a.frequenciaHz - b.frequenciaHz);
  return { hpf, bandas: uteis, erroDepois: rms(residuoSem(uteis, -1)) };
}

/**
 * Propõe a EQ completa desejada (HPF e até 4 bandas) para aproximar o espectro medido do alvo.
 * Dados malformados lançam TypeError; medição insuficiente devolve recusa.
 */
export function sugerirEqualizacao({ medicao, alvo } = {}) {
  conferirCurva(medicao?.bandas, "medicao_invalida");
  conferirResolucao(medicao);
  exigir(Number.isFinite(medicao.duracaoAtivaS) && medicao.duracaoAtivaS >= 0, "medicao_invalida");
  conferirCurva(alvo, "alvo_invalido");
  exigir(alvo.every((banda) => banda.nivelDb !== null), "alvo_invalido");

  if (medicao.duracaoAtivaS < L.duracaoAtivaMinimaS) return recusa("duracao_insuficiente");
  const { bandas } = medicao;
  if (bandas[0].frequenciaHz > L.coberturaHz[0] * 1.03 || bandas.at(-1).frequenciaHz < L.coberturaHz[1] * 0.97) {
    return recusa("faixa_insuficiente");
  }
  const naFaixa = bandas.filter((b) => b.frequenciaHz >= L.ajusteHz[0] * 0.97 && b.frequenciaHz <= L.ajusteHz[1] * 1.03);
  const medidas = naFaixa.filter((b) => b.nivelDb !== null);
  if (naFaixa.length - medidas.length > naFaixa.length * L.fracaoAusenteMaxima) return recusa("bandas_ausentes");
  if (Math.max(...medidas.map((b) => b.nivelDb)) < L.nivelMinimoDbfs) return recusa("sinal_insuficiente");

  const brutos = medidas.map((b) => ({ frequenciaHz: b.frequenciaHz, alvoDb: alvoEm(alvo, b.frequenciaHz), nivelDb: b.nivelDb }));
  if (brutos.some((p) => p.alvoDb === null)) return recusa("alvo_nao_cobre_medicao");

  // O alvo descreve a forma: o deslocamento de nível sai pela mediana da faixa de cobertura.
  const deslocamentoDb = mediana(brutos
    .filter((p) => p.frequenciaHz >= L.coberturaHz[0] * 0.97 && p.frequenciaHz <= L.coberturaHz[1] * 1.03)
    .map((p) => p.alvoDb - p.nivelDb));
  const diferenca = suavizar(brutos.map((p) => ({ frequenciaHz: p.frequenciaHz, db: p.alvoDb - p.nivelDb - deslocamentoDb })));
  const ajuste = ajustar(diferenca);
  return {
    situacao: "sugerida",
    deslocamentoDb,
    diferenca,
    saturada: diferenca.some((p) => Math.abs(p.db) >= L.diferencaMaximaDb),
    hpf: ajuste.hpf,
    bandas: ajuste.bandas,
    erroRmsAntesDb: rms(diferenca.map((p) => p.db)),
    erroRmsDepoisDb: ajuste.erroDepois,
  };
}
