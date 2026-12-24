/**
 * Conferências e parâmetros de origem local de cada operação de cadastro por voz. Operação sem entrada aqui
 * não é executada por voz. Cada entrada devolve `{ parametros }` ou uma recusa, sem gravar.
 */
import { ID_PAPEL_ADMINISTRADOR } from "../../../../dominio/acesso/perfis.js";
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

/** Novo nome de um cadastro existente: recusa o que já é de outro, ativo ou inativo. O ID não muda. */
function renomear(tipo, parametros, { existentes }) {
  const { id, nome } = parametros;
  if (!identificadorDoNome(nome)) return recusado("nome_invalido");
  return existentes(tipo).some((item) => item.id !== id && mesmoNome(item.nome, nome))
    ? recusado("nome_duplicado") : { parametros };
}

function atualizarEquipamento(parametros, portas) {
  if (Object.keys(parametros).length < 2) return recusado("alteracao_invalida");
  return parametros.nome === undefined ? { parametros } : renomear("modelo.equipamento", parametros, portas);
}

function removerVinculo({ equipamento }, { mesa, vinculosDe, revisaoVinculos }) {
  const id = mesa();
  const vinculos = vinculosDe(id, equipamento);
  if (vinculos.length !== 1) return recusado(vinculos.length ? "porta_ambigua" : "vinculo_nao_encontrado");
  return { parametros: { mesa: id, equipamento, porta: vinculos[0].porta, revisao: revisaoVinculos(id) } };
}

/** `participante` segue o ID que a operação do catálogo monta a partir do evento e da pessoa. */
function participante({ id, pessoa }, { evento }) {
  return evento(id)?.participantes.find((item) => item.id === `${id}-${pessoa}`);
}

function adicionarParticipante(parametros, portas) {
  if (!portas.evento(parametros.id)) return recusado("evento_nao_encontrado");
  return participante(parametros, portas) ? recusado("participante_duplicado") : { parametros };
}

function adicionarEquipamento(parametros, portas) {
  const { id, equipamento, pessoa, canal } = parametros;
  const evento = portas.evento(id);
  if (!evento) return recusado("evento_nao_encontrado");
  if (pessoa !== undefined && !participante(parametros, portas)) return recusado("participante_nao_encontrado");
  const uso = canal === undefined ? `${id}-${equipamento}` : `${id}-${equipamento}-${canal}`;
  return evento.usosEquipamento.some((item) => item.id === uso) ? recusado("uso_duplicado") : { parametros };
}

/** Alguém ativo como operador de mesa na escala, com o perfil dele concedido no evento. */
function temOperador({ id, participantes }, { pessoasAtivas, concessoes }) {
  const ativas = new Set(pessoasAtivas());
  return participantes.some(({ pessoa, papeis }) => ativas.has(pessoa) && papeis.includes(ID_PAPEL_ADMINISTRADOR))
    && concessoes(ID_PAPEL_ADMINISTRADOR, id).length > 0;
}

/** O evento só vira o atual se alguém puder comandá-lo depois. */
function selecionarEvento({ id }, portas) {
  const evento = portas.evento(id);
  if (!evento) return recusado("evento_nao_encontrado");
  return temOperador(evento, portas) ? { parametros: { id } } : recusado("evento_sem_operador");
}

/** Só o evento atual; o nome dito, quando houver, precisa ser o dele. */
function encerrarEvento({ evento }, { eventoAtual }) {
  const atual = eventoAtual();
  if (atual === undefined) return recusado("sem_evento_atual");
  return evento === undefined || evento === atual ? { parametros: { evento: atual } }
    : recusado("evento_nao_e_o_atual");
}

/** Só a etapa do evento atual, citada pelo nome. */
function trocarEtapa({ id }, { eventoAtual, etapas }) {
  const atual = eventoAtual();
  if (atual === undefined) return recusado("sem_evento_atual");
  return etapas(atual).some((etapa) => etapa.id === id)
    ? { parametros: { evento: atual, id } } : recusado("etapa_nao_encontrada");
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
  pessoa_atualizar: (parametros, portas) => renomear("modelo.pessoa", parametros, portas),
  pessoa_inativar: (parametros) => ({ parametros }),
  equipamento_atualizar: atualizarEquipamento,
  equipamento_inativar: (parametros) => ({ parametros }),
  vinculo_entrada_remover: removerVinculo,
  evento_criar: (parametros, portas) => itemNovo("modelo.evento", parametros, portas),
  evento_adicionar_participante: adicionarParticipante,
  evento_adicionar_equipamento: adicionarEquipamento,
  evento_selecionar: selecionarEvento,
  evento_encerrar: encerrarEvento,
  evento_etapa_trocar: trocarEtapa,
});
