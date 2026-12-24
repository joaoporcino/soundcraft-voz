// Vocabulário dos controles de canal, envio, efeito e grupo de mute oferecidos sobre o fork, e as regras de um pedido.
// Contrato: docs/especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute
// Faixa e passo de cada campo vêm do adapter, junto com o retrato observado.
import { booleano, condicao, controle, numero, opcional } from './controle-definicao.js';
import { CONTROLES_DIGITECH } from './controle-mesa-digitech.js';
import { CONTROLES_SAIDAS } from './controle-mesa-saidas.js';
import { CONTROLES_TRANSPORTE } from './controle-mesa-transporte.js';
import { motivoForaDoLimite } from './processamento-canal.js';

export const ALGORITMOS_FX = Object.freeze(['reverb', 'delay', 'chorus', 'room']);
const PARAMETROS_FX = Object.fromEntries([1, 2, 3, 4, 5, 6].map((posicao) => [`parametro${posicao}`,
  opcional(numero(`Parâmetro ${posicao} do algoritmo, de 0 a 1; o significado depende do algoritmo.`))]));
const NIVEL_DB = numero('Nível em dB, de -90 a 10.');

/** `todos` e `efeitos` são os agrupamentos MUTE ALL e MUTE FX da mesa. */
export const GRUPOS_MUTE = Object.freeze(['1', '2', '3', '4', '5', '6', 'todos', 'efeitos']);

/** Parâmetros que identificam cada tipo de alvo, na ordem em que a interface os pede. */
export const ALVOS_CONTROLE = Object.freeze({
  canal: Object.freeze(['mesa', 'canal']),
  envio: Object.freeze(['mesa', 'canal', 'saida']),
  envio_fx: Object.freeze(['mesa', 'canal', 'efeito']),
  efeito: Object.freeze(['mesa', 'efeito']),
  grupo: Object.freeze(['mesa', 'grupo']),
  mixagem: Object.freeze(['mesa', 'destino']),
  saida_matriz: Object.freeze(['mesa', 'saida']),
  envio_matriz: Object.freeze(['mesa', 'saida', 'fonte']),
  mesa: Object.freeze(['mesa']),
});

/** A chave é o nome do controle no retrato; `operacao` é também a permissão da ACL. */
export const CONTROLES_MESA = Object.freeze({
  pan_canal: controle('pan_canal_mesa', 'canal', ['mesa', 'canal', 'pan'], 'Ajusta o pan do canal na mixagem principal.', {
    posicao: numero('Posição do pan, de -100 (esquerda) a 100 (direita); 0 é o centro.'),
  }),
  pan_envio: controle('pan_envio_mesa', 'envio', ['mesa', 'envio', 'pan'],
    'Ajusta o pan do canal num AUX em par estéreo, nos dois lados do par.', {
      posicao: numero('Posição do pan, de -100 (esquerda) a 100 (direita); 0 é o centro.'),
    }),
  prepos_envio: controle('prepos_envio_mesa', 'envio', ['mesa', 'envio', 'pre-pos'],
    'Define se o envio AUX do canal sai antes ou depois do fader.', {
      pos: booleano('true para pós-fader, false para pré-fader.'),
    }),
  ganho_canal: controle('ganho_canal_mesa', 'canal', ['mesa', 'canal', 'ganho'],
    'Ajusta o ganho da entrada física do canal; vale para todos os canais ligados a essa entrada.', {
      'ganho-db': numero('Ganho do pré-amplificador em dB, de -6 a 57.'),
    }),
  phantom_canal: controle('phantom_canal_mesa', 'canal', ['mesa', 'canal', 'phantom'],
    'Liga ou desliga o phantom (48 V) da entrada física do canal; vale para todos os canais ligados a essa entrada,'
    + ' pode produzir estalo e danificar equipamento não preparado.', {
      ligado: booleano('true liga o phantom, false desliga; não há alternância.'),
    }),
  solo_canal: controle('solo_canal_mesa', 'canal', ['mesa', 'canal', 'solo'],
    'Liga ou desliga o solo do canal, na escuta do operador.', {
      solo: booleano('true liga o solo, false desliga.'),
    }),
  delay_canal: controle('delay_canal_mesa', 'canal', ['mesa', 'canal', 'delay'], 'Ajusta o atraso de um canal de entrada.', {
    'atraso-ms': numero('Atraso em milissegundos, de 0 a 250.'),
  }),
  inversao_canal: controle('inversao_canal_mesa', 'canal', ['mesa', 'canal', 'inversao'],
    'Inverte ou restaura a polaridade do canal.', {
      invertido: booleano('true inverte a polaridade, false a restaura.'),
    }),
  nivel_envio_fx: controle('nivel_envio_fx_mesa', 'envio_fx', ['mesa', 'envio-fx', 'nivel'],
    'Ajusta o nível do envio de um canal para um efeito.', { 'nivel-db': NIVEL_DB }),
  mute_envio_fx: controle('mute_envio_fx_mesa', 'envio_fx', ['mesa', 'envio-fx', 'mute'],
    'Silencia ou libera o envio de um canal para um efeito.', {
      mute: booleano('true para silenciar, false para liberar.'),
    }),
  prepos_envio_fx: controle('prepos_envio_fx_mesa', 'envio_fx', ['mesa', 'envio-fx', 'pre-pos'],
    'Define se o envio do canal para o efeito sai antes ou depois do fader.', {
      pos: booleano('true para pós-fader, false para pré-fader.'),
    }),
  nivel_retorno_fx: controle('nivel_retorno_fx_mesa', 'efeito', ['mesa', 'efeito', 'nivel'],
    'Ajusta o nível do retorno de um efeito na mixagem principal.', { 'nivel-db': NIVEL_DB }),
  mute_retorno_fx: controle('mute_retorno_fx_mesa', 'efeito', ['mesa', 'efeito', 'mute'],
    'Silencia ou libera o retorno de um efeito na mixagem principal.', {
      mute: booleano('true para silenciar, false para liberar.'),
    }),
  parametros_fx: controle('parametros_fx_mesa', 'efeito', ['mesa', 'efeito', 'parametro'],
    'Ajusta parâmetros do processador de um efeito; vale para todos os canais que o usam.', {
      algoritmo: condicao(ALGORITMOS_FX, 'Algoritmo que o efeito precisa estar usando.'),
      ...PARAMETROS_FX,
    }),
  bpm_fx: controle('bpm_fx_mesa', 'efeito', ['mesa', 'efeito', 'bpm'],
    'Ajusta o BPM de um efeito de delay; vale para todos os canais que o usam.', {
      bpm: numero('Batidas por minuto, de 20 a 400.'),
    }),
  grupo_mute: controle('grupo_mute_mesa', 'grupo', ['mesa', 'grupo-mute', 'definir'],
    'Liga ou desliga um grupo de mute; todos silencia a mesa inteira e efeitos, todos os efeitos.', {
      mute: booleano('true liga o grupo e silencia os membros, false desliga.'),
    }, { consulta: 'grupos' }),
  ...CONTROLES_SAIDAS,
  ...CONTROLES_TRANSPORTE,
  ...CONTROLES_DIGITECH,
});

/** Consulta em que o controle aparece. */
export const consultaDoControle = ({ consulta: chave, alvo }) => chave ?? alvo;

const consulta = (operacao, alvo, comando, descricao, itens) => Object.freeze({
  operacao, alvo, comando: Object.freeze(comando), descricao, itens,
});
const controlesDaConsulta = (chave) => (alvo) => Object.keys(CONTROLES_MESA)
  .filter((nome) => consultaDoControle(CONTROLES_MESA[nome]) === chave)
  .map((nome) => ({ nome, controle: nome, alvo: { ...alvo } }));
const todosOsGrupos = ({ mesa }) => GRUPOS_MUTE.map((grupo) => ({ nome: grupo, controle: 'grupo_mute', alvo: { mesa, grupo } }));

/** Consultas: cada uma lê, num só pedido, os controles de um alvo. */
export const CONSULTAS_CONTROLE = Object.freeze({
  canal: consulta('controles_canal_mesa', 'canal', ['mesa', 'canal', 'controles'],
    'Consulta os controles de um canal de entrada.', controlesDaConsulta('canal')),
  envio: consulta('controles_envio_mesa', 'envio', ['mesa', 'envio', 'controles'],
    'Consulta os controles do envio AUX de um canal.', controlesDaConsulta('envio')),
  envio_fx: consulta('controles_envio_fx_mesa', 'envio_fx', ['mesa', 'envio-fx', 'controles'],
    'Consulta o envio de um canal para um efeito.', controlesDaConsulta('envio_fx')),
  efeito: consulta('controles_fx_mesa', 'efeito', ['mesa', 'efeito', 'controles'],
    'Consulta algoritmo, parâmetros, BPM e retorno de um efeito.', controlesDaConsulta('efeito')),
  grupos: consulta('controles_grupo_mute_mesa', 'mesa', ['mesa', 'grupo-mute', 'controles'],
    'Consulta quais grupos de mute estão ligados.', todosOsGrupos),
  geral: consulta('controles_gerais_mesa', 'mesa', ['mesa', 'geral', 'controles'],
    'Consulta os controles gerais da mesa, como o automix.', controlesDaConsulta('geral')),
  mixagem: consulta('controles_saida_mesa', 'mixagem', ['mesa', 'saida', 'controles'],
    'Consulta os controles de um AUX ou da principal.', controlesDaConsulta('mixagem')),
  saida_matriz: consulta('controles_matriz_mesa', 'saida_matriz', ['mesa', 'matriz', 'controles'],
    'Consulta se uma saída está em modo matriz.', controlesDaConsulta('saida_matriz')),
  envio_matriz: consulta('controles_envio_matriz_mesa', 'envio_matriz', ['mesa', 'matriz-envio', 'controles'],
    'Consulta o que uma fonte manda para uma matriz.', controlesDaConsulta('envio_matriz')),
  shows: consulta('controles_shows_mesa', 'mesa', ['mesa', 'shows', 'controles'],
    'Lista os shows, snapshots e cues e consulta o atual.', controlesDaConsulta('shows')),
  player: consulta('controles_player_mesa', 'mesa', ['mesa', 'player', 'controles'],
    'Consulta o player e lista as playlists e faixas.', controlesDaConsulta('player')),
  gravacao: consulta('controles_gravacao_mesa', 'mesa', ['mesa', 'gravacao', 'controles'],
    'Consulta os gravadores de 2 pistas e multipista e o soundcheck.', controlesDaConsulta('gravacao')),
});

export const AJUSTES_CONTROLE = Object.freeze(Object.values(CONTROLES_MESA).map(({ operacao }) => operacao));

/** Permissões de um tipo de alvo: os ajustes e a consulta dele. */
export function permissoesDeControle(tipo) {
  return [...Object.values(CONSULTAS_CONTROLE), ...Object.values(CONTROLES_MESA)]
    .filter(({ alvo }) => alvo === tipo).map(({ operacao }) => operacao);
}

function valorDoTipo(valor, { tipo, valores }) {
  if (tipo === 'booleano') return typeof valor === 'boolean';
  if (tipo === 'texto' || tipo === 'nome') return typeof valor === 'string';
  return tipo === 'enum' ? valores.includes(valor) : Number.isFinite(valor);
}

/** Confere controle, nomes e tipos, antes de qualquer leitura da mesa. Devolve o motivo ou `null`. */
export function motivoControleInvalido(nome, valores) {
  if (!Object.hasOwn(CONTROLES_MESA, nome)) return 'controle_desconhecido';
  if (valores === null || typeof valores !== 'object' || Array.isArray(valores)) return 'sem_campos';
  const { campos, acao } = CONTROLES_MESA[nome];
  const pedidos = Object.entries(valores);
  if (!pedidos.length) return 'sem_campos';
  for (const [campo, valor] of pedidos) {
    if (!Object.hasOwn(campos, campo)) return 'campo_sem_mapeamento';
    if (!valorDoTipo(valor, campos[campo])) return 'valor_invalido';
    if (campos[campo].tipo === 'nome' && !(valor && nomeSeguro(valor))) return 'nome_invalido';
  }
  if (acao && Object.entries(campos).some(([campo, { opcional: livre }]) => !livre && !Object.hasOwn(valores, campo))) {
    return 'sem_campos';
  }
  if (Object.entries(campos).some(([campo, definicao]) => definicao.condicao && !Object.hasOwn(valores, campo))) {
    return 'condicao_ausente';
  }
  return pedidos.some(([campo]) => !campos[campo].condicao) ? null : 'sem_campos';
}

/** Os nomes vão entre delimitadores na mensagem da mesa: nem `^`, nem quebra de linha ou controle. */
// eslint-disable-next-line no-control-regex
const nomeSeguro = (valor) => typeof valor === 'string' && !/[\^\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(valor);

/** Lista da mesa; quando depende de outro campo, a do valor pedido nele. */
function nomesAceitos({ opcoes = [], opcoesPor }, pedido) {
  if (!opcoesPor) return opcoes;
  return Object.hasOwn(opcoes, pedido?.[opcoesPor]) ? opcoes[pedido[opcoesPor]] : [];
}

/** O silêncio (`-infinito`) só existe onde o adapter o declara; o resto segue a faixa e o passo. */
export function motivoForaDoControle(valor, limite, pedido) {
  if (limite.tipo === 'nome') return nomesAceitos(limite, pedido).includes(valor) ? null : 'nome_fora_da_lista';
  if (valor === '-infinito' && limite.silencio === true) return null;
  if (limite.tipo === 'enum') return limite.opcoes.includes(valor) ? null : 'valor_invalido';
  if (limite.tipo === 'texto') return nomeSeguro(valor) && valor.length <= limite.maximo ? null : 'nome_invalido';
  return motivoForaDoLimite(valor, limite);
}
