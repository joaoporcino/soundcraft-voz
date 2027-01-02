import { concessaoDaConsultaNivel, CONSULTAR_NIVEL } from '../../dominio/mesa/consulta-nivel.js';
import {
  CONSULTAR_PROCESSAMENTOS, PROCESSAMENTOS_CANAL,
} from '../../dominio/mesa/processamento-canal.js';
import {
  ALVOS_CONTROLE, CONSULTAS_CONTROLE, CONTROLES_MESA,
} from '../../dominio/mesa/controle-mesa.js';
import {
  ajustarControle, ajustarProcessamento, consultarControles, consultarNivel, consultarProcessamentos,
} from '../casos-de-uso/mesa/index.js';
import { limiteDaSaida, limiteFerido } from '../../dominio/voz/limites-do-pedido.js';
import { executarMuteEnvio } from './executar-mute-envio.js';
import { executarFaderEnvioSimulado } from '../casos-de-uso/mesa/index.js';
import { definirMuteContribuicoes } from '../casos-de-uso/mesa/index.js';

/** Saída fixa que representa o fader e o mute principais de um canal no modelo de envio. Decisão provisória. */
export const SAIDA_CANAL = 'principal';
export const MUTE_CONTRIBUICOES = 'mute_contribuicoes_mesa';
export const AJUSTAR_NIVEL = 'ajustar_nivel';
export const DEFINIR_MUTE = 'definir_mute';
export const DESFAZER_AJUSTE = 'desfazer_ajuste';
/** Escala provisória das operações genéricas, de 0 a 100 (PU-12). A porta de mesa converte. */
export const UNIDADE_PONTOS = 'pontos';
export const OPERACOES_GENERICAS = Object.freeze([AJUSTAR_NIVEL, DEFINIR_MUTE, DESFAZER_AJUSTE]);

export const OPERACOES_MESA = Object.freeze({
  mute_envio_mesa: Object.freeze({ tipo: 'mute', envio: true }),
  nivel_envio_mesa: Object.freeze({ tipo: 'nivel', envio: true }),
  mute_canal_mesa: Object.freeze({ tipo: 'mute', envio: false }),
  nivel_canal_mesa: Object.freeze({ tipo: 'nivel', envio: false }),
});

/** O alvo só é aceito com a topologia observada e resolvida: sem vínculo estéreo e, em envio, fora do modo matriz. */
function motivoEscopo(retrato, envio) {
  const topologia = retrato?.topologia;
  if (!topologia || topologia.estado !== 'resolvida') return retrato?.motivo ?? 'topologia_indisponivel';
  if (envio && topologia.modo_matriz) return 'aux_em_modo_matriz';
  if (topologia.vinculo_estereo) return 'vinculo_estereo';
  return retrato.escrita ?? null;
}

function texto(valor) {
  return typeof valor === 'string' && valor.trim() !== '';
}

const inteiroEntre = (valor, minimo, maximo) => Number.isInteger(valor) && valor >= minimo && valor <= maximo;

/** Regra entre parâmetros de `ajustar_nivel`: exatamente um entre `variacao`, diferente de zero, e `valor`. */
export function ajusteNivelValido(parametros) {
  const temVariacao = parametros?.variacao !== undefined;
  if (temVariacao === (parametros?.valor !== undefined)) return false;
  return temVariacao ? inteiroEntre(parametros.variacao, -100, 100) && parametros.variacao !== 0
    : inteiroEntre(parametros.valor, 0, 100);
}

/** A permissão vem do destino: a principal sempre exige a concessão de canal. */
function permissaoDoDestino(tipo, envio) {
  return `${tipo}_${envio ? 'envio' : 'canal'}_mesa`;
}

/** Alvo da ACL: o envio é por saída; o canal, que inclui a principal, não. */
function alvoDaPermissao(alvo, envio) {
  return envio ? alvo : { mesa: alvo.mesa, canal: alvo.canal };
}

/**
 * Concessões que habilitam uma operação genérica sobre o par. Basta uma delas: `desfazer_ajuste` segue
 * a ação desfeita, reavaliada na execução.
 */
export function concessoesDaOperacaoGenerica(operacao, { mesa, canal, saida }) {
  const tipos = { [AJUSTAR_NIVEL]: ['nivel'], [DEFINIR_MUTE]: ['mute'], [DESFAZER_AJUSTE]: ['nivel', 'mute'] };
  const envio = saida !== SAIDA_CANAL;
  return (Object.hasOwn(tipos, operacao) ? tipos[operacao] : []).map((tipo) => ({
    operacao: permissaoDoDestino(tipo, envio), alvo: alvoDaPermissao({ mesa, canal, saida }, envio),
  }));
}

// Em pontos, a mesma tolerância com que a porta deixa de reescrever a fração lida.
const mesmoNivel = (a, b) => Math.abs(a - b) < 1e-7;

/**
 * Limites de nível da instalação, só quando o chamador os entrega: hoje, a voz. O desfazer volta a um valor já
 * observado e responde apenas pelo máximo. Com `exigido`, a saída sem limite definido não recebe ajuste.
 */
function conferenciaDoLimite({ limites, exigido, confirmar }, alvo, desfazendo) {
  const { maximo, passo } = limiteDaSaida(limites, alvo.saida);
  return async ({ anterior, valor }) => {
    if (exigido && (maximo === undefined || passo === undefined)) return { motivo: 'limites_de_nivel_ausentes' };
    const ferido = limiteFerido({ maximo, passo: desfazendo ? undefined : passo }, { anterior, valor });
    if (ferido === 'maximo') return { motivo: 'nivel_acima_do_maximo', maximo };
    if (ferido !== 'passo') return null;
    if (!confirmar) return { motivo: 'passo_acima_do_limite', maximo: passo };
    const parametros = { canal: alvo.canal, destino: alvo.saida, ...(Number.isFinite(anterior) && { de: Math.round(anterior) }), para: Math.round(valor) };
    return await confirmar(parametros) === true ? null : { motivo: 'passo_nao_confirmado' };
  };
}

async function executarDestino({
  operacao, ator, alvo, tipo, envio, mute, nivel, sinal, acesso, mesa, historico, revisaoEsperada, aoObservar, aoAplicar,
  limitesNivel,
}) {
  const acessoDaOperacao = {
    permite: ({ ator: quem, alvo: destino }) => acesso.permite({
      ator: quem,
      operacao,
      alvo: alvoDaPermissao(destino, envio),
    }),
  };
  let recusaEscopo = null;
  let conflito = false;
  let lido;
  // Só o que pode ter sido emitido encerra o desfazer anterior.
  async function escrever(aplicar, pedido) {
    // A porta não escreve o valor que já leu, e a revisão garante que ele ainda é o atual.
    const jaEstava = tipo === 'mute' ? pedido.mute === lido?.mute : mesmoNivel(pedido.nivel.valor, lido?.nivel);
    let estado;
    try {
      estado = await aplicar(pedido);
      return estado;
    } finally {
      if (estado !== 'conflito' && !(jaEstava && estado === 'aplicado_simulado')) {
        historico?.delete(ator);
        if (estado === 'aplicado_simulado') aoAplicar?.(pedido);
      }
    }
  }
  const mesaComEscopo = {
    async observar(destino) {
      const retrato = await mesa.observar(destino);
      const motivo = motivoEscopo(retrato, envio);
      if (motivo) {
        recusaEscopo = motivo;
        return { suportado: false };
      }
      if (revisaoEsperada !== undefined && retrato?.revisao !== revisaoEsperada) {
        conflito = true;
        return { suportado: false };
      }
      lido = retrato;
      aoObservar?.(retrato);
      return retrato;
    },
    aplicarMute: (pedido) => escrever((efeito) => mesa.aplicarMute(efeito), pedido),
    aplicarNivel: (pedido) => escrever((efeito) => mesa.aplicarNivel(efeito), pedido),
  };
  const dependencias = { ator, alvo, sinal, acesso: acessoDaOperacao, mesa: mesaComEscopo };
  const resultado = tipo === 'mute' ? await executarMuteEnvio({ ...dependencias, mute })
    : await executarFaderEnvioSimulado({
      ...dependencias, nivel,
      conferirLimite: limitesNivel && conferenciaDoLimite(limitesNivel, alvo, revisaoEsperada !== undefined),
    });
  if (conflito && resultado.estado === 'indisponivel') return { estado: 'conflito' };
  return recusaEscopo && resultado.estado === 'indisponivel' ? { estado: 'escopo_negado', motivo: recusaEscopo } : resultado;
}

const mesmoValor = (a, b) => a === b || Math.abs(a - b) < 1e-9;

/** Executa o ajuste genérico e guarda o desfazer somente quando anterior e efeito foram observados. */
async function executarAjuste({ dependencias, tipo, alvo, mute, nivel }) {
  const { ator, mesa, historico } = dependencias;
  const envio = alvo.saida !== SAIDA_CANAL;
  const campo = tipo;
  let observado;
  let posterior;
  const resultado = await executarDestino({
    ...dependencias, alvo, tipo, envio, mute, nivel, operacao: permissaoDoDestino(tipo, envio),
    aoObservar: (retrato) => { observado ??= retrato; },
    aoAplicar: (pedido) => { posterior = tipo === 'mute' ? pedido.mute : pedido.nivel.valor; },
  });
  // Sem emissão não há posterior, e o desfazer guardado continua valendo.
  if (resultado.estado !== 'aplicado_simulado' || posterior === undefined) return resultado;
  const anterior = observado?.[campo];
  const valido = tipo === 'mute' ? typeof anterior === 'boolean' : Number.isFinite(anterior);
  if (historico && valido) {
    let depois;
    try { depois = await mesa.observar({ ...alvo }); } catch { depois = null; }
    if (texto(depois?.revisao) && mesmoValor(depois[campo], posterior)) {
      historico.set(ator, { tipo, alvo, anterior, revisao: depois.revisao });
    }
  }
  return resultado;
}

function parametrosGenericos(operacao, parametros) {
  const chaves = Object.keys(parametros).filter((chave) => parametros[chave] !== undefined);
  if (operacao === DESFAZER_AJUSTE) return chaves.length === 0;
  const alvo = ['mesa', 'destino', 'canal'];
  if (!alvo.every((campo) => texto(parametros[campo]))) return false;
  if (operacao === DEFINIR_MUTE) return chaves.length === 4 && typeof parametros.mute === 'boolean';
  return chaves.length === 4 && ajusteNivelValido(parametros);
}

/** Permissão própria por canal; a ACL dá o escopo. `desfazer` guardado só quando o caso o devolve. */
async function executarProcessamento({
  processamento, alvo, valores, revisaoEsperada, ator, sinal, acesso, processamentos, historico,
}) {
  const operacao = PROCESSAMENTOS_CANAL[processamento].operacao;
  const resultado = await ajustarProcessamento({ alvo, processamento, valores, revisaoEsperada, sinal }, {
    mesa: processamentos,
    permite: (destino) => acesso.permite({ ator, operacao, alvo: destino }),
  });
  const { desfazer, ...publico } = resultado;
  // Só o que foi ou pode ter sido emitido encerra o desfazer anterior.
  if (['aplicado_simulado', 'resultado_desconhecido'].includes(resultado.estado)) historico?.delete(ator);
  if (desfazer && revisaoEsperada === undefined) {
    historico?.set(ator, { tipo: 'processamento', processamento, alvo, anterior: desfazer.valores, revisao: desfazer.revisao });
  }
  return publico;
}

const porProcessamento = (operacao) => Object.entries(PROCESSAMENTOS_CANAL)
  .find(([, definicao]) => definicao.operacao === operacao)?.[0];

async function executarOperacaoProcessamento(operacao, parametros, dependencias) {
  const { mesa, canal, ...valores } = parametros;
  if (!texto(mesa) || !texto(canal)) return { estado: 'invalido' };
  const alvo = { mesa, canal };
  const { ator, sinal, acesso, processamentos } = dependencias;
  if (operacao === CONSULTAR_PROCESSAMENTOS) {
    if (Object.keys(valores).length) return { estado: 'invalido' };
    return consultarProcessamentos({ alvo, sinal }, {
      mesa: processamentos,
      permite: (destino) => acesso.permite({ ator, operacao, alvo: destino }),
    });
  }
  return executarProcessamento({ ...dependencias, processamento: porProcessamento(operacao), alvo, valores });
}

const nomePorOperacao = (registro, operacao) => Object.entries(registro)
  .find(([, definicao]) => definicao.operacao === operacao)?.[0];
const porControle = (operacao) => nomePorOperacao(CONTROLES_MESA, operacao);
const porConsulta = (operacao) => nomePorOperacao(CONSULTAS_CONTROLE, operacao);

/** Como no processamento: permissão própria, revalidada em tudo o que a escrita alcança. */
async function executarControle({
  controle, alvo, valores, revisaoEsperada, ator, sinal, acesso, processamentos, historico,
}) {
  const { operacao } = CONTROLES_MESA[controle];
  const resultado = await ajustarControle({ alvo, controle, valores, revisaoEsperada, sinal }, {
    mesa: processamentos,
    permite: (destino) => acesso.permite({ ator, operacao, alvo: destino }),
  });
  const { desfazer, ...publico } = resultado;
  if (['aplicado_simulado', 'resultado_desconhecido'].includes(resultado.estado)) historico?.delete(ator);
  if (desfazer && revisaoEsperada === undefined) {
    historico?.set(ator, { tipo: 'controle', controle, alvo, anterior: desfazer.valores, revisao: desfazer.revisao });
  }
  return publico;
}

/** Separa do pedido os parâmetros do alvo; o resto são os campos do controle. */
async function executarOperacaoControle(operacao, parametros, dependencias) {
  const controle = porControle(operacao);
  const consulta = porConsulta(operacao);
  const tipo = controle ? CONTROLES_MESA[controle].alvo : CONSULTAS_CONTROLE[consulta].alvo;
  const alvo = {};
  const valores = { ...parametros };
  for (const chave of ALVOS_CONTROLE[tipo]) {
    if (!texto(valores[chave])) return { estado: 'invalido' };
    alvo[chave] = valores[chave];
    delete valores[chave];
  }
  if (controle) return executarControle({ ...dependencias, controle, alvo, valores });
  const { ator, sinal, acesso, processamentos } = dependencias;
  if (Object.keys(valores).length) return { estado: 'invalido' };
  return consultarControles({ consulta, alvo, sinal }, {
    mesa: processamentos,
    permite: (destino) => acesso.permite({ ator, operacao, alvo: destino }),
  });
}

async function executarConsultaNivel(parametros, { ator, sinal, acesso, mesa }) {
  const { mesa: id, canal, destino, ...resto } = parametros;
  if (Object.keys(resto).length) return { estado: 'invalido' };
  return consultarNivel({ alvo: { mesa: id, canal, destino }, sinal }, {
    mesa, permite: (alvo) => acesso.permite({ ator, ...concessaoDaConsultaNivel(alvo) }),
  });
}

async function executarGenerica(operacao, parametros, dependencias) {
  if (!parametrosGenericos(operacao, parametros)) return { estado: 'invalido' };
  if (operacao === DESFAZER_AJUSTE) {
    const ultimo = dependencias.historico?.get(dependencias.ator);
    if (!ultimo) return { estado: 'sem_ajuste_para_desfazer' };
    const { tipo, alvo, anterior, revisao } = ultimo;
    if (tipo === 'processamento') {
      // Sem a porta de processamentos composta, o último ajuste fica guardado e nada é escrito.
      if (!dependencias.processamentos) return { estado: 'mesa_indisponivel' };
      return executarProcessamento({
        ...dependencias, processamento: ultimo.processamento, alvo, valores: anterior, revisaoEsperada: revisao,
      });
    }
    if (tipo === 'controle') {
      if (!dependencias.processamentos) return { estado: 'mesa_indisponivel' };
      return executarControle({
        ...dependencias, controle: ultimo.controle, alvo, valores: anterior, revisaoEsperada: revisao,
      });
    }
    const envio = alvo.saida !== SAIDA_CANAL;
    return executarDestino({
      ...dependencias, alvo, tipo, envio, mute: anterior, nivel: { valor: anterior, unidade: UNIDADE_PONTOS },
      operacao: permissaoDoDestino(tipo, envio), revisaoEsperada: revisao,
    });
  }
  const alvo = { mesa: parametros.mesa, canal: parametros.canal, saida: parametros.destino };
  if (operacao === DEFINIR_MUTE) return executarAjuste({ dependencias, tipo: 'mute', alvo, mute: parametros.mute });
  const { variacao, valor } = parametros;
  const nivel = { ...(variacao === undefined ? { valor } : { variacao }), unidade: UNIDADE_PONTOS };
  return executarAjuste({ dependencias, tipo: 'nivel', alvo, nivel });
}

export async function executarOperacaoMesa({
  operacao, ator, parametros, sinal, acesso, mesa, processamentos, historico, limitesNivel,
} = {}) {
  if (parametros === null || typeof parametros !== 'object' || Array.isArray(parametros)) return { estado: 'invalido' };
  const dependencias = { ator, sinal, acesso, mesa, processamentos, historico, limitesNivel };
  if (operacao === CONSULTAR_PROCESSAMENTOS || porProcessamento(operacao)) {
    return executarOperacaoProcessamento(operacao, parametros, dependencias);
  }
  if (porControle(operacao) || porConsulta(operacao)) {
    return executarOperacaoControle(operacao, parametros, dependencias);
  }
  if (operacao === CONSULTAR_NIVEL) return executarConsultaNivel(parametros, dependencias);
  if (OPERACOES_GENERICAS.includes(operacao)) {
    return executarGenerica(operacao, parametros, dependencias);
  }
  function executarMuteDestino(alvo, mute) {
    const envio = alvo.saida !== SAIDA_CANAL;
    return executarDestino({
      ...dependencias, alvo, mute, envio, tipo: 'mute', operacao: envio ? 'mute_envio_mesa' : 'mute_canal_mesa',
    });
  }
  if (operacao === MUTE_CONTRIBUICOES) {
    const campos = ['mesa', 'canal', 'saidas', 'mute'];
    if (Object.keys(parametros).length !== campos.length || !campos.every((campo) => Object.hasOwn(parametros, campo))) {
      return { estado: 'invalido', resultados: [] };
    }
    return definirMuteContribuicoes(parametros, executarMuteDestino);
  }

  const definicao = Object.hasOwn(OPERACOES_MESA, operacao) ? OPERACOES_MESA[operacao] : undefined;
  if (!definicao || !texto(parametros.mesa) || !texto(parametros.canal) || (definicao.envio && !texto(parametros.saida))) {
    return { estado: 'invalido' };
  }
  // A master só passa pela concessão de canal: as operações de envio a recusam antes de ler a mesa.
  if (definicao.envio && parametros.saida === SAIDA_CANAL) return { estado: 'negado', motivo: 'master_fora_do_envio' };
  const alvo = { mesa: parametros.mesa, canal: parametros.canal, saida: definicao.envio ? parametros.saida : SAIDA_CANAL };
  if (definicao.tipo === 'mute') return executarMuteDestino(alvo, parametros.mute);
  return executarDestino({
    ...dependencias, ...definicao, operacao, alvo, nivel: { valor: parametros.nivel, unidade: parametros.unidade },
  });
}
