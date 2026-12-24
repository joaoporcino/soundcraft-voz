// Mapeamento puro dos comandos de ação: mensagem que sai, o que a confirma e as listas da mesa. Não escreve.
// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#porta-de-controles
import {
  campo, CHAVE, numeroDoCanal, recusa,
} from "./soundcraft-ui-controles-escalas.js";

/** Texto que a mesa informa e que pode ainda não existir, como o snapshot atual. */
const ATUAL = Object.freeze({ limite: { tipo: "nome" }, origem: "texto", padrao: "", ler: valor => valor });

const listaDaMesa = (chave, opcoes, extras) => ({
  ...campo(ATUAL, [{ chave, alvo: extras.alvo }]), limite: { tipo: "nome", ...opcoes },
});

/** Show e item: as opções são as listas que a mesa informou nesta leitura. */
function doShow(item, listaDeItens, chaveAtual) {
  let lido;
  const resolver = (alvo, leitura) => {
    const shows = leitura.lista("SHOWLIST");
    if (!shows) return recusa("lista_desconhecida");
    const porShow = Object.fromEntries(shows.map(show => [show, leitura.lista(`${listaDeItens}^${show}`)]));
    if (Object.values(porShow).some(lista => !lista)) return recusa("lista_desconhecida");
    return { shows, porShow, alvo: { mesa: alvo.mesa } };
  };
  return {
    show(alvo, leitura) {
      lido = resolver(alvo, leitura);
      return lido.motivo ? lido : listaDaMesa("var.currentShow", { opcoes: lido.shows }, lido);
    },
    [item](alvo, leitura) {
      lido = resolver(alvo, leitura);
      return lido.motivo ? lido : listaDaMesa(chaveAtual, { opcoesPor: "show", opcoes: lido.porShow }, lido);
    },
  };
}

/** Valor que a mesa informa como número, traduzido para a palavra do pedido. */
const palavras = (numeros) => Object.freeze({
  limite: { tipo: "enum", opcoes: Object.keys(numeros) },
  ler: bruto => Object.keys(numeros).find(palavra => numeros[palavra] === bruto),
  bruto: valor => numeros[valor],
});
// Os dois transportes numeram os estados de formas diferentes.
const NO_PLAYER = Object.freeze({ tocando: 2, pausado: 3, parado: 0 });
const NO_MULTIPISTA = Object.freeze({ tocando: 2, pausado: 1, parado: 0 });
const MODOS = Object.freeze({ manual: 0, automatico: 3 });

const daMesa = (escala, chave, emissor) => alvo => campo(escala, [{ chave, alvo: { mesa: alvo.mesa } }], emissor);

/** Gravador: o comando é uma alternância, e a mesa ocupada não a recebe. */
const gravador = (chave, ocupado) => (alvo, leitura) => {
  const marca = leitura.numero(ocupado);
  return {
    ...campo(CHAVE, [{ chave, alvo: { mesa: alvo.mesa } }]),
    ...(marca === 0 ? {} : { impedimento: marca === 1 ? "gravador_ocupado" : "valor_atual_desconhecido" }),
  };
};

/** Playlist e faixa: as opções são as listas que a mesa informou nesta leitura. */
function daPlaylist(comFaixa) {
  const listar = (alvo, leitura) => {
    const playlists = leitura.lista("PLISTS");
    if (!playlists) return recusa("lista_desconhecida");
    const faixas = comFaixa
      ? Object.fromEntries(playlists.map(nome => [nome, leitura.lista(`PLIST_TRACKS^${nome}`)])) : {};
    if (Object.values(faixas).some(lista => !lista)) return recusa("lista_desconhecida");
    return { playlists, faixas, alvo: { mesa: alvo.mesa } };
  };
  const playlist = (alvo, leitura) => {
    const lidas = listar(alvo, leitura);
    return lidas.motivo ? lidas : listaDaMesa("var.currentPlaylist", { opcoes: lidas.playlists }, lidas);
  };
  if (!comFaixa) return { playlist };
  return {
    playlist,
    faixa(alvo, leitura) {
      const lidas = listar(alvo, leitura);
      return lidas.motivo ? lidas
        : listaDaMesa("var.currentTrack", { opcoesPor: "playlist", opcoes: lidas.faixas }, lidas);
    },
  };
}

/** Seleção de um canal para o multipista: o fork escreve somente no canal pedido. */
function selecaoDoCanal(alvo) {
  const numero = numeroDoCanal(alvo.canal);
  if (!numero) return recusa("canal_nao_resolvido");
  return campo(CHAVE, [{ chave: `i.${numero - 1}.mtkrec`, alvo: { mesa: alvo.mesa, canal: alvo.canal } }],
    { tipo: "selecao_multipista", numero });
}

export const CAMPOS_ACOES = Object.freeze({
  player: { estado: daMesa(palavras(NO_PLAYER), "var.currentState") },
  carregar_playlist: daPlaylist(false),
  carregar_faixa: daPlaylist(true),
  aleatorio_player: { ligado: daMesa(CHAVE, "settings.shuffle", { tipo: "aleatorio" }) },
  modo_player: { modo: daMesa(palavras(MODOS), "settings.playMode", { tipo: "modo_player" }) },
  gravacao_estereo: { gravando: gravador("var.isRecording", "var.recBusy") },
  multipista: { estado: daMesa(palavras(NO_MULTIPISTA), "var.mtk.currentState") },
  gravacao_multipista: { gravando: gravador("var.mtk.rec.currentState", "var.mtk.rec.busy") },
  soundcheck: { ligado: daMesa(CHAVE, "var.mtk.soundcheck", { tipo: "soundcheck" }) },
  selecao_multipista: { selecionado: selecaoDoCanal },
  carregar_snapshot: doShow("snapshot", "SNAPSHOTLIST", "var.currentSnapshot"),
  carregar_cue: doShow("cue", "CUELIST", "var.currentCue"),
});

/** Carregar de novo o atual repõe o que mudou depois: a mensagem sempre sai. */
const carregamento = (mensagem, item, chave) => Object.freeze({
  sempre: true,
  preparar: ({ show, [item]: nome }) => ({
    emissor: { tipo: mensagem, show, nome },
    quadros: [`3:::${mensagem}^${show}^${nome}`],
    // O show pode já ser o atual; o item precisa chegar de novo depois do envio.
    esperados: [{ chave: "var.currentShow", valor: show, novo: false }, { chave, valor: nome, novo: true }],
  }),
});

/** Transporte: a mensagem só sai quando o estado pedido difere do lido, e a mesa precisa informá-lo. */
const transporte = (comandos, chave, numeros) => Object.freeze({
  preparar: ({ estado }) => ({
    emissor: { tipo: comandos[estado] }, quadros: [`3:::${comandos[estado]}`],
    esperados: [{ chave, valor: numeros[estado], novo: true }],
  }),
});
const gravacao = (mensagem, chave) => Object.freeze({
  preparar: ({ gravando }, { gravando: lido }) => lido.impedimento ? { motivo: lido.impedimento } : {
    emissor: { tipo: mensagem }, quadros: [`3:::${mensagem}`],
    esperados: [{ chave, valor: Number(gravando), novo: true }],
  },
});
const comandos = prefixo => Object.freeze({
  tocando: `${prefixo}_PLAY`, pausado: `${prefixo}_PAUSE`, parado: `${prefixo}_STOP`,
});

/** Controles emitidos por uma única mensagem, com todos os campos do pedido. */
export const ACOES = Object.freeze({
  carregar_snapshot: carregamento("LOADSNAPSHOT", "snapshot", "var.currentSnapshot"),
  carregar_cue: carregamento("LOADCUE", "cue", "var.currentCue"),
  player: transporte(comandos("MEDIA"), "var.currentState", NO_PLAYER),
  carregar_playlist: {
    sempre: true,
    preparar: ({ playlist }) => ({
      emissor: { tipo: "MEDIA_SWITCH_PLIST", playlist }, quadros: [`3:::MEDIA_SWITCH_PLIST^${playlist}`],
      esperados: [{ chave: "var.currentPlaylist", valor: playlist, novo: true }],
    }),
  },
  carregar_faixa: {
    sempre: true,
    preparar: ({ playlist, faixa }) => ({
      emissor: { tipo: "MEDIA_SWITCH_TRACK", playlist, faixa },
      quadros: [`3:::MEDIA_SWITCH_TRACK^${playlist}^${faixa}`],
      esperados: [{ chave: "var.currentPlaylist", valor: playlist, novo: false },
        { chave: "var.currentTrack", valor: faixa, novo: true }],
    }),
  },
  gravacao_estereo: gravacao("RECTOGGLE", "var.isRecording"),
  multipista: transporte(comandos("MTK"), "var.mtk.currentState", NO_MULTIPISTA),
  gravacao_multipista: gravacao("MTK_REC_TOGGLE", "var.mtk.rec.currentState"),
});
