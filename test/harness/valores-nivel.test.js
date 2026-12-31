import assert from "node:assert/strict";
import test from "node:test";
import { conferirPlanoNivel } from "../../src/harness/valores-nivel.js";

const canais = [
  { id: "canal-3", numero: 3, rotulo: "Violão ou Caio" }, { id: "canal-5", numero: 5, rotulo: "Voz guia ou Ana" },
  { id: "canal-7", numero: 7, rotulo: "Baixo" }, { id: "canal-8", numero: 8, rotulo: "Voz do Caio ou Caio" },
  { id: "canal-21", numero: 21, rotulo: "Computador (canal 21)" }, { id: "canal-22", numero: 22, rotulo: "Computador (canal 22)" },
];
const destinos = [
  { id: "aux-1", rotulo: "meu retorno" }, { id: "aux-2", rotulo: "Ana ou Fone verde" }, { id: "principal", rotulo: "master" },
];
const identidade = (itens) => Object.fromEntries(itens.map(({ id }) => [id, id]));
const mapa = { canais: identidade(canais), destinos: identidade(destinos) };
const conferir = (texto, acoes, extra) => conferirPlanoNivel({ texto, acoes, mapa, canais, destinos, proprio: "aux-1", ...extra });

const n = (canal, ajuste, destino = "aux-1") => ({
  operacao_id: "ajustar_nivel", parametros: { mesa: "m", canal: `canal-${canal}`, destino, ...ajuste },
});
const m = (canal, mute, destino = "aux-1") => ({
  operacao_id: "definir_mute", parametros: { mesa: "m", canal: `canal-${canal}`, destino, mute },
});
const mais = (variacao) => ({ variacao });
const em = (valor) => ({ valor });
const DESFAZER = { operacao_id: "desfazer_ajuste", parametros: {} };

const PEDIDOS = [
  ["quero menos 3 de violão, mais 2 de voz guia no retorno da Ana", n(3, mais(-3), "aux-2"), n(5, mais(2), "aux-2")],
  ["aumenta um ponto no violão", n(3, mais(1))],
  ["deixa a voz guia sem som", m(5, true)],
  ["canal 3, aumenta 5", n(3, mais(5))],
  ["o violão, aumenta 5", n(3, mais(5))],
  ["no retorno da Ana, aumenta 5 no violão", n(3, mais(5), "aux-2")],
  ["pra Ana aumenta 5 no violão", n(3, mais(5), "aux-2")],
  ["o violão está alto no retorno da Ana, abaixa 5", n(3, mais(-5), "aux-2")],
  ["sobe o violão pro 40", n(3, em(40))],
  ["abaixa o violão para uns 30", n(3, em(30))],
  ["aumenta 5 no violão no retorno", n(3, mais(5))],
  ["abre o microfone da Ana", m(5, false)],
  ["você pode aumentar o violão em 5", n(3, mais(5))],
  ["me dá mais 5 de violão", n(3, mais(5))],
  ["aumenta meu violão em 5", n(3, mais(5))],
  ["eu quero o violão em 40", n(3, em(40))],
  ["desfaz o último ajuste", DESFAZER],
  ["o violão e a voz guia estão altos, abaixa 5", n(3, mais(-5)), n(5, mais(-5))],
  ["aumenta 5 no violão que está baixo", n(3, mais(5))],
  ["desce 5 no violão", n(3, mais(-5))],
  ["aumenta 5 no violão e desce 3 na voz guia", n(3, mais(5)), n(5, mais(-3))],
  ["aumenta 5 de violão pra Ana", n(3, mais(5), "aux-2")],
  ["aumenta 5 no violão no meu retorno e 3 no baixo no da Ana", n(3, mais(5)), n(7, mais(3), "aux-2")],
  ["tira o mudo do violão", m(3, false)],
  ["liga o mudo do violão", m(3, true)],
  ["deixa o violão sem mute", m(3, false)],
  ["deixa a voz guia muda", m(5, true)],
  ["corta 5 do violão", n(3, mais(-5))],
  ["sobe o violão pa 40", n(3, em(40))],
  ["sobe o violão para 40 e a voz guia para 50", n(3, em(40)), n(5, em(50))],
  ["desfaz e aumenta 5 no violão", DESFAZER, n(3, mais(5))],
  ["aumenta 5 no violão, obrigado", n(3, mais(5))],
  ["tá muito alto o violão, abaixa 5", n(3, mais(-5))],
  ["coloca o violão em 40", n(3, em(40))],
  ["aumenta cinco no violão", n(3, mais(5))],
  ["aumenta o violão em cinco pontos no meu retorno", n(3, mais(5))],
  ["sobe o violão para 40", n(3, em(40))],
  ["abaixa a voz guia 10 no retorno da Ana", n(5, mais(-10), "aux-2")],
  ["diminui 5 da Ana no fone verde", n(5, mais(-5), "aux-2")],
  ["muta o violão", m(3, true)],
  ["tira o mute do violão", m(3, false)],
  ["tira o violão do mute", m(3, false)],
  ["coloca o violão no mute", m(3, true)],
  ["liga o mute do canal 5 no aux 2", m(5, true, "aux-2")],
  ["desmuta o canal 3 no master", m(3, false, "principal")],
  ["silencia o violão e aumenta cinco na voz guia", m(3, true), n(5, mais(5))],
  ["Coloca a Ana em 55 e o violão em 48 no meu retorno", n(5, em(55)), n(3, em(48))],
  ["aumenta o violão e a voz guia em 5", n(5, mais(5)), n(3, mais(5))],
  ["aumenta 5 no violão e 3 na voz guia", n(3, mais(5)), n(5, mais(3))],
  ["aumenta 5 o violão, 3 a voz guia e 2 o baixo", n(3, mais(5)), n(5, mais(3)), n(7, mais(2))],
  ["o violão está alto demais, abaixa 5", n(3, mais(-5))],
  ["a voz guia está baixa, aumenta 5", n(5, mais(5))],
  ["mais 5 de violão", n(3, mais(5))],
  ["quero o violão 5 mais alto", n(3, mais(5))],
  ["deixa o violão mudo", m(3, true)],
  ["aumenta o computador canal 22 em 5", n(22, mais(5))],
  ["aumenta o violão do caio em 5", n(3, mais(5))],
  ["silencia os canais 3, 5 e 7", m(3, true), m(5, true), m(7, true)],
  ["tira 5 do violão", n(3, mais(-5))],
  ["tira o violão do meu retorno", m(3, true)],
  ["zera o violão", n(3, em(0))],
  ["pode aumentar o violão em 5, por favor?", n(3, mais(5))],
  ["aumenta 5 o violão porque a voz guia está alta", n(3, mais(5))],
  ["aumenta 5 no baixo", n(7, mais(5))],
  ["aumenta o violão em 5 no meu retorno e no retorno da Ana", n(3, mais(5)), n(3, mais(5), "aux-2")],
  ["põe o violão no máximo", n(3, em(100))],
  ["não, desfaz", DESFAZER],
  ["abre o gate do canal 3 com limiar de menos 40 dB e aumenta cinco no violão", n(3, mais(5))],
  ["aumenta o violão em 5 por cento", n(3, mais(5))],
  ["por favor, aumenta 5% no violão", n(3, mais(5))],
  ["dá pra subir o violão uns 5 pontos", n(3, mais(5))],
  ["coloca mais 5 no violão", n(3, mais(5))],
  ["o violão está baixo, aumenta 5", n(3, mais(5))],
  ["abre o violão no master", m(3, false, "principal")],
  ["aumenta 5 no violão, na voz guia e no baixo", n(3, mais(5)), n(5, mais(5)), n(7, mais(5))],
  ["silencia o violão, silencia a voz guia", m(3, true), m(5, true)],
];

const DIVERGENTES = [
  ["aumenta um ponto cinco no violão", n(3, mais(1))],
  ["a voz guia está sem som", m(5, true)],
  ["não deixa a voz guia sem som", m(5, true)],
  ["deixa a voz guia sem som", m(5, false)],
  ["Fone verde, aumenta 5 no violão", n(3, mais(5), "aux-2")],
  ["aumenta 5 no violão, Fone verde", n(3, mais(5), "aux-2")],
  ["Ana, silencia", m(5, true)],
  ["sobe o violão no 40", n(3, mais(40))],
  ["aumenta 5 no violão e tira da voz guia", n(3, mais(5)), m(5, true)],
  ["silencia o violão e abre no retorno da Ana", m(3, true, "aux-2"), m(3, false, "aux-2")],
  ["silencia o violão e aumenta 5 no da Ana", m(3, true, "aux-2"), n(3, mais(5), "aux-2")],
  ["no retorno da Ana, aumenta 5 no violão", n(3, mais(5))],
  ["pra Ana aumenta 5 no violão", n(3, mais(5))],
  ["o violão está alto no retorno da Ana, abaixa 5", n(3, mais(-5))],
  ["aumenta 5 no violão porque no retorno da Ana está bom", n(3, mais(5), "aux-2")],
  ["abaixa 5 o violão que está alto e a voz guia também", n(3, mais(-5))],
  ["quero que o violão fique mudo e aumenta 5 na voz guia", n(5, mais(5))],
  ["silencia o baixo, o violão está alto e a voz guia menos 5", m(7, true)],
  ["silencia a voz guia, a bateria está alta, abaixa 5", m(5, true), n(5, mais(-5))],
  ["silencia o violão que é da Maria", m(3, true)],
  ["a segunda voz guia está baixa, aumenta 5", n(5, mais(5))],
  ["sobe o violão pro 40", n(3, mais(40))],
  ["sobe o violão até o 40", n(3, mais(40))],
  ["coloca o violão mais alto, em 40", n(3, mais(40))],
  ["aumenta os canais 3 a 7", n(3, mais(7))],
  ["abaixa os canais 3 ao 7", n(3, mais(-7))],
  ["sobe os canais 3 até 7", n(3, em(7))],
  ["Aumenta o violão em 5. A voz guia em 3.", n(3, mais(5)), n(5, em(3))],
  ["deixa o violão mudo e a voz guia aberta", m(3, true), m(5, true)],
  ["silencia o violão e a voz guia mais alta", m(3, true), m(5, true)],
  ["aumenta 5 no violão, ela também", n(3, mais(5))],
  ["abaixa 5 o violão e a voz guia pode aumentar 5", n(3, mais(-5)), n(5, mais(-5)), n(3, mais(5)), n(5, mais(5))],
  ["silencia o violão e a voz guia só aumenta 5", m(3, true), m(5, true), n(3, mais(5)), n(5, mais(5))],
  ["silencia o violão e a voz guia no meu retorno aumenta 5", m(3, true), m(5, true), n(3, mais(5)), n(5, mais(5))],
  ["o violão tem pouco baixo, aumenta 5", n(3, mais(5)), n(7, mais(5))],
  ["abre o violão no máximo", m(3, false)],
  ["abre mais o violão", m(3, false)],
  ["silencia o violão depois", m(3, true)],
  ["aumenta o violão 3 dB", n(3, mais(3))],
  ["desce 5 no violão", n(3, em(5))],
  ["diminuo 5 no violão", n(3, em(5))],
  ["aumenta 5 no violão no retorno da Maria", n(3, mais(5))],
  ["silencia o violão no fone do Rafael", m(3, true)],
  ["aumenta 5 no violão no retorno do Caio", n(3, mais(5))],
  ["tira um pouco do violão", m(3, true)],
  ["tira o mudo do violão", m(3, true)],
  ["deixa o violão sem mute", m(3, true)],
  ["o violão abaixa 5 e a voz guia aumenta 3", n(5, mais(-5)), n(5, mais(3))],
  ["no canal 3 aumenta 5 e no canal 5 abaixa 5", n(5, mais(5)), n(5, mais(-5))],
  ["silencia o violão, a voz guia aumenta 5", m(3, true), m(5, true), n(3, mais(5)), n(5, mais(5))],
  ["aumenta 5 no violão e menos 5 na voz guia", n(3, mais(5)), n(5, mais(5))],
  ["coloca mais 5 no violão e 3 na voz guia", n(3, mais(5)), n(5, em(3))],
  ["sobe o violão para 40 e a voz guia 50", n(3, em(40)), n(5, mais(50))],
  ["aumenta 5 a menos no violão", n(3, mais(5))],
  ["desfaz e aumenta 5 no violão", DESFAZER],
  ["desfaz e aumenta 5 no violão", n(3, mais(5))],
  ["desfaz", DESFAZER, DESFAZER],
  ["volta o violão para 40", DESFAZER],
  ["cancela o alarme", DESFAZER],
  ["o canal 5 foi mutado?", m(5, true)],
  ["o canal 5 mutado?", m(5, true)],
  ["eu deixei o violão em 40", n(3, em(40))],
  ["aumenta 5 no violão, quer dizer na voz guia", n(3, mais(5)), n(5, mais(5))],
  ["aumenta 5 no violão ou na voz guia", n(3, mais(5)), n(5, mais(5))],
  ["aumenta 5 no violão, deixa pra lá", n(3, mais(5))],
  ["aumenta 5 no violão. Esquece.", n(3, mais(5))],
  ["aumenta 5 no violão. Cancela.", n(3, mais(5))],
  ["para de silenciar o violão", m(3, true)],
  ["põe o violão 5 pra cima", n(3, em(5))],
  ["joga o violão 5 pra baixo", n(3, em(5))],
  ["coloca o violão 5 abaixo da voz guia", n(3, em(5)), n(5, em(5))],
  ["aumenta o violão mais a bateria em 5", n(3, mais(5))],
  ["silencia o violão da Maria", m(3, true)],
  ["aumenta o violão em 5 minutos", n(3, mais(5))],
  ["aumenta o violão 2 vezes", n(3, mais(2))],
  ["aumenta o canal 3 e 5", n(3, mais(5))],
  ["depois do louvor silencia o violão", m(3, true)],
  ["aumenta 5 no violão e deixa a voz guia muda", n(3, mais(5))],
  ["silencia o violão no retorno da Ana e aumenta 5 na voz guia", m(3, true, "aux-2"), n(5, mais(5), "aux-2")],
  ["liga o phantom do canal 5", m(5, false)],
  ["coloca o pan do violão em 40", n(3, em(40))],
  ["aumenta o ganho do violão em 5", n(3, mais(5))],
  ["coloca o violão em 40", n(3, em(90))],
  ["coloca o violão em 40", n(3, mais(40))],
  ["aumenta o violão", n(5, mais(-100))],
  ["aumenta o violão", n(3, mais(5))],
  ["não aumenta o violão", n(3, mais(5))],
  ["muta o violão", m(3, false)],
  ["tira o violão e a voz guia do mute", m(3, true), m(5, true)],
  ["sobe o violão para 40", n(3, mais(40))],
  ["aumenta 5 no violão", n(3, mais(5), "principal")],
  ["aumenta 5 no violão no aux 2", n(3, mais(5))],
  ["aumenta 5 o violaum", n(3, mais(5))],
  ["aumenta 5 no violão e no teclado", n(3, mais(5))],
  ["silencia tudo menos a voz guia", m(5, true)],
  ["aumenta 5 no computador", n(21, mais(5))],
  ["se a voz guia estiver baixa, aumenta 5", n(5, mais(5))],
  ["silencia o violão e aumenta cinco na voz guia", m(3, true)],
  ["aumenta 5 no violão e 3 na voz guia", n(3, mais(3)), n(5, mais(5))],
  ["o violão está mutado", m(3, false)],
  ["aumenta cinco no violão", DESFAZER],
  ["desliga o violão e mute a voz guia", m(3, false), m(5, true)],
  ["silencia todos menos a ana", m(5, true)],
  ["silencia o violão menos no meu retorno", m(3, true)],
  ["aumenta 5 no caio", n(3, mais(5))],
  ["o violão está mais alto que a voz guia", n(3, mais(5))],
  ["aumenta o violão, a voz guia não", n(3, mais(5))],
  ["silencia menos a voz guia", m(5, true)],
];

for (const [frase, ...acoes] of PEDIDOS) {
  test(`NIVEL-MUTE-CONFERIDO: o plano igual ao pedido passa: ${frase}`, () => assert.equal(conferir(frase, acoes), undefined));
}

for (const [frase, ...acoes] of DIVERGENTES) {
  test(`NIVEL-MUTE-CONFERIDO: o plano diferente ou incerto é dúvida: ${frase} (${JSON.stringify(acoes.map(({ parametros }) => parametros))})`,
    () => assert.equal(typeof conferir(frase, acoes), "string"));
}

test("NIVEL-MUTE-CONFERIDO: trocar qualquer campo de um plano certo o torna dúvida", () => {
  for (const [frase, ...acoes] of PEDIDOS) {
    acoes.forEach(({ operacao_id, parametros }, indice) => {
      if (operacao_id === "desfazer_ajuste") return;
      const trocas = [{ canal: parametros.canal === "canal-7" ? "canal-3" : "canal-7" },
        { destino: parametros.destino === "principal" ? "aux-1" : "principal" },
        "mute" in parametros ? { mute: !parametros.mute } : "valor" in parametros ? { valor: 99 } : { variacao: -parametros.variacao }];
      for (const troca of trocas) {
        const plano = acoes.map((acao, i) => (i === indice ? { ...acao, parametros: { ...parametros, ...troca } } : acao));
        assert.equal(typeof conferir(frase, plano), "string", `${frase} ${JSON.stringify(troca)}`);
      }
    });
    if (acoes.length > 1) assert.equal(typeof conferir(frase, acoes.slice(1)), "string", `faltou uma ação: ${frase}`);
  }
});

test("NIVEL-MUTE-CONFERIDO: sem número só vale o passo, e sem canal só o único oferecido", () => {
  assert.equal(conferir("aumenta o violão", [n(3, mais(4))], { passo: 4 }), undefined);
  assert.equal(conferir("aumenta um pouco o violão", [n(3, mais(4))], { passo: 4 }), undefined);
  assert.equal(conferir("aumenta o violão", [n(3, mais(5))], { passo: 4 }), "pedido_ambiguo");
  assert.equal(conferir("aumenta o violão", [n(3, mais(5))]), "valor_indefinido");
  const unico = { mapa: { ...mapa, canais: { "canal-3": "canal-3" } } };
  assert.equal(conferir("aumenta cinco no meu retorno", [n(3, mais(5))], unico), undefined);
  assert.equal(conferir("aumenta cinco no meu retorno", [n(3, mais(5))]), "alvo_indefinido");
  assert.equal(conferir("aumenta cinco no teclado", [n(3, mais(5))], unico), "alvo_indefinido");
});

test("NIVEL-MUTE-CONFERIDO: sem retorno próprio, o destino precisa ser dito ou ser o único", () => {
  assert.equal(conferir("aumenta cinco no violão", [n(3, mais(5), "principal")], { proprio: undefined }), "alvo_indefinido");
  assert.equal(conferir("aumenta cinco no violão no master", [n(3, mais(5), "principal")], { proprio: undefined }), undefined);
  assert.equal(conferir("aumenta cinco no violão no meu retorno", [n(3, mais(5))], { proprio: undefined }), "alvo_indefinido");
});

test("NIVEL-MUTE-CONFERIDO: ajuste dito e ausente do plano misto é dúvida", () => {
  const compressor = { operacao_id: "compressor_canal_mesa", parametros: { canal: "canal-5", bypass: true } };
  assert.equal(conferir("desliga o compressor do canal 5 e silencia o violão", [compressor]), "pedido_ambiguo");
  assert.equal(conferir("desliga o compressor do canal 5 e silencia o violão", [compressor, m(3, true)]), undefined);
  assert.equal(conferir("desliga o compressor do canal 5", [compressor]), undefined);
  for (const resto of ["desfaz", "silencia a bateria", "o violão mudo", "aumenta o baixo no retorno da Maria"]) {
    assert.equal(typeof conferir(`desliga o compressor do canal 5 e ${resto}`, [compressor]), "string", resto);
  }
  assert.equal(conferir("tira um pouco do violão", [n(3, mais(-4))], { passo: 4 }), undefined);
});

test("NIVEL-MUTE-CONFERIDO: o destino dito antes do verbo não some quando só a principal é oferecida", () => {
  const extra = { proprio: undefined, mapa: { ...mapa, destinos: { principal: "principal" } } };
  assert.equal(conferir("no retorno da Ana, aumenta 5 no violão", [n(3, mais(5), "principal")], extra), "pedido_ambiguo");
});

test("NIVEL-MUTE-CONFERIDO: \"mais violão e menos voz\" são dois pedidos, e \"menos\" depois de verbo ou artigo é ressalva", () => {
  const passo = { passo: 5 };
  const certo = [n(3, mais(5)), n(5, mais(-5))];
  for (const frase of ["mais violão e menos voz guia", "mais violão menos voz guia", "eu quero mais violão, menos voz guia"]) {
    assert.equal(conferir(frase, certo, passo), undefined, frase);
    for (const errado of [[certo[0]], [certo[1]], [n(3, mais(-5)), n(5, mais(5))], [n(3, mais(5)), n(5, mais(5))]]) {
      assert.equal(conferir(frase, errado, passo), "pedido_ambiguo", frase);
    }
    assert.equal(conferir(frase, certo), "valor_indefinido", frase);
  }
  for (const [frase, ...acoes] of [
    ["mais violão menos a voz guia", ...certo], ["aumenta o violão menos a voz guia", ...certo], ["aumenta o violão menos a voz guia", certo[0]],
    ["aumenta tudo menos o violão", n(3, mais(-5))], ["aumenta tudo menos o violão", n(5, mais(5))],
    ["mais violão menos no meu retorno", certo[0]], ["não quero mais violão e menos voz guia", ...certo],
    ["mais baixo no meu retorno", n(7, mais(5))],
  ]) assert.equal(typeof conferir(frase, acoes, passo), "string", frase);
});

test("NIVEL-MUTE-CONFERIDO: \"sem som\" só silencia o alvo do verbo, e a queixa ou o \"com som\" herdado é dúvida", () => {
  for (const frase of ["coloca a voz guia que está sem som", "coloca som na voz guia que está sem som", "bota a voz guia porque está sem som",
    "coloca a voz guia que ficou sem som", "coloca a voz guia pois estou sem som"]) {
    assert.equal(typeof conferir(frase, [m(5, true)]), "string", frase);
  }
  for (const frase of ["deixa o violão sem som e a voz guia com som", "deixa o violão mudo e a voz guia com som"]) {
    assert.equal(typeof conferir(frase, [m(3, true), m(5, true)]), "string", frase);
  }
  assert.equal(conferir("deixa o violão e a voz guia sem som.", [m(3, true), m(5, true)]), undefined);
  assert.equal(conferir("deixa a voz guia com som", [m(5, false)]), undefined);
  assert.equal(conferir("deixa a voz guia com som", [m(5, true)]), "pedido_ambiguo");
  for (const frase of ["mais violão e menos voz guia.", "Mais violão e menos voz guia, por favor.", "me dá mais violão e menos voz guia"]) {
    assert.equal(conferir(frase, [n(3, mais(5)), n(5, mais(-5))], { passo: 5 }), undefined, frase);
  }
});
