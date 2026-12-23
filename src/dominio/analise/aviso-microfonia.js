/**
 * Aviso de microfonia por critérios clássicos de pico persistente e crescente.
 * Regra pura: devolve dados e nunca escreve na mesa.
 * Contrato: docs/especificacoes/dominio/analise/aviso-microfonia.md
 */
export const LIMIARES_MICROFONIA = Object.freeze({
  resolucaoMinimaPorOitava: 12,
  intervaloMaximoS: 0.25,
  nivelMinimoDbfs: -50,
  proeminenciaMinimaDb: 15,
  harmonicoAbaixoDb: 20,
  subharmonicoMargemDb: 10,
  janelaS: 1.5,
  crescimentoMinimoDbPorS: 5,
  desvioMaximoDb: 1.5,
  quadrosPerdidosToleradosNaTrilha: 1,
  falsosAlarmesMaximosPorHora: 1,
});

const L = LIMIARES_MICROFONIA;

function exigir(condicao) {
  if (!condicao) throw new TypeError("quadros_invalidos");
}

const mediana = (ordem) => {
  ordem.sort((a, b) => a - b);
  return ordem[ordem.length >> 1];
};

function picos(niveis, frequencias, porOitava) {
  const meiaOitava = Math.round(porOitava / 2);
  // Maior nível na vizinhança da frequência multiplicada pela razão; -Infinity fora da grade.
  const em = (indice, razao) => {
    const alvo = indice + Math.round(Math.log2(razao) * porOitava);
    if (alvo < 0 || alvo >= niveis.length) return -Infinity;
    return Math.max(niveis[alvo], niveis[alvo - 1] ?? -Infinity, niveis[alvo + 1] ?? -Infinity);
  };
  const achados = [];
  for (let i = 1; i < niveis.length - 1; i++) {
    const nivel = niveis[i];
    if (nivel < L.nivelMinimoDbfs || nivel < niveis[i - 1] || nivel <= niveis[i + 1]) continue;
    const vizinhos = [];
    for (let j = Math.max(0, i - meiaOitava); j <= Math.min(niveis.length - 1, i + meiaOitava); j++) {
      if (Math.abs(j - i) > 2) vizinhos.push(niveis[j]);
    }
    if (nivel - mediana(vizinhos) < L.proeminenciaMinimaDb) continue;
    // Nota musical tem harmônicos; um pico com fundamental abaixo dele também é parte de uma nota.
    if ([2, 3].some((n) => nivel - em(i, n) < L.harmonicoAbaixoDb)) continue;
    if ([2, 3, 4, 5].some((n) => em(i, 1 / n) >= nivel - L.subharmonicoMargemDb)) continue;
    achados.push({ indice: i, frequenciaHz: frequencias[i], nivelDb: nivel });
  }
  return achados;
}

/** Reta por mínimos quadrados do nível no tempo: inclinação em dB/s e desvio RMS dos pontos. */
function tendencia(pontos) {
  const n = pontos.length;
  const t = pontos.reduce((s, p) => s + p.instanteS, 0) / n;
  const y = pontos.reduce((s, p) => s + p.nivelDb, 0) / n;
  const sxx = pontos.reduce((s, p) => s + (p.instanteS - t) ** 2, 0);
  const inclinacao = pontos.reduce((s, p) => s + (p.instanteS - t) * (p.nivelDb - y), 0) / sxx;
  const desvio = Math.sqrt(pontos.reduce((s, p) => s + (p.nivelDb - y - inclinacao * (p.instanteS - t)) ** 2, 0) / n);
  return { inclinacao, desvio };
}

/**
 * Percorre quadros espectrais (iterável em ordem de tempo, mesma grade de frequências) e
 * devolve um aviso por episódio. Dados malformados lançam TypeError.
 */
export function avisarMicrofonia({ resolucaoPorOitava, frequenciasHz, quadros } = {}) {
  exigir(Number.isInteger(resolucaoPorOitava) && resolucaoPorOitava >= L.resolucaoMinimaPorOitava);
  exigir(Array.isArray(frequenciasHz) && frequenciasHz.length >= resolucaoPorOitava && frequenciasHz.every((f, i) =>
    Number.isFinite(f) && f > 0
    && (i === 0 || Math.abs(Math.log2(f / frequenciasHz[i - 1]) * resolucaoPorOitava - 1) <= 0.1)));
  exigir(typeof quadros?.[Symbol.iterator] === "function");

  const avisos = [];
  let trilhas = [];
  let anterior = null;
  let inicioTrecho = null;
  let maiorTrecho = 0;
  for (const quadro of quadros) {
    const { instanteS, niveisDb } = quadro ?? {};
    exigir(Number.isFinite(instanteS) && (anterior === null || instanteS > anterior)
      && niveisDb?.length === frequenciasHz.length && niveisDb.every(Number.isFinite));
    if (anterior === null || instanteS - anterior > L.intervaloMaximoS) {
      trilhas = [];
      inicioTrecho = instanteS;
    }
    anterior = instanteS;
    maiorTrecho = Math.max(maiorTrecho, instanteS - inicioTrecho);

    const livres = picos(niveisDb, frequenciasHz, resolucaoPorOitava);
    const seguintes = [];
    for (const trilha of trilhas) {
      const posicao = livres.findIndex((p) => Math.abs(p.indice - trilha.indice) <= 1);
      if (posicao < 0) {
        if (++trilha.perdidos <= L.quadrosPerdidosToleradosNaTrilha) seguintes.push(trilha);
        continue;
      }
      const [pico] = livres.splice(posicao, 1);
      trilha.indice = pico.indice;
      trilha.perdidos = 0;
      trilha.pontos.push({ instanteS, nivelDb: pico.nivelDb });
      // Mantém a janela e o ponto que a completa.
      while (trilha.pontos.length > 2 && instanteS - trilha.pontos[1].instanteS >= L.janelaS - 1e-9) trilha.pontos.shift();
      seguintes.push(trilha);
      if (trilha.avisada || instanteS - trilha.pontos[0].instanteS < L.janelaS - 1e-9) continue;
      const { inclinacao, desvio } = tendencia(trilha.pontos);
      if (inclinacao < L.crescimentoMinimoDbPorS || desvio > L.desvioMaximoDb) continue;
      trilha.avisada = true;
      avisos.push({
        instanteS,
        frequenciaHz: pico.frequenciaHz,
        nivelDb: pico.nivelDb,
        tendencia: "crescente",
        crescimentoDbPorS: inclinacao,
        persistenciaS: instanteS - trilha.inicioS,
      });
    }
    for (const pico of livres) {
      seguintes.push({ indice: pico.indice, inicioS: instanteS, perdidos: 0, avisada: false, pontos: [{ instanteS, nivelDb: pico.nivelDb }] });
    }
    trilhas = seguintes;
  }
  if (maiorTrecho < L.janelaS - 1e-9) return { situacao: "recusada", motivo: "medicao_insuficiente", avisos: [] };
  return { situacao: "analisada", avisos };
}
