/** Avaliação das gravações revisadas com o Parakeet local; não monta microfone, mesa nem Jev. */
import { avaliarGravacoes, conferirPlanoGuardado } from "../aplicacao/casos-de-uso/voz/index.js";
import { comApelido } from "../harness/alvo-ambiguo.js";
import { analisarPedidoControle, conferirPlanoControle, ehAcaoDeControle, listaPendente } from "../harness/valores-controle.js";
import { conferirPlanoNivel } from "../harness/valores-nivel.js";
import { analisarPedidoProcessamento, conferirPlanoProcessamento } from "../harness/valores-processamento.js";
import { criarSessaoParakeet } from "../integracoes/adapters/parakeet-local.js";
import { configuracaoEfetivaServicoVoz } from "./configuracao-servico-voz.js";
import { ajustesDeAudio, criarDetectorDaEscuta, criarTranscricao } from "./voz-residente.js";

const HARNESS = Object.freeze({
  analisarPedidoControle, analisarPedidoProcessamento, comApelido, conferirPlanoControle, conferirPlanoNivel,
  conferirPlanoProcessamento, ehAcaoDeControle, listaPendente,
});

export async function avaliarGravacoesLocais({ perfis, limiarDbfs, filtroDetector, sinal }, {
  banco, ambiente, armazem, criarSessao = criarSessaoParakeet,
}) {
  const padrao = ajustesDeAudio(ambiente);
  if (padrao.falha) return padrao.falha;
  const { python, modelo } = configuracaoEfetivaServicoVoz({
    servico: banco.servicoVoz.consultar(), ambiente, credencialJev: "nao_consultada",
  });
  if (!python || !modelo) return { estado: "recusado", motivo: "configuracao_voz_incompleta" };
  const abertas = [];
  try {
    return await avaliarGravacoes({ perfis: perfis ?? [padrao.perfilAudio ?? "original"], sinal }, {
      armazem, agora: () => performance.now(),
      criarDetector: criarDetectorDaEscuta(limiarDbfs ?? padrao.limiarDbfs, filtroDetector ?? padrao.filtroDetector),
      transcrever(perfilAudio) {
        const transcricao = criarTranscricao({ criarSessao, python, modelo, perfilAudio });
        abertas.push(transcricao);
        return ({ sinal: pedido = new AbortController().signal, ...audio }) => transcricao.transcrever({ ...audio, sinal: pedido });
      },
      conferir: (pedido) => conferirPlanoGuardado(pedido, HARNESS),
    });
  } finally {
    await Promise.allSettled(abertas.map((transcricao) => transcricao.encerrar()));
  }
}
