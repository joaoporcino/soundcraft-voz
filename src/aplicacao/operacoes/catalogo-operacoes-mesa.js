import {
  ALVOS_CONTROLE, CONSULTAS_CONTROLE, consultaDoControle, CONTROLES_MESA, GRUPOS_MUTE,
} from '../../dominio/mesa/controle-mesa.js';
import { FONTES_MATRIZ } from '../../dominio/mesa/controle-mesa-saidas.js';
import { CONSULTAR_PROCESSAMENTOS, PROCESSAMENTOS_CANAL } from '../../dominio/mesa/processamento-canal.js';
import {
  ajusteNivelValido, AJUSTAR_NIVEL, DEFINIR_MUTE, DESFAZER_AJUSTE, executarOperacaoMesa, MUTE_CONTRIBUICOES,
} from './executor-operacoes-mesa.js';
import { ehTerminalLocal } from '../casos-de-uso/acesso/index.js';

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

/**
 * Por voz só valem com evento definido, nunca no evento padrão (PU-52 e PU-62): o que troca a mesa inteira ou
 * o roteamento, os 48 V, o ganho de entrada, os grupos de mute e os filtros. Os nomes são os dos controles e os
 * das seções de processamento do domínio. CLI e tela Mesa não mudam.
 */
const EXIGEM_EVENTO_NA_VOZ = new Set([
  'carregar_snapshot', 'carregar_cue', 'soundcheck', 'modo_matriz', 'phantom_canal',
  'ganho_canal', 'grupo_mute', 'eq_grafico', 'gate', 'compressor', 'deesser', 'eq',
]);

/** `nome` é o do controle ou da seção de processamento; só o que ele declara leva `exigeEvento`. */
function exposicaoMesa(capacidade, referencias, nome) {
  return {
    escopo: 'mesa', efeito: 'mesa', capacidade, confirmacao: 'politica_local', revisao_exigida: true,
    ...(referencias ? { referencias } : {}),
    ...(EXIGEM_EVENTO_NA_VOZ.has(nome) ? { exigeEvento: true } : {}),
  };
}

/**
 * `regra` declara a condição entre parâmetros que os tipos não expressam. `tui` completa o que a tela Mesa lê:
 * grupo, consulta do valor atual, atalho e a regra em texto (interfaces/tui/especificacao.md#tui-06-mesa).
 */
function operacao(id, caminho, descricao, parametros, harness, regra, portas = ['mesaOperacoes'], tui = {}, alvoAcl) {
  return {
    ...(regra ? { regra } : {}),
    ...(alvoAcl ? { alvoAcl } : {}),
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
      [MESA, CANAL], undefined, undefined, portas, { grupo: 'processamentos' }, 'canal'),
    ...Object.entries(PROCESSAMENTOS_CANAL).map(([secao, { operacao: id, comando, descricao, campos }]) => operacao(
      id, ['mesa', 'canal', comando], descricao,
      [MESA, CANAL, ...Object.entries(campos).map(([nome, { tipo, descricao: texto }]) =>
        parametro(nome, tipo, texto, { obrigatorio: false }))],
      exposicaoMesa(id, { canal: REFERENCIAS.canal }, secao), undefined, portas,
      { grupo: 'processamentos', consulta: { operacao: CONSULTAR_PROCESSAMENTOS, secao } }, 'canal',
    )),
  ];
}

/** Parâmetros que identificam o alvo de um controle. */
const EFEITO = parametro('efeito', 'texto', 'Identificador do efeito, de fx-1 a fx-4.');
const GRUPO = parametro('grupo', 'enum', 'Grupo de mute: 1 a 6, todos (MUTE ALL) ou efeitos (MUTE FX).',
  { valores: [...GRUPOS_MUTE] });
const FONTE = parametro('fonte', 'enum', 'Fonte da matriz: principal, aux-1 a aux-10 ou sub-1 a sub-6.',
  { valores: [...FONTES_MATRIZ] });
const PARAMETROS_DO_ALVO = Object.freeze({
  fonte: FONTE,
  mesa: MESA, canal: CANAL, saida: SAIDA, efeito: EFEITO, grupo: GRUPO, destino: DESTINO,
});

/** Grupo da tela Mesa em que ficam a consulta e os controles dela. */
const TUI_DA_CONSULTA = Object.freeze({
  canal: 'canal',
  envio: 'envios',
  envio_fx: 'efeitos',
  efeito: 'efeitos',
  grupos: 'grupos-mute',
  geral: 'mesa',
  mixagem: 'saidas',
  saida_matriz: 'matriz',
  envio_matriz: 'matriz',
  shows: 'shows',
  player: 'reproducao',
  gravacao: 'gravacao',
});
const PROCESSADOR = 'Vale para todos os canais que usam o efeito.';
/** Avisos que a tela mostra sempre, antes do envio. */
const AJUDA_NA_TUI = Object.freeze({
  ganho_canal: 'O ganho é da entrada física: vale para todos os canais ligados a ela.',
  phantom_canal: 'Atenção: 48 V na entrada física, em todos os canais ligados a ela; pode estalar e danificar equipamento.',
  parametros_fx: `${PROCESSADOR} Informe o algoritmo que a mesa mostra e ao menos um parâmetro.`,
  bpm_fx: PROCESSADOR,
  nivel_retorno_fx: PROCESSADOR,
  mute_retorno_fx: PROCESSADOR,
  grupo_mute: 'Atenção: todos silencia a mesa inteira e efeitos, todos os efeitos.',
  automix_canal: 'O grupo e o peso valem também para o par estéreo do canal. Informe ao menos um dos dois.',
  eq_grafico: 'Vale para o AUX e o seu par estéreo, ou para a principal. Preencha só o que for mudar.',
  modo_matriz: 'Atenção: trocar o modo muda o que sai nesta saída e no par estéreo, e não há desfazer.',
  envio_matriz: 'A saída precisa estar em modo matriz. Preencha só o que for mudar.',
  pan_matriz: 'A saída precisa estar em modo matriz e em par estéreo.',
  carregar_snapshot: 'Atenção: carregar troca o estado da mesa inteira e não há desfazer.',
  carregar_cue: 'Atenção: carregar troca o estado da mesa inteira e não há desfazer.',
  soundcheck: 'Atenção: o soundcheck troca a fonte dos canais da mesa inteira e não há desfazer.',
});

/**
 * Valor atual de um controle na tela: a consulta do alvo devolve `controles`, por controle; a dos grupos, por
 * grupo escolhido. As condições do pedido são lidas do próprio resultado.
 */
function tuiDoControle(nome, definicao) {
  const { alvo, campos } = definicao;
  const consulta = consultaDoControle(definicao);
  const grupo = TUI_DA_CONSULTA[consulta];
  const contexto = Object.keys(campos).filter((campo) => campos[campo].condicao);
  return {
    grupo,
    ...(definicao.listados ? { listados: [...definicao.listados] } : {}),
    ...(AJUDA_NA_TUI[nome] ? { ajuda: AJUDA_NA_TUI[nome] } : {}),
    consulta: {
      operacao: CONSULTAS_CONTROLE[consulta].operacao,
      em: 'controles',
      ...(alvo === 'grupo' ? { secaoDe: 'grupo' } : { secao: nome }),
      ...(contexto.length ? { contexto } : {}),
    },
  };
}

/** Exposição de um controle ao harness: canal e saída saem das opções da projeção pela ACL. */
function exposicaoDoControle(id, alvo, nome) {
  const referencias = {
    ...(ALVOS_CONTROLE[alvo].includes('canal') ? { canal: REFERENCIAS.canal } : {}),
    ...(alvo === 'envio' ? { saida: REFERENCIAS.destino } : {}),
    ...(alvo === 'mixagem' ? { destino: REFERENCIAS.destino } : {}),
  };
  return exposicaoMesa(id, referencias, nome);
}

/** Os ajustes vão à CLI, à tela Mesa e ao harness; as consultas, à CLI e à tela Mesa. */
function operacoesControle() {
  const portas = ['processamentos'];
  const doAlvo = (tipo) => ALVOS_CONTROLE[tipo].map((chave) => PARAMETROS_DO_ALVO[chave]);
  return [
    ...Object.entries(CONSULTAS_CONTROLE).map(([chave, { operacao: id, alvo, comando, descricao }]) =>
      operacao(id, [...comando], descricao, doAlvo(alvo), undefined, undefined, portas,
        { grupo: TUI_DA_CONSULTA[chave] }, alvo)),
    ...Object.entries(CONTROLES_MESA).map(([nome, controle]) => {
      const { operacao: id, alvo, comando, descricao, campos } = controle;
      return operacao(
        id, [...comando], descricao,
        [...doAlvo(alvo), ...Object.entries(campos).map(([campo, { tipo, descricao: texto, valores, opcional }]) =>
          // O nome da lista chega como texto; o caso de uso o confere contra a lista da mesa.
          parametro(campo, tipo === 'nome' ? 'texto' : tipo, texto,
            { ...(valores ? { valores: [...valores] } : {}), obrigatorio: !opcional }))],
        exposicaoDoControle(id, alvo, nome), undefined, portas, tuiDoControle(nome, controle), alvo,
      );
    }),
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
    operacao('mute_envio_mesa', ['mesa', 'envio', 'mute'], 'Silencia ou libera o envio de um canal.', [MESA, CANAL, SAIDA, MUTE], undefined, undefined, undefined, undefined, 'envio'),
    operacao('nivel_envio_mesa', ['mesa', 'envio', 'nivel'], 'Ajusta o nível absoluto do envio de um canal.', [MESA, CANAL, SAIDA, NIVEL, UNIDADE], undefined, undefined, undefined, undefined, 'envio'),
    operacao('mute_canal_mesa', ['mesa', 'canal', 'mute'], 'Silencia ou reativa a contribuição na mixagem principal.', [MESA, CANAL, MUTE], undefined, undefined, undefined, undefined, 'canal'),
    operacao('nivel_canal_mesa', ['mesa', 'canal', 'nivel'], 'Ajusta o nível absoluto de um canal.', [MESA, CANAL, NIVEL, UNIDADE], undefined, undefined, undefined, undefined, 'canal'),
    ...operacoesProcessamento(),
    ...operacoesControle(),
  ];
}
