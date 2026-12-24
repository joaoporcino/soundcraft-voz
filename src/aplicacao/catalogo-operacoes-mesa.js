import {
  ALVOS_CONTROLE, CONSULTAS_CONTROLE, CONTROLES_MESA, GRUPOS_MUTE,
} from '../dominio/mesa/controle-mesa.js';
import { CONSULTAR_PROCESSAMENTOS, PROCESSAMENTOS_CANAL } from '../dominio/mesa/processamento-canal.js';
import {
  ajusteNivelValido, AJUSTAR_NIVEL, DEFINIR_MUTE, DESFAZER_AJUSTE, executarOperacaoMesa, MUTE_CONTRIBUICOES,
} from './executor-operacoes-mesa.js';
import { ehTerminalLocal } from './casos-de-uso/acesso/index.js';

function parametro(nome, tipo, descricao, extras = {}) {
  return { nome, tipo, descricao, obrigatorio: true, ...extras };
}

const MESA = parametro('mesa', 'texto', 'Identificador da mesa.');
const CANAL = parametro('canal', 'texto', 'Identificador do canal.');
const SAIDA = parametro('saida', 'texto', 'Identificador da saída (envio AUX) do canal.');
const SAIDAS = parametro('saidas', 'lista', 'Identificadores das mixagens, na ordem de aplicação, separados por vírgula.');
const MUTE = parametro('mute', 'booleano', 'true para silenciar, false para liberar.');
const NIVEL = parametro('nivel', 'numero', 'Nível absoluto, na unidade informada.');
const UNIDADE = parametro('unidade', 'texto', 'Unidade do nível, conforme a capacidade da mesa.');
const DESTINO = parametro('destino', 'texto', 'AUX de destino, ou principal para a master.');
const VARIACAO = parametro('variacao', 'inteiro', 'Pontos a somar (positivo) ou tirar (negativo); não combina com valor.',
  { obrigatorio: false, minimo: -100, maximo: 100 });
const VALOR = parametro('valor', 'inteiro', 'Nível desejado em pontos; não combina com variacao.',
  { obrigatorio: false, minimo: 0, maximo: 100 });
const REFERENCIAS = Object.freeze({ destino: 'modelo.saida_digital', canal: 'modelo.canal' });

function exposicaoMesa(capacidade, referencias) {
  return {
    escopo: 'mesa', efeito: 'mesa', capacidade, confirmacao: 'politica_local', revisao_exigida: true,
    ...(referencias ? { referencias } : {}),
  };
}

/**
 * `regra` declara a condição entre parâmetros que os tipos não expressam. `tui` completa o que a tela Mesa lê:
 * grupo, consulta do valor atual, atalho e a regra em texto (interfaces/tui/especificacao.md#tui-06-mesa).
 */
function operacao(id, caminho, descricao, parametros, harness, regra, portas = ['mesaOperacoes'], tui = {}) {
  return {
    ...(regra ? { regra } : {}),
    id,
    descricao,
    parametros,
    exposicao: {
      cli: {
        caminho,
        apresentar(resultado, publicar) {
          publicar(resultado);
          return ['aplicado_simulado', 'sem_alteracao', 'consultado'].includes(resultado.estado) ? 0 : 1;
        },
      },
      tui: { validarParametros: true, mesa: { caminho, ...tui } },
      ...(harness ? { harness } : {}),
    },
    autorizar: (_solicitacao, contexto) => ehTerminalLocal(contexto?.terminal)
      || (typeof contexto?.operador === 'string' && contexto.operador.trim() !== ''),
    async executar(valores, contexto) {
      if (!portas.some((porta) => contexto[porta]) || typeof contexto.fabricaAcesso !== 'function') {
        return { estado: 'mesa_indisponivel' };
      }
      return executarOperacaoMesa({
        operacao: id,
        ator: ehTerminalLocal(contexto.terminal) ? contexto.terminal.ator : contexto.operador,
        parametros: valores,
        sinal: contexto.sinalAbortar,
        acesso: contexto.fabricaAcesso(),
        mesa: contexto.mesaOperacoes,
        processamentos: contexto.processamentos,
        historico: contexto.historicoAjustes,
      });
    },
  };
}

/**
 * Processamentos de canal de entrada. Os ajustes vão à CLI, ao terminal e ao harness; a consulta, à CLI e ao
 * terminal. Faixa e passo vêm do adapter na leitura.
 */
function operacoesProcessamento() {
  const portas = ['processamentos'];
  return [
    operacao(CONSULTAR_PROCESSAMENTOS, ['mesa', 'canal', 'processamentos'],
      'Consulta gate, compressor, de-esser e equalizador de um canal de entrada.',
      [MESA, CANAL], undefined, undefined, portas, { grupo: 'processamentos' }),
    ...Object.entries(PROCESSAMENTOS_CANAL).map(([secao, { operacao: id, comando, descricao, campos }]) => operacao(
      id, ['mesa', 'canal', comando], descricao,
      [MESA, CANAL, ...Object.entries(campos).map(([nome, { tipo, descricao: texto }]) =>
        parametro(nome, tipo, texto, { obrigatorio: false }))],
      exposicaoMesa(id, { canal: REFERENCIAS.canal }), undefined, portas,
      { grupo: 'processamentos', consulta: { operacao: CONSULTAR_PROCESSAMENTOS, secao } },
    )),
  ];
}

/** Parâmetros que identificam o alvo de um controle. */
const EFEITO = parametro('efeito', 'texto', 'Identificador do efeito, de fx-1 a fx-4.');
const GRUPO = parametro('grupo', 'enum', 'Grupo de mute: 1 a 6, todos (MUTE ALL) ou efeitos (MUTE FX).',
  { valores: [...GRUPOS_MUTE] });
const PARAMETROS_DO_ALVO = Object.freeze({ mesa: MESA, canal: CANAL, saida: SAIDA, efeito: EFEITO, grupo: GRUPO });

/** Controles e suas consultas vão somente à CLI; a voz os recebe depois. */
function operacoesControle() {
  const portas = ['processamentos'];
  const doAlvo = (tipo) => ALVOS_CONTROLE[tipo].map((chave) => PARAMETROS_DO_ALVO[chave]);
  return [
    ...Object.values(CONSULTAS_CONTROLE).map(({ operacao: id, alvo, comando, descricao }) =>
      operacao(id, [...comando], descricao, doAlvo(alvo), undefined, undefined, portas)),
    ...Object.values(CONTROLES_MESA).map(({ operacao: id, alvo, comando, descricao, campos }) => operacao(
      id, [...comando], descricao,
      [...doAlvo(alvo), ...Object.entries(campos).map(([nome, { tipo, descricao: texto, valores, opcional }]) =>
        parametro(nome, tipo, texto, { ...(valores ? { valores: [...valores] } : {}), obrigatorio: !opcional }))],
      undefined, undefined, portas,
    )),
  ];
}

/** Operações de mesa expostas por interface. Exigem o terminal local ou uma pessoa com ACL persistida. */
export function criarCatalogoOperacoesMesa() {
  return [
    operacao(MUTE_CONTRIBUICOES, ['mesa', 'mute'], 'Silencia ou reativa um canal nas mixagens selecionadas.',
      [MESA, CANAL, SAIDAS, MUTE], exposicaoMesa(MUTE_CONTRIBUICOES)),
    operacao(AJUSTAR_NIVEL, ['mesa', 'ajustar-nivel'], 'Aumenta, diminui ou define o nível de um canal num destino permitido.',
      [MESA, DESTINO, CANAL, VARIACAO, VALOR], exposicaoMesa(AJUSTAR_NIVEL, REFERENCIAS), ajusteNivelValido,
      undefined, { ajuda: 'Informe só um: variacao (diferente de zero) ou valor.' }),
    operacao(DEFINIR_MUTE, ['mesa', 'definir-mute'], 'Silencia ou libera um canal num destino permitido.',
      [MESA, DESTINO, CANAL, MUTE], exposicaoMesa(DEFINIR_MUTE, REFERENCIAS)),
    operacao(DESFAZER_AJUSTE, ['mesa', 'desfazer'], 'Desfaz o último ajuste genérico observado do operador.',
      [], exposicaoMesa(DESFAZER_AJUSTE), undefined, ['mesaOperacoes', 'processamentos'], { atalho: 'd' }),
    operacao('mute_envio_mesa', ['mesa', 'envio', 'mute'], 'Silencia ou libera o envio de um canal.', [MESA, CANAL, SAIDA, MUTE]),
    operacao('nivel_envio_mesa', ['mesa', 'envio', 'nivel'], 'Ajusta o nível absoluto do envio de um canal.', [MESA, CANAL, SAIDA, NIVEL, UNIDADE]),
    operacao('mute_canal_mesa', ['mesa', 'canal', 'mute'], 'Silencia ou reativa a contribuição na mixagem principal.', [MESA, CANAL, MUTE]),
    operacao('nivel_canal_mesa', ['mesa', 'canal', 'nivel'], 'Ajusta o nível absoluto de um canal.', [MESA, CANAL, NIVEL, UNIDADE]),
    ...operacoesProcessamento(),
    ...operacoesControle(),
  ];
}
