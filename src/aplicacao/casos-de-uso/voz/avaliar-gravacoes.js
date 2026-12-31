/**
 * Refaz detecção, transcrição e conferência sobre o que foi gravado e revisado, sem Jev, microfone ou mesa.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/avaliar-gravacoes.md.
 */
import { esperadoDaMarcacao, resumirAvaliacao } from "../../../dominio/analise/avaliacao-gravacoes.js";
import {
  juntarPartes, PALAVRA_PADRAO, pedidoDepoisDaPalavra, separarFimDoPedido, temPalavras,
} from "../../../dominio/voz/palavra-de-aviso.js";

/** Quanto ouvir a partir do ponto em que a pessoa diz que o pedido se perdeu. */
const JANELA_NAO_OUVIU_MS = 15_000;
/** Silêncio acrescentado ao recorte, para o detector fechar a última fala. */
const FECHO_MS = 2000;

function recortar({ pcm, taxa }, marcacao, pedido) {
  const byteDe = (ms) => Math.floor((ms * taxa) / 1000) * 2;
  const perdido = marcacao.marcacao === "nao_ouviu";
  const inicio = perdido ? marcacao.posicao_ms : pedido.inicio_ms;
  const fim = perdido ? marcacao.posicao_ms + JANELA_NAO_OUVIU_MS : pedido.fim_ms;
  const parte = pcm.subarray(byteDe(inicio ?? 0), fim === undefined ? pcm.length : byteDe(fim));
  const audio = new Uint8Array(parte.length + byteDe(FECHO_MS));
  audio.set(parte);
  return audio;
}

function detectar(audio, taxa, criarDetector) {
  const detector = criarDetector({ taxa });
  const bloco = (taxa / 10) * 2;
  const trechos = [];
  for (let posicao = 0; posicao < audio.length; posicao += bloco) {
    for (const evento of detector.receber(audio.subarray(posicao, posicao + bloco))) {
      // O bloco só de silêncio de uma fala longa não tem o que transcrever.
      if (evento.tipo === "trecho" && !evento.somenteSilencio) trechos.push(evento.pcm);
    }
  }
  return trechos;
}

/** O que seguiria para o intérprete: uma parte que não se transcreve perde o pedido inteiro, como na escuta. */
async function ouvir(trechos, { taxa, sinal, transcrever, palavra, palavraFim }) {
  let texto;
  let semFala = 0;
  let falhou = false;
  for (const pcm of trechos) {
    let resposta;
    try {
      resposta = await transcrever({ pcm, taxa, sinal });
    } catch {
      resposta = { estado: "falha" };
    }
    if (sinal?.aborted) break;
    if (resposta?.estado === "sem_fala" || (resposta?.estado === "transcrito" && !temPalavras(resposta.texto))) semFala += 1;
    else if (resposta?.estado !== "transcrito") falhou = true;
    else texto = texto === undefined ? resposta.texto : juntarPartes(texto, resposta.texto);
  }
  let obtido = falhou || texto === undefined ? undefined : pedidoDepoisDaPalavra(texto, palavra);
  if (obtido !== undefined && palavraFim) obtido = separarFimDoPedido(obtido, palavraFim) ?? obtido;
  return { obtido: obtido || undefined, sem_fala: semFala };
}

async function conferirPlano(conferir, texto, contexto) {
  if (!contexto) return "sem_conferencia";
  try {
    return (await conferir({ texto, contexto })).resultado;
  } catch {
    return "sem_conferencia";
  }
}

/** Os recortes revisados de uma gravação, detectados uma única vez para todos os perfis. */
function prepararItens({ dados, revisao }, audio, { criarDetector, agora }) {
  const comum = dados.pedidos.find((pedido) => pedido.frase?.palavra)?.frase;
  return revisao.marcacoes.flatMap((marcacao) => {
    const pedido = dados.pedidos.find(({ pedido_id }) => pedido_id === marcacao.pedido_id);
    if (!pedido && marcacao.marcacao !== "nao_ouviu") return [];
    // Sem a frase guardada no pedido, valem as expressões de outro pedido da mesma gravação.
    const palavra = pedido?.frase?.palavra ?? comum?.palavra ?? PALAVRA_PADRAO;
    const palavraFim = pedido?.frase?.palavra_fim ?? comum?.palavra_fim;
    const recorte = recortar(audio, marcacao, pedido);
    const comeco = agora();
    const trechos = detectar(recorte, audio.taxa, criarDetector);
    return [{
      marcacao: marcacao.marcacao, pedido, trechos, palavra, palavraFim, deteccao_ms: agora() - comeco,
      esperado: esperadoDaMarcacao(marcacao, pedido ?? { frase: { palavra, palavra_fim: palavraFim } }),
    }];
  });
}

export async function avaliarGravacoes({ perfis, sinal }, { armazem, criarDetector, transcrever, conferir, agora }) {
  const cancelado = { estado: "cancelado" };
  const lista = await armazem.listar({});
  const ilegiveis = [...lista.ilegiveis];
  const motores = perfis.map((perfil) => ({ perfil, transcrever: transcrever(perfil), itens: [] }));
  let gravacoes = 0;
  let semRevisao = 0;
  for (const gravacao of lista.gravacoes) {
    if (sinal?.aborted) return cancelado;
    if (!gravacao.audio) continue;
    if (!gravacao.revisao?.marcacoes.length) {
      semRevisao += 1;
      continue;
    }
    let preparados;
    try {
      const audio = await armazem.lerAudio(gravacao.dados.gravacao_id);
      preparados = audio && prepararItens(gravacao, audio, { criarDetector, agora }).map((item) => ({ ...item, taxa: audio.taxa }));
    } catch {
      preparados = undefined;
    }
    if (!preparados) {
      ilegiveis.push(gravacao.dados.gravacao_id);
      continue;
    }
    if (!preparados.length) continue;
    gravacoes += 1;
    for (const motor of motores) {
      for (const { marcacao, pedido, trechos, taxa, palavra, palavraFim, esperado, deteccao_ms } of preparados) {
        const comeco = agora();
        const ouvido = await ouvir(trechos, { taxa, sinal, transcrever: motor.transcrever, palavra, palavraFim });
        const transcricaoMs = agora() - comeco;
        if (sinal?.aborted) return cancelado;
        const conferencia = pedido && ouvido.obtido
          ? await conferirPlano(conferir, ouvido.obtido, pedido.contexto) : undefined;
        motor.itens.push({
          marcacao, esperado, ...ouvido, conferencia, deteccao_ms,
          ...(trechos.length && { transcricao_ms: transcricaoMs }),
        });
      }
    }
  }
  if (!gravacoes) return { estado: "sem_gravacao_revisada", sem_revisao: semRevisao, ilegiveis };
  return {
    estado: "avaliado", perfis: motores.map(({ perfil, itens }) => ({ perfil, ...resumirAvaliacao(itens) })),
    gravacoes, sem_revisao: semRevisao, ilegiveis,
  };
}
