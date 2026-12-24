// Vocabulário dos controles de canal, envio, efeito e grupo de mute oferecidos sobre o fork, e as regras de um pedido.
// Contrato: docs/especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute
// Faixa e passo de cada campo vêm do adapter, junto com o retrato observado.
import { motivoForaDoLimite } from './processamento-canal.js';

const numero = (descricao) => Object.freeze({ tipo: 'numero', descricao });
const booleano = (descricao) => Object.freeze({ tipo: 'booleano', descricao });
const controle = (operacao, alvo, comando, descricao, campos, extras = {}) => Object.freeze({
  operacao, alvo, comando: Object.freeze(comando), descricao, campos: Object.freeze(campos), ...extras,
});

/** Parâmetros que identificam cada tipo de alvo, na ordem em que a interface os pede. */
export const ALVOS_CONTROLE = Object.freeze({
  canal: Object.freeze(['mesa', 'canal']),
  envio: Object.freeze(['mesa', 'canal', 'saida']),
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
});

const consulta = (operacao, alvo, comando, descricao, controles) => Object.freeze({
  operacao, alvo, comando: Object.freeze(comando), descricao, controles: Object.freeze(controles),
});
const controlesDoAlvo = (tipo) => Object.keys(CONTROLES_MESA).filter((nome) => CONTROLES_MESA[nome].alvo === tipo);

/** Consultas: cada uma lê, num só pedido, os controles de um alvo. */
export const CONSULTAS_CONTROLE = Object.freeze({
  canal: consulta('controles_canal_mesa', 'canal', ['mesa', 'canal', 'controles'],
    'Consulta os controles de um canal de entrada.', controlesDoAlvo('canal')),
  envio: consulta('controles_envio_mesa', 'envio', ['mesa', 'envio', 'controles'],
    'Consulta os controles do envio AUX de um canal.', controlesDoAlvo('envio')),
});

export const AJUSTES_CONTROLE = Object.freeze(Object.values(CONTROLES_MESA).map(({ operacao }) => operacao));

/** Permissões de um tipo de alvo: os ajustes e a consulta dele. */
export function permissoesDeControle(tipo) {
  return [...Object.values(CONSULTAS_CONTROLE), ...Object.values(CONTROLES_MESA)]
    .filter(({ alvo }) => alvo === tipo).map(({ operacao }) => operacao);
}

/** Itens que uma consulta lê do adapter, com o alvo de cada um. */
export function itensDaConsulta(nome, alvo) {
  return CONSULTAS_CONTROLE[nome].controles.map((controleDoItem) => ({
    nome: controleDoItem, controle: controleDoItem, alvo: { ...alvo },
  }));
}

/** Confere controle, nomes e tipos, antes de qualquer leitura da mesa. Devolve o motivo ou `null`. */
export function motivoControleInvalido(nome, valores) {
  if (!Object.hasOwn(CONTROLES_MESA, nome)) return 'controle_desconhecido';
  if (valores === null || typeof valores !== 'object' || Array.isArray(valores)) return 'sem_campos';
  const { campos } = CONTROLES_MESA[nome];
  const pedidos = Object.entries(valores);
  if (!pedidos.length) return 'sem_campos';
  for (const [campo, valor] of pedidos) {
    if (!Object.hasOwn(campos, campo)) return 'campo_sem_mapeamento';
    const valido = campos[campo].tipo === 'booleano' ? typeof valor === 'boolean' : Number.isFinite(valor);
    if (!valido) return 'valor_invalido';
  }
  return null;
}

/** O silêncio (`-infinito`) só existe onde o adapter o declara; o resto segue a faixa e o passo. */
export function motivoForaDoControle(valor, limite) {
  if (valor === '-infinito' && limite.silencio === true) return null;
  return motivoForaDoLimite(valor, limite);
}
