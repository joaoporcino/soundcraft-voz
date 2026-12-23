import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, rmdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { executarNivelEnvio } from "../../src/aplicacao/nivel-envio-retorno.js";
import { criarFachadaPiloto, executarCli, fachadaPiloto } from "../../src/interfaces/cli-leitura.js";
import { criarServidorWebSocketLocal } from "../fixtures/servidor-websocket-local.js";

const TEXTO = "Coloque o violão em 55 no meu retorno";
const NIVEL = "SETD^i.3.aux.2.value^";
const NIVEL_ANA = "SETD^i.4.aux.2.value^";
const ESCRITA = `3:::${NIVEL}0.55`;
const PERMISSOES = ["ler_fonte", "nivel_envio"];
const choice = (escolha) => ({ type: "choice", choice: escolha });
const CLI = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const SIMULAR_HTTP = new URL("../fixtures/jev-retorno-texto-http.js", import.meta.url).href;

async function preparar(t, { queda = false, semLeituraNaSegundaConexao = false, antesDeLer, quedaNaEscrita, aposEscrita } = {}) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-retorno-texto-"));
  const caminhoSessao = join(pasta, "sessao.json");
  const caminhoConfig = join(pasta, "cadastro.json");
  t.after(async () => {
    await Promise.all([caminhoSessao, caminhoConfig].map((arquivo) => rm(arquivo, { force: true })));
    await rmdir(pasta);
  });
  const niveis = new Map([[NIVEL, 0.5025], [NIVEL_ANA, 0.5]]);
  const escritas = [];
  const ws = criarServidorWebSocketLocal({
    aoConectar(peer) {
      setTimeout(async () => {
        await antesDeLer?.();
        peer.enviar([
          "SETD^i.3.stereoIndex^-1", "SETD^i.4.stereoIndex^-1", "SETD^a.2.stereoIndex^-1", "SETD^a.2.matrix^0",
        ]);
        if (!semLeituraNaSegundaConexao || peer.numero !== 2) {
          peer.enviar(Array.from(niveis, ([prefixo, nivel]) => `${prefixo}${nivel}`));
        }
      }, 40).unref();
    },
    async aoReceber(frame, peer) {
      if (!/^3:::(SETD|SETS)\^/.test(frame)) return;
      escritas.push([peer.numero, frame]);
      const prefixo = [...niveis.keys()].find((chave) => frame.startsWith(`3:::${chave}`));
      if (prefixo) niveis.set(prefixo, Number(frame.slice(`3:::${prefixo}`.length)));
      if (aposEscrita) await aposEscrita(escritas.length);
      if ((queda && peer.numero === 1) || escritas.length === quedaNaEscrita) peer.derrubar();
      else peer.enviar([frame.slice(4)]);
    },
  });
  const porta = await ws.listen();
  t.after(() => ws.close());
  const config = {
    mesa: { endereco: `127.0.0.1:${porta}`, biblioteca: "fork-fixado" },
    pessoas: [
      { id: "musico-teste", nome: "Identidade Fictícia", aux_retorno: 3 },
      { id: "outra-pessoa", nome: "Outra Identidade Fictícia", aux_retorno: 4 },
    ],
    fontes: [
      { canal: 4, nomes: ["violão", "Rótulo Privado A"] },
      { canal: 5, nomes: ["piano", "Ana"] },
      { canal: 6, nomes: ["bateria"] },
      { canal: 7, nomes: ["voz"] },
    ],
    travas: { passo: 5, passo_maximo: 10, teto: 60, comandos_por_minuto: 4, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  };
  await writeFile(caminhoConfig, JSON.stringify(config));
  const regra = (permissao, canal, aux, papel = "musico-fixture") => ({
    permissao, escopo: { canal: String(canal), aux: String(aux) }, papel, contexto: "ensaio-fixture",
  });
  function gerarSessao({ outroPerfil = false } = {}) {
    const papel = outroPerfil ? "perfil-configurado" : "musico-fixture";
    return {
      formato: "soundcraft.retorno-texto-acl.v1",
      config_piloto: "cadastro.json",
      pessoa: "musico-teste",
      contexto: "ensaio-fixture",
      papeis: [papel],
      regras: [
        ...[4, outroPerfil ? 6 : 5].flatMap((canal) => PERMISSOES.map((permissao) => regra(permissao, canal, 3, papel))),
        regra("nivel_envio", outroPerfil ? 5 : 6, 3, papel),
        ...PERMISSOES.map((permissao) => regra(permissao, 7, 4, papel)),
        regra("ler_fonte", 7, 3, papel),
      ],
      rotulos_compartilhaveis: { 4: "violão", 5: "piano", 6: "bateria", 7: "voz" },
    };
  }
  const salvarSessao = (sessao) => writeFile(caminhoSessao, JSON.stringify(sessao));
  const argumentosPadrao = (texto, autorizado, prazo, formato) => [
    "--texto-pedido", texto, "--autorizar-jev", String(autorizado), "--prazo-ms", prazo, ...formato,
  ];

  async function rodar({
    texto = TEXTO, argumentos, formato = ["--json"], sessao = gerarSessao(), opcoesSemSessao = false,
    operacao = "nivel_envio", fonte = "fonte_1", nivelPedido = "55", autorizado = true,
    naResposta, prazo = "1200", fachada, comando = "interpretar", respostasLoop,
  } = {}) {
    await salvarSessao(sessao);
    const args = argumentos ?? argumentosPadrao(texto, autorizado, prazo, formato);
    const pedidos = [];
    let stdout = "";
    let stderr = "";
    const codigo = await executarCli(["retorno", comando, ...args], {
      stdout: { write: (saida) => { stdout += saida; } },
      stderr: { write: (saida) => { stderr += saida; } },
      fachada, ambiente: {
        TYPESAFE_API_KEY: "credencial-ficticia",
        ...(opcoesSemSessao ? {} : { SOUNDCRAFT_SESSAO_RETORNO: caminhoSessao }),
        ...(respostasLoop ? { SOUNDCRAFT_JEV_PORTA_LOCAL: "1" } : {}),
      },
      async fetchJev(url, opcoes) {
        pedidos.push({ url, metodo: opcoes.method, corpo: JSON.parse(opcoes.body) });
        assert.equal(opcoes.headers.Authorization, respostasLoop ? undefined : "Bearer credencial-ficticia");
        assert.ok(opcoes.signal instanceof AbortSignal);
        await naResposta?.(pedidos.length);
        if (respostasLoop) return Response.json({ answers: respostasLoop[pedidos.length - 1] });
        if (operacao === "falha_http") return new Response(null, { status: 503 });
        return Response.json({ answers: pedidos.length === 1
          ? { operacao: choice(operacao) }
          : { fonte: choice(fonte), nivel: choice(nivelPedido) } });
      },
    });
    return { codigo, stdout, stderr, pedidos };
  }

  async function rodarExecutavel(texto, { portaLocal, prazo = "1200", sessao = gerarSessao() } = {}) {
    await salvarSessao(sessao);
    const simulacao = portaLocal === undefined ? ["--import", SIMULAR_HTTP] : [];
    const args = [...simulacao, CLI, "retorno", "interpretar", ...argumentosPadrao(texto, true, prazo, ["--json"])];
    const doSistema = Object.fromEntries(Object.entries(process.env).filter(([nome]) =>
      ["SYSTEMROOT", "WINDIR", "PATH", "TEMP", "TMP"].includes(nome.toUpperCase())));
    return new Promise((concluir, rejeitar) => {
      execFile(process.execPath, args, {
        timeout: 12_000, windowsHide: true,
        env: {
          ...doSistema, SOUNDCRAFT_SESSAO_RETORNO: caminhoSessao, TYPESAFE_API_KEY: "credencial-ficticia",
          ...(portaLocal === undefined ? {} : { SOUNDCRAFT_JEV_PORTA_LOCAL: String(portaLocal) }),
        },
      }, (erro, stdout, stderr) => {
        if (erro && typeof erro.code !== "number") rejeitar(erro);
        else concluir({ codigo: erro?.code ?? 0, stdout, stderr });
      });
    });
  }
  return { rodar, gerarSessao, salvarSessao, escritas, ws, rodarExecutavel };
}

test("catálogo gera ajuda, texto e JSON com opções do perfil e ajuste observado em um único envio", async (t) => {
  const { rodar, gerarSessao, escritas, ws } = await preparar(t);
  const ajuda = await rodar({ argumentos: ["--help"], opcoesSemSessao: true });
  assert.equal(ajuda.codigo, 0);
  assert.match(ajuda.stdout, /retorno interpretar/);
  assert.match(ajuda.stdout, /--autorizar-jev/);
  assert.match(ajuda.stdout, /--json/);
  assert.deepEqual(ajuda.pedidos, []);
  const uso = await rodar({ argumentos: ["--pessoa", "outra-pessoa"] });
  assert.equal(uso.codigo, 2);
  assert.equal(uso.stdout, "");
  assert.deepEqual(uso.pedidos, []);
  assert.equal(ws.upgradeCount, 0);

  const primeiro = await rodar({ formato: [] });
  assert.equal(primeiro.codigo, 0, primeiro.stderr || primeiro.stdout);
  assert.match(primeiro.stdout, /estado: 'observado'/);
  assert.match(primeiro.stdout, /canal: 4, aux: 3/);
  assert.match(primeiro.stdout, /anterior: 50\.25,[\s\S]*posterior: 55/);
  assert.deepEqual(escritas, [[1, ESCRITA]]);

  const segundo = await rodar({ sessao: gerarSessao({ outroPerfil: true }) });
  assert.equal(segundo.codigo, 0, segundo.stderr || segundo.stdout);
  assert.equal(segundo.stderr, "");
  assert.deepEqual(JSON.parse(segundo.stdout), {
    estado: "sem_alteracao", destino: { pessoa: "musico-teste", canal: 4, aux: 3 },
    anterior: 55, posterior: 55, encerramento: "confirmado",
  });
  assert.deepEqual(escritas, [[1, ESCRITA]]);

  for (const [resultado, outraFonte] of [[primeiro, "piano"], [segundo, "bateria"]]) {
    assert.equal(resultado.pedidos.length, 2);
    const [{ corpo: etapa1 }, { corpo: etapa2 }] = resultado.pedidos;
    assert.deepEqual(etapa1.state, { pedido: "coloque o violao em 55 no meu retorno" });
    assert.deepEqual(Object.keys(etapa1.questions), ["operacao"]);
    assert.deepEqual(Object.keys(etapa1.questions.operacao.criteria), ["nivel_envio", "sem_comando", "duvida"]);
    assert.deepEqual(etapa2.state, { pedido: etapa1.state.pedido, operacao: "nivel_envio" });
    assert.deepEqual(Object.keys(etapa2.questions), ["fonte", "nivel"]);
    assert.deepEqual(Object.keys(etapa2.questions.nivel.criteria), ["55", "indefinido"]);
    assert.deepEqual(Object.entries(etapa2.questions.fonte.criteria).slice(0, -1), [
      ["fonte_1", "violao"], ["fonte_2", outraFonte],
    ]);
    for (const { url, metodo, corpo } of resultado.pedidos) {
      assert.equal(url, "https://api.typesafe.ai/v1/systemone");
      assert.equal(metodo, "POST");
      assert.equal(corpo.model, "jev-latest");
      assert.doesNotMatch(JSON.stringify(corpo),
        /credencial-ficticia|musico-teste|outra-pessoa|identidade fictícia|127\.0\.0\.1|papel|ensaio-fixture|rótulo privado|"voz"/i);
    }
  }
});

test("recusa identidade, alvo, valor e texto fora do escopo antes de chamar Jev ou conectar", async (t) => {
  const { rodar, gerarSessao, escritas, ws } = await preparar(t);
  for (const [entrada, estado] of [
    [{ opcoesSemSessao: true }, "identidade_indisponivel"],
    [{ sessao: { ...gerarSessao(), pessoa: "desconhecido" } }, "identidade_indisponivel"],
    [{ texto: "Coloque o violão em 55 no AUX 4" }, "pedido_fora_do_escopo"],
    [{ texto: "Coloque o violão em 55 no retorno de outra pessoa" }, "pedido_fora_do_escopo"],
    [{ texto: "Coloque a bateria em 55 no meu retorno" }, "acesso_negado"],
    [{ texto: "Coloque a voz em 55 no meu retorno" }, "acesso_negado"],
    [{ texto: "Coloque o rótulo privado A em 55 no meu retorno" }, "acesso_negado"],
    [{ texto: "Coloque o violão no meu retorno" }, "pedido_fora_do_escopo"],
    [{ texto: "Coloque o violão em 55,5 no meu retorno" }, "pedido_fora_do_escopo"],
    [{ texto: "Coloque o violão em 101 no meu retorno" }, "pedido_fora_do_escopo"],
    [{ texto: "Coloque o violão ou o piano em 55 no meu retorno" }, "acesso_negado"],
    [{ texto: "Coloque o violão em 55 e o piano em 52 no meu retorno" }, "pedido_fora_do_escopo"],
    [{ autorizado: false }, "provedor_nao_autorizado"],
  ]) {
    const resultado = await rodar(entrada);
    assert.equal(resultado.codigo, 1, resultado.stdout);
    assert.deepEqual(JSON.parse(resultado.stdout), { estado });
    assert.deepEqual(resultado.pedidos, []);
  }
  assert.equal(ws.upgradeCount, 0);
  assert.deepEqual(escritas, []);
});

test("dúvida, comentário, falha e escolhas incompatíveis nunca abrem sessão de mesa", async (t) => {
  const { rodar, escritas, ws } = await preparar(t);
  for (const [entrada, estado, chamadas] of [
    [{ texto: "O violão está bom assim.", operacao: "sem_comando" }, "sem_comando", 1],
    [{ texto: "O violão está bom assim." }, "interpretacao_invalida", 1],
    [{ operacao: "duvida" }, "duvida", 1],
    [{ operacao: "mutar_envio" }, "falha_provedor", 1],
    [{ operacao: "falha_http" }, "falha_provedor", 1],
    [{ fonte: "fora_do_catalogo" }, "falha_provedor", 2],
    [{ fonte: "fonte_2" }, "interpretacao_invalida", 2],
    [{ nivelPedido: "54" }, "falha_provedor", 2],
    [{ nivelPedido: "indefinido" }, "duvida", 2],
  ]) {
    const resultado = await rodar(entrada);
    assert.equal(resultado.codigo, estado === "sem_comando" ? 0 : 1, resultado.stdout);
    assert.deepEqual(JSON.parse(resultado.stdout), { estado });
    assert.equal(resultado.pedidos.length, chamadas);
  }
  assert.equal(ws.upgradeCount, 0);
  assert.deepEqual(escritas, []);
});

test("reavalia a concessão depois da última resposta Jev e novamente depois de conectar à mesa", async (t) => {
  async function revogar() {
    const sessao = ensaio.gerarSessao();
    sessao.regras = sessao.regras.filter(({ permissao }) => permissao !== "nivel_envio");
    await ensaio.salvarSessao(sessao);
  }
  const ensaio = await preparar(t, { antesDeLer: revogar });
  const duranteHttp = await ensaio.rodar({ naResposta: async (chamada) => {
    if (chamada === 2) await revogar();
  } });
  assert.equal(duranteHttp.codigo, 1);
  assert.deepEqual(JSON.parse(duranteHttp.stdout), { estado: "contexto_obsoleto" });
  assert.equal(ensaio.ws.upgradeCount, 0);

  const aposConectar = await ensaio.rodar();
  assert.equal(aposConectar.codigo, 1);
  assert.deepEqual(JSON.parse(aposConectar.stdout), { estado: "acesso_negado", encerramento: "confirmado" });
  assert.equal(ensaio.ws.upgradeCount, 1);
  assert.deepEqual(ensaio.escritas, []);
});

test("retorno tipado e por texto despacham o mesmo ID e parâmetros pelo registro de produção", async (t) => {
  const { rodar, gerarSessao, escritas, ws } = await preparar(t);
  const despachos = [];
  const fachada = {
    listar: fachadaPiloto.listar,
    despachar(origem, pedido, contexto) {
      despachos.push([origem, pedido.operacao, pedido.parametros]);
      return fachadaPiloto.despachar(origem, pedido, contexto);
    },
  };
  const argumentos = ["--fonte", "4", "--nivel", "55", "--json"];
  const direto = await rodar({ comando: "ajustar", argumentos, fachada });
  assert.equal(direto.codigo, 0, direto.stderr || direto.stdout);
  assert.deepEqual(direto.pedidos, []);
  const interpretado = await rodar({ fachada });
  assert.equal(interpretado.codigo, 0, interpretado.stderr || interpretado.stdout);
  assert.deepEqual(despachos.filter(([, id]) => id === "nivel_envio"), [
    ["cli", "nivel_envio", { fonte: 4, nivel: 55 }],
    ["harness", "nivel_envio", { fonte: 4, nivel: 55 }],
  ]);
  assert.equal(JSON.parse(direto.stdout).estado, "observado");
  assert.equal(JSON.parse(interpretado.stdout).estado, "sem_alteracao");
  assert.deepEqual(JSON.parse(direto.stdout).destino, JSON.parse(interpretado.stdout).destino);
  assert.deepEqual(escritas, [[1, ESCRITA]]);

  const sessao = gerarSessao();
  sessao.regras = sessao.regras.filter(({ permissao }) => permissao !== "nivel_envio");
  const diretoNegado = await rodar({ comando: "ajustar", argumentos, sessao, fachada });
  const textoNegado = await rodar({ sessao, fachada });
  assert.deepEqual(JSON.parse(diretoNegado.stdout), { estado: "acesso_negado" });
  assert.deepEqual(JSON.parse(textoNegado.stdout), { estado: "acesso_negado" });
  assert.equal(diretoNegado.codigo, 1);
  assert.equal(textoNegado.codigo, 1);
  assert.equal(ws.upgradeCount, 2);
  assert.deepEqual(escritas, [[1, ESCRITA]]);
});

test("um registro adicional do mesmo recorte aparece nas duas projeções e despacha pelo seu ID", async (t) => {
  const { rodar } = await preparar(t);
  const nivel = fachadaPiloto.listar("cli").find(({ id }) => id === "nivel_envio");
  const { exposicao: { harness } } = fachadaPiloto.listar("harness").find(({ id }) => id === "nivel_envio");
  const id = "nivel_envio_fixture";
  const efeitos = [];
  const fachada = criarFachadaPiloto([{
    ...nivel, id,
    exposicao: { harness, cli: { ...nivel.exposicao.cli, caminho: ["retorno", "ajuste-fixture"] } },
    autorizar: () => true,
    executar(parametros, contexto) {
      efeitos.push(parametros);
      return executarNivelEnvio(parametros, contexto);
    },
  }]);
  const direto = await rodar({
    fachada, comando: "ajuste-fixture", argumentos: ["--fonte", "4", "--nivel", "55", "--json"],
  });
  assert.equal(direto.codigo, 0, direto.stderr || direto.stdout);
  const interpretado = await rodar({ fachada, respostasLoop: [
    { operacao: choice(id) }, { fonte: choice("fonte_1"), nivel: choice("55") }, { operacao: choice("fim") },
  ] });
  assert.equal(interpretado.codigo, 0, interpretado.stderr || interpretado.stdout);
  assert.deepEqual(Object.keys(interpretado.pedidos[0].corpo.questions.operacao.criteria), ["nivel_envio", id, "fim", "duvida"]);
  assert.equal(interpretado.pedidos[1].corpo.state.operacao, id);
  assert.deepEqual(efeitos, [{ fonte: 4, nivel: 55 }, { fonte: 4, nivel: 55 }]);
});

test("queda após escrita devolve resultado desconhecido e a próxima invocação exige nova leitura", { timeout: 30_000 }, async (t) => {
  const { rodarExecutavel, escritas, ws } = await preparar(t, {
    queda: true, semLeituraNaSegundaConexao: true,
  });
  const primeiro = await rodarExecutavel(TEXTO);
  assert.equal(primeiro.stderr, "");
  assert.equal(primeiro.codigo, 1, primeiro.stdout);
  assert.deepEqual(JSON.parse(primeiro.stdout), { estado: "resultado_desconhecido", encerramento: "incerto" });
  assert.equal(ws.upgradeCount, 1);
  assert.deepEqual(escritas, [[1, ESCRITA]]);

  const novoTexto = "Coloque o violão em 56 no meu retorno";
  const semObservacao = await rodarExecutavel(novoTexto);
  assert.equal(semObservacao.stderr, "");
  assert.equal(semObservacao.codigo, 1, semObservacao.stdout);
  assert.deepEqual(JSON.parse(semObservacao.stdout), { estado: "observacao_indisponivel", encerramento: "confirmado" });
  assert.equal(ws.upgradeCount, 2);
  assert.deepEqual(escritas, [[1, ESCRITA]]);

  const novo = await rodarExecutavel(novoTexto);
  assert.equal(novo.stderr, "");
  assert.equal(novo.codigo, 0, novo.stdout);
  assert.deepEqual(JSON.parse(novo.stdout), {
    estado: "observado", destino: { pessoa: "musico-teste", canal: 4, aux: 3 },
    anterior: 55, posterior: 56, encerramento: "confirmado",
  });
  assert.deepEqual(escritas, [[1, ESCRITA], [3, `3:::${NIVEL}0.56`]]);
});

const TEXTO_LOTE = "Coloca a Ana em 55 e o violão em 48 no meu retorno";
const ESCOLHER_NIVEL = { operacao: choice("nivel_envio") };
const AJUSTE_ANA = { fonte: choice("fonte_2"), nivel: choice("55") };
const AJUSTE_VIOLAO = { fonte: choice("fonte_1"), nivel: choice("48") };
const FIM = { operacao: choice("fim") };
const PLANO_ABSOLUTO = [ESCOLHER_NIVEL, AJUSTE_ANA, ESCOLHER_NIVEL, AJUSTE_VIOLAO, FIM];

async function prepararLoop(t, respostas, { quedaNaEscrita, naConsulta, prazo = "3000", aposEscrita } = {}) {
  const ensaio = await preparar(t, { quedaNaEscrita, aposEscrita });
  const pedidos = [];
  const http = createServer(async (req, res) => {
    const partes = [];
    for await (const parte of req) partes.push(parte);
    const corpo = JSON.parse(Buffer.concat(partes).toString("utf8"));
    pedidos.push({ corpo, autorizacao: req.headers.authorization, rota: req.url, metodo: req.method,
      escritas: ensaio.escritas.length });
    await naConsulta?.(pedidos.length, ensaio);
    const answers = respostas[pedidos.length - 1];
    if (!answers) return res.writeHead(503).end();
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ answers }));
  });
  await new Promise((resolve) => http.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    http.closeAllConnections();
    return new Promise((resolve) => http.close(resolve));
  });
  const portaLocal = http.address().port;
  const sessao = ensaio.gerarSessao();
  sessao.rotulos_compartilhaveis[5] = "Ana";
  const rodarLoop = ({ texto = TEXTO_LOTE, ...opcoes } = {}) => ensaio.rodarExecutavel(texto, { portaLocal, prazo, sessao, ...opcoes });
  return { ...ensaio, pedidos, rodarLoop };
}

test("loop pelo executável usa Choice por etapa e aplica dois ajustes em ordem após fim", async (t) => {
  const { rodarLoop, pedidos, escritas, ws } = await prepararLoop(t, PLANO_ABSOLUTO);
  const resultado = await rodarLoop();
  assert.equal(resultado.codigo, 0, resultado.stderr || resultado.stdout);
  assert.deepEqual(JSON.parse(resultado.stdout), {
    estado: "observado", encerramento: "confirmado",
    resultados: [
      { posicao: 1, estado: "observado", destino: { pessoa: "musico-teste", canal: 5, aux: 3 }, anterior: 50, posterior: 55 },
      { posicao: 2, estado: "observado", destino: { pessoa: "musico-teste", canal: 4, aux: 3 }, anterior: 50.25, posterior: 48 },
    ],
  });
  assert.equal(ws.upgradeCount, 1);
  assert.deepEqual(escritas, [[1, `3:::${NIVEL_ANA}0.55`], [1, `3:::${NIVEL}0.48`]]);
  assert.equal(pedidos.length, 5);
  const corpos = pedidos.map(({ corpo }) => corpo);
  assert.deepEqual(corpos.map(({ state }) => state.plano.length), [0, 0, 1, 1, 2]);
  assert.deepEqual(corpos[4].state.plano, [
    { posicao: 1, operacao_id: "nivel_envio", fonte: "fonte_2", nivel: 55 },
    { posicao: 2, operacao_id: "nivel_envio", fonte: "fonte_1", nivel: 48 },
  ]);
  assert.deepEqual(corpos.map(({ questions }) => Object.keys(questions)), [
    ["operacao"], ["fonte", "nivel"], ["operacao"], ["fonte", "nivel"], ["operacao"],
  ]);
  assert.deepEqual(Object.keys(corpos[0].questions.operacao.criteria), ["nivel_envio", "fim", "duvida"]);
  assert.deepEqual(Object.keys(corpos[1].questions.nivel.criteria), [
    ...Array.from({ length: 101 }, (_, nivel) => String(nivel)), "ausente", "incerto", "fora_do_dominio",
  ]);
  assert.equal(corpos[3].state.posicao, 2);
  assert.equal(corpos[3].state.operacao, "nivel_envio");
  for (const { corpo, autorizacao, rota, metodo, escritas: escritasNaConsulta } of pedidos) {
    assert.equal(corpo.state.pedido, TEXTO_LOTE);
    assert.deepEqual(corpo.state.fontes, { fonte_1: "violao", fonte_2: "ana" });
    assert.doesNotMatch(JSON.stringify(corpo), /musico-teste|Rótulo Privado|bateria|127\.0\.0\.1|ensaio-fixture/i);
    assert.equal(autorizacao, undefined);
    assert.equal(rota, "/v1/systemone");
    assert.equal(metodo, "POST");
    assert.equal(escritasNaConsulta, 0);
  }
});

test("loop descarta todo o plano diante de dúvida, falha, limite, resposta inválida ou revogação", async (t) => {
  const cenarios = [
    { respostas: [FIM], estado: "sem_comando" },
    { respostas: [ESCOLHER_NIVEL, AJUSTE_ANA, { operacao: choice("duvida") }], estado: "duvida" },
    { respostas: [ESCOLHER_NIVEL, AJUSTE_ANA, null], estado: "falha_provedor" },
    { respostas: [ESCOLHER_NIVEL, AJUSTE_ANA, ESCOLHER_NIVEL, AJUSTE_ANA], estado: "duvida" },
    { respostas: [...PLANO_ABSOLUTO.slice(0, -1), ESCOLHER_NIVEL], estado: "limite" },
    { respostas: [ESCOLHER_NIVEL, { ...AJUSTE_ANA, fonte: choice("fonte_3") }], estado: "falha_provedor" },
    { respostas: [ESCOLHER_NIVEL, { ...AJUSTE_ANA, nivel: choice("ausente") }], estado: "duvida" },
    { respostas: PLANO_ABSOLUTO, estado: "contexto_obsoleto", async naConsulta(numero, ensaio) {
      if (numero === 5) await ensaio.salvarSessao(ensaio.gerarSessao({ outroPerfil: true }));
    } },
  ];
  for (const [indice, { respostas, estado, naConsulta }] of cenarios.entries()) {
    await t.test(`${indice + 1}. ${estado}`, async (subteste) => {
      const { rodarLoop, pedidos, escritas, ws } = await prepararLoop(subteste, respostas, { naConsulta });
      const resultado = await rodarLoop();
      assert.equal(resultado.codigo, estado === "sem_comando" ? 0 : 1, resultado.stderr || resultado.stdout);
      assert.deepEqual(JSON.parse(resultado.stdout), { estado });
      assert.equal(pedidos.length, respostas.length);
      assert.deepEqual(escritas, []);
      assert.equal(ws.upgradeCount, 0);
    });
  }
});

test("loop descarta o plano de frase negada mesmo com proposta completa do Jev", async (t) => {
  const { rodarLoop, pedidos, escritas, ws } = await prepararLoop(t, PLANO_ABSOLUTO);
  const resultado = await rodarLoop({ texto: "Não coloque a Ana em 55 nem o violão em 48 no meu retorno" });
  assert.equal(resultado.codigo, 1, resultado.stderr || resultado.stdout);
  assert.deepEqual(JSON.parse(resultado.stdout), { estado: "duvida", motivo: "negacao_na_frase" });
  assert.equal(pedidos.length, 5);
  assert.deepEqual(escritas, []);
  assert.equal(ws.upgradeCount, 0);
});

test("loop conserva o primeiro efeito observado quando a segunda ação fica sem confirmação", async (t) => {
  const { rodarLoop, escritas, ws } = await prepararLoop(t, PLANO_ABSOLUTO, { quedaNaEscrita: 2 });
  const resultado = await rodarLoop();
  assert.equal(resultado.codigo, 1, resultado.stderr || resultado.stdout);
  assert.deepEqual(JSON.parse(resultado.stdout), {
    estado: "resultado_desconhecido", encerramento: "incerto",
    resultados: [
      { posicao: 1, estado: "observado", destino: { pessoa: "musico-teste", canal: 5, aux: 3 }, anterior: 50, posterior: 55 },
      { posicao: 2, estado: "resultado_desconhecido" },
    ],
  });
  assert.deepEqual(escritas, [[1, `3:::${NIVEL_ANA}0.55`], [1, `3:::${NIVEL}0.48`]]);
  assert.equal(ws.upgradeCount, 1);
});

test("loop para na primeira recusa da mesa sem tentar o segundo ajuste", async (t) => {
  const { rodarLoop, pedidos, escritas, ws } = await prepararLoop(t, [
    ESCOLHER_NIVEL, { ...AJUSTE_ANA, nivel: choice("70") }, ...PLANO_ABSOLUTO.slice(2),
  ]);
  const resultado = await rodarLoop();
  assert.equal(resultado.codigo, 1, resultado.stderr || resultado.stdout);
  assert.deepEqual(JSON.parse(resultado.stdout), {
    estado: "teto_excedido", encerramento: "confirmado",
    resultados: [{ posicao: 1, estado: "teto_excedido" }],
  });
  assert.equal(pedidos.length, 5);
  assert.equal(ws.upgradeCount, 1);
  assert.deepEqual(escritas, []);
});

test("loop revalida a ACL antes da segunda escrita e conserva o primeiro efeito", async (t) => {
  const ensaio = await prepararLoop(t, PLANO_ABSOLUTO, { async aposEscrita(posicao) {
    if (posicao !== 1) return;
    const sessao = ensaio.gerarSessao();
    sessao.regras = sessao.regras.filter(({ escopo, permissao }) => escopo.canal !== "4" || permissao !== "nivel_envio");
    await ensaio.salvarSessao(sessao);
  } });
  const resultado = await ensaio.rodarLoop();
  assert.equal(resultado.codigo, 1, resultado.stderr || resultado.stdout);
  assert.deepEqual(JSON.parse(resultado.stdout), {
    estado: "acesso_negado", encerramento: "confirmado",
    resultados: [
      { posicao: 1, estado: "observado", destino: { pessoa: "musico-teste", canal: 5, aux: 3 }, anterior: 50, posterior: 55 },
      { posicao: 2, estado: "acesso_negado" },
    ],
  });
  assert.deepEqual(ensaio.escritas, [[1, `3:::${NIVEL_ANA}0.55`]]);
  assert.equal(ensaio.ws.upgradeCount, 1);
});
