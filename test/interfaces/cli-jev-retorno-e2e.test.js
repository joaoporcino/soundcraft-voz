import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarServidorWebSocketLocal } from "../fixtures/servidor-websocket-local.js";

const NIVEL = "SETD^i.3.aux.2.value^";
const TEXTO = "Ajuste o violão para 55 no meu retorno";
const COMENTARIO = "O violão está bom assim";
const AJUSTAR = "ajustar_violao_55";
const SEM_COMANDO = "sem_comando";

async function preparar(t, { teto = 60, eco = true, nivelInicial = 0.5 } = {}) {
  const diretorio = await mkdtemp(join(tmpdir(), "soundcraft-jev-"));
  const arquivos = [];
  t.after(async () => {
    await Promise.all(arquivos.map((caminho) => rm(caminho, { force: true })));
    await rmdir(diretorio);
  });
  const ws = criarServidorWebSocketLocal({
    aoConectar(peer) {
      setTimeout(() => peer.enviar([
        "SETD^i.3.stereoIndex^-1", "SETD^a.2.stereoIndex^-1", "SETD^a.2.matrix^0", `${NIVEL}${nivelInicial}`,
      ]), 40).unref();
    },
    aoReceber(frame, peer) {
      if (eco && frame === `3:::${NIVEL}0.55`) peer.enviar([frame.slice(4)]);
    },
  });
  const porta = await ws.listen();
  t.after(() => ws.close());
  const config = {
    mesa: { endereco: `127.0.0.1:${porta}`, biblioteca: "fork-fixado" },
    pessoas: [{ id: "ana", nome: "Pessoa fictícia", aux_retorno: 3 }],
    fontes: [{ canal: 4, nomes: ["violão"] }],
    travas: { passo: 5, passo_maximo: 10, teto, comandos_por_minuto: 4, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  };
  let id = 0;
  async function rodar({
    texto = TEXTO, escolha = AJUSTAR, formato = ["--json"], opcoes, autorizar = true, alterar,
  } = {}) {
    id += 1;
    const caminho = join(diretorio, `config-${id}.json`);
    arquivos.push(caminho);
    const configLocal = structuredClone(config);
    alterar?.(configLocal);
    await writeFile(caminho, JSON.stringify(configLocal));
    const args = opcoes ?? [
      "--config", caminho, "--texto-pedido", texto, "--prazo-ms", "1500",
      "--autorizar-jev", String(autorizar), ...formato,
    ];
    let stdout = "";
    let stderr = "";
    const pedidos = [];
    const codigo = await executarCli(["testar-jev-retorno", ...args], {
      stdout: { write: (saida) => { stdout += saida; } },
      stderr: { write: (saida) => { stderr += saida; } },
      ambiente: { TYPESAFE_API_KEY: "credencial-ficticia" },
      async fetchJev(url, pedido) {
        pedidos.push({
          url, metodo: pedido.method, autorizou: pedido.headers.Authorization === "Bearer credencial-ficticia",
          sinal: pedido.signal instanceof AbortSignal, corpo: JSON.parse(pedido.body),
        });
        if (escolha === "falha_http") return new Response(null, { status: 503 });
        return Response.json({ answers: { intencao: { type: "choice", choice: escolha } } });
      },
    });
    return { codigo, stdout, stderr, pedidos };
  }
  return {
    rodar,
    conexoes: () => ws.upgradeCount,
    escritas: () => ws.mensagensCliente.filter((frame) => /^3:::(SETD|SETS)\^/.test(frame)),
  };
}

test("Jev experimental publica ajuda pelo catálogo, valida argumentos e observa ajuste em texto e JSON", { timeout: 20_000 }, async (t) => {
  const ensaio = await preparar(t);
  const ajuda = await ensaio.rodar({ opcoes: ["--help"] });
  assert.equal(ajuda.codigo, 0);
  assert.match(ajuda.stdout, /testar-jev-retorno/);
  assert.match(ajuda.stdout, /--texto-pedido/);
  assert.match(ajuda.stdout, /--autorizar-jev/);
  assert.match(ajuda.stdout, /--json/);
  assert.deepEqual(ajuda.pedidos, []);
  const usoInvalido = await ensaio.rodar({ opcoes: ["--json"] });
  assert.equal(usoInvalido.codigo, 2);
  assert.match(usoInvalido.stderr, /--config/);
  assert.equal(usoInvalido.stdout, "");
  assert.deepEqual(usoInvalido.pedidos, []);
  assert.equal(ensaio.conexoes(), 0);

  const legivel = await ensaio.rodar({ formato: [] });
  assert.equal(legivel.codigo, 0, legivel.stderr || legivel.stdout);
  assert.match(legivel.stdout, /estado: 'observado'/);
  assert.match(legivel.stdout, /canal: 4, aux: 3/);
  assert.match(legivel.stdout, /anterior: 50,[\s\S]*posterior: 55/);
  assert.deepEqual(ensaio.escritas(), [`3:::${NIVEL}0.55`]);

  const json = await ensaio.rodar();
  assert.equal(json.codigo, 0, json.stderr || json.stdout);
  assert.equal(json.stderr, "");
  assert.deepEqual(JSON.parse(json.stdout), {
    estado: "observado", destino: { pessoa: "ana", canal: 4, aux: 3 },
    anterior: 50, posterior: 55, encerramento: "confirmado",
  });
  for (const resultado of [legivel, json]) {
    assert.equal(resultado.pedidos.length, 1);
    const [{ corpo: pedido, ...http }] = resultado.pedidos;
    assert.deepEqual(http, {
      url: "https://api.typesafe.ai/v1/systemone", metodo: "POST", autorizou: true, sinal: true,
    });
    assert.deepEqual(Object.keys(pedido).sort(), ["model", "questions", "state"]);
    assert.equal(pedido.state, TEXTO);
    assert.equal(pedido.model, "jev-latest");
    assert.deepEqual(Object.keys(pedido.questions.intencao.criteria), [AJUSTAR, SEM_COMANDO]);
    assert.doesNotMatch(JSON.stringify(pedido), /credencial-ficticia|Pessoa fictícia|127\.0\.0\.1/);
  }
  assert.equal(ensaio.conexoes(), 2);
  assert.deepEqual(ensaio.escritas(), Array(2).fill(`3:::${NIVEL}0.55`));
});

test("Jev experimental recusa intenção incompatível, resposta inválida e falha antes de conectar", { timeout: 30_000 }, async (t) => {
  const ensaio = await preparar(t);
  for (const [texto, escolha, esperado] of [
    [COMENTARIO, SEM_COMANDO, "sem_comando"],
    ["Ajuste talvez o violão ou o baixo no meu retorno", AJUSTAR, "pedido_fora_do_escopo"],
    ["Ajuste o baixo para 55 no meu retorno", AJUSTAR, "pedido_fora_do_escopo"],
    ["Ajuste o violão para 56 no meu retorno", AJUSTAR, "pedido_fora_do_escopo"],
    [TEXTO, "outra_acao", "falha_provedor"],
    [TEXTO, "falha_http", "falha_provedor"],
  ]) {
    const resultado = await ensaio.rodar({ texto, escolha });
    assert.equal(resultado.codigo, esperado === "sem_comando" ? 0 : 1);
    assert.equal(resultado.stderr, "");
    assert.deepEqual(JSON.parse(resultado.stdout), { estado: esperado });
    assert.equal(resultado.pedidos.length, 1);
    assert.equal(resultado.pedidos[0].corpo.state, texto);
  }
  const naoAutorizado = await ensaio.rodar({ autorizar: false });
  assert.equal(naoAutorizado.codigo, 1);
  assert.deepEqual(JSON.parse(naoAutorizado.stdout), { estado: "provedor_nao_autorizado" });
  assert.deepEqual(naoAutorizado.pedidos, []);
  const enderecoExterno = await ensaio.rodar({ alterar: (config) => { config.mesa.endereco = "mesa.invalid:80"; } });
  assert.equal(enderecoExterno.codigo, 1);
  assert.deepEqual(JSON.parse(enderecoExterno.stdout), { estado: "configuracao_invalida" });
  assert.deepEqual(enderecoExterno.pedidos, []);
  const fontesExtras = await ensaio.rodar({
    alterar: (config) => config.fontes.push({ canal: 5, nomes: ["baixo"] }),
  });
  assert.equal(fontesExtras.codigo, 1);
  assert.deepEqual(JSON.parse(fontesExtras.stdout), { estado: "configuracao_invalida" });
  assert.deepEqual(fontesExtras.pedidos, []);
  assert.equal(ensaio.conexoes(), 0);
  assert.deepEqual(ensaio.escritas(), []);
});

test("Jev experimental conserva as travas de teto e passo e exige nova leitura para confirmar uma escrita", { timeout: 20_000 }, async (t) => {
  const casos = [
    [{ teto: 54 }, "teto_excedido", []],
    [{ nivelInicial: 0.3 }, "passo_excedido", []],
    [{ eco: false }, "resultado_desconhecido", [`3:::${NIVEL}0.55`]],
  ];
  for (const [opcoes, estado, escritas] of casos) {
    const ensaio = await preparar(t, opcoes);
    const resultado = await ensaio.rodar();
    assert.equal(resultado.codigo, 1, resultado.stderr);
    assert.equal(resultado.stderr, "");
    assert.deepEqual(JSON.parse(resultado.stdout), { estado, encerramento: "confirmado" });
    assert.equal(resultado.pedidos.length, 1);
    assert.equal(ensaio.conexoes(), 1);
    assert.deepEqual(ensaio.escritas(), escritas);
  }
});
