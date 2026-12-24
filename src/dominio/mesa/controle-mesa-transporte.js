// Controles que agem sobre a mesa inteira: shows, snapshots e cues.
// Contrato: docs/especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute
import { controle, nomeDaLista } from './controle-definicao.js';

/**
 * `acao` é um comando sem valor de chave: todos os campos obrigatórios vão juntos, numa única mensagem.
 * `listados` são os campos cujo valor vem da lista que a mesa informa.
 */
const daLista = (extras) => ({ acao: true, semDesfazer: true, ...extras });
const TROCA_TUDO = 'Atenção: troca o estado da mesa inteira e não há desfazer.';
const carregar = (operacao, comando, item, descricao) => controle(operacao, 'mesa', ['mesa', 'shows', comando],
  `${descricao} ${TROCA_TUDO}`, {
    show: nomeDaLista('Show, pelo nome que a mesa informa.'),
    [item]: nomeDaLista(`Nome do ${item}, como a mesa o informa naquele show.`),
  }, daLista({ consulta: 'shows', listados: Object.freeze(['show', item]) }));

export const CONTROLES_TRANSPORTE = Object.freeze({
  carregar_snapshot: carregar('carregar_snapshot_mesa', 'snapshot', 'snapshot', 'Carrega um snapshot.'),
  carregar_cue: carregar('carregar_cue_mesa', 'cue', 'cue', 'Carrega um cue.'),
});
