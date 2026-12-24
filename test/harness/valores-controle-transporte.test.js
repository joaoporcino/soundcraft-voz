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
