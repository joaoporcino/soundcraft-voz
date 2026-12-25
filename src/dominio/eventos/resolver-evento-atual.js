/**
 * Evento atual e suas transições (calendario.md). Funções puras sobre os dados lidos, o instante e o fuso:
 * `{ ocorrencias, selecaoEvento, limiteHoras }`. O evento atual nunca é gravado.
 */
import { instanteLocal, situacaoOcorrencia } from "./ocorrencia.js";

const HORA = 3_600_000;
const utc = (instante) => new Date(instante).toISOString();

const vigente = (ocorrencias, agora, fuso) => ocorrencias.find((item) => item.encerradaEm === undefined
  && instanteLocal(item.inicio, fuso) <= agora && agora < instanteLocal(item.fim, fuso));

/** Quando a seleção acaba sem novos pedidos: a inatividade ou o fim da ocorrência em que foi feita. */
export function expiracaoSelecao({ ocorrencias, selecaoEvento, limiteHoras }, fuso, pedidoEm = -Infinity) {
  const inatividade = Math.max(Date.parse(selecaoEvento.ultimoPedidoEm), pedidoEm) + limiteHoras * HORA;
  const ocorrencia = ocorrencias.find((item) => item.id === selecaoEvento.ocorrencia);
  return utc(ocorrencia ? Math.min(inatividade, instanteLocal(ocorrencia.fim, fuso)) : inatividade);
}

/** Motivo pelo qual a seleção gravada não vale mais, ou `undefined`. */
function descarte(dados, agora, fuso) {
  const { ocorrencias, selecaoEvento } = dados;
  // PU-41: a ocorrência que passou a valer depois da seleção assume, e a seleção não volta.
  const selecionada = Date.parse(selecaoEvento.selecionadoEm);
  if (ocorrencias.some((item) => {
    const desde = Date.parse(item.vigenteDesde);
    return selecionada < desde && desde <= agora;
  })) return "substituida";
  // PU-45: a seleção feita durante uma ocorrência acaba com ela.
  if (selecaoEvento.ocorrencia !== undefined) {
    const ocorrencia = ocorrencias.find((item) => item.id === selecaoEvento.ocorrencia);
    if (!ocorrencia || situacaoOcorrencia(ocorrencia, agora, fuso) === "encerrada") return "fim_da_ocorrencia";
  }
  const { limiteHoras } = dados;
  return agora >= Date.parse(selecaoEvento.ultimoPedidoEm) + limiteHoras * HORA ? "vencida" : undefined;
}

export function resolverEventoAtual(dados, agora, fuso) {
  const { ocorrencias, selecaoEvento } = dados;
  const motivo = selecaoEvento ? descarte(dados, agora, fuso) : undefined;
  if (selecaoEvento && motivo === undefined) return { origem: "manual", evento: selecaoEvento.evento, selecao: selecaoEvento };
  const descartada = motivo === undefined ? {} : { descarte: motivo };
  const ocorrencia = vigente(ocorrencias, agora, fuso);
  if (ocorrencia) return { origem: "ocorrencia", evento: ocorrencia.evento, ocorrencia, ...descartada };
  return { origem: "padrao", ...descartada };
}

/**
 * Pedido explícito de seleção. Durante uma ocorrência, outro evento vale até o fim dela (PU-45) e o próprio
 * evento da ocorrência desfaz a troca.
 */
export function selecionarEvento(dados, evento, agora, fuso) {
  const ocorrencia = vigente(dados.ocorrencias, agora, fuso);
  const atual = resolverEventoAtual(dados, agora, fuso);
  if (ocorrencia?.evento === evento) {
    return { estado: atual.origem === "manual" ? "evento_selecionado" : "inalterado", selecaoEvento: null };
  }
  const selecionadoEm = atual.origem === "manual" && atual.evento === evento ? atual.selecao.selecionadoEm : utc(agora);
  return {
    estado: "evento_selecionado",
    selecaoEvento: {
      evento, selecionadoEm, ultimoPedidoEm: utc(agora), ...(ocorrencia ? { ocorrencia: ocorrencia.id } : {}),
    },
  };
}

/** `evento_encerrar`: descarta a seleção e encerra a ocorrência em andamento. */
export function encerrarEventoAtual(dados, { evento }, agora, fuso) {
  const atual = resolverEventoAtual(dados, agora, fuso);
  if (atual.origem === "padrao") return { estado: "inalterado" };
  if (evento !== undefined && evento !== atual.evento) throw new RangeError("evento_divergente");
  return {
    estado: "evento_encerrado",
    anterior: { evento: atual.evento, origem: atual.origem },
    selecaoEvento: null,
    ocorrencias: dados.ocorrencias.map((item) => (situacaoOcorrencia(item, agora, fuso) === "em_andamento"
      ? { ...item, encerradaEm: utc(agora), revisao: item.revisao + 1 } : item)),
  };
}

/**
 * Marca de um pedido aceito que chegou em `instante`. Devolve a seleção renovada, ou `null` quando não há o
 * que gravar: pedido depois do prazo não revive a seleção.
 */
export function marcarPedido(dados, instante, fuso) {
  const atual = resolverEventoAtual(dados, instante, fuso);
  if (atual.origem !== "manual" || Date.parse(atual.selecao.ultimoPedidoEm) >= instante) return null;
  return { ...atual.selecao, ultimoPedidoEm: utc(instante) };
}

/** PU-44, residente de voz: o marcador da sessão anterior indica queda e descarta a seleção. */
export function iniciarSessaoServico({ selecaoEvento, sessaoServico }, agora) {
  return { selecaoEvento: sessaoServico ? null : selecaoEvento, sessaoServico: { iniciadaEm: utc(agora) } };
}

/** O serviço que não chegou a escutar não descarta a seleção: vale como comando avulso. */
export function encerrarSessaoServico({ selecaoEvento }, escutou) {
  return { selecaoEvento: escutou ? null : selecaoEvento, sessaoServico: null };
}
