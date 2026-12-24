/**
 * Uma ação do plano de cadastro: confere vigência e concessão, preenche os parâmetros locais, grava pela
 * operação do catálogo e classifica o desfecho. Nada é repetido.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md.
 */
import { PARAMETROS_LOCAIS } from "./apoio/parametros-locais-cadastro.js";

/** Recusas que o domínio levanta antes de gravar. Qualquer outro motivo deixa o efeito desconhecido. */
const RECUSAS = new Set([
  "alteracao_invalida", "conflito_revisao", "entrada_ocupada", "equipamento_invalido", "fonte_ambigua",
  "id_reservado", "limite_revisao", "mesa_nao_encontrada_ou_inativa", "negado", "nome_duplicado",
  "nome_invalido", "parametro_invalido", "porta_invalida", "privilegio_protegido", "repositorio_ocupado",
  "ultimo_administrador", "vinculo_em_uso",
  "etapa_nao_encontrada", "evento_nao_e_o_atual", "sem_evento_atual",
  // Etapa com configurações: a voz não tem a porta da mesa, e nada é trocado.
  "mesa_indisponivel",
]);
/** Por voz, a escala e os usos só mudam no evento que o próprio pedido cria (PU-35 aberta). */
const SO_NO_EVENTO_DO_PEDIDO = new Set(["evento_adicionar_participante", "evento_adicionar_equipamento"]);
const recusado = (motivo) => ({ estado: "recusado", motivo });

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

function classificar({ sucesso, motivo } = {}) {
  if (sucesso === true) return { estado: "concluido" };
  const codigo = typeof motivo === "string" ? motivo.split(":")[0] : undefined;
  if (codigo === "atributo_invalido" || RECUSAS.has(codigo)) return recusado(codigo);
  return { estado: "falha", motivo: "resultado_desconhecido" };
}

export async function executarAcaoCadastro({ acao, criados }, portas) {
  const { operacao_id: operacao, posicao } = acao;
  if (!Object.hasOwn(PARAMETROS_LOCAIS, operacao)) return recusado("operacao_sem_voz");
  if (await portas.vigente() !== true) return recusado("contexto_obsoleto");
  if (await portas.permitido(operacao) !== true) return recusado(portas.motivoDaNegacao?.() ?? "negado");
  if (SO_NO_EVENTO_DO_PEDIDO.has(operacao) && acao.parametros.id?.acao === undefined) {
    return recusado("evento_fora_do_pedido");
  }
  const ditos = resolverReferencias(acao.parametros, criados);
  if (!ditos) return { estado: "falha", motivo: "referencia_invalida" };
  const preparado = PARAMETROS_LOCAIS[operacao](ditos, portas);
  if (preparado.estado) return preparado;

  const { parametros } = preparado;
  const resposta = classificar(await portas.despachar(operacao, parametros));
  if (resposta.estado !== "concluido") return resposta;
  // O plano só aceita referência à ação que cria; guardar o ID das demais não tem efeito.
  if (parametros.id !== undefined) criados.set(posicao, parametros.id);
  // O evento novo nasce com os perfis dos papéis, ou ninguém o comandaria depois de selecionado.
  if (operacao === "evento_criar") await portas.aplicarPerfis(parametros.id);
  return { ...resposta, referencias: parametros };
}
