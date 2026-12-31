/**
 * Registro dos comandos de voz: o que cada pedido identificou e em que terminou, sem o que foi dito.
 * Contrato: docs/especificacoes/aplicacao/avaliacao-comandos-voz.md#registro-de-comandos.
 */
import {
  codigo, contagem, exigir, identificadorTecnico, instanteUtc, inteiroPositivo, medida, projetar, texto,
} from "./campos-registro.js";

export const CONSULTAR_COMANDOS = "comandos_voz_consultar";
export const RESUMIR_COMANDOS = "comandos_voz_resumir";
export const TIPOS_PEDIDO = Object.freeze(["som", "leitura", "cadastro", "indefinido"]);
export const ETAPAS_PEDIDO = Object.freeze([
  "escuta", "tipo", "analise_local", "interpretacao", "conferencia", "autorizacao", "execucao",
]);
export const GRUPOS = Object.freeze(["atendido", "parcial", "nao_entendido", "recusado", "falhou", "desconhecido"]);
export const TEMPOS = Object.freeze([
  "fala", "fila", "transcricao", "espera_continuacao", "interpretacao", "execucao", "total",
]);
const REGRAS_CONFERENCIA = ["controle", "nivel", "processamento", "cadastro"];
const RESULTADOS_ACAO = ["concluida", "recusada", "duvida", "falha", "desconhecida", "nao_tentada"];
const DESFAZER = "desfazer_ajuste";
const PRAZO_DESFAZER_MS = 60_000;
const PRAZO_REPETIR_MS = 30_000;

const CONCLUIDOS = new Set(["aplicado_simulado", "concluido", "sem_alteracao", "consultado", "observado"]);
const RECUSADOS = new Set([
  "recusado", "negado", "contexto_obsoleto", "conflito", "invalido", "cancelado", "indisponivel", "escopo_negado",
  "sem_ajuste_para_desfazer",
]);
const NAO_ENTENDIDOS = new Set(["duvida", "frase_vazia"]);
/** Estados e motivos de quem pode ter enviado algo à mesa sem saber o resultado. */
const SEM_CONFIRMACAO = new Set([
  "resultado_desconhecido", "troca_nao_confirmada", "despachante_lancou", "retorno_nao_copiavel", "retorno_desconhecido_ao_cancelar",
]);
export const semConfirmacao = ({ estado, motivo }) => SEM_CONFIRMACAO.has(estado) || SEM_CONFIRMACAO.has(motivo);

const ALVOS = new Set(["canal", "destino", "saida", "efeito", "fonte"]);
const ALVO = /^(?:principal|(?:canal|aux|fx|sub|matriz|linha|player)-\d{1,2})$/;
// Listas fechadas das operações; nome de canal, show, playlist ou faixa não tem lugar aqui.
const OPCOES = Object.freeze({
  estado: ["tocando", "pausado", "parado"], modo: ["manual", "automatico"], unidade: ["pontos"],
  algoritmo: ["reverb", "delay", "chorus", "room"], "grupo-automix": ["a", "b", "nenhum"],
  grupo: ["1", "2", "3", "4", "5", "6", "todos", "efeitos"],
});

/** Reduz os parâmetros de uma ação a números, chaves, alvos por ID e opções de lista fechada. */
export function parametrosDoComando(valores = {}) {
  return Object.fromEntries(Object.entries(valores).filter(([nome, valor]) => /^[a-z][a-z0-9-]{0,39}$/.test(nome)
    && (Number.isFinite(valor) || typeof valor === "boolean"
      || (typeof valor === "string" && (ALVOS.has(nome) ? ALVO.test(valor)
        : Object.hasOwn(OPCOES, nome) && OPCOES[nome].includes(valor))))));
}

/** O resultado de uma ação do laço ou do cadastro nos termos deste registro. */
export function resultadoDaAcao(estado, motivo) {
  if (CONCLUIDOS.has(estado)) return "concluida";
  if (semConfirmacao({ estado, motivo })) return "desconhecida";
  if (NAO_ENTENDIDOS.has(estado)) return "duvida";
  return RECUSADOS.has(estado) ? "recusada" : "falha";
}

export const moeda = (valor) => typeof valor === "string" && /^[A-Z]{3}$/.test(valor);
const umDe = (lista) => (valor) => lista.includes(valor);

function acaoIdentificada(acao, indice) {
  exigir(acao && acao.posicao === indice + 1 && codigo(acao.operacao) && ["local", "interprete"].includes(acao.origem)
    && RESULTADOS_ACAO.includes(acao.resultado));
  const { posicao, operacao, origem, resultado } = acao;
  return { posicao, operacao, origem, resultado, ...projetar(acao, { motivo: codigo }),
    parametros: parametrosDoComando(acao.parametros) };
}

/** Escolha de lista fechada, alvo reduzido a oferecido ou indefinido, ou nada. */
const escolhaFechada = (valor) => typeof valor === "string" && /^[a-z0-9][a-z0-9_]{0,63}$/.test(valor);

function respostaDada(resposta) {
  exigir(resposta && codigo(resposta.pergunta));
  return { pergunta: resposta.pergunta,
    ...projetar(resposta, { escolha: escolhaFechada, confianca: (valor) => medida(valor) && valor <= 1 }) };
}

function chamadaFeita(chamada) {
  exigir(chamada && identificadorTecnico(chamada.provedor) && codigo(chamada.resultado) && medida(chamada.duracao_ms));
  const { provedor, resultado, duracao_ms, custo, respostas } = chamada;
  exigir((custo === undefined || (medida(custo?.valor) && moeda(custo.moeda)))
    && (respostas === undefined || Array.isArray(respostas)));
  return { provedor, resultado, duracao_ms,
    ...projetar(chamada, { modelo: identificadorTecnico, tokens_entrada: contagem, tokens_saida: contagem,
      operacao: codigo, instrucao: identificadorTecnico, bytes_enviados: contagem }),
    ...(respostas && { respostas: respostas.map(respostaDada) }),
    ...(custo && { custo: { valor: custo.valor, moeda: custo.moeda } }) };
}

const numero = (valor) => Number.isFinite(valor);
const ESCUTA = Object.freeze({
  perfil_audio: texto, limiar: (valor) => valor === "automatico" || numero(valor), filtro_detector: texto, ensaio: (valor) => valor === true,
});

/** O que o intérprete podia escolher, só em quantidade, e se o plano dele conferiu com a frase. */
function interpretacaoFeita({ contexto, conferencia }) {
  exigir(conferencia === undefined || conferencia?.resultado === "aceita"
    || (conferencia?.resultado === "recusada" && REGRAS_CONFERENCIA.includes(conferencia.regra)));
  return {
    ...(contexto && { contexto: projetar(contexto, { canais: contagem, destinos: contagem, operacoes: contagem }) }),
    ...(conferencia && { conferencia: { resultado: conferencia.resultado,
      ...(conferencia.resultado === "recusada" && { regra: conferencia.regra }) } }),
  };
}

export function comandoVoz(dados) {
  const { tipo_pedido, etapa_final, resultado, acoes, chamadas, tempos_ms, sinal } = dados;
  exigir(umDe(TIPOS_PEDIDO)(tipo_pedido) && umDe(ETAPAS_PEDIDO)(etapa_final) && codigo(resultado)
    && Array.isArray(acoes) && Array.isArray(chamadas) && tempos_ms && sinal);
  return {
    tipo_pedido, etapa_final, resultado,
    ...projetar(dados, {
      evento_id: texto, pessoa_id: texto, canal_origem: inteiroPositivo, motivo: codigo, gravacao_id: texto,
    }),
    ...interpretacaoFeita(dados),
    acoes: acoes.map(acaoIdentificada),
    tempos_ms: projetar(tempos_ms, Object.fromEntries(TEMPOS.map((nome) => [nome, medida]))),
    chamadas: chamadas.map(chamadaFeita),
    sinal: projetar(sinal, {
      nivel_dbfs: numero, ruido_dbfs: numero, saturado: (valor) => typeof valor === "boolean", ...ESCUTA,
    }),
  };
}

export function sessaoVoz(dados) {
  const { resultado, encerrado_em, vias, contadores, escuta } = dados;
  exigir(resultado === "encerrada" && instanteUtc(encerrado_em) >= instanteUtc(dados.iniciado_em)
    && Array.isArray(vias) && vias.every(inteiroPositivo) && contadores && escuta
    && Object.entries(contadores).every(([nome, total]) => codigo(nome) && contagem(total)));
  return { resultado, encerrado_em, ...projetar(dados, { evento_id: texto, memoria_mb: contagem }), vias: [...vias],
    escuta: projetar(escuta, ESCUTA), contadores: { ...contadores } };
}

/** O grupo do desfecho; o envio sem confirmação prevalece sobre o que já tinha concluído. */
export function grupoDoComando({ resultado, motivo, acoes }) {
  if (CONCLUIDOS.has(resultado)) return "atendido";
  if (semConfirmacao({ estado: resultado, motivo })
    || acoes.some((acao) => acao.resultado === "desconhecida")) return "desconhecido";
  // O cancelamento que chegou depois da última ação não desfez nenhuma.
  if (resultado === "cancelado" && acoes.length && acoes.every((acao) => acao.resultado === "concluida")) return "atendido";
  if (acoes.some((acao) => acao.resultado === "concluida")) return "parcial";
  if (NAO_ENTENDIDOS.has(resultado)) return "nao_entendido";
  return RECUSADOS.has(resultado) ? "recusado" : "falhou";
}

const autor = ({ pessoa_id, canal_origem }) => (pessoa_id !== undefined ? `pessoa:${pessoa_id}`
  : canal_origem !== undefined && `canal:${canal_origem}`);
const ajustou = ({ tipo_pedido, acoes }) => tipo_pedido === "som"
  // O valor que já estava na mesa não entra no histórico do desfazer.
  && acoes.some(({ operacao, resultado, motivo }) => operacao !== DESFAZER && resultado === "concluida" && motivo !== "sem_alteracao");
const desfez = ({ acoes }) => acoes.some(({ operacao, resultado }) => operacao === DESFAZER && resultado === "concluida");

/** Acrescenta grupo e indícios de erro, comparando os pedidos da mesma pessoa; não altera as linhas. */
export function avaliarComandos(registros) {
  const comandos = registros.filter(({ tipo }) => tipo === "comando_voz")
    .map((registro) => ({ ...registro, grupo: grupoDoComando(registro), indicios: [] }))
    .sort((a, b) => instanteUtc(a.iniciado_em) - instanteUtc(b.iniciado_em));
  const anteriores = new Map();
  for (const comando of comandos) {
    const quem = autor(comando);
    if (!quem) continue;
    const lista = anteriores.get(quem) ?? [];
    anteriores.set(quem, [...lista, comando]);
    const passou = (outro) => instanteUtc(comando.iniciado_em) - instanteUtc(outro.iniciado_em);
    const ultimo = lista.at(-1);
    if (ultimo && ["nao_entendido", "recusado", "falhou"].includes(ultimo.grupo) && passou(ultimo) <= PRAZO_REPETIR_MS) {
      ultimo.indicios.push("repetido");
    }
    if (!desfez(comando)) continue;
    const ajuste = lista.findLast((outro) => ajustou(outro) && !outro.indicios.includes("desfeito"));
    if (ajuste && passou(ajuste) <= PRAZO_DESFAZER_MS) ajuste.indicios.push("desfeito");
  }
  return comandos;
}

/**
 * As linhas da voz que uma limpeza alcança: comando, desfecho de som do mesmo pedido e, sem filtro de pessoa ou de
 * gravação, escutas. Desfecho de cadastro e troca de evento ficam.
 */
export function linhasParaLimpar(registros, { de, ate, pessoa, gravacao }) {
  const noPeriodo = ({ iniciado_em }) => instanteUtc(iniciado_em) >= de && instanteUtc(iniciado_em) <= ate;
  const pedidos = new Set(registros.filter((registro) => registro.tipo === "comando_voz" && noPeriodo(registro)
    && (pessoa === undefined || registro.pessoa_id === pessoa)
    && (gravacao === undefined || registro.gravacao_id === gravacao)).map(({ pedido_id }) => pedido_id));
  return registros.filter((registro) => (registro.tipo === "sessao_voz"
    ? pessoa === undefined && gravacao === undefined && noPeriodo(registro)
    : [undefined, "comando_voz"].includes(registro.tipo) && pedidos.has(registro.pedido_id)));
}

function somar(totais, chave, quantidade = 1) {
  totais[chave] = (Object.hasOwn(totais, chave) ? totais[chave] : 0) + quantidade;
}

function distribuicao(valores) {
  const ordenados = [...valores].sort((a, b) => a - b);
  const em = (fracao) => Math.round(ordenados[Math.ceil(ordenados.length * fracao) - 1]);
  return { pedidos: ordenados.length, mediana: em(0.5), p90: em(0.9) };
}

/** Totais do período. Conta pedidos; só operações e chamadas contam cada item. */
export function resumirComandos(registros) {
  const comandos = avaliarComandos(registros);
  const sessoes = registros.filter(({ tipo }) => tipo === "sessao_voz");
  const resumo = {
    pedidos: comandos.length, grupos: Object.fromEntries(GRUPOS.map((grupo) => [grupo, 0])),
    indicios: { desfeito: 0, repetido: 0 }, tipos: {}, nao_atendidos: { motivos: {}, etapas: {}, regras: {} }, operacoes: {},
    tempos_ms: {}, chamadas: { total: 0, com_falha: 0, tokens_entrada: 0, tokens_saida: 0, bytes_enviados: 0, custo: {} },
    escutas: { total: sessoes.length, contadores: {} },
  };
  for (const { grupo, indicios, tipo_pedido, motivo, resultado, etapa_final, conferencia, acoes, chamadas } of comandos) {
    somar(resumo.grupos, grupo);
    for (const indicio of indicios) somar(resumo.indicios, indicio);
    somar(resumo.tipos, tipo_pedido);
    if (grupo !== "atendido") {
      somar(resumo.nao_atendidos.motivos, motivo ?? resultado);
      somar(resumo.nao_atendidos.etapas, etapa_final);
      if (conferencia?.regra) somar(resumo.nao_atendidos.regras, conferencia.regra);
    }
    for (const acao of acoes) somar(resumo.operacoes[acao.operacao] ??= {}, acao.resultado);
    for (const { resultado: desfecho, tokens_entrada = 0, tokens_saida = 0, bytes_enviados = 0, custo } of chamadas) {
      resumo.chamadas.total += 1;
      if (desfecho !== "interpretado") resumo.chamadas.com_falha += 1;
      resumo.chamadas.tokens_entrada += tokens_entrada;
      resumo.chamadas.tokens_saida += tokens_saida;
      resumo.chamadas.bytes_enviados += bytes_enviados;
      if (custo) somar(resumo.chamadas.custo, custo.moeda, custo.valor);
    }
  }
  for (const nome of TEMPOS) {
    const valores = comandos.map(({ tempos_ms }) => tempos_ms[nome]).filter((valor) => valor !== undefined);
    if (valores.length) resumo.tempos_ms[nome] = distribuicao(valores);
  }
  const memorias = sessoes.map(({ memoria_mb }) => memoria_mb).filter((valor) => valor !== undefined);
  if (memorias.length) resumo.escutas.memoria_mb = Math.max(...memorias);
  for (const { contadores } of sessoes) {
    for (const [nome, total] of Object.entries(contadores)) somar(resumo.escutas.contadores, nome, total);
  }
  return resumo;
}
