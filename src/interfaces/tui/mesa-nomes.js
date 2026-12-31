/** Assuntos e nomes comuns das operações de mesa. A operação sem nome aqui aparece pelo caminho da CLI. */

export const ASSUNTOS = Object.freeze([["nivel", "NÍVEL E MUTE"], ["processamentos", "PROCESSAMENTOS"], ["canal", "CANAL"],
  ["envios", "ENVIOS AUX"], ["saidas", "SAÍDAS"], ["matriz", "MATRIZ"], ["shows", "SHOWS E SNAPSHOTS"],
  ["reproducao", "PLAYER"], ["gravacao", "GRAVAÇÃO E SOUNDCHECK"], ["efeitos", "EFEITOS"], ["grupos-mute", "GRUPOS DE MUTE"],
  ["mesa", "MESA INTEIRA"], ["demais", "DEMAIS"]]);

const NOMES = Object.freeze({
  mute_contribuicoes_mesa: "Silenciar ou reativar canal em várias mixagens", ajustar_nivel: "Aumentar, diminuir ou definir o nível de um canal",
  definir_mute: "Silenciar ou liberar canal em uma mixagem", consultar_nivel: "Ver nível e mute de um canal",
  desfazer_ajuste: "Desfazer o último ajuste", mute_envio_mesa: "Silenciar ou liberar envio para AUX",
  nivel_envio_mesa: "Nível do envio para AUX", mute_canal_mesa: "Silenciar ou reativar canal na principal",
  nivel_canal_mesa: "Nível do canal na principal",
  processamentos_canal_mesa: "Ver processamentos do canal", gate_canal_mesa: "Gate", compressor_canal_mesa: "Compressor",
  deesser_canal_mesa: "De-esser", eq_canal_mesa: "Equalizador e cortes de graves e agudos",
  controles_canal_mesa: "Ver controles do canal", pan_canal_mesa: "Pan do canal", ganho_canal_mesa: "Ganho da entrada",
  phantom_canal_mesa: "Phantom (48 V)", solo_canal_mesa: "Solo", delay_canal_mesa: "Atraso do canal",
  inversao_canal_mesa: "Inverter ou restaurar a polaridade", automix_canal_mesa: "Automix do canal", nome_canal_mesa: "Nome do canal",
  selecao_multipista_mesa: "Incluir ou retirar da gravação multipista", digitech_canal_mesa: "DigiTech (entradas 1 e 2)",
  controles_envio_mesa: "Ver envio para AUX", pan_envio_mesa: "Pan do envio para AUX", prepos_envio_mesa: "Envio antes ou depois do fader",
  controles_saida_mesa: "Ver controles da saída", eq_grafico_mesa: "Equalizador gráfico da saída",
  controles_matriz_mesa: "Ver modo matriz", controles_envio_matriz_mesa: "Ver envio para a matriz",
  modo_matriz_mesa: "Trocar entre AUX e matriz", envio_matriz_mesa: "Nível e mute do envio para a matriz", pan_matriz_mesa: "Pan do envio para a matriz",
  controles_shows_mesa: "Ver shows, snapshots e cues", carregar_snapshot_mesa: "Carregar snapshot", carregar_cue_mesa: "Carregar cue",
  controles_player_mesa: "Ver o player e as listas", player_mesa: "Tocar, pausar ou parar", playlist_player_mesa: "Trocar a playlist",
  faixa_player_mesa: "Escolher a faixa", aleatorio_player_mesa: "Ordem aleatória", modo_player_mesa: "Parar ou seguir no fim da faixa",
  controles_gravacao_mesa: "Ver gravadores e soundcheck", gravacao_estereo_mesa: "Iniciar ou parar a gravação em 2 pistas",
  multipista_mesa: "Tocar, pausar ou parar a sessão multipista", gravacao_multipista_mesa: "Iniciar ou parar a gravação multipista", soundcheck_mesa: "Ligar ou desligar o soundcheck",
  controles_envio_fx_mesa: "Ver envio para efeito", controles_fx_mesa: "Ver o efeito", nivel_envio_fx_mesa: "Nível do envio para efeito",
  mute_envio_fx_mesa: "Silenciar ou liberar envio para efeito", prepos_envio_fx_mesa: "Envio para efeito antes ou depois do fader",
  nivel_retorno_fx_mesa: "Nível do efeito na principal", mute_retorno_fx_mesa: "Silenciar ou liberar o efeito na principal",
  parametros_fx_mesa: "Parâmetros do efeito", bpm_fx_mesa: "BPM do efeito",
  controles_grupo_mute_mesa: "Ver grupos de mute", grupo_mute_mesa: "Ligar ou desligar grupo de mute",
  controles_gerais_mesa: "Ver controles gerais", automix_mesa: "Grupos de automix", dim_mesa: "Dim da principal",
});

const declaracao = (operacao) => operacao.exposicao.tui.mesa;
/** O caminho da CLI, sem o `mesa` inicial. */
export const caminhoDaMesa = (operacao) => declaracao(operacao).caminho.slice(1).join(" ");
export const nomeDaMesa = (operacao) => (Object.hasOwn(NOMES, operacao.id) ? NOMES[operacao.id] : caminhoDaMesa(operacao));
const chaveDoAssunto = (operacao) => declaracao(operacao).grupo
  ?? (/mute|nivel|desfazer/.test(caminhoDaMesa(operacao)) ? "nivel" : "demais");
/** Título do assunto; grupo que a tela ainda não conhece cai em DEMAIS, para a operação não sumir. */
export const assuntoDaMesa = (operacao) => new Map(ASSUNTOS).get(chaveDoAssunto(operacao)) ?? "DEMAIS";
