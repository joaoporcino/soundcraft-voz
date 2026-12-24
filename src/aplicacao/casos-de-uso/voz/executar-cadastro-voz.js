/**
 * Pedido de cadastro por voz com desfecho no histórico. Sem registro disponível nada é executado, porque o
 * resultado ficaria invisível. Recebe o plano já interpretado; a transcrição não chega aqui.
 */
import { DESFECHOS_CADASTRO, referenciasDoCadastro } from "../../../dominio/analise/registro-operacional.js";

const codigo = (valor, padrao) => (typeof valor === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(valor) ? valor : padrao);
const SEM_MOTIVO = Object.freeze({ recusado: "recusa_sem_motivo", duvida: "duvida", falha: "falha_execucao" });

function desfecho(resposta) {
  const resultado = DESFECHOS_CADASTRO.includes(resposta?.estado) ? resposta.estado : "falha";
  if (resultado === "concluido") return { resultado };
  return { resultado, motivo: codigo(resposta?.motivo, SEM_MOTIVO[resultado]) };
}

/** Recusas que pedem do operador mais do que o código; a explicação não vai ao histórico. */
const EXPLICACOES = Object.freeze({
  etapa_restrita: "A etapa atual é restrita: agora só o operador de mesa envia comandos. "
    + "Peça ao operador ou aguarde a troca para uma etapa liberada.",
  troca_nao_confirmada: "A troca de etapa não foi confirmada: a mesa pode ter recebido parte das configurações. "
    + "A etapa anterior continua valendo e nada foi reenviado. Confira a mesa antes de pedir de novo.",
  evento_sem_operador: "O evento não tem operador de mesa: selecioná-lo deixaria a mesa sem quem a comande. "
    + "O que veio antes no pedido ficou gravado.",
});

/** Executa em ordem e para na primeira ação não concluída; as anteriores permanecem. */
async function executarAcoes(acoes, executar) {
  const feitas = [];
  for (const [indice, acao] of acoes.entries()) {
    let resposta;
    try {
      resposta = await executar(structuredClone(acao));
    } catch {
      resposta = { estado: "falha", motivo: "resultado_desconhecido" };
    }
    const atual = desfecho(resposta);
    feitas.push({
      posicao: indice + 1, operacao: acao.operacao_id, ...atual,
      referencias: referenciasDoCadastro({ ...acao.parametros, ...resposta?.referencias }),
    });
    if (atual.resultado !== "concluido") return { ...atual, acoes: feitas };
  }
  return { resultado: "concluido", acoes: feitas };
}

export async function executarCadastroVoz(
  { pedidoId, iniciadoEm, pessoa, canal, plano, ciclos = [] },
  { abrirRegistro, executar },
) {
  let gravar;
  try {
    gravar = await abrirRegistro?.();
  } catch {
    gravar = undefined;
  }
  if (typeof gravar !== "function") return { estado: "recusado", motivo: "registro_indisponivel" };

  let resumo;
  if (plano?.estado === "proposta" && plano.acoes?.length) resumo = await executarAcoes(plano.acoes, executar);
  else if (plano?.estado === "duvida") resumo = { ...desfecho(plano), acoes: [] };
  else resumo = { resultado: "falha", motivo: codigo(plano?.estado, "plano_invalido"), acoes: [] };

  const { resultado, motivo, acoes } = resumo;
  const explicacao = Object.hasOwn(EXPLICACOES, motivo ?? "") ? { explicacao: EXPLICACOES[motivo] } : {};
  const resposta = {
    estado: resultado, ...(motivo === undefined ? {} : { motivo }), ...explicacao, pedido_id: pedidoId, acoes,
  };
  try {
    await gravar({
      tipo: "cadastro_voz", pedido_id: pedidoId, iniciado_em: iniciadoEm, pessoa_id: pessoa, canal_origem: canal,
      resultado, motivo, acoes, ciclos,
    });
  } catch {
    return { ...resposta, registro: "falha_registro" };
  }
  return resposta;
}
