/**
 * Uma ação do plano de cadastro: confere vigência e concessão, preenche os parâmetros locais, grava pela
 * operação do catálogo e classifica o desfecho. Nada é repetido.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md.
 */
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
  const escala = ehEscala(operacao);
  if (await portas.vigente(escala) !== true) return recusado("contexto_obsoleto");
  if (await portas.permitido(operacao) !== true) {
    const recusa = portas.motivoDaNegacao?.();
    return typeof recusa === "object" ? { estado: "recusado", ...recusa } : recusado(recusa ?? "negado");
  }
  const ditos = resolverReferencias(acao.parametros, criados);
  if (!ditos) return { estado: "falha", motivo: "referencia_invalida" };
  const preparado = PARAMETROS_LOCAIS[operacao](ditos, portas);
  if (preparado.estado) return preparado;

  const { parametros } = preparado;
  const publicado = await portas.despachar(operacao, parametros);
  const resposta = classificar(publicado);
  if (publicado?.permissao) return { ...resposta, permissao: publicado.permissao };
  if (resposta.estado !== "concluido") return resposta;
  portas.atualizarRevisao?.();
  // O plano só aceita referência à ação que cria; guardar o ID das demais não tem efeito.
  if (parametros.id !== undefined) criados.set(posicao, parametros.id);
  return { ...resposta, referencias: parametros };
}
