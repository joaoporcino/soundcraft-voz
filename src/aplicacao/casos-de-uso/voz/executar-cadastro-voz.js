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
  const temConsulta = publicavel.acoes?.some(({ consulta }) => consulta);
  const temReferencias = publicavel.acoes?.some(({ referencias }) => Object.keys(referencias ?? {}).length);
  if (!temConsulta && !temReferencias) return publicavel;
  let autorizado = false;
  try { autorizado = verificarConsulta?.() === true; } catch { /* falha fechada */ }
  if (autorizado) return publicavel;
  return { ...publicavel, ...(temConsulta ? { estado: "recusado", motivo: "consulta_nao_autorizada" } : {}),
    acoes: publicavel.acoes.map((acao) => { const copia = { ...acao, referencias: {} }; delete copia.consulta; return copia; }) };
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

const INTERROMPE_TUDO = new Set([
  "cancelado", "contexto_obsoleto", "origem_alterada", "conexao_alterada",
  "confirmacao_ausente", "confirmacao_negada", "confirmacao_nao_obtida", "registro_indisponivel",
]);

/** Dependências técnicas explícitas são referências a resultados criados em posições anteriores. */
function dependencias(acao) {
  return Object.values(acao.parametros ?? {}).flatMap((valor) => (
    valor && typeof valor === "object" && Number.isInteger(valor.acao) ? [valor.acao] : []
  ));
}

const pendente = (acao, indice, motivo) => ({ posicao: indice + 1, operacao: acao.operacao_id, ...(motivo && { motivo }) });

/** Continuar após recusa sem efeito usa o critério técnico expressamente autorizado pelo usuário. */
async function executarAcoes(acoes, executar) {
  const feitas = [];
  const concluidas = new Set();
  const pendentes = [];
  let primeiraRecusa;
  for (const [indice, acao] of acoes.entries()) {
    if (dependencias(acao).some((posicao) => !concluidas.has(posicao))) {
      pendentes.push(pendente(acao, indice, "dependencia_nao_concluida"));
      continue;
    }
    let resposta;
    try {
      resposta = bloqueadaPorPoliticaAcl(acao.operacao_id)
        ? { estado: "recusado", motivo: "politica_acl_pendente", semEfeito: true }
        : await executar(structuredClone(acao));
    } catch {
      resposta = { estado: "falha", motivo: "resultado_desconhecido" };
    }
    const atual = desfecho(resposta);
    feitas.push({
      posicao: indice + 1, operacao: acao.operacao_id, ...atual,
      referencias: resposta?.consulta ? {} : referenciasDoCadastro(resposta?.referencias),
      ...(resposta?.consulta && { consulta: structuredClone(resposta.consulta) }),
    });
    if (atual.resultado === "concluido") concluidas.add(indice + 1);
    if (atual.resultado === "concluido" && acao.operacao_id === "conexao_mesa_salvar" && indice + 1 < acoes.length) {
      return { resultado: "recusado", motivo: "conexao_alterada", acoes: feitas,
        pendentes: [...pendentes, ...acoes.slice(indice + 1).map((item, deslocamento) => pendente(item, indice + 1 + deslocamento))] };
    }
    if (atual.resultado !== "concluido") {
      const detalhe = { ...atual, explicacao: resposta?.explicacao, permissao: resposta?.permissao };
      if (atual.resultado === "recusado" && resposta?.semEfeito === true && !INTERROMPE_TUDO.has(atual.motivo)) {
        primeiraRecusa ??= detalhe;
        continue;
      }
      return { ...detalhe, acoes: feitas,
        pendentes: [...pendentes, ...acoes.slice(indice + 1).map((item, deslocamento) => pendente(item, indice + 1 + deslocamento))] };
    }
  }
  return { ...(primeiraRecusa ?? { resultado: "concluido" }), acoes: feitas, pendentes };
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
  const explicacao = resumo.explicacao ?? EXPLICACOES[motivo];
  const resposta = {
    estado: resultado, ...(motivo === undefined ? {} : { motivo }), ...(explicacao && { explicacao }),
    ...(resumo.permissao && { permissao: resumo.permissao }), pedido_id: pedidoId, acoes,
    ...(resumo.pendentes?.length && { pendentes: resumo.pendentes }),
  };
  try {
    await gravar({
      tipo: "cadastro_voz", pedido_id: pedidoId, iniciado_em: iniciadoEm, pessoa_id: pessoa, canal_origem: canal,
      resultado, motivo, acoes: acoes.map((acao) => { const copia = { ...acao, referencias: {} }; delete copia.consulta; return copia; }), ciclos,
    });
  } catch {
    return { ...resposta, registro: "falha_registro" };
  }
  return resposta;
}
