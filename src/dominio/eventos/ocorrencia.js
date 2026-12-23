/**
 * Ocorrências do calendário (calendario.md): datas em que um evento vale. `inicio` e `fim` são o horário
 * local da instalação; o fuso e o instante chegam como dados. As recusas lançam o código do contrato.
 */
import { validarId } from "./validacao.js";

const DATA_HORA = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const DIA = 86_400_000;

const recusar = (motivo) => { throw new RangeError(motivo); };

/** O horário local lido como se fosse UTC, ou `null` quando a data ou a hora não existem. */
function partes(valor) {
  const lido = typeof valor === "string" ? DATA_HORA.exec(valor) : null;
  if (!lido) return null;
  const [ano, mes, dia, hora, minuto] = lido.slice(1).map(Number);
  const utc = Date.UTC(ano, mes - 1, dia, hora, minuto);
  return ano >= 1000 && new Date(utc).toISOString().slice(0, 16) === valor ? utc : null;
}

export const dataHoraLocalValida = (valor) => partes(valor) !== null;
export const dataLocalValida = (valor) => typeof valor === "string" && DATA.test(valor) && partes(`${valor}T00:00`) !== null;

function formatador(fuso) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
}

function horarioNoFuso(formato, instante) {
  const p = Object.fromEntries(formato.formatToParts(instante).map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Instante de um horário local; o horário repetido vale na primeira vez e o inexistente é recusado. */
export function instanteLocal(valor, fuso) {
  const utc = partes(valor);
  if (utc === null) recusar("data_invalida");
  const formato = formatador(fuso);
  // Os deslocamentos do dia anterior e do seguinte cobrem a mudança de horário de verão.
  const candidatos = [utc - DIA, utc, utc + DIA]
    .map((referencia) => utc - (partes(horarioNoFuso(formato, referencia)) - referencia))
    .filter((candidato) => horarioNoFuso(formato, candidato) === valor);
  if (!candidatos.length) recusar("horario_inexistente");
  return Math.min(...candidatos);
}

export function periodoDe(inicio, fim, fuso) {
  if (!dataHoraLocalValida(inicio) || !dataHoraLocalValida(fim)) recusar("data_invalida");
  const periodo = { inicio: instanteLocal(inicio, fuso), fim: instanteLocal(fim, fuso) };
  if (periodo.inicio >= periodo.fim) recusar("periodo_invalido");
  return periodo;
}

/** Início incluído e fim excluído; encerrada por pedido não volta a valer. */
export function situacaoOcorrencia(ocorrencia, agora, fuso) {
  if (ocorrencia.encerradaEm !== undefined || agora >= instanteLocal(ocorrencia.fim, fuso)) return "encerrada";
  return agora >= instanteLocal(ocorrencia.inicio, fuso) ? "em_andamento" : "futura";
}

/** PU-43: só a ocorrência encerrada por pedido deixa de ocupar o horário. */
function exigirLivre(ocorrencias, id, periodo, fuso) {
  const sobrepoe = ocorrencias.some((outra) => outra.id !== id && outra.encerradaEm === undefined
    && periodo.inicio < instanteLocal(outra.fim, fuso) && instanteLocal(outra.inicio, fuso) < periodo.fim);
  if (sobrepoe) recusar("ocorrencia_sobreposta");
}

const vigencia = (inicio, agora) => new Date(Math.max(inicio, agora)).toISOString();

export function novaOcorrencia({ id, evento, inicio, fim }, { ocorrencias, eventoExiste, agora, fuso }) {
  if (!eventoExiste) recusar("evento_nao_encontrado");
  validarId(id, "id da ocorrência");
  if (ocorrencias.some((item) => item.id === id)) recusar("ocorrencia_ja_existe");
  const periodo = periodoDe(inicio, fim, fuso);
  if (periodo.fim <= agora) recusar("ocorrencia_no_passado");
  exigirLivre(ocorrencias, id, periodo, fuso);
  return { id, evento, inicio, fim, vigenteDesde: vigencia(periodo.inicio, agora), revisao: 1 };
}

function exigirOcorrencia(ocorrencias, id, revisao) {
  const atual = ocorrencias.find((item) => item.id === id);
  if (!atual) recusar("ocorrencia_nao_encontrada");
  if (atual.revisao !== revisao) recusar("conflito_revisao");
  return atual;
}

/** Devolve a ocorrência alterada, ou a própria quando nada muda. */
export function ocorrenciaAlterada({ id, revisao, inicio, fim }, { ocorrencias, agora, fuso }) {
  const atual = exigirOcorrencia(ocorrencias, id, revisao);
  if (inicio === undefined && fim === undefined) recusar("dados_invalidos");
  const situacao = situacaoOcorrencia(atual, agora, fuso);
  if (situacao === "encerrada") recusar("ocorrencia_encerrada");
  const novo = { inicio: inicio ?? atual.inicio, fim: fim ?? atual.fim };
  if (situacao === "em_andamento" && novo.inicio !== atual.inicio) recusar("ocorrencia_em_andamento");
  const periodo = periodoDe(novo.inicio, novo.fim, fuso);
  if (novo.inicio === atual.inicio && novo.fim === atual.fim) return atual;
  if (periodo.fim <= agora) recusar("ocorrencia_no_passado");
  exigirLivre(ocorrencias, id, periodo, fuso);
  return {
    ...atual, ...novo, revisao: atual.revisao + 1,
    vigenteDesde: novo.inicio === atual.inicio ? atual.vigenteDesde : vigencia(periodo.inicio, agora),
  };
}

export function exigirOcorrenciaRemovivel({ id, revisao }, { ocorrencias, agora, fuso }) {
  const atual = exigirOcorrencia(ocorrencias, id, revisao);
  if (situacaoOcorrencia(atual, agora, fuso) === "em_andamento") recusar("ocorrencia_em_andamento");
  return atual;
}

/** Ocorrências que cruzam o período, com os dois dias inteiros, por `inicio` e `id`. */
export function ocorrenciasNoPeriodo({ de, ate, evento }, { ocorrencias, eventoExiste, agora, fuso }) {
  if (!dataLocalValida(de) || !dataLocalValida(ate)) recusar("data_invalida");
  if (de > ate) recusar("periodo_invalido");
  if (evento !== undefined && !eventoExiste) recusar("evento_nao_encontrado");
  const ordem = (a, b) => (a < b ? -1 : Number(a > b));
  return ocorrencias
    .filter((item) => (evento === undefined || item.evento === evento)
      && item.inicio <= `${ate}T23:59` && item.fim > `${de}T00:00`)
    .sort((a, b) => ordem(a.inicio, b.inicio) || ordem(a.id, b.id))
    .map((item) => ({ ...item, situacao: situacaoOcorrencia(item, agora, fuso) }));
}
