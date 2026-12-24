/**
 * Uma ação do plano de cadastro: confere vigência e concessão, preenche os parâmetros locais, grava pela
 * operação do catálogo e classifica o desfecho. Nada é repetido.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md.
 */
import { identificadorDoNome, mesmoNome } from "./apoio/identificador-cadastro.js";

/** Recusas que o domínio levanta antes de gravar. Qualquer outro motivo deixa o efeito desconhecido. */
const RECUSAS = new Set([
  "alteracao_invalida", "conflito_revisao", "entrada_ocupada", "equipamento_invalido", "fonte_ambigua",
  "limite_revisao", "mesa_nao_encontrada_ou_inativa", "negado", "parametro_invalido", "porta_invalida",
  "repositorio_ocupado", "vinculo_em_uso",
]);
const recusado = (motivo) => ({ estado: "recusado", motivo });

/** Nome novo: recusa homônimo, ativo ou inativo, e deriva o ID. */
function itemNovo(tipo, parametros, { existentes }) {
  const id = identificadorDoNome(parametros.nome);
  if (!id) return recusado("nome_invalido");
  const itens = existentes(tipo);
  if (itens.some(({ nome }) => mesmoNome(nome, parametros.nome))) return recusado("nome_duplicado");
  if (itens.some((item) => item.id === id)) return recusado("id_duplicado");
  return { parametros: { id, ...parametros } };
}

/** Parâmetros de origem local, por operação. Operação sem entrada aqui não é executada por voz. */
const LOCAIS = Object.freeze({
  pessoa_cadastrar: (parametros, portas) => itemNovo("modelo.pessoa", parametros, portas),
  equipamento_cadastrar(parametros, portas) {
    const novo = itemNovo("modelo.equipamento", parametros, portas);
    if (novo.estado) return novo;
    // Microfone e instrumento entregam sinal por uma única porta.
    return { parametros: { ...novo.parametros, porta: "saida", "funcao-audio": "saida" } };
  },
  vinculo_entrada_definir(parametros, { mesa, portasDeSaida, revisaoVinculos }) {
    const portas = portasDeSaida(parametros.equipamento);
    if (portas.length !== 1) return recusado(portas.length ? "porta_ambigua" : "porta_invalida");
    const id = mesa();
    const revisao = revisaoVinculos(id);
    if (revisao === undefined) return recusado("mesa_nao_encontrada_ou_inativa");
    return { parametros: { mesa: id, ...parametros, porta: portas[0], revisao } };
  },
});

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
  if (!Object.hasOwn(LOCAIS, operacao)) return recusado("operacao_sem_voz");
  if (await portas.vigente() !== true) return recusado("contexto_obsoleto");
  if (await portas.permitido(operacao) !== true) return recusado("negado");
  const ditos = resolverReferencias(acao.parametros, criados);
  if (!ditos) return { estado: "falha", motivo: "referencia_invalida" };
  const preparado = LOCAIS[operacao](ditos, portas);
  if (preparado.estado) return preparado;

  const { parametros } = preparado;
  const resposta = classificar(await portas.despachar(operacao, parametros));
  if (resposta.estado !== "concluido") return resposta;
  if (parametros.id !== undefined) criados.set(posicao, parametros.id);
  return { ...resposta, referencias: parametros };
}
