/**
 * Pedido de cadastro por voz com desfecho no histórico. Sem registro disponível nada é executado, porque o
 * resultado ficaria invisível. Recebe o plano já interpretado; a transcrição não chega aqui.
 */
import { DESFECHOS_CADASTRO, referenciasDoCadastro } from "../../../dominio/analise/registro-operacional.js";
import { bloqueadaPorPoliticaAcl } from "./apoio/parametros-locais-cadastro.js";

const codigo = (valor, padrao) => (typeof valor === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(valor) ? valor : padrao);
const SEM_MOTIVO = Object.freeze({ recusado: "recusa_sem_motivo", duvida: "duvida", falha: "falha_execucao" });

/** Consumidores chamam imediatamente antes de publicar; o verificador nunca sai na resposta. */
export function prepararDivulgacaoConsulta(resultado) {
  const { verificarConsulta, ...publicavel } = resultado;
  if (!publicavel.acoes?.some(({ consulta }) => consulta)) return publicavel;
  let autorizado = false;
  try { autorizado = verificarConsulta?.() === true; } catch { /* falha fechada */ }
  if (autorizado) return publicavel;
  return { ...publicavel, estado: "recusado", motivo: "consulta_nao_autorizada",
    acoes: publicavel.acoes.map((acao) => { const copia = { ...acao }; delete copia.consulta; return copia; }) };
}

function desfecho(resposta) {
  const resultado = DESFECHOS_CADASTRO.includes(resposta?.estado) ? resposta.estado : "falha";
  if (resultado === "concluido") return { resultado };
  return { resultado, motivo: codigo(resposta?.motivo, SEM_MOTIVO[resultado]) };
}

/** Recusas que pedem do operador mais do que o código; a explicação não vai ao histórico. */
const EXPLICACOES = Object.freeze({
  conexao_alterada: "A conexão foi alterada. Reinicie a escuta antes de executar os pedidos pendentes.",
  troca_nao_confirmada: "A troca de etapa não foi confirmada: a mesa pode ter recebido parte das configurações. "
    + "A etapa anterior continua valendo e nada foi reenviado. Confira a mesa antes de pedir de novo.",
});

/** O plano não comprova independência semântica entre ações de alvos distintos. */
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
      referencias: resposta?.consulta ? {} : referenciasDoCadastro({ ...acao.parametros, ...resposta?.referencias }),
      ...(resposta?.consulta && { consulta: structuredClone(resposta.consulta) }),
    });
    if (atual.resultado === "concluido" && acao.operacao_id === "conexao_mesa_salvar" && indice + 1 < acoes.length) {
      return { resultado: "recusado", motivo: "conexao_alterada", acoes: feitas,
        pendentes: acoes.slice(indice + 1).map(({ operacao_id }, deslocamento) => ({
          posicao: indice + 2 + deslocamento, operacao: operacao_id,
        })) };
    }
    if (atual.resultado !== "concluido") {
      const pendentes = acoes.slice(indice + 1).map(({ operacao_id }, deslocamento) => ({
        posicao: indice + 2 + deslocamento, operacao: operacao_id,
      }));
      return { ...atual, acoes: feitas, pendentes, explicacao: resposta?.explicacao, permissao: resposta?.permissao };
    }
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
  if (plano?.estado === "proposta" && plano.acoes?.length && plano.acoes.some(({ operacao_id }) => bloqueadaPorPoliticaAcl(operacao_id))) {
    resumo = { resultado: "recusado", motivo: "politica_acl_pendente", acoes: [],
      pendentes: plano.acoes.map(({ operacao_id }, indice) => ({ posicao: indice + 1, operacao: operacao_id })) };
  } else if (plano?.estado === "proposta" && plano.acoes?.length) resumo = await executarAcoes(plano.acoes, executar);
  else if (plano?.estado === "duvida") resumo = { ...desfecho(plano), acoes: [] };
  else resumo = { resultado: "falha", motivo: codigo(plano?.estado, "plano_invalido"), acoes: [] };

  const { resultado, motivo, acoes } = resumo;
  const explicacao = resumo.explicacao ?? EXPLICACOES[motivo];
  const resposta = {
    estado: resultado, ...(motivo === undefined ? {} : { motivo }), ...(explicacao && { explicacao }),
    ...(resumo.permissao && { permissao: resumo.permissao }), pedido_id: pedidoId, acoes,
    ...(resumo.pendentes?.length && { pendentes: resumo.pendentes }),
  };
  try {
    await gravar({
      tipo: "cadastro_voz", pedido_id: pedidoId, iniciado_em: iniciadoEm, pessoa_id: pessoa, canal_origem: canal,
      resultado, motivo, acoes: acoes.map((acao) => { const copia = { ...acao }; delete copia.consulta; return copia; }), ciclos,
    });
  } catch {
    return { ...resposta, registro: "falha_registro" };
  }
  return resposta;
}
