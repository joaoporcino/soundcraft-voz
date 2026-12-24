// Controles que agem sobre a mesa inteira: shows, snapshots, cues, player, gravação e soundcheck.
// Contrato: docs/especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute
import { booleano, controle, enumeracao, nomeDaLista } from './controle-definicao.js';

export const ESTADOS_TRANSPORTE = Object.freeze(['tocando', 'pausado', 'parado']);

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
  }, daLista({ consulta: 'shows', listas: 'shows', listados: Object.freeze(['show', item]) }));
const PLAYER = { consulta: 'player' };
const GRAVACAO = { consulta: 'gravacao' };
const transporte = (descricao) => enumeracao([...ESTADOS_TRANSPORTE], descricao);
const doPlayer = (operacao, comando, descricao, campos, listados) => controle(operacao, 'mesa',
  ['mesa', 'player', comando], descricao, campos,
  daLista({ ...PLAYER, listas: 'playlists', listados: Object.freeze(listados) }));
const gravar = (operacao, comando, descricao) => controle(operacao, 'mesa', ['mesa', 'gravacao', comando], descricao, {
  gravando: booleano('true inicia a gravação, false a para.'),
}, daLista(GRAVACAO));

export const CONTROLES_TRANSPORTE = Object.freeze({
  carregar_snapshot: carregar('carregar_snapshot_mesa', 'snapshot', 'snapshot', 'Carrega um snapshot.'),
  carregar_cue: carregar('carregar_cue_mesa', 'cue', 'cue', 'Carrega um cue.'),
  player: controle('player_mesa', 'mesa', ['mesa', 'player', 'estado'], 'Toca, pausa ou para o player.', {
    estado: transporte('tocando, pausado ou parado.'),
  }, daLista(PLAYER)),
  carregar_playlist: doPlayer('playlist_player_mesa', 'playlist', 'Troca a playlist do player.', {
    playlist: nomeDaLista('Playlist, pelo nome que a mesa informa.'),
  }, ['playlist']),
  carregar_faixa: doPlayer('faixa_player_mesa', 'faixa', 'Carrega uma faixa de uma playlist no player.', {
    playlist: nomeDaLista('Playlist, pelo nome que a mesa informa.'),
    faixa: nomeDaLista('Faixa daquela playlist, como a mesa a informa.'),
  }, ['playlist', 'faixa']),
  aleatorio_player: controle('aleatorio_player_mesa', 'mesa', ['mesa', 'player', 'aleatorio'],
    'Liga ou desliga a ordem aleatória do player.', {
      ligado: booleano('true toca em ordem aleatória, false na ordem da playlist.'),
    }, PLAYER),
  modo_player: controle('modo_player_mesa', 'mesa', ['mesa', 'player', 'modo'],
    'Define se o player para no fim da faixa ou segue sozinho.', {
      modo: enumeracao(['manual', 'automatico'], 'manual ou automatico.'),
    }, PLAYER),
  gravacao_estereo: gravar('gravacao_estereo_mesa', 'estereo', 'Inicia ou para a gravação em 2 pistas.'),
  multipista: controle('multipista_mesa', 'mesa', ['mesa', 'gravacao', 'multipista'],
    'Toca, pausa ou para a sessão do gravador multipista.', {
      estado: transporte('tocando, pausado ou parado.'),
    }, daLista(GRAVACAO)),
  gravacao_multipista: gravar('gravacao_multipista_mesa', 'multipista-gravar', 'Inicia ou para a gravação multipista.'),
  soundcheck: controle('soundcheck_mesa', 'mesa', ['mesa', 'gravacao', 'soundcheck'],
    'Liga ou desliga o soundcheck. Atenção: troca a fonte dos canais e não há desfazer.', {
      ligado: booleano('true toca a gravação multipista no lugar das entradas, false volta às entradas.'),
    }, { ...GRAVACAO, semDesfazer: true }),
  selecao_multipista: controle('selecao_multipista_mesa', 'canal', ['mesa', 'canal', 'multipista'],
    'Inclui ou retira um canal da gravação multipista.', {
      selecionado: booleano('true grava o canal na sessão multipista, false o retira.'),
    }),
});
