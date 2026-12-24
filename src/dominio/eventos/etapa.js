/**
 * Etapa do evento (etapa.md#etapa-inicial-e-acesso). Todo evento tem a passagem de som, sempre liberada, que
 * não é gravada: evento anterior vale como em passagem de som sem ser reescrito. A etapa só restringe.
 */
import { trocasAutomaticas } from "./troca-evento.js";
import { resolverEventoAtual } from "./resolver-evento-atual.js";

export const ID_ETAPA_PASSAGEM = "passagem-de-som";
export const NOME_ETAPA_PASSAGEM = "Passagem de som";
export const ACESSOS_ETAPA = Object.freeze(["liberado", "restrito"]);

const EFEITOS = Object.freeze({
  liberado: "Etapa liberada: cada pessoa comanda o que a concessão dela permite.",
  restrito: "Etapa restrita: pela voz, só o operador de mesa envia comandos. O terminal não é limitado pela etapa.",
});

/** Etapa gravada sem acesso vale como restrita: não há padrão presumido para liberar. */
export function etapaComAcesso(evento, { id, nome, acesso }) {
  const liberada = id === ID_ETAPA_PASSAGEM || acesso === "liberado";
  return { id, evento, nome, acesso: liberada ? "liberado" : "restrito" };
}

/** Etapas gravadas mais a passagem de som, ordenadas por ID. */
export function etapasDoEvento(evento, gravadas) {
  const todas = gravadas.some(({ id }) => id === ID_ETAPA_PASSAGEM)
    ? gravadas : [...gravadas, { id: ID_ETAPA_PASSAGEM, nome: NOME_ETAPA_PASSAGEM }];
  return todas.map((etapa) => etapaComAcesso(evento, etapa)).sort((a, b) => (a.id < b.id ? -1 : Number(a.id > b.id)));
}

export const efeitoDaEtapa = ({ acesso }) => EFEITOS[acesso];

export const explicarEtapaRestrita = ({ nome }) => `A etapa atual (${nome}) é restrita: agora só o operador de mesa `
  + `envia comandos. Nada foi alterado. Peça ao operador ou aguarde a troca para uma etapa liberada.`;

const textoExato = (valor) => typeof valor === "string" && valor.trim() !== "" && valor.trim() === valor;

/** Forma do pedido de cada ação de etapa, igual nos dois armazenamentos. */
export function pedidoDeEtapaValido(acao, { evento, id, nome, acesso }) {
  const eventoOpcional = acao === "atual" || acao === "trocar";
  return (textoExato(evento) || (eventoOpcional && evento === undefined))
    && (acao === "listar" || acao === "atual" || textoExato(id))
    && (!["criar", "renomear"].includes(acao) || textoExato(nome))
    && (!["criar", "definir_acesso"].includes(acao) || ACESSOS_ETAPA.includes(acesso));
}

/** Motivo para não criar, renomear, excluir ou restringir a passagem de som, ou `undefined`. */
export function recusaNaPassagem(acao, { id, acesso }) {
  if (id !== ID_ETAPA_PASSAGEM) return undefined;
  if (acao === "criar") return "etapa_ja_existe";
  if (acao === "renomear" || acao === "excluir") return "etapa_inicial_fixa";
  return acao === "definir_acesso" && acesso !== "liberado" ? "passagem_sempre_liberada" : undefined;
}

/**
 * A etapa trocada vale enquanto o evento dela segue atual desde a troca, sem intervalo em outro contexto.
 * `registro` é `{ evento, etapa, desde }` e `dados` são os do calendário.
 */
export function registroDaEtapaVigente(registro, dados, agora, fuso) {
  if (!registro || resolverEventoAtual(dados, agora, fuso).evento !== registro.evento) return undefined;
  const observado = { origem: "manual", evento: registro.evento, em: registro.desde };
  const interrompida = trocasAutomaticas(observado, dados, agora, fuso)
    .some(({ novo }) => novo.evento !== registro.evento);
  return interrompida ? undefined : registro;
}
