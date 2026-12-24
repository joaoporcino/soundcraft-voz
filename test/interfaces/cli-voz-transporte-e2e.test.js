import assert from "node:assert/strict";
import test from "node:test";
import { acao, FIM, operacao, preparar } from "../fixtures/voz-laco-cli.js";

const SEM_ID_LOCAL = /127\.0\.0\.1|mesa-1|canal-\d|aux-\d|controlesDitos|Operador/;
const LISTAS = { playlists: { "Entrada Ação": ["Um.mp3", "Dois.mp3"], "Pós Culto": ["Hino.mp3"] } };
const PARADOS = {
  "var.currentState": 0, "var.currentPlaylist": "Pós Culto", "var.currentTrack": "", "var.isRecording": 0,
  "var.recBusy": 0, "var.mtk.currentState": 0, "var.mtk.rec.currentState": 0, "var.mtk.rec.busy": 0,
};
const preparado = (t, opcoes) => preparar(t, { sobrescritas: PARADOS, simulacao: { listas: LISTAS }, ...opcoes });

async function pedir(c, frase, roteiro, opcoes) {
  const antes = (await c.escritas()).length;
  const dito = await c.falar(frase, roteiro, opcoes);
  return { ...dito, novos: (await c.escritas()).slice(antes) };
}

async function conferir(c, frase, roteiro, esperados) {
  const { codigo, resultado, novos, corpos } = await pedir(c, frase, roteiro);
  assert.deepEqual([codigo, resultado.estado], [0, "aplicado_simulado"], `${frase}: ${JSON.stringify(resultado)}`);
  assert.deepEqual(novos, esperados, frase);
  for (const corpo of corpos) assert.doesNotMatch(JSON.stringify(corpo), SEM_ID_LOCAL, frase);
  return corpos;
}

test("player e gravadores por voz enviam somente a mensagem do estado dito", async (t) => {
  const c = await preparado(t);
  for (const [frase, ferramenta, campo, mensagem] of [
    ["toca o player", "player_mesa", "estado", "3:::MEDIA_PLAY"],
    ["para o player", "player_mesa", "estado", "3:::MEDIA_STOP"],
    ["grava em duas pistas", "gravacao_estereo_mesa", "gravando", "3:::RECTOGGLE"],
    ["inicia a gravação multipista", "gravacao_multipista_mesa", "gravando", "3:::MTK_REC_TOGGLE"],
    ["toca o multipista", "multipista_mesa", "estado", "3:::MTK_PLAY"],
  ]) await conferir(c, frase, [...acao(ferramenta, { [campo]: "k1" }), ...FIM], [mensagem]);
});

test("playlist e faixa ditas são resolvidas localmente e as listas não vão ao provedor", async (t) => {
  const c = await preparado(t);
  for (const [frase, ferramenta, campos, mensagem] of [
    ["carrega a playlist entrada acao", "playlist_player_mesa", { playlist: "k1" },
      "3:::MEDIA_SWITCH_PLIST^Entrada Ação"],
    ["carrega a faixa dois.mp3 da playlist entrada acao", "faixa_player_mesa", { playlist: "k1", faixa: "k2" },
      "3:::MEDIA_SWITCH_TRACK^Entrada Ação^Dois.mp3"],
  ]) {
    for (const corpo of await conferir(c, frase, [...acao(ferramenta, campos), ...FIM], [mensagem])) {
      // O texto do pedido é o único lugar em que o nome aparece.
      const estado = { ...corpo.state, pedido: undefined };
      assert.doesNotMatch(JSON.stringify([estado, corpo.questions.playlist, corpo.questions.faixa]),
        /entrada a[cç][aã]o|p[oó]s culto|um\.mp3|dois\.mp3|hino/i);
      assert.doesNotMatch(JSON.stringify(corpo), /Entrada Ação|Pós Culto|Um\.mp3|Dois\.mp3|Hino/);
    }
  }
});

test("nome fora da lista, pedido composto e pessoa sem concessão não chegam ao provedor nem à mesa", async (t) => {
  const c = await preparado(t);
  for (const [frase, opcoes] of [
    ["carrega a playlist entrada", {}], ["carrega a faixa um.mp3 da playlist pós culto", {}],
    ["carrega a playlist entrada acao e toca o player", {}], ["carrega a playlist entrada acao", { pessoa: "musico" }],
  ]) {
    const { resultado, novos, corpos } = await pedir(c, frase, [], opcoes);
    assert.equal(resultado.estado, "duvida", `${frase}: ${JSON.stringify(resultado)}`);
    assert.deepEqual([novos, corpos], [[], []], frase);
  }
  const player = acao("player_mesa", { estado: "k1" });
  for (const [frase, roteiro, opcoes] of [
    ["não toca o player", [...player, ...FIM]],
    ["toca o player", [...acao("multipista_mesa", { estado: "indefinido" }), ...FIM]],
    ["toca o player", [operacao("duvida")], { pessoa: "musico" }],
  ]) {
    const { resultado, novos } = await pedir(c, frase, roteiro, opcoes);
    assert.notEqual(resultado.estado, "aplicado_simulado", frase);
    assert.deepEqual(novos, [], frase);
  }
});
