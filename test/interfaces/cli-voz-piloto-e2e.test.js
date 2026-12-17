import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { executarCli } from "../../src/interfaces/cli-leitura.js";

const FRASE = "Mais violão no meu retorno";
const config = {
  mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
  pessoas: [
    { id: "outra-pessoa", nome: "Outra pessoa", aux_retorno: 9, canal_microfone: 19, canal_usb: 29 },
    { id: "operador", nome: "Operador", aux_retorno: 10, canal_microfone: 20, canal_usb: 30 },
  ],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
};

function wav(taxa, quadros) {
  const bytes = quadros * 2;
  const audio = Buffer.alloc(44 + bytes);
  audio.write("RIFF", 0);
  audio.writeUInt32LE(36 + bytes, 4);
  audio.write("WAVEfmt ", 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(taxa, 24);
  audio.writeUInt32LE(taxa * 2, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write("data", 36);
  audio.writeUInt32LE(bytes, 40);
  return audio;
}

async function prepararCli(t) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-voz-cli-"));
  t.after(() => rm(pasta, { recursive: true, force: true }));
  const arquivo = join(pasta, "piloto.json");

  return async ({
    escolha = "aumentar_4", viaCapturada = 30, silencio = false, sinalAbortar, interromperCaptura,
    opcoes = {}, ambiente = {}, configuracao = config, carga = { estado: "pronto" },
  } = {}) => {
    await writeFile(arquivo, JSON.stringify(configuracao));
    const etapas = [];
    let saida = "";
    let diagnostico = "";
    const args = {
      config: arquivo, pessoa: "operador", dispositivo: "Driver USB", api: "ASIO",
      "duracao-ms": 1000, "nivel-simulado": 50, "autorizar-local": true, "autorizar-jev": true, ...opcoes,
    };
    const codigo = await executarCli([
      "retorno", "testar-voz", ...Object.entries(args).flatMap(([k, v]) => ["--" + k, String(v)]), "--json",
    ], {
      sinalAbortar,
      ambiente: { SOUNDCRAFT_PYTHON: "python-modelo", SOUNDCRAFT_PYTHON_CAPTURA: "python-captura",
        SOUNDCRAFT_PARAKEET_MODELO: "modelo-local", TYPESAFE_API_KEY: "credencial-de-teste", ...ambiente },
      stdout: { write: (linha) => { saida += linha; } },
      stderr: { write: (linha) => { diagnostico += linha; } },
      vozPiloto: {
        criarSessao({ python, modelo }) {
          assert.deepEqual([python, modelo], ["python-modelo", "modelo-local"]);
          return {
            async iniciar() { etapas.push("carga"); return carga; },
            async motor({ audio }) {
              etapas.push("transcricao");
              assert.deepEqual(audio, wav(48000, 48000));
              return silencio ? { estado: "sem_fala" } : { estado: "transcrito", texto: FRASE };
            },
            async encerrar() { etapas.push("encerramento"); },
          };
        },
        async capturarAudio(pedido, avisarInicio) {
          etapas.push("captura");
          assert.deepEqual(pedido, {
            pythonCaptura: "python-captura", dispositivo: "Driver USB", api: "ASIO",
            canal: 30, taxa: 48000, duracao: 1000,
          });
          avisarInicio();
          interromperCaptura?.();
          return {
            resultado: "ok", dispositivo: { indice: 2, nome: "Driver USB", api: "ASIO" },
            canal: viaCapturada, taxa_hz: 48000, quadros: 48000, captura_ms: 1000,
            wav_base64: wav(48000, 48000).toString("base64"),
          };
        },
      },
      async fetchJev(url, init) {
        etapas.push("jev");
        assert.equal(url, "https://api.typesafe.ai/v1/systemone");
        const corpo = JSON.parse(init.body);
        assert.deepEqual(corpo.state, { pedido: FRASE });
        assert.deepEqual(Object.keys(corpo.questions.comando.criteria), [
          "aumentar_4", "diminuir_4", "mutar_4", "desmutar_4", "desfazer", "sem_comando", "duvida",
        ]);
        assert.doesNotMatch(init.body, /operador|Driver USB|mesa\.invalid/);
        return Response.json({ answers: { comando: { type: "choice", choice: escolha } }, model: "jev-latest", usage: {} });
      },
    });
    return { codigo, resultado: saida && JSON.parse(saida), diagnostico, etapas };
  };
}

test("CLI liga o microfone da pessoa ao ajuste observado no envio simulado", async (t) => {
  const executar = await prepararCli(t);
  const r = await executar();
  assert.equal(r.codigo, 0);
  assert.deepEqual(r.etapas, ["carga", "captura", "transcricao", "jev", "encerramento"]);
  assert.match(r.diagnostico, /Captura aberta/);
  assert.deepEqual(r.resultado, {
    estado: "aplicado_simulado", destino: { pessoa: "operador", canal: 4, aux: 10 },
    anterior: 50, posterior: 55, origem: { canal_microfone: 20, canal_usb: 30, aux_retorno: 10 },
  });
  assert.doesNotMatch(JSON.stringify(r), /Mais violão|wav_base64|credencial-de-teste/);
});

test("CLI recusa antes da captura sem vínculo, consentimento ou credencial", async (t) => {
  const executar = await prepararCli(t);
  const semVia = structuredClone(config);
  delete semVia.pessoas[1].canal_usb;
  for (const [entrada, motivo] of [
    [{ configuracao: semVia }, "vinculo_microfone_usb_ausente"],
    [{ opcoes: { "autorizar-local": false } }, "consentimento_local_obrigatorio"],
    [{ opcoes: { "autorizar-jev": false } }, "provedor_nao_autorizado"],
    [{ ambiente: { TYPESAFE_API_KEY: undefined } }, "credencial_jev_ausente"],
    [{ opcoes: { "duracao-ms": 8001 } }, "duracao_acima_do_limite"],
  ]) {
    const r = await executar(entrada);
    assert.equal(r.codigo, 1);
    assert.deepEqual(r.resultado, { estado: "recusado", motivo });
    assert.deepEqual(r.etapas, []);
  }
});

test("CLI encerra a sessão quando a pré-carga falha, antes da captura e do Jev", async (t) => {
  const executar = await prepararCli(t);
  const carga = { estado: "falha", motivo: "motor_indisponivel" };
  const r = await executar({ carga });
  assert.equal(r.codigo, 1);
  assert.deepEqual(r.resultado, carga);
  assert.deepEqual(r.etapas, ["carga", "encerramento"]);
  assert.doesNotMatch(r.diagnostico, /Captura aberta/);
});

test("CLI interrompe via divergente, cancelamento ou silêncio antes de chamar Jev", async (t) => {
  const executar = await prepararCli(t);
  const controle = new AbortController();
  for (const [entrada, estado, codigo, etapas] of [
    [{ viaCapturada: 29 }, "falha", 1, ["carga", "captura", "encerramento"]],
    [{ sinalAbortar: controle.signal, interromperCaptura: () => controle.abort() },
      "cancelado", 1, ["carga", "captura", "encerramento"]],
    [{ silencio: true }, "sem_fala", 0, ["carga", "captura", "transcricao", "encerramento"]],
  ]) {
    const r = await executar(entrada);
    assert.equal(r.codigo, codigo);
    assert.equal(r.resultado.estado, estado);
    assert.equal(r.resultado.destino, undefined);
    assert.deepEqual(r.etapas, etapas);
  }
});

test("CLI impede ajuste por escolha ambígua, fonte desconhecida ou teto excedido", async (t) => {
  const executar = await prepararCli(t);
  for (const [entrada, estado] of [
    [{ escolha: "duvida" }, "duvida"],
    [{ escolha: "aumentar_99" }, "falha_provedor"],
    [{ opcoes: { "nivel-simulado": 70 } }, "teto_excedido"],
  ]) {
    const r = await executar(entrada);
    assert.equal(r.codigo, 1);
    assert.equal(r.resultado.estado, estado);
    assert.equal(r.resultado.posterior, undefined);
    assert.deepEqual(r.etapas, ["carga", "captura", "transcricao", "jev", "encerramento"]);
  }
});
