import assert from "node:assert/strict";
import { setTimeout as esperar } from "node:timers/promises";
import test from "node:test";
import { createElement as h } from "react";
import { render } from "ink-testing-library";
import { acionar } from "../fixtures/menu-tui.js";
import { ehEnderecoDesteComputador } from "../../src/dominio/instalacao/conexao-mesa.js";
import { criarPortasDaEscuta } from "../../src/composicao/portas-mesa.js";
import { ContextoTela } from "../../src/interfaces/tui/componentes.js";
import { conferirEscuta } from "../../src/interfaces/tui/conferencia-escuta.js";
import { ContextoOperacoes } from "../../src/interfaces/tui/contexto.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { PainelEscuta } from "../../src/interfaces/tui/painel-escuta.js";
import { ContextoTema, criarTema } from "../../src/interfaces/tui/tema.js";

const REAL = { mesa: "m", rotulo: "Mesa", conexao: { endereco: "192.0.2.10" }, simulada: false };
const SIMULADA = { ...REAL, conexao: { endereco: "127.0.0.1:8080" }, simulada: true };
const servico = (mudancas = {}) => ({ credencialJev: "presente", invalidos: [], faltam: { escutar: [], cadastrar: [] }, ...mudancas });
const MICROFONE = { pessoa: "ana", situacao: "disponivel" };
const conferir = ({ conexoes = [REAL], vinculos = [MICROFONE], administrativas = { entradas: [] }, entradaUsbMesa, ...resto } = {}) => conferirEscuta({
  configuracoes: { conexoes, servico: servico(resto.servico) }, entradas: { vinculos, entradaUsbMesa }, administrativas, cadastro: resto.cadastro,
  nomes: new Map([["ana", "Ana Fictícia"]]) });

test("TUI-ESCUTA-CONFERENCIA: cada impedimento vira uma linha, no lugar certo", () => {
  assert.deepEqual(conferir(), { nasConfiguracoes: [], nosMicrofones: [], verificado: true, completa: true });
  // A mesa simulada não impede: vira ensaio, e o comando leva a porta cadastrada.
  const ensaio = conferir({ conexoes: [SIMULADA] });
  assert.deepEqual(ensaio.nasConfiguracoes, []);
  assert.match(ensaio.ensaio.join("\n"), /nenhum som real muda[\s\S]*npm run mesa-simulada\n/);
  assert.match(conferir({ conexoes: [{ ...SIMULADA, conexao: { endereco: "127.0.0.1:9000" } }] }).ensaio.join("\n"), /mesa-simulada -- --porta 9000/);
  assert.match(conferir({ conexoes: [{ ...SIMULADA, conexao: { endereco: "localhost" } }] }).nasConfiguracoes[0], /127\.0\.0\.1 com a porta/);
  assert.equal(conferir({ conexoes: [SIMULADA, REAL] }).ensaio, undefined);
  assert.match(conferir({ conexoes: [{ ...REAL, conexao: null }] }).nasConfiguracoes[0], /Falta o endereço/);
  assert.match(conferir({ conexoes: [REAL, REAL] }).nasConfiguracoes[0], /mais de uma mesa/);
  assert.match(conferir({ conexoes: [] }).nasConfiguracoes[0], /Nenhuma mesa/);
  const faltam = { escutar: ["python", "credencialJev"], cadastrar: ["python", "credencialJev", "limiarSim"] };
  assert.deepEqual(conferir({ servico: { faltam } }).nasConfiguracoes,
    ["Falta preencher no serviço de voz: Python.", "Falta guardar a chave do Jev."]);
  assert.equal(conferir({ servico: { faltam }, cadastro: true }).nasConfiguracoes.length, 3);
  assert.deepEqual(conferir({ servico: { credencialJev: "indisponivel", faltam: { escutar: ["credencialJev"], cadastrar: [] } } }).nasConfiguracoes,
    ["O cofre do Windows não respondeu."]);
  assert.deepEqual(conferir({ servico: { invalidos: ["passo"] } }).nasConfiguracoes, ["Valor inválido no serviço de voz: Passo (pontos)."]);
});

test("TUI-ESCUTA-CONFERENCIA: microfone ausente é dito com o nome, e USB da mesa ou entrada administrativa bastam", () => {
  assert.deepEqual(conferir({ vinculos: [] }).nosMicrofones, ["Nenhum microfone definido."]);
  assert.match(conferir({ vinculos: [{ pessoa: "ana", situacao: "ausente" }] }).nosMicrofones[0], /^Microfone de Ana Fictícia: o dispositivo não foi encontrado/);
  assert.deepEqual(conferir({ vinculos: [{ pessoa: "ana", situacao: "ausente" }, MICROFONE] }).nosMicrofones, []);
  assert.deepEqual(conferir({ vinculos: [], entradaUsbMesa: { mesa: "m" } }).nosMicrofones, []);
  assert.deepEqual(conferir({ vinculos: [], administrativas: { entradas: [{ via: 1 }] } }).nosMicrofones, []);
  // O que não foi lido não vira impedimento.
  const incerto = { nasConfiguracoes: [], nosMicrofones: [], verificado: false, completa: false };
  assert.deepEqual(conferir({ vinculos: [], administrativas: null }), incerto);
  assert.deepEqual(conferir({ vinculos: [{ pessoa: "ana", situacao: "nao_verificado" }] }), incerto);
  assert.deepEqual(conferirEscuta({}), incerto);
  // A escuta não abre o microfone de pessoa inativa.
  assert.deepEqual(conferir({ vinculos: [{ ...MICROFONE, pessoaAtiva: false }] }).nosMicrofones, ["Nenhum microfone definido."]);
});

test("TUI-ESCUTA-CONFERENCIA: a tela e a escuta usam a mesma regra para o endereço deste computador", () => {
  for (const [endereco, esperado] of [["127.0.0.1:8080", true], ["127.9.8.7", true], ["localhost", true], ["LOCALHOST.:80", true],
    ["mesa.localhost", true], ["192.0.2.10", false], ["127.exemplo.test", false], ["localhost.exemplo.test", false]]) {
    assert.equal(ehEnderecoDesteComputador(endereco), esperado, endereco);
    assert.equal(criarPortasDaEscuta({ mesa: "m", endereco, conferirConexao: () => true }).falha?.motivo,
      esperado ? "mesa_simulada_na_escuta" : undefined, endereco);
  }
});

async function painel(t, respostas, { colunas = 80, linhas = 24, ativa = false } = {}) {
  const pedidos = [];
  const abertas = [];
  const iniciadas = [];
  let observar;
  const porta = {
    listar: () => ["instalacao_configuracoes_consultar", "entrada_computador_consultar", "entrada_administrativa_consultar"].map((id) => ({ id })),
    async despachar(id) { pedidos.push(id); return respostas[id]; },
    observarVoz(funcao) { observar = funcao; funcao({ estado: ativa ? "escutando" : "parado", linhas: [] }); return () => {}; },
    iniciarVoz(parametros) { iniciadas.push(parametros); observar({ estado: "escutando", linhas: ["Escutando."] }); },
  };
  const app = render(h(ContextoTema.Provider, { value: criarTema({ cor: false }) },
    h(ContextoOperacoes.Provider, { value: porta },
      h(ContextoTela.Provider, { value: { caminho: ["Início"], colunas, linhas } },
        h(PainelEscuta, { ativo: true, voltar() {}, abrir: (tela) => abertas.push(tela) })))));
  Object.defineProperty(app.stdout, "columns", { value: colunas, configurable: true });
  t.after(() => app.unmount());
  const tela = () => app.lastFrame() ?? "";
  const ver = async (padrao) => {
    for (let i = 0; i < 200 && !padrao.test(tela()); i += 1) await esperar(10);
    assert.match(tela(), padrao);
  };
  await esperar(20);
  return { publicar: (retrato) => observar(retrato), tela, ver, pedidos, abertas, iniciadas, item: (rotulo) => acionar({ stdin: app.stdin, tela }, rotulo) };
}
const respostas = (conexoes, vinculos, mudancas) => ({
  instalacao_configuracoes_consultar: { estado: "lido", configuracoes: { conexoes, servico: servico(mudancas) } },
  entrada_computador_consultar: { estado: "lido", vinculos }, entrada_administrativa_consultar: { estado: "lido", entradas: [] } });

test("TUI-ESCUTA-CONFERENCIA: o painel mostra o que falta antes de iniciar e leva à tela que corrige", async (t) => {
  const c = await painel(t, respostas([SIMULADA], []));
  await c.ver(/Abrir as configurações[\s\S]*Escolher o microfone[\s\S]*Mesa simulada, neste computador[\s\S]*Antes de ensaiar, resolva:[\s\S]*Nenhum microfone definido\./);
  assert.match(c.tela(), /> Iniciar ensaio/);
  assert.doesNotMatch(c.tela(), /O que ouvir/);
  await c.item("Abrir as configurações");
  await c.item("Escolher o microfone");
  assert.deepEqual(c.abertas, ["configuracao", "voz"]);
  assert.deepEqual(c.iniciadas, []);
  // A conferência avisa, mas quem recusa é a aplicação.
  await c.item("Iniciar ensaio");
  await c.ver(/Estado: escutando/);
  assert.deepEqual(c.iniciadas, [{ cadastro: false, ensaio: true }]);
  assert.doesNotMatch(c.tela(), /Antes de escutar|Abrir as configurações/);
});

test("TUI-ESCUTA-CONFERENCIA: tudo pronto, consulta negada e escuta em curso não inventam impedimento", async (t) => {
  const pronto = await painel(t, respostas([REAL], [MICROFONE]));
  await pronto.ver(/Tudo pronto para escutar\. A mesa só é testada ao iniciar\./);
  assert.doesNotMatch(pronto.tela(), /Abrir as configurações|Escolher o microfone/);
  await pronto.item("Iniciar escuta");
  assert.deepEqual(pronto.iniciadas, [{ cadastro: false }]);
  const ensaio = await painel(t, respostas([SIMULADA], [MICROFONE]));
  await ensaio.ver(/Tudo pronto para ensaiar/);
  assert.match(ensaio.tela(), /Ligue o simulador em outro terminal/);
  const negado = { estado: "negado" };
  const semDados = await painel(t, { instalacao_configuracoes_consultar: negado, entrada_computador_consultar: negado, entrada_administrativa_consultar: negado });
  assert.doesNotMatch(semDados.tela(), /Antes de escutar|Tudo pronto|Conferindo/);
  const semLista = await painel(t, respostas([REAL], [{ pessoa: "ana", situacao: "nao_verificado" }]));
  await semLista.ver(/Os microfones não foram verificados; a escuta confere ao iniciar\./);
  assert.doesNotMatch(semLista.tela(), /Antes de escutar|Tudo pronto|Escolher o microfone/);
  const emCurso = await painel(t, respostas([SIMULADA], []), { ativa: true });
  assert.doesNotMatch(emCurso.tela(), /Antes de|ensaio/);
});

test("TUI-ESCUTA-CONFERENCIA: com tudo faltando, a tela ainda cabe no terminal pequeno", async (t) => {
  const faltam = { escutar: ["python", "modelo", "confiancaMinima", "credencialJev", "passo"], cadastrar: [] };
  for (const [colunas, linhas] of [[80, 24], [60, 18], [40, 12]]) {
    const c = await painel(t, respostas([SIMULADA], [], { faltam }), { colunas, linhas });
    await c.ver(/microfone/i);
    for (const rotulo of ["Abrir as configurações", "Fim do pedido", "Dados da voz"]) {
      await c.item(rotulo).catch((erro) => { throw new Error(`${colunas}x${linhas}`, { cause: erro }); });
      assert.ok(c.tela().split("\n").length < linhas, `${colunas}x${linhas}\n${c.tela()}`);
    }
  }
});

test("VOZ-ENSAIO: a recusa e o ensaio em curso ficam à vista nos terminais pequenos", async (t) => {
  for (const [colunas, linhas] of [[80, 24], [60, 18], [40, 12]]) {
    const c = await painel(t, respostas([SIMULADA], [MICROFONE]), { colunas, linhas });
    await c.ver(/Iniciar ensaio/);
    c.publicar({ estado: "escutando", ensaio: true, linhas: ["Escutando."] });
    await c.ver(/Estado: escutando · ENSAIO, mesa\s+(│\s+│\s+)?simulada/);
    c.publicar({ estado: "encerrado", ensaio: true, recusa: { semAbrir: true }, linhas: ["A escuta não começou: simulador."] });
    await c.ver(/Estado: não começou/);
    await c.ver(/A escuta não começou: simulador\./);
    assert.doesNotMatch(c.tela(), /Tudo pronto|ENSAIO/, `${colunas}x${linhas}`);
    c.publicar({ estado: "encerrado", recusa: {}, linhas: ["A escuta parou."] });
    await c.ver(/Estado: encerrado/);
  }
});

test("VOZ-ENSAIO: a fronteira pede o ensaio à aplicação e o retrato o mostra até a próxima escuta", async () => {
  const pedidos = [];
  const fachada = { listar: () => [], async despachar(_interface, { parametros }, { publicar, sinalAbortar }) {
    pedidos.push(parametros);
    publicar({ tipo: "aviso", vias: [], ensaio: parametros.ensaio });
    publicar({ tipo: "escutando" });
    await new Promise((resolver) => { sinalAbortar.addEventListener("abort", resolver, { once: true }); });
    return { estado: "executado", resultado: { estado: "cancelado" } };
  } };
  const porta = criarFronteiraTui({ fachada, ator: {}, contexto: {} });
  let retrato;
  porta.observarVoz((novo) => { retrato = novo; });
  for (const ensaio of [true, undefined]) {
    porta.iniciarVoz({ ensaio });
    await esperar(10);
    assert.equal(retrato.ensaio, ensaio);
    assert.equal(retrato.linhas.some((linha) => /Ensaio na mesa simulada/.test(linha)), Boolean(ensaio));
    await porta.pararVoz();
  }
  assert.deepEqual(pedidos, [{ cadastro: false, encerramento: "automatico", ensaio: true }, { cadastro: false, encerramento: "automatico" }]);
});
