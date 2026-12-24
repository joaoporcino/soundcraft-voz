/**
 * Conferências e parâmetros de origem local de cada operação de cadastro por voz. Operação sem entrada aqui
 * não é executada por voz. Cada entrada devolve `{ parametros }` ou uma recusa, sem gravar.
 */
import { identificadorDoNome, mesmoNome } from "./identificador-cadastro.js";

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

/** O evento só vira o atual se alguém puder comandá-lo depois. */
function selecionarEvento({ id }, portas) {
  if (!portas.evento(id)) return recusado("evento_nao_encontrado");
  return portas.temOperador(id) === true ? { parametros: { id } } : recusado("evento_sem_operador");
}

/** Só o evento atual; o nome dito, quando houver, precisa ser o dele. */
function encerrarEvento({ evento }, { eventoAtual }) {
  const atual = eventoAtual();
  if (atual === undefined) return recusado("sem_evento_atual");
  return evento === undefined || evento === atual ? { parametros: { evento: atual } }
    : recusado("evento_nao_e_o_atual");
}

export const PARAMETROS_LOCAIS = Object.freeze({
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
  evento_selecionar: selecionarEvento,
  evento_encerrar: encerrarEvento,
});
