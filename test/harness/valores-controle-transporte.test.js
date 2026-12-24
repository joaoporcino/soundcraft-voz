import assert from "node:assert/strict";
import test from "node:test";
import {
  analisarPedidoControle, conferirPlanoControle, listaPendente, resolverListas,
} from "../../src/harness/valores-controle.js";

const canais = [{ id: "canal-1", rotulo: "violão", numero: 1 }];
const analisar = (frase) => analisarPedidoControle(frase, { canais, proprio: 10 });
const intencoes = (frase) => analisar(frase).intencoes.map(({ controle, campos }) => [controle, campos]);
const lista = (opcoes) => ({ limite: { opcoes } });

function aceita(controle, campos, ...frases) {
  for (const frase of frases) {
    assert.equal(analisar(frase).incerto, false, frase);
    assert.deepEqual(intencoes(frase), [[controle, campos]], frase);
  }
}

function recusa(...frases) {
  for (const frase of frases) {
    const { incerto, temControle, intencoes: ditas } = analisar(frase);
    assert.ok(incerto || (!temControle && !ditas.length), frase);
  }
}

test("player e multipista têm um verbo por estado e o alvo dito", () => {
  for (const [controle, alvo] of [["player", "player"], ["multipista", "multipista"]]) {
    aceita(controle, { estado: "tocando" }, `toca o ${alvo}`, `dá play no ${alvo}`);
    aceita(controle, { estado: "pausado" }, `pausa o ${alvo}`);
    aceita(controle, { estado: "parado" }, `para o ${alvo}`, `pare o ${alvo}`);
    recusa(`não toca o ${alvo}`, `toca o ${alvo}?`, `${alvo}`);
  }
  recusa("toca a música", "para o culto começar", "toca");
  assert.deepEqual(intencoes("liga o dim e para o player"),
    [["dim", { ligado: true }], ["player", { estado: "parado" }]]);
});

test("cada gravador tem de ser dito, para iniciar e para parar", () => {
  for (const [controle, gravador] of [["gravacao_estereo", "em duas pistas"], ["gravacao_multipista", "multipista"]]) {
    aceita(controle, { gravando: true }, `inicia a gravação ${gravador}`,
      `começa a gravar ${gravador.startsWith("em") ? gravador : `em ${gravador}`}`);
    aceita(controle, { gravando: false }, `para a gravação ${gravador}`, `encerra a gravação ${gravador}`);
    recusa(`não inicia a gravação ${gravador}`);
  }
  recusa("para a gravação", "inicia a gravação", "para de gravar", "grava");
});

test("o nome de playlist e faixa precisa coincidir com exatamente um item, sem acento e sem caixa", () => {
  const campos = {
    playlist: lista(["Entrada Ação", "Saída", "saida"]),
    faixa: lista({ "Entrada Ação": ["Um.mp3", "Dois.mp3"], Saída: ["Um.mp3"], saida: [] }),
  };
  const resolver = (frase) => resolverListas(analisar(frase), campos);
  const escolhidos = (frase) => resolver(frase).intencoes.map((intencao) => intencao.campos);
  for (const frase of ["carrega a playlist entrada acao.", "troca a playlist do player para ENTRADA AÇÃO, por favor"]) {
    assert.deepEqual(escolhidos(frase), [{ playlist: "Entrada Ação" }], frase);
  }
  assert.deepEqual(escolhidos("carrega a faixa dois.mp3 da playlist entrada ação"),
    [{ playlist: "Entrada Ação", faixa: "Dois.mp3" }]);
  // A faixa também vale sem a extensão, desde que só um arquivo tenha o nome.
  assert.deepEqual(escolhidos("carrega a faixa dois da playlist entrada ação"),
    [{ playlist: "Entrada Ação", faixa: "Dois.mp3" }]);
  const repetidas = { playlist: lista(["Coral"]), faixa: lista({ Coral: ["Hino.mp3", "Hino.wav", "Fim", "Fim.mp3"] }) };
  const doCoral = (frase) => resolverListas(analisar(frase), repetidas);
  assert.equal(doCoral("carrega a faixa hino da playlist coral").incerto, true);
  assert.deepEqual(doCoral("carrega a faixa fim da playlist coral").intencoes[0].campos, { playlist: "Coral", faixa: "Fim" });
  for (const frase of [
    "carrega a playlist Outra", "carrega a playlist saida", "carrega a playlist Entrada",
    "carrega a faixa um.mp3 da playlist Saída", "carrega a faixa três.mp3 da playlist Entrada Ação",
    "carrega a faixa um.mp3", "carrega a playlist Entrada Ação e toca o player",
  ]) assert.equal(resolver(frase).incerto, true, frase);
  recusa("não carrega a playlist Saída", "carrega a playlist", "carrega a playlist Saída?",
    "toca o player e carrega a playlist Saída");
  // Sem a lista da mesa, nenhum plano passa.
  const pendente = analisar("carrega a playlist Entrada Ação");
  assert.equal(listaPendente(pendente).controle, "carregar_playlist");
  assert.equal(resolverListas(pendente, undefined).incerto, true);
  assert.equal(conferirPlanoControle({ analise: pendente, mapa: { canais: {}, destinos: {} },
    acoes: [{ operacao_id: "playlist_player_mesa", parametros: {} }] }), false);
});

test("snapshot, cue, soundcheck e modo matriz pedem verbo explícito e são o único pedido", () => {
  aceita("soundcheck", { ligado: true }, "liga o soundcheck", "ativa o soundcheck");
  aceita("soundcheck", { ligado: false }, "desliga o soundcheck", "desativa o soundcheck");
  aceita("modo_matriz", { matriz: true }, "coloca o aux 3 em modo matriz");
  recusa("soundcheck", "coloca o soundcheck", "não liga o soundcheck", "liga o soundcheck?",
    "coloca o snapshot Abertura", "troca o cue Um", "abre o snapshot Abertura", "snapshot Abertura",
    "não carrega o snapshot Abertura", "carrega o snapshot", "toca o player e carrega o snapshot Abertura");
  for (const frase of ["liga o soundcheck", "carrega o snapshot Abertura", "carrega o cue Um"]) {
    assert.equal(analisar(frase).intencoes[0].unica, true, frase);
  }
  const composto = analisar("liga o dim e liga o soundcheck");
  assert.equal(conferirPlanoControle({ analise: composto, mapa: { canais: {}, destinos: {} }, acoes: [
    { operacao_id: "dim_mesa", parametros: {} }, { operacao_id: "soundcheck_mesa", parametros: {} }] }), false);
});

test("sem show dito, snapshot e cue só valem com o nome em exatamente um show", () => {
  const porShow = (opcoes) => ({ show: lista(["Domingo", "Ensaio"]), ...opcoes });
  const snapshots = porShow({ snapshot: lista({ Domingo: ["Louvor", "Abertura"], Ensaio: ["Louvor"] }) });
  const escolhidos = (frase, campos) => resolverListas(analisar(frase), campos).intencoes.map((item) => item.campos);
  assert.deepEqual(escolhidos("carrega o snapshot abertura", snapshots), [{ show: "Domingo", snapshot: "Abertura" }]);
  assert.deepEqual(escolhidos("carrega o snapshot louvor do show ensaio", snapshots),
    [{ show: "Ensaio", snapshot: "Louvor" }]);
  assert.deepEqual(escolhidos("carrega o cue um", porShow({ cue: lista({ Domingo: ["Um"], Ensaio: [] }) })),
    [{ show: "Domingo", cue: "Um" }]);
  for (const frase of ["carrega o snapshot louvor", "carrega o snapshot fim",
    "carrega o snapshot abertura do show ensaio", "carrega o snapshot abertura do show outro"]) {
    assert.equal(resolverListas(analisar(frase), snapshots).incerto, true, frase);
  }
});
