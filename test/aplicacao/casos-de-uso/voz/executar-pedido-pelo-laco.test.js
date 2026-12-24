import assert from "node:assert/strict";
import test from "node:test";
import { executarPlanoDoLaco, interpretarPedidoPiloto } from "../../../../src/aplicacao/casos-de-uso/voz/index.js";
import * as controles from "../../../../src/harness/valores-controle.js";
import * as processamentos from "../../../../src/harness/valores-processamento.js";

const pedido = {
  pessoa: "bia", pedidoId: "p1", autorizarJev: true, mesaId: "mesa-1",
  config: {
    mesa: { endereco: "mesa.invalid" },
    pessoas: [{ id: "bia", aux_retorno: 10, canal_usb: 30 }, { id: "caio", aux_retorno: 10 }],
    fontes: [{ canal: 3, nomes: ["voz"] }],
  },
};
const misto = "liga o solo do canal 3 e abre o gate do canal 3 com limiar de menos 40 dB";
const mapa = { mesa: "mesa-1", canais: { c1: "canal-3" } };
const acoes = [
  { posicao: 1, operacao_id: "solo_canal_mesa", parametros: { canal: "c1", solo: true } },
  { posicao: 2, operacao_id: "gate_canal_mesa", parametros: { canal: "c1", "limiar-db": -40 } },
];

function portas({ catalogo = [], plano = acoes, erro, etapa } = {}) {
  const chamadas = [];
  return {
    chamadas,
    eventoAtual: () => "ev",
    exigemEvento: new Set(["ganho_canal_mesa", "gate_canal_mesa"]),
    harness: { ...controles, ...processamentos },
    processamentos: {
      observarControles(pedido) {
        chamadas.push(pedido);
        return { itens: { carregar_playlist: { campos: { playlist: { limite: { opcoes: ["Saída", "saida"] } } } } } };
      },
    },
    montarContexto() {
      chamadas.push("montar");
      return {
        projetar: () => erro ? { valido: false, erro } : { valido: true, mapa, catalogo, projecao: {}, revisoes: {} },
        planejar() {
          chamadas.push("planejar");
          return { estado: "proposta", acoes: plano };
        },
        pelaEtapa() {
          chamadas.push("etapa");
          return etapa;
        },
      };
    },
  };
}

test("controle ou processamento que exige evento recusa o pedido antes da montagem e da leitura", async () => {
  const deps = portas();
  deps.eventoAtual = () => undefined;
  for (const texto of ["coloca o ganho do canal 3 em 20 dB", misto]) {
    assert.deepEqual(await interpretarPedidoPiloto({ ...pedido, texto }, deps),
      { estado: "recusado", motivo: "evento_nao_definido" });
  }
  assert.deepEqual(deps.chamadas, []);
});

test("a playlist só é lida com permissão e duas coincidências impedem o plano", async () => {
  const fala = { ...pedido, texto: "carrega a playlist saida" };
  const negada = portas({ catalogo: [{ id: "faixa_player_mesa" }] });
  assert.deepEqual(await interpretarPedidoPiloto(fala, negada), { estado: "duvida" });
  assert.deepEqual(negada.chamadas, ["montar"]);

  const permitida = portas({ catalogo: [{ id: "playlist_player_mesa" }] });
  assert.deepEqual(await interpretarPedidoPiloto(fala, permitida), { estado: "duvida" });
  assert.deepEqual(permitida.chamadas, ["montar", {
    itens: [{ nome: "carregar_playlist", controle: "carregar_playlist", alvo: { mesa: "mesa-1" } }],
  }]);
});

test("o plano misto confere o controle antes do processamento e recusa qualquer divergência", async () => {
  const fala = { ...pedido, texto: misto };
  for (const [indice, parametros] of [[0, { canal: "c1", solo: false }], [1, { canal: "c1", "limiar-db": -30 }]]) {
    const plano = acoes.map((acao, i) => i === indice ? { ...acao, parametros } : acao);
    const deps = portas({ plano });
    const conferir = deps.harness.conferirPlanoProcessamento;
    deps.harness.conferirPlanoProcessamento = (dados) => {
      deps.chamadas.push(dados.acoes);
      return conferir(dados);
    };
    assert.deepEqual(await interpretarPedidoPiloto(fala, deps), { estado: "duvida" });
    assert.deepEqual(deps.chamadas, indice === 0 ? ["montar", "planejar"] : ["montar", "planejar", [plano[1]]]);
  }
  const { comando } = await interpretarPedidoPiloto(fala, portas());
  assert.deepEqual(comando.acoes, acoes);
  assert.equal(comando.via, "usb-30");
});

test("a etapa só explica a recusa quando negou uma concessão", async () => {
  const fala = { ...pedido, texto: misto };
  const etapa = { motivo: "etapa_restrita", explicacao: "Culto" };
  const semConcessao = portas({ erro: "nada_concedido" });
  assert.deepEqual(await interpretarPedidoPiloto(fala, semConcessao), { estado: "recusado", motivo: "nada_concedido" });
  const restrita = portas({ erro: "nada_concedido", etapa });
  assert.deepEqual(await interpretarPedidoPiloto(fala, restrita), { estado: "recusado", ...etapa });
  const conflito = portas({ erro: "conflito", etapa });
  assert.deepEqual(await interpretarPedidoPiloto(fala, conflito), { estado: "recusado", motivo: "conflito" });
  assert.deepEqual(conflito.chamadas, ["montar"]);

  const deps = portas({ etapa });
  const { comando } = await interpretarPedidoPiloto(fala, deps);
  const resultado = await executarPlanoDoLaco(comando, {
    validar: () => ({ valido: true }),
    despachar: () => ({
      estado: "interrompido", parou_em: { posicao: 1 },
      execucoes: [{ posicao: 1, operacao_id: "solo_canal_mesa", resultado: { estado: "negado" } }],
    }),
  });
  assert.deepEqual(resultado, {
    estado: "negado", ...etapa, acoes: [{ posicao: 1, operacao_id: "solo_canal_mesa", estado: "negado" }],
  });
});

test("o perfil padrão recebe os canais e os AUX únicos da mesa, sem envio para a principal", async () => {
  const deps = portas({ erro: "nada_concedido" });
  const montar = deps.montarContexto;
  deps.concessoesIniciais = (dados) => dados;
  deps.montarContexto = ({ operador, concessoesPadrao, autorizarEnvio }) => {
    assert.equal(operador, "bia");
    assert.equal(autorizarEnvio({ pedidoId: "p1" }), true);
    assert.equal(autorizarEnvio({ pedidoId: "p2" }), false);
    assert.deepEqual(concessoesPadrao("evento-padrao"), {
      contexto: "evento-padrao", canais: [{ mesa: "mesa-1", canal: "canal-3" }],
      envios: [{ mesa: "mesa-1", canal: "canal-3", saida: "aux-10" }],
    });
    return { ...montar(), projetar: (dados) => {
      assert.deepEqual(dados.destinos, [{ id: "aux-10", rotulo: "meu retorno" }, { id: "principal", rotulo: "master" }]);
      return { valido: false, erro: "nada_concedido" };
    } };
  };
  assert.equal((await interpretarPedidoPiloto({ ...pedido, texto: "mais voz" }, deps)).motivo, "nada_concedido");
});
