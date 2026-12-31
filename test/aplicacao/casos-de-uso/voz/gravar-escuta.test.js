import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as esperar } from "node:timers/promises";
import { acrescentarFalas, criarGravadorDaEscuta, juntarFalas } from "../../../../src/aplicacao/casos-de-uso/voz/gravar-escuta.js";

const TAXA = 16_000;
const INTERVALO = 5;
const bloco = (valor = 1) => new Uint8Array(3200).fill(valor);

/** Pasta em memória com as mesmas recusas do adapter; `falhas` troca uma porta por outra. */
function criarArmazem(falhas = {}) {
  const guardadas = new Map();
  const apagadas = [];
  let parada;
  let espaco;
  return {
    guardadas, apagadas,
    parar: (em) => { parada = em; },
    encher: (motivo) => { espaco = motivo; },
    porta: {
      async abrir() { return { estado: "pronto" }; },
      async motivoDoEspaco() { return espaco; },
      async paradaPedidaEm() { return parada; },
      async criar(dados) { guardadas.set(dados.gravacao_id, { dados, audio: [] }); },
      async salvar(dados) {
        if (!guardadas.has(dados.gravacao_id)) throw new Error("gravacao_nao_encontrada");
        guardadas.get(dados.gravacao_id).dados = structuredClone(dados);
      },
      async abrirAudio(id) {
        let bytes = 0;
        return {
          async escrever(dados) { bytes += dados.length; guardadas.get(id)?.audio.push(Uint8Array.from(dados)); },
          async encerrar() { return { duracao_ms: bytes / 2 / TAXA * 1000 }; },
        };
      },
      async apagar(id) { apagadas.push(id); guardadas.delete(id); return true; },
      ...falhas,
    },
  };
}

async function preparar(t, { audio, minutos = 5, escolhas = {}, falhas, situacoes = {}, comecar = true } = {}) {
  const armazem = criarArmazem(falhas);
  const estado = { agora: 1_000_000, eventos: [], situacoes: { bia: "permitido", caio: "suspenso", ...situacoes }, donos: new Map() };
  let proximo = 0;
  const vias = [["bia", 1], ["caio", 2]].map(([pessoa, via]) => ({ chave: { via }, pessoa, via, taxa: TAXA }));
  for (const { chave, pessoa } of vias) estado.donos.set(chave, pessoa);
  const gravador = criarGravadorDaEscuta({ escolhas: { frase: false, contexto: false, ...escolhas }, audio, minutos, intervaloMs: INTERVALO }, {
    armazem: armazem.porta, situacao: (pessoa) => estado.situacoes[pessoa] ?? "suspenso", novoId: () => `gravacao-${proximo += 1}`,
    agora: () => estado.agora, aoEvento: (evento) => { estado.eventos.push(evento); },
  });
  const inicio = await gravador.iniciar(vias, (chave) => estado.donos.get(chave));
  if (comecar && inicio.estado === "pronto") gravador.comecar();
  t.after(() => gravador.encerrar());
  const [bia, caio] = vias.map(({ chave }) => chave);
  return { ...armazem, estado, gravador, inicio, bia, caio };
}

async function ate(condicao, descricao) {
  for (let i = 0; i < 400; i += 1) {
    if (condicao()) return;
    await esperar(INTERVALO);
  }
  assert.fail(descricao);
}
const encerradas = ({ estado }) => estado.eventos.filter(({ tipo }) => tipo === "gravacao_encerrada").map(({ motivo }) => motivo);
const pedidoDe = (chave, extras) => ({ chave, pessoa: "bia", partes: [{ inicioMs: 0, fimMs: 100, pcm: bloco() }], pedidoId: "p1",
  frase: { transcricao: "mesa, aumenta", texto: "aumenta" }, conteudo: { envios: [{ instrucao: "i" }], plano: [] },
  desfecho: { estado: "aplicado_simulado" }, ...extras });

test("GRAVACAO-CONSENTIMENTO: revogar durante a sessão para a via e apaga o que ela já tinha gravado", async (t) => {
  const c = await preparar(t, { audio: "sessao", situacoes: { caio: "permitido" } });
  c.gravador.bloco(c.bia, bloco(1), 0);
  c.gravador.bloco(c.caio, bloco(2), 0);
  await ate(() => c.guardadas.size === 2, "as duas vias deviam gravar");
  c.estado.situacoes.bia = "revogado";
  await ate(() => c.apagadas.length === 1, "a gravação da Bia devia sair");
  c.gravador.bloco(c.bia, bloco(1), 200);
  c.gravador.bloco(c.caio, bloco(2), 200);
  await ate(() => [...c.guardadas.values()][0].audio.length === 2, "a outra via continua");
  assert.deepEqual([...c.guardadas.values()].map(({ dados }) => dados.pessoa_id), ["caio"]);
});

test("GRAVACAO-CONSENTIMENTO: pessoa trocada na via não tem a voz gravada em nome da anterior", async (t) => {
  const c = await preparar(t, { audio: "sessao" });
  c.gravador.bloco(c.bia, bloco(1), 0);
  await ate(() => c.guardadas.size === 1, "a sessão devia começar");
  c.estado.donos.set(c.bia, "caio");
  c.gravador.bloco(c.bia, bloco(9), 100);
  await ate(() => [...c.guardadas.values()][0].dados.situacao === "completa", "a sessão devia fechar");
  c.gravador.bloco(c.bia, bloco(9), 200);
  await esperar(INTERVALO * 6);
  const [{ dados, audio }, ...outras] = [...c.guardadas.values()];
  assert.deepEqual([outras.length, dados.motivo, audio.length, audio[0][0]], [0, "pessoa_trocada", 1, 1]);
});

test("GRAVACAO-CONSENTIMENTO: revogar antes da escrita do pedido não deixa nada", async (t) => {
  const c = await preparar(t, { audio: "pedidos" });
  assert.ok(c.gravador.pedido(pedidoDe(c.bia)));
  c.estado.situacoes.bia = "revogado";
  await c.gravador.encerrar();
  assert.equal(c.guardadas.size, 0);
  const depois = await preparar(t, { audio: "pedidos" });
  depois.gravador.pedido(pedidoDe(depois.bia));
  await ate(() => [...depois.guardadas.values()][0]?.dados.situacao === "completa", "o pedido devia ser gravado");
  depois.estado.situacoes.bia = "revogado";
  await ate(() => depois.guardadas.size === 0, "a gravação feita devia sair");
});

test("GRAVACAO-CONSENTIMENTO: consulta que falha suspende a gravação sem apagar", async (t) => {
  const c = await preparar(t, { audio: "sessao" });
  c.gravador.bloco(c.bia, bloco(), 0);
  await ate(() => c.guardadas.size === 1, "a sessão devia começar");
  Object.defineProperty(c.estado.situacoes, "bia", { get() { throw new Error("banco ocupado"); } });
  c.gravador.bloco(c.bia, bloco(), 100);
  await ate(() => [...c.guardadas.values()][0].dados.situacao !== "em_curso", "a sessão devia fechar");
  assert.deepEqual([c.apagadas.length, [...c.guardadas.values()][0].audio.length], [0, 1]);
});

test("GRAVACAO-NAO-ATRAPALHA: disco que falha ou trava encerra a gravação sem lançar nem segurar a escuta", async (t) => {
  const falha = async () => { throw new Error("disco"); };
  const c = await preparar(t, { audio: "sessao", falhas: { criar: falha } });
  c.gravador.bloco(c.bia, bloco(), 0);
  await ate(() => encerradas(c).length === 1, "a falha devia ser avisada");
  assert.deepEqual(encerradas(c), ["falha_gravacao"]);
  assert.doesNotThrow(() => c.gravador.bloco(c.bia, bloco(), 100));
  const pedidos = await preparar(t, { audio: "pedidos", falhas: { criar: falha } });
  assert.ok(pedidos.gravador.pedido(pedidoDe(pedidos.bia)));
  await ate(() => encerradas(pedidos).includes("falha_gravacao"), "a falha do pedido devia ser avisada");
  const preso = await preparar(t, { audio: "sessao", falhas: { criar: () => new Promise(() => {}) } });
  for (let i = 0; i < 11_000 && !encerradas(preso).length; i += 1) preso.gravador.bloco(preso.bia, bloco(), i * 100);
  assert.deepEqual(encerradas(preso), ["disco_lento"]);
  const antes = performance.now();
  await preso.gravador.encerrar();
  assert.ok(performance.now() - antes < 7000);
});

test("GRAVACAO-NAO-ATRAPALHA: ouvinte de eventos com erro não derruba a gravação", async () => {
  const armazem = criarArmazem();
  const chave = {};
  const gravador = criarGravadorDaEscuta({ escolhas: {}, audio: "pedidos", intervaloMs: INTERVALO }, { armazem: armazem.porta,
    situacao: () => "permitido", novoId: () => "gravacao-1", aoEvento: () => { throw new Error("tela"); } });
  assert.equal((await gravador.iniciar([{ chave, pessoa: "bia", via: 1, taxa: TAXA }], () => "bia")).estado, "pronto");
  gravador.comecar();
  gravador.pedido(pedidoDe(chave));
  await gravador.encerrar();
  assert.equal(armazem.guardadas.size, 1);
});

test("GRAVACAO-LIMITES: tempo, parada pedida e falta de espaço encerram o áudio, e o pedido seguinte não leva áudio", async (t) => {
  for (const [encerrar, motivo, situacao] of [
    [(c) => { c.estado.agora += 5 * 60_000; }, "tempo", "completa"], [(c) => c.parar(c.estado.agora), "parada_pedida", "completa"],
    [(c) => c.encher("limite_gravacoes"), "limite_gravacoes", "incompleta"],
  ]) {
    const c = await preparar(t, { audio: "sessao" });
    c.gravador.bloco(c.bia, bloco(), 0);
    await ate(() => c.guardadas.size === 1, "a sessão devia começar");
    encerrar(c);
    await ate(() => encerradas(c).length === 1, motivo);
    c.gravador.bloco(c.bia, bloco(), 100);
    assert.equal(c.gravador.pedido(pedidoDe(c.bia)), undefined);
    await c.gravador.encerrar();
    const [{ dados, audio }, ...outras] = [...c.guardadas.values()];
    assert.deepEqual([outras.length, dados.situacao, dados.motivo, audio.length, encerradas(c)], [0, situacao, motivo, 1, [motivo]]);
  }
  const antiga = await preparar(t, { audio: "sessao" });
  antiga.parar(antiga.estado.agora - 1);
  await esperar(INTERVALO * 6);
  assert.deepEqual(encerradas(antiga), []);
});

test("GRAVACAO-LIMITES: via que cai fecha a sessão como incompleta, e pedido longo fica sem áudio", async (t) => {
  const c = await preparar(t, { audio: "sessao" });
  c.gravador.bloco(c.bia, bloco(), 0);
  await ate(() => c.guardadas.size === 1, "a sessão devia começar");
  c.gravador.cair(c.bia);
  await c.gravador.encerrar();
  assert.deepEqual([[...c.guardadas.values()][0].dados].map(({ situacao, motivo }) => [situacao, motivo]), [["incompleta", "via_encerrada"]]);
  const longo = await preparar(t, { audio: "pedidos" });
  longo.gravador.pedido(pedidoDe(longo.bia, { partes: [{ inicioMs: 0, fimMs: 301_000, pcm: new Uint8Array(301 * TAXA * 2) }] }));
  await longo.gravador.encerrar();
  const [{ dados, audio }] = [...longo.guardadas.values()];
  assert.deepEqual([dados.situacao, dados.motivo, audio.length], ["incompleta", "pedido_longo", 0]);
});

test("GRAVACAO-TEXTO: guarda só o tipo escolhido", async (t) => {
  for (const [escolhas, esperado] of [[{ frase: true }, ["desfecho", "frase", "pedido_id"]], [{ contexto: true }, ["contexto", "desfecho", "pedido_id"]]]) {
    const c = await preparar(t, { escolhas });
    c.gravador.pedido(pedidoDe(c.bia));
    assert.equal(c.gravador.pedido(pedidoDe(c.caio, { pessoa: "caio" })), undefined);
    await c.gravador.encerrar();
    const [{ dados, audio }, ...outras] = [...c.guardadas.values()];
    assert.deepEqual([outras.length, audio.length, dados.modo, Object.keys(dados.pedidos[0]).sort()], [0, 0, "texto", esperado]);
  }
});

test("GRAVACAO-PEDIDOS: as falas do pedido ficam em um áudio só, com a pausa em silêncio", () => {
  const juntas = juntarFalas([{ inicioMs: 0, fimMs: 100, pcm: bloco(1) }, { inicioMs: 200, fimMs: 300, pcm: bloco(2) }], TAXA);
  assert.deepEqual([juntas.length, juntas[0], juntas[3200], juntas[6400]], [9600, 1, 0, 2]);
});

test("GRAVACAO-NAO-ATRAPALHA: depois da falha avisada nada mais é gravado, e o pedido que falhou fica incompleto", async (t) => {
  const c = await preparar(t, { audio: "pedidos", escolhas: { frase: true } });
  const abrirAudio = c.porta.abrirAudio;
  c.porta.abrirAudio = async () => { throw new Error("disco"); };
  c.gravador.pedido(pedidoDe(c.bia));
  await ate(() => encerradas(c).length === 1, "a falha devia ser avisada");
  c.porta.abrirAudio = abrirAudio;
  assert.equal(c.gravador.guardaFala("bia"), false);
  assert.equal(c.gravador.pedido(pedidoDe(c.bia, { pedidoId: "p2" })), undefined);
  await c.gravador.encerrar();
  assert.deepEqual([...c.guardadas.values()].map(({ dados }) => [dados.situacao, dados.motivo]), [["incompleta", "falha_gravacao"]]);
  assert.deepEqual(encerradas(c), ["falha_gravacao"]);
});

test("GRAVACAO-LIMITES: a via que não grava não repete o aviso, e a pasta presa não segura o início", async (t) => {
  const c = await preparar(t, { audio: "sessao" });
  c.gravador.bloco(c.bia, bloco(), 0);
  await ate(() => c.guardadas.size === 1, "a sessão devia começar");
  await esperar(INTERVALO * 20);
  assert.equal(c.estado.eventos.filter(({ tipo }) => tipo === "gravacao").length, 2);
  const preso = await preparar(t, { audio: "sessao", falhas: { abrir: () => new Promise(() => {}) } });
  assert.deepEqual(preso.inicio, { estado: "recusado", motivo: "disco_lento" });
});

test("GRAVACAO-LIMITES: pedido que passa do limite solta o áudio já guardado e o que vier depois", () => {
  const parte = (minuto) => ({ inicioMs: minuto * 60_000, fimMs: (minuto + 1) * 60_000, pcm: bloco() });
  let partes = [];
  for (let i = 0; i < 5; i += 1) partes = acrescentarFalas(partes, [parte(i)]);
  assert.ok(partes.every(({ pcm }) => pcm));
  for (let i = 5; i < 8; i += 1) partes = acrescentarFalas(partes, [parte(i)]);
  assert.deepEqual([partes.length, partes.some(({ pcm }) => pcm)], [8, false]);
});
