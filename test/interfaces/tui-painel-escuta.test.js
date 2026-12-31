import assert from "node:assert/strict";
import { setTimeout as esperar } from "node:timers/promises";
import test from "node:test";
import { createElement as h } from "react";
import { render } from "ink-testing-library";
import { linhasDoEvento, quebrar } from "../../src/interfaces/tui/escuta-texto.js";
import { ContextoTela } from "../../src/interfaces/tui/componentes.js";
import { ContextoOperacoes } from "../../src/interfaces/tui/contexto.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { janelaDeEventos, PainelEscuta } from "../../src/interfaces/tui/painel-escuta.js";

const CIMA = "\x1b[A";
const FIM = "\x1b[F";
const ANA = [{ id: "pessoa-1", nome: "Ana Fictícia" }];

/** Painel sobre a fronteira verdadeira; só o residente e o cadastro são falsos. */
async function montar(t, { linhas = 24, colunas = 80, resultado } = {}) {
  const inicios = [];
  const recebidos = [];
  const abertas = [];
  const fachada = {
    listar: () => [{ id: "pessoa_cadastrar", descricao: "Cadastra uma pessoa." }],
    async despachar(_interface, { operacao, parametros }, contexto) {
      if (operacao === "pessoa_listar") {
        contexto.publicar({ estado: "lido", pessoas: ANA });
        return { estado: "executado" };
      }
      if (operacao !== "voz_escutar") return { estado: "indisponivel" };
      inicios.push(contexto);
      recebidos.push(parametros);
      if (resultado) {
        contexto.publicar(resultado);
        return { estado: "executado", resultado };
      }
      contexto.publicar({ tipo: "escutando", palavra: "mesa de som" });
      await new Promise((resolve) => contexto.sinalAbortar.addEventListener("abort", resolve, { once: true }));
      contexto.publicar({ estado: "cancelado" });
      return { estado: "executado", resultado: { estado: "cancelado" } };
    },
  };
  const porta = criarFronteiraTui({ fachada, ator: { modo: "terminal" }, contexto: {} });
  porta.definirEsperaRender(async () => true);
  const app = render(h(ContextoOperacoes.Provider, { value: porta },
    h(ContextoTela.Provider, { value: { caminho: ["Início", "Painel de escuta"], colunas, linhas } },
      h(PainelEscuta, { ativo: true, voltar() {}, abrir: (tela) => abertas.push(tela) }))));
  Object.defineProperty(app.stdout, "columns", { value: colunas, configurable: true });
  t.after(async () => { app.unmount(); await porta.pararVoz(); });
  const tela = () => app.lastFrame() ?? "";
  async function ver(padrao) {
    for (let i = 0; i < 200 && !padrao.test(tela()); i += 1) await esperar(10);
    assert.match(tela(), padrao);
  }
  async function ir(padrao, ...teclas) {
    for (const tecla of teclas) { app.stdin.write(tecla); await esperar(20); }
    await ver(padrao);
  }
  await esperar(20);
  return { porta, inicios, parametros: recebidos, abertas, tela, ver, ir, publicar: (evento) => inicios.at(-1).publicar(evento) };
}

test("TUI-PAINEL-LEITURA: pedido, ações e resposta da mesa aparecem com nomes e sem códigos", async (t) => {
  const c = await montar(t);
  await c.ir(/Estado: escutando[\s\S]*Diga “mesa de som” e o pedido/, "s");
  c.publicar({ tipo: "pedido_entendido", pessoa: "pessoa-1", via: 1, pedido: "cadastra o Bruno" });
  c.publicar({ tipo: "pedido", pessoa: "pessoa-1", via: 1, estado: "recusado", motivo: "acesso_negado",
    acoes: [{ posicao: 1, operacao: "pessoa_cadastrar", resultado: "concluido" },
      { posicao: 2, operacao_id: "definir_mute", estado: "negado", motivo: "negado" }],
    pendentes: [{ posicao: 3, operacao: "pessoa_cadastrar", motivo: "dependencia_nao_concluida" }] });
  await c.ver(/Pedido de Ana Fictícia: cadastra o Bruno/);
  await c.ver(/Resultado do pedido de Ana Fictícia: recusado \(a pessoa não tem permissão\)/);
  await c.ver(/1\. Cadastra uma pessoa: concluído/);
  await c.ver(/2\. Silenciar ou abrir o canal: não permitido/);
  await c.ver(/3\. Cadastra uma pessoa: não tentada/);
  assert.doesNotMatch(c.tela(), /pessoa-1|acesso_negado|pessoa_cadastrar|definir_mute|dependencia_nao/);
  c.publicar({ tipo: "pedido", pessoa: "pessoa-1", via: 1, estado: "concluido",
    acoes: [{ posicao: 1, operacao_id: "consultar_nivel", estado: "lido", consulta: { frase: "O violão está em 50 no retorno da Ana." } }] });
  await c.ver(/O violão está em 50 no retorno da Ana\./);
});

test("TUI-PAINEL-LEITURA: dúvida orienta, entrega desconhecida não vira sucesso e código novo não some", () => {
  const linhas = (evento) => linhasDoEvento(evento).join("\n");
  assert.match(linhas({ tipo: "pedido", estado: "duvida", motivo: "valor_indefinido" }), /ficou em dúvida\.\n {2}Aumentar ou diminuir quanto\?/);
  assert.match(linhas({ tipo: "pedido", estado: "resultado_desconhecido" }), /não se sabe se foi aplicado/);
  assert.match(linhas({ tipo: "pedido", estado: "recusado", motivo: "motivo_novo" }), /recusado \(motivo novo\)/);
  assert.match(linhas({ tipo: "pedido", estado: "concluido", registro: "falha_registro" }), /não foi guardado no histórico: falha ao gravar/);
  assert.match(linhas({ tipo: "via_recusada", via: 2, microfone: "Mic 1", motivo: "entrada_computador_ausente" }), /Via 2 \(Mic 1\) não abriu: o dispositivo não foi encontrado/);
  assert.match(linhas({ tipo: "tipo_novo", motivo: "constructor" }), /Tipo novo · constructor/);
  assert.doesNotMatch(linhas({ tipo: "pedido_entendido", pessoa: "ana", pedido: "liga\u001b[2J" }), new RegExp(String.fromCharCode(27)));
});

test("TUI-PAINEL-ROLAGEM: em 80x24 lê o começo, não se move com evento novo e volta ao fim", async (t) => {
  const c = await montar(t);
  await c.ir(/Estado: escutando/, "s");
  assert.doesNotMatch(c.tela(), /Limiar:/);
  for (let i = 1; i <= 40; i += 1) c.publicar({ tipo: "pedido_entendido", pessoa: "pessoa-1", pedido: `pedido ${i}.` });
  await c.ver(/pedido 40\.[\s\S]*acima · 0 abaixo/);
  assert.ok(c.tela().split("\n").length <= 23, c.tela());
  assert.ok(c.tela().match(/pedido \d+\./g).length >= 12, c.tela());
  await c.ir(/pedido 35\.[\s\S]*5 abaixo/, ...Array(5).fill(CIMA));
  assert.doesNotMatch(c.tela(), /pedido 36\./);
  // Passa do limite da memória: as primeiras linhas saem, e a leitura continua no mesmo ponto.
  for (let i = 41; i <= 210; i += 1) c.publicar({ tipo: "pedido_entendido", pessoa: "pessoa-1", pedido: `pedido ${i}.` });
  await c.ver(/pedido 35\.[\s\S]*175 abaixo/);
  await c.ir(/pedido 210\.[\s\S]*0 abaixo/, FIM);
});

test("TUI-PAINEL-ROLAGEM: a janela nunca passa do espaço e a linha longa quebra sem perder texto", () => {
  const longa = `  1. ${"palavra ".repeat(30)}${"x".repeat(90)} fim`;
  for (const largura of [20, 36, 76]) {
    const partes = quebrar(longa, largura);
    assert.ok(partes.every((parte) => parte.length <= largura), partes.join("\n"));
    assert.equal(partes.join("").replace(/\s/g, ""), longa.replace(/\s/g, ""));
    for (const cabem of [1, 5, 12]) {
      const retrato = { linhas: ["a", longa, "b", "c"], descartadas: 0 };
      // Do fim ao começo e de volta, linha a linha ou por página, todo o texto passa pela tela, sem buraco.
      const tudo = retrato.linhas.flatMap((linha) => quebrar(linha, largura));
      for (const passo of [1, "pagina"]) {
        let janela = janelaDeEventos(retrato, undefined, { largura, cabem });
        for (const sentido of [-1, 1]) {
          for (let voltas = 0; voltas < 60 && (sentido < 0 ? janela.acima : janela.abaixo); voltas += 1) {
            assert.deepEqual(janela.visiveis, tudo.slice(janela.acima, tudo.length - janela.abaixo));
            assert.ok(janela.visiveis.length <= cabem);
            const anterior = janela.acima;
            janela = janelaDeEventos(retrato, janela.mover(sentido * (passo === "pagina" ? janela.pagina : passo)), { largura, cabem });
            assert.ok(Math.abs(janela.acima - anterior) <= cabem && janela.acima !== anterior);
          }
          assert.equal(sentido < 0 ? janela.acima : janela.abaixo, 0);
        }
      }
    }
  }
  const vazia = janelaDeEventos({ linhas: [] }, undefined, { largura: 76, cabem: 5 });
  assert.deepEqual([vazia.visiveis, vazia.acima, vazia.abaixo, vazia.mover(-1)], [[], 0, 0, undefined]);
});

test("TUI-PAINEL-LEITURA: descartes iguais seguidos ocupam uma linha com a contagem", async (t) => {
  const c = await montar(t);
  await c.ir(/Estado: escutando/, "s");
  for (const motivo of ["sem_palavra", "sem_palavra", "sem_palavra", "trecho_curto"]) c.publicar({ tipo: "descarte", motivo });
  await c.ver(/palavra de aviso \(3 vezes\)\.[\s\S]*Descartado: som curto demais\./);
  assert.equal(c.tela().match(/Descartado/g).length, 2);
});

test("TUI-PAINEL-RECUSA: o início recusado diz o que falta, onde, e i abre as configurações", async (t) => {
  const c = await montar(t, { resultado: { estado: "recusado", motivo: "configuracao_voz_incompleta",
    faltam: ["python", "credencialJev"], preencherEm: "Configurações da instalação" } });
  assert.doesNotMatch(c.tela(), /i: configurar/);
  await c.ir(/A escuta não começou: o serviço de voz não está completo\.[\s\S]*Falta preencher: Python, Credencial Jev\.[\s\S]*Onde: Configurações da instalação\./, "s");
  await c.ir(/i: configurar/, "i");
  assert.deepEqual(c.abertas, ["configuracao"]);
  const semMicrofone = await montar(t, { resultado: { estado: "recusado", motivo: "nenhuma_via_escutada",
    vias: [{ pessoa: "pessoa-1", via: 1, estado: "recusada", motivo: "entrada_computador_ausente" }] } });
  await semMicrofone.ir(/nenhum microfone pôde ser aberto\.[\s\S]*Via 1 \(Ana Fictícia\) não abriu: o dispositivo não foi encontrado/, "s");
  await semMicrofone.ir(/PAINEL DE ESCUTA/, "i");
  assert.deepEqual(semMicrofone.abertas, []);
});

test("TUI-PAINEL-ROLAGEM: parado ou em curso, a tela cabe no terminal e a recusa inteira pode ser lida", async (t) => {
  const resultado = { estado: "recusado", motivo: "configuracao_voz_incompleta", faltam: ["python", "modelo", "credencialJev"],
    preencherEm: "Configurações da instalação" };
  for (const [colunas, linhas] of [[80, 24], [60, 18], [40, 12]]) {
    const c = await montar(t, { colunas, linhas, resultado });
    await c.ir(/Onde:/, "s");
    const altura = () => assert.ok(c.tela().split("\n").length < linhas, `${colunas}x${linhas}\n${c.tela()}`);
    let lido = "";
    for (let i = 0; i < 8; i += 1) { altura(); lido += c.tela(); await c.ir(/Estado/, CIMA); }
    for (const parte of ["A escuta não", "completo.", "Falta preencher", "Credencial"]) assert.ok(lido.includes(parte), `${colunas}x${linhas}: ${parte}\n${lido}`);
  }
});

test("TUI-PAINEL-RECUSA: a falha depois de abrir não diz que a escuta não começou", async (t) => {
  const c = await montar(t);
  await c.ir(/Estado: escutando/, "s");
  c.publicar({ estado: "falha", motivo: "falha_execucao" });
  await c.ver(/A escuta parou por falha: o programa falhou\./);
  assert.doesNotMatch(c.tela(), /não começou/);
});

test("TUI-AJUSTE-AUDIO: limiar, perfil e filtro valem para uma escuta só", async (t) => {
  const c = await montar(t);
  await c.ir(/Limiar: automático[\s\S]*Perfil do áudio: original[\s\S]*Filtro do detector: nenhum/, "l", "f", "g");
  await c.ir(/Estado: escutando/, "s");
  await c.ir(/Estado: parado[\s\S]*Limiar: padrão[\s\S]*Perfil do áudio: padrão[\s\S]*Filtro do detector: padrão/, "p");
  await c.ir(/Estado: escutando/, "s");
  assert.deepEqual(c.parametros.map((itens) => Object.keys(itens).sort()), [
    ["cadastro", "encerramento", "filtro-detector", "limiar-automatico", "perfil-audio"], ["cadastro", "encerramento"]]);
});

test("TUI-CONFIRMACAO: os eventos voltam só com o desfecho do pedido da mesma via", async (t) => {
  const c = await montar(t);
  await c.ir(/Estado: escutando/, "c");
  c.publicar({ tipo: "pedido", pessoa: "pessoa-1", via: 2, estado: "concluido" });
  const resposta = c.inicios[0].apresentarConfirmacao({ via: 2, posicao: 1, operacao: "acl_revogar", parametros: { id: "ana" } }, {});
  await c.ver(/diga confirmo ou cancelo[\s\S]*acl_revogar/);
  const exibida = await resposta;
  assert.equal(exibida.vigente(), true);
  c.publicar({ tipo: "pedido", pessoa: "outra", via: 7, estado: "concluido" });
  await esperar(50);
  assert.match(c.tela(), /acl_revogar/);
  assert.equal(exibida.vigente(), true);
  c.publicar({ tipo: "pedido", pessoa: "pessoa-1", via: 2, estado: "concluido" });
  await c.ver(/Resultado do pedido de Ana Fictícia: concluído/);
  assert.doesNotMatch(c.tela(), /acl_revogar/);
  assert.equal(exibida.vigente(), false);
});
