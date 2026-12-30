/**
 * Uma ação do plano de cadastro: confere vigência e concessão, preenche os parâmetros locais, grava pela
 * operação do catálogo e classifica o desfecho. Nada é repetido.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md.
 */
import { ID_PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";
import { ehEscala } from "./apoio/guarda-cadastro.js";
import { PARAMETROS_LOCAIS } from "./apoio/parametros-locais-cadastro.js";

/** Recusas que o domínio levanta antes de gravar. Qualquer outro motivo deixa o efeito desconhecido. */
const RECUSAS = new Set([
  "alteracao_invalida", "conflito_revisao", "entrada_ocupada", "equipamento_invalido", "fonte_ambigua",
  "id_reservado", "limite_revisao", "mesa_nao_encontrada_ou_inativa", "negado", "nome_duplicado", "acesso_negado",
  "evento_nao_encontrado", "pessoa_fora_do_evento", "pessoa_ausente_ou_inativa", "perfil_ja_atribuido",
  "perfil_nao_atribuido",
  "nome_invalido", "parametro_invalido", "porta_invalida", "repositorio_ocupado",
  "ultimo_administrador", "vinculo_em_uso", "participacao_ambigua", "uso_nao_encontrado",
  "etapa_nao_encontrada", "evento_nao_e_o_atual", "sem_evento_atual",
  "nao_encontrado",
  "campos_nao_autorizados",
  "equipamento_inexistente", "equipamento_inativo", "porta_inexistente", "sentido_invalido",
  "extremidades_iguais", "conexao_ja_existe", "porta_ja_conectada",
  "escopo_invalido", "revisao_invalida", "alcance_invalido", "papel_invalido", "evento_invalido",
  // Etapa com configurações sem porta de mesa composta: nada é trocado.
  "mesa_indisponivel",
]);
const RECUSAS_VINCULOS = new Map([
  ["opção de papel já cadastrada", "papel_duplicado"],
  ["opção de equipamento já cadastrada", "equipamento_duplicado"],
  ["pessoa já cadastrada na equipe", "integrante_duplicado"],
  ["papel não associado à pessoa", "papel_nao_associado"],
  ["equipamento não associado à pessoa", "equipamento_nao_associado"],
  ["integrante não encontrado", "integrante_nao_encontrado"],
]);
const recusado = (motivo) => ({ estado: "recusado", motivo });

/** Operações explicitamente classificadas como administrativas, nunca por decisão do intérprete. */
const EXIGEM_CONFIRMACAO = new Set([
  "papel_excluir", "equipe_excluir", "evento_excluir", "equipe_remover_integrante", "evento_remover_participante",
  "pessoa_associar_papel", "pessoa_remover_papel", "pessoa_inativar", "equipamento_inativar",
  "pessoa_reativar", "equipamento_reativar",
  "conexao_mesa_salvar", "conexao_portas_conectar",
  "acl_conceder", "acl_revogar",
]);
const ACESSO_POR_PAPEL = new Set([
  "equipe_adicionar_integrante", "evento_adicionar_participante",
]);

function exigeConfirmacao(operacao, parametros) {
  if (EXIGEM_CONFIRMACAO.has(operacao)) return true;
  if (ACESSO_POR_PAPEL.has(operacao)) return parametros.papel !== undefined;
  return ["papel_cadastrar", "papel_atualizar"].includes(operacao)
    && [parametros.id, parametros.codigo].includes(ID_PAPEL_ADMINISTRADOR);
}

/** A espera é cancelável mesmo se a porta não resolver. Resposta tardia jamais autoriza efeito. */
async function confirmarAcao(portas, desafio) {
  const { sinal, confirmar } = portas;
  if (sinal?.aborted) return recusado("cancelado");
  if (typeof confirmar !== "function") return recusado("confirmacao_ausente");
  let aoAbortar;
  try {
    const cancelamento = sinal && new Promise((resolve) => {
      aoAbortar = () => resolve(false);
      sinal.addEventListener("abort", aoAbortar, { once: true });
      if (sinal.aborted) aoAbortar();
    });
    const resposta = Promise.resolve().then(() => sinal?.aborted ? false : confirmar(structuredClone(desafio)));
    const aceita = await (cancelamento ? Promise.race([resposta, cancelamento]) : resposta);
    if (sinal?.aborted) return recusado("cancelado");
    return aceita === true ? null : recusado("confirmacao_negada");
  } catch {
    return recusado(sinal?.aborted ? "cancelado" : "confirmacao_nao_obtida");
  } finally {
    if (aoAbortar) sinal.removeEventListener("abort", aoAbortar);
  }
}

/** `criados` guarda, por posição, o ID que cada ação anterior criou. */
function resolverReferencias(parametros, criados) {
  const resolvidos = {};
  for (const [nome, valor] of Object.entries(parametros)) {
    if (valor === null || typeof valor !== "object") resolvidos[nome] = valor;
    else {
      const id = valor.acao === undefined ? valor.id : criados.get(valor.acao);
      if (id === undefined) return null;
      resolvidos[nome] = id;
    }
  }
  return resolvidos;
}

/** Só a carga que falhou seguramente não alterou a mesa; observada ou indeterminada pode ter alterado. */
function classificarTrocaNaoConfirmada(tentativas) {
  return tentativas.length && tentativas.every(({ estado }) => estado === "falhou")
    ? recusado(tentativas[0].motivo) : { estado: "falha", motivo: "troca_nao_confirmada" };
}

function classificar({ sucesso, motivo, estado, tentativas = [] } = {}) {
  if (sucesso === true) return { estado: "concluido" };
  if (estado === "nao_confirmada") return classificarTrocaNaoConfirmada(tentativas);
  const codigo = typeof motivo === "string" ? motivo.split(":")[0] : undefined;
  if (RECUSAS_VINCULOS.has(codigo)) return recusado(RECUSAS_VINCULOS.get(codigo));
  if (codigo === "atributo_invalido" || RECUSAS.has(codigo)) return recusado(codigo);
  return { estado: "falha", motivo: "resultado_desconhecido" };
}

export async function executarAcaoCadastro({ acao, criados }, portas) {
  const { operacao_id: operacao, posicao } = acao;
  if (!Object.hasOwn(PARAMETROS_LOCAIS, operacao)) return recusado("operacao_sem_voz");
  const etapaEscrita = ["evento_etapa_criar", "evento_etapa_renomear"].includes(operacao);
  const escala = ehEscala(operacao) || etapaEscrita || operacao === "conexao_portas_conectar";
  const conferir = async (contextoEstrito = escala) => {
    if (portas.sinal?.aborted) return recusado("cancelado");
    if (await portas.vigente(contextoEstrito) !== true) return recusado("contexto_obsoleto");
    if (await portas.permitido(operacao) !== true) {
      const recusa = portas.motivoDaNegacao?.();
      return typeof recusa === "object" && recusa !== null ? { estado: "recusado", ...recusa } : recusado(recusa ?? "negado");
    }
    if (etapaEscrita && await portas.vigente(contextoEstrito) !== true) {
      return recusado("contexto_obsoleto");
    }
    return portas.sinal?.aborted ? recusado("cancelado") : null;
  };
  const recusaInicial = await conferir();
  if (recusaInicial) return recusaInicial;
  const ditos = resolverReferencias(acao.parametros, criados);
  if (!ditos) return { estado: "falha", motivo: "referencia_invalida" };
  if (operacao === "evento_etapa_renomear") {
    const etapa = acao.parametros.id;
    if (!etapa || typeof etapa !== "object" || etapa.tipo !== "modelo.etapa_em_evento"
      || typeof etapa.escopo !== "string" || etapa.escopo !== ditos.evento) return recusado("etapa_nao_encontrada");
  }
  if (operacao === "conexao_portas_conectar") {
    for (const sufixo of ["a", "b"]) {
      const porta = acao.parametros[`porta-${sufixo}`];
      if (!porta || typeof porta !== "object" || porta.tipo !== "modelo.porta_equipamento"
        || typeof porta.escopo !== "string" || porta.escopo !== ditos[`equipamento-${sufixo}`]) return recusado("porta_inexistente");
    }
  }
  const preparado = PARAMETROS_LOCAIS[operacao](ditos, portas);
  if (preparado.estado) return preparado;

  const { parametros } = preparado;
  if (exigeConfirmacao(operacao, parametros)) {
    const recusa = await confirmarAcao(portas, { posicao, operacao, parametros });
    if (recusa) return recusa;
    // A aprovação vale para o contexto apresentado; trocar o evento durante a espera a invalida.
    const recusaPosterior = await conferir(true);
    if (recusaPosterior) return recusaPosterior;
    const atualizado = PARAMETROS_LOCAIS[operacao](ditos, portas);
    if (atualizado.estado) return atualizado;
    if (JSON.stringify(atualizado.parametros) !== JSON.stringify(parametros)) return recusado("contexto_obsoleto");
  }
  const publicado = await portas.despachar(operacao, parametros);
  const resposta = classificar(publicado);
  if (publicado?.permissao) return { ...resposta, permissao: publicado.permissao };
  if (resposta.estado !== "concluido") return resposta;
  if (publicado?.consulta) {
    const recusaPosterior = await conferir(true);
    if (recusaPosterior) return recusaPosterior;
  } else portas.atualizarRevisao?.();
  // O plano só aceita referência à ação que cria; guardar o ID das demais não tem efeito.
  if (parametros.id !== undefined) criados.set(posicao, parametros.id);
  let referencias = {};
  try { referencias = portas.referenciasPublicaveis?.(operacao, parametros) ?? {}; } catch { /* falha fechada */ }
  return { ...resposta, referencias,
    ...(publicado?.consulta && { consulta: structuredClone(publicado.consulta) }) };
}
