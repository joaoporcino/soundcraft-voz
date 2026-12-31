/**
 * Separa trechos de fala de uma via pelo nível do sinal, em PCM de 16 bits little-endian mono. Não reconhece
 * voz: qualquer som acima do limiar, inclusive música, conta como fala. Os valores não foram medidos no local.
 */
export const AJUSTES_DETECTOR_DE_FALA = Object.freeze({
  limiarDbfs: -45, minimoFalaMs: 200, silencioMs: 700, maximoMs: 15_000, margemMs: 300,
});
/** `limiarDbfs` que acompanha o ruído da via, em vez de um valor fixo. */
export const LIMIAR_AUTOMATICO = "automatico";
/** Medidos só com voz sintética; o contrato diz como foram escolhidos. */
export const AJUSTES_LIMIAR_AUTOMATICO = Object.freeze({
  janelaMs: 4000, aquecimentoMs: 500, retencaoMs: 3000, retencaoVariavelMs: 30_000, variacaoConstanteDb: 6, margemDb: 8, minimoDbfs: -65, maximoDbfs: -30,
});
export const FILTROS_DETECTOR_FALA = Object.freeze(["nenhum", "passa-altas"]);

const QUADRO_MS = 20;
const PISO_PCM16_DBFS = -96;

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

/**
 * Ruído da via: o nível que 95% dos quadros recentes superam. As pausas curtas da fala bastam para medi-lo. O som é
 * constante quando os níveis variam pouco, o que não ocorre em fala.
 */
function criarMedidorDeRuido({ janelaMs, aquecimentoMs, variacaoConstanteDb }) {
  const capacidade = janelaMs / QUADRO_MS;
  const quadros = [];
  let desdeOCalculo = 0;
  let ruidoDbfs;
  let constante = false;
  const emDbfs = (nivel) => Math.max(10 * Math.log10(nivel), PISO_PCM16_DBFS);
  return {
    registrar(nivel) {
      quadros.push(nivel);
      if (quadros.length > capacidade) quadros.shift();
      desdeOCalculo += 1;
      if (quadros.length * QUADRO_MS < aquecimentoMs || (ruidoDbfs !== undefined && desdeOCalculo < 10)) return;
      desdeOCalculo = 0;
      const niveis = quadros.toSorted((a, b) => a - b);
      ruidoDbfs = emDbfs(niveis[Math.floor(quadros.length / 20)]);
      constante = emDbfs(niveis[Math.floor(quadros.length * 0.8)]) - ruidoDbfs < variacaoConstanteDb;
    },
    dbfs: () => ruidoDbfs,
    constante: () => constante,
  };
}

function saturou(pcm) {
  const amostras = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let noLimite = 0;
  for (let i = 0; i + 1 < pcm.byteLength; i += 2) {
    if (Math.abs(amostras.getInt16(i, true)) >= 32_760) noLimite += 1;
    if (noLimite >= 3) return true;
  }
  return false;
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
 * `trecho.nivelDbfs` é o nível médio só dos quadros com fala. `trecho.ruidoDbfs` é o ruído da via antes da fala, medido
 * depois do filtro do detector, e `trecho.saturado` indica amostras no limite do conversor.
 * `receber` devolve, na ordem, `inicio` quando a fala começa e `trecho` (com `pcm`) ou `descartado` (com
 * `motivo`) quando ela termina. `inicio.emMs` e `trecho.fimMs` são a posição, no áudio da via, do começo e do
 * fim da fala. Uma fala contínua pode ter vários blocos de transcrição. Só o último encerra o trecho.
 */
export function criarDetectorDeFala({ taxa, ...ajustes }) {
  const { limiarDbfs, minimoFalaMs, silencioMs, maximoMs, margemMs, filtroDetector = "nenhum" } = { ...AJUSTES_DETECTOR_DE_FALA, ...ajustes };
  if (!FILTROS_DETECTOR_FALA.includes(filtroDetector)) throw new TypeError("filtroDetector inválido");
  const potenciaFiltrada = filtroDetector === "passa-altas" ? criarPotenciaPassaAltas(taxa) : null;
  const bytesDoQuadro = Math.round((taxa * QUADRO_MS) / 1000) * 2;
  const automatico = limiarDbfs === LIMIAR_AUTOMATICO;
  let limiar = 10 ** ((automatico ? AJUSTES_LIMIAR_AUTOMATICO.maximoDbfs : limiarDbfs) / 10);
  const ruido = criarMedidorDeRuido(AJUSTES_LIMIAR_AUTOMATICO);

  function acompanharRuido(nivel) {
    ruido.registrar(nivel);
    const ruidoDbfs = ruido.dbfs();
    if (!automatico || ruidoDbfs === undefined) return;
    const { retencaoMs, retencaoVariavelMs, margemDb, minimoDbfs, maximoDbfs } = AJUSTES_LIMIAR_AUTOMATICO;
    // Com um trecho aberto o limiar fica parado, para a própria fala não o elevar. Um som constante que comece no meio
    // da escuta não segura o trecho; o que varia, como fala sem pausas, só o solta depois de muito tempo.
    if (trecho && posicaoMs - trecho.inicioMs < (ruido.constante() ? retencaoMs : retencaoVariavelMs)) return;
    limiar = 10 ** (Math.min(Math.max(ruidoDbfs + margemDb, minimoDbfs), maximoDbfs) / 10);
  }
  let resto = new Uint8Array(0);
  let margem = [];
  let trecho = null;
  let posicaoMs = 0;

  function processar(quadro, eventos) {
    const nivel = potencia(quadro);
    const nivelDetectado = potenciaFiltrada ? potenciaFiltrada(quadro) : nivel;
    acompanharRuido(nivelDetectado);
    const fala = nivelDetectado >= limiar;
    posicaoMs += QUADRO_MS;
    if (!trecho) {
      if (!fala) {
        margem.push(quadro);
        if (margem.length * QUADRO_MS > margemMs) margem.shift();
        return;
      }
      trecho = { quadros: margem, falaMs: 0, soma: 0, silencioMs: 0, falaNoBloco: false, inicioMs: posicaoMs, ruidoDbfs: ruido.dbfs() };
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
      const pcm = juntar(trecho.quadros);
      const { ruidoDbfs } = trecho;
      eventos.push({
        tipo: "trecho", pcm, fimMs: posicaoMs - trecho.silencioMs,
        nivelDbfs: 10 * Math.log10(trecho.soma / (trecho.falaMs / QUADRO_MS)),
        ...(ruidoDbfs !== undefined && { ruidoDbfs }), ...(saturou(pcm) && { saturado: true }),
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
