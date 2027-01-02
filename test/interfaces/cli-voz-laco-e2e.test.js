import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { converterParametroProcessamento } from "../../src/integracoes/adapters/soundcraft-ui-processamentos.js";
import { acao, FIM, LIMITES, preparar } from "../fixtures/voz-laco-cli.js";

const CLI = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const NIVEL = "i.0.aux.9.value";
const AUMENTAR = acao("ajustar_nivel", { destino: "d1", canal: "c1", direcao: "aumentar", quantidade: "5" });
const SILENCIAR = acao("definir_mute", { destino: "d1", canal: "c1", estado: "silenciar" });

test("com --laco, nível, mute e filtro chegam à mesa simulada pelo catálogo comum", async (t) => {
  const c = await preparar(t);
  const nivel = await c.falar("aumenta cinco no violão no meu retorno", [...AUMENTAR, ...FIM], {
    limites: { SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0" },
  });
  assert.equal(nivel.codigo, 0, JSON.stringify(nivel.resultado));
  assert.deepEqual(nivel.resultado.acoes, [{ posicao: 1, operacao_id: "ajustar_nivel", estado: "aplicado_simulado" }]);
  assert.deepEqual(await c.escritas(), [`3:::SETD^${NIVEL}^0.55`]);
  assert.equal(nivel.corpos[0].state.destinos[0].rotulo, "meu retorno");
  assert.ok("ajustar_nivel" in nivel.corpos[0].questions.operacao.criteria);
  assert.doesNotMatch(JSON.stringify(nivel.corpos), /127\.0\.0\.1|mesa-1|canal-\d|aux-\d|credencial|Operador/);

  const mute = await c.falar("muta o violão no meu retorno", [...SILENCIAR, ...FIM], {
    limites: { ...LIMITES, SOUNDCRAFT_VOZ_MAXIMO_ACOES: "0" },
  });
  assert.equal(mute.codigo, 0, JSON.stringify(mute.resultado));
  assert.deepEqual((await c.escritas()).slice(1), ["3:::SETD^i.0.aux.9.mute^1"]);

  const filtro = await c.falar("abre o gate do canal 3 com limiar de menos 40 dB",
    [...acao("gate_canal_mesa", { canal: "c2", "limiar-db": "v1" }), ...FIM]);
  assert.equal(filtro.codigo, 0, JSON.stringify(filtro.resultado));
  const conversao = converterParametroProcessamento({ variante: "i", campo: "gate.thresh", valor: -40 });
  assert.deepEqual((await c.escritas()).slice(2), [`3:::SETD^i.2.gate.thresh^${conversao.valorNormalizado}`]);

  // Filtro já no valor pedido: sucesso sem escrita, como nos comandos de mesa.
  const repetido = await c.falar("abre o gate do canal 3 com limiar de menos 40 dB",
    [...acao("gate_canal_mesa", { canal: "c2", "limiar-db": "v1" }), ...FIM]);
  assert.deepEqual([repetido.codigo, repetido.resultado.estado], [0, "sem_alteracao"]);
  assert.equal((await c.escritas()).length, 3);
});

test("LIMITES-VOZ: com --laco, o máximo e o passo gravados valem e nada chega à mesa", async (t) => {
  const c = await preparar(t);
  for (const [revisao, limites, motivo] of [[0, { nivelAuxiliares: 52 }, "nivel_acima_do_maximo"],
    [1, { nivelAuxiliares: 90, passoAuxiliares: 3 }, "passo_acima_do_limite"]]) {
    c.banco.servicoVoz.definir({ revisao, ...limites });
    const { codigo, resultado } = await c.falar("aumenta cinco no violão no meu retorno", [...AUMENTAR, ...FIM]);
    assert.deepEqual([codigo, resultado.acoes[0].estado, resultado.acoes[0].motivo], [1, "negado", motivo]);
  }
  assert.deepEqual(await c.escritas(), []);
});

test("sem --laco o teste de voz mantém o catálogo do piloto e não escreve na mesa", async (t) => {
  const c = await preparar(t);
  const antes = await c.falar("mais violão no meu retorno", [{
    model: "jev-fixture", usage: {}, answers: { comando: { type: "choice", choice: "aumentar_1" } },
  }], { laco: false, limites: {} });
  assert.equal(antes.codigo, 0, JSON.stringify(antes.resultado));
  assert.equal(antes.resultado.estado, "aplicado_simulado");
  assert.equal(antes.resultado.acoes, undefined);
  assert.deepEqual(Object.keys(antes.corpos[0].questions), ["comando"]);
  assert.deepEqual(Object.keys(antes.corpos[0].questions.comando.criteria), [
    "aumentar_1", "diminuir_1", "mutar_1", "desmutar_1", "aumentar_3", "diminuir_3", "mutar_3", "desmutar_3",
    "aumentar_5", "diminuir_5", "mutar_5", "desmutar_5", "desfazer", "sem_comando", "duvida",
  ]);
  assert.deepEqual(await c.escritas(), []);
});

test("com --laco, mesa fora do loopback é recusada antes da captura e do provedor", async (t) => {
  for (const endereco of ["192.168.0.10:80", "mesa.invalid", "localhost:8080", "127.0.0.1:70000"]) {
    const c = await preparar(t, { endereco, cadastrarMesa: false });
    const { codigo, resultado, corpos, capturas } = await c.falar("aumenta cinco no violão", []);
    assert.deepEqual([codigo, resultado], [1, { estado: "recusado", motivo: "mesa_fora_da_simulacao" }], endereco);
    assert.deepEqual([corpos, capturas], [[], 0]);
    assert.deepEqual(await c.escritas(), []);
  }
});

test("o executável recusa o laço fora do loopback e com --cadastro junto", async (t) => {
  const c = await preparar(t, { endereco: "mesa.invalid:80", cadastrarMesa: false });
  const executar = async (extra) => {
    const erro = await promisify(execFile)(process.execPath, [CLI, "retorno", "testar-voz", "--config", c.config,
      "--pessoa", "operador", "--duracao-ms", "1000", "--nivel-simulado", "50", "--autorizar-local", "true",
      "--autorizar-jev", "true", "--laco", "true", ...extra, "--json"], {
      env: { ...process.env, ...LIMITES, TYPESAFE_API_KEY: "", SOUNDCRAFT_REGISTRO: "",
        SOUNDCRAFT_BANCO: c.config.replace("piloto.json", "cadastro.json") },
    }).then(() => assert.fail("deveria recusar"), (falha) => falha);
    return [erro.code, JSON.parse(erro.stdout)];
  };
  assert.deepEqual(await executar([]), [1, { estado: "recusado", motivo: "mesa_fora_da_simulacao" }]);
  assert.deepEqual(await executar(["--cadastro", "true"]), [1, { estado: "recusado", motivo: "escolha_laco_ou_cadastro" }]);
});

test("com --laco, limites de voz ausentes ou inválidos recusam antes da captura", async (t) => {
  const c = await preparar(t);
  for (const [limites, motivo] of [
    [{}, "limites_de_voz_ausentes"],
    [{ ...LIMITES, SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "2" }, "limites_de_voz_invalidos"],
  ]) {
    const { resultado, capturas, corpos } = await c.falar("aumenta cinco no violão", [], { limites });
    assert.deepEqual(resultado, { estado: "recusado", motivo });
    assert.deepEqual([capturas, corpos], [0, []]);
  }
});
