/**
 * Separa trechos de fala de uma via pelo nível do sinal, em PCM de 16 bits little-endian mono. Não reconhece
 * voz: qualquer som acima do limiar, inclusive música, conta como fala. Os valores não foram medidos no local.
 */
export const AJUSTES_DETECTOR_DE_FALA = Object.freeze({
  limiarDbfs: -45, minimoFalaMs: 200, silencioMs: 700, maximoMs: 15_000, margemMs: 300,
});
export const FILTROS_DETECTOR_FALA = Object.freeze(["nenhum", "passa-altas"]);

const QUADRO_MS = 20;

function juntar(quadros) {
  const pcm = new Uint8Array(quadros.reduce((total, quadro) => total + quadro.length, 0));
  let posicao = 0;
  for (const quadro of quadros) {
    pcm.set(quadro, posicao);
    posicao += quadro.length;
  }
  return pcm;
}

function potencia(quadro) {
  const amostras = new DataView(quadro.buffer, quadro.byteOffset, quadro.byteLength);
  let soma = 0;
  for (let i = 0; i < quadro.byteLength; i += 2) soma += (amostras.getInt16(i, true) / 32768) ** 2;
  return soma / (quadro.byteLength / 2);
}

function criarPotenciaPassaAltas(taxa) {
  const rc = 1 / (2 * Math.PI * 80);
  const alpha = rc / (rc + 1 / taxa);
  let anterior = 0;
  let filtradaAnterior = 0;
  return (quadro) => {
    const amostras = new DataView(quadro.buffer, quadro.byteOffset, quadro.byteLength);
    let soma = 0;
    for (let i = 0; i < quadro.byteLength; i += 2) {
      const atual = amostras.getInt16(i, true) / 32768;
      const filtrada = alpha * (filtradaAnterior + atual - anterior);
      anterior = atual;
      filtradaAnterior = filtrada;
      soma += filtrada ** 2;
    }
    return soma / (quadro.byteLength / 2);
  };
}

/**
 * `trecho.nivelDbfs` é o nível médio só dos quadros com fala.
 * `receber` devolve, na ordem, `inicio` quando a fala começa e `trecho` (com `pcm`) ou `descartado` (com
 * `motivo`) quando ela termina. `inicio.emMs` e `trecho.fimMs` são a posição, no áudio da via, do começo e do
 * fim da fala. Uma fala contínua pode ter vários blocos de transcrição. Só o último encerra o trecho.
 */
export function criarDetectorDeFala({ taxa, ...ajustes }) {
  const { limiarDbfs, minimoFalaMs, silencioMs, maximoMs, margemMs, filtroDetector = "nenhum" } = { ...AJUSTES_DETECTOR_DE_FALA, ...ajustes };
  if (!FILTROS_DETECTOR_FALA.includes(filtroDetector)) throw new TypeError("filtroDetector inválido");
  const potenciaFiltrada = filtroDetector === "passa-altas" ? criarPotenciaPassaAltas(taxa) : null;
  const bytesDoQuadro = Math.round((taxa * QUADRO_MS) / 1000) * 2;
  const limiar = 10 ** (limiarDbfs / 10);
  let resto = new Uint8Array(0);
  let margem = [];
  let trecho = null;
  let posicaoMs = 0;

  function processar(quadro, eventos) {
    const nivel = potencia(quadro);
    const fala = (potenciaFiltrada ? potenciaFiltrada(quadro) : nivel) >= limiar;
    posicaoMs += QUADRO_MS;
    if (!trecho) {
      if (!fala) {
        margem.push(quadro);
        if (margem.length * QUADRO_MS > margemMs) margem.shift();
        return;
      }
      trecho = { quadros: margem, falaMs: 0, soma: 0, silencioMs: 0, falaNoBloco: false };
      margem = [];
      eventos.push({ tipo: "inicio", emMs: posicaoMs - QUADRO_MS });
    }
    trecho.silencioMs = fala ? 0 : trecho.silencioMs + QUADRO_MS;
    if (fala) {
      trecho.falaNoBloco = true;
      trecho.falaMs += QUADRO_MS;
      trecho.soma += nivel;
    }
    trecho.quadros.push(quadro);
    const parcial = trecho.silencioMs < silencioMs;
    if (parcial && trecho.quadros.length * QUADRO_MS < maximoMs) return;
    if (trecho.falaMs < minimoFalaMs) {
      eventos.push({ tipo: "descartado", motivo: "trecho_curto" });
    } else {
      eventos.push({
        tipo: "trecho", pcm: juntar(trecho.quadros), fimMs: posicaoMs - trecho.silencioMs,
        nivelDbfs: 10 * Math.log10(trecho.soma / (trecho.falaMs / QUADRO_MS)),
        ...(parcial && { parcial: true }), ...(!trecho.falaNoBloco && { somenteSilencio: true }),
      });
    }
    if (parcial) {
      trecho.quadros = [];
      trecho.falaNoBloco = false;
    } else {
      trecho = null;
    }
  }

  return Object.freeze({
    receber(dados) {
      const eventos = [];
      const entrada = juntar([resto, dados]);
      let posicao = 0;
      for (; posicao + bytesDoQuadro <= entrada.length; posicao += bytesDoQuadro) {
        processar(entrada.subarray(posicao, posicao + bytesDoQuadro), eventos);
      }
      resto = entrada.slice(posicao);
      return eventos;
    },
  });
}
