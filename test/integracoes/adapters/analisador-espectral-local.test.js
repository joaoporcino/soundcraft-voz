import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { resolve } from "node:path";
import { LIMITE_SAIDA_ANALISE, criarAnalisadorEspectral } from "../../../src/integracoes/adapters/analisador-espectral-local.js";

const pedido = { arquivo: resolve("trecho.wav"), taxaHz: 48000, canal: 1, duracaoS: 8 };
const medicao = {
  resolucaoPorOitava: 6, duracaoAtivaS: 8,
  bandas: [{ frequenciaHz: 1000, nivelDb: -20 }, { frequenciaHz: 1122, nivelDb: null }],
};
const quadros = {
  estado: "medido", resolucaoPorOitava: 12, frequenciasHz: [1000, 1059],
  quadros: [{ instanteS: 0.34, niveisDb: [-20, -90] }],
};

/** Processo falso: responde quando o adapter fecha a entrada; `resposta` ausente não responde. */
function criar({ resposta, codigo = 0, erro, opcoes = {} } = {}) {
  const chamadas = [];
  const processos = [];
  const analisador = criarAnalisadorEspectral({
    python: "python-test", ...opcoes,
    spawn: (comando, args, opts) => {
      const processo = new EventEmitter();
      processo.stdout = new PassThrough();
      processo.stdin = new PassThrough();
      processo.kill = (sinal) => {
        processo.morto = sinal;
        setImmediate(() => processo.emit("close", null, sinal));
        return true;
      };
      let entrada = "";
      processo.stdin.on("data", (parte) => { entrada += parte; });
      processo.stdin.on("end", () => {
        chamadas.push({ comando, args, opts, entrada: JSON.parse(entrada) });
        if (resposta === undefined) return;
        processo.stdout.write(typeof resposta === "string" ? resposta : `${JSON.stringify(resposta)}\n`);
        setImmediate(() => processo.emit("close", codigo, null));
      });
      if (erro) {
        setImmediate(() => {
          processo.emit("error", erro);
          processo.emit("close", -1, null);
        });
      }
      processos.push(processo);
      return processo;
    },
  });
  return { analisador, chamadas, processos };
}

test("pedido vai pela entrada padrão e as medições do contrato são entregues", async () => {
  process.env.SEGREDO_DE_TESTE = "x";
  const espectro = criar({ resposta: { estado: "medido", medicao } });
  const resultado = await espectro.analisador.medirEspectro(pedido);
  delete process.env.SEGREDO_DE_TESTE;
  assert.deepEqual(resultado, { estado: "medido", medicao });
  const [chamada] = espectro.chamadas;
  assert.equal(chamada.comando, "python-test");
  assert.equal(chamada.args.length, 1);
  assert.match(chamada.args[0], /analisador-espectral-worker\.py$/);
  assert.equal(chamada.opts.env.SEGREDO_DE_TESTE, undefined);
  assert.deepEqual(chamada.entrada, { modo: "espectro", ...pedido });

  const tempo = criar({ resposta: quadros });
  assert.deepEqual(await tempo.analisador.medirQuadros(pedido), quadros);
  assert.equal(tempo.chamadas[0].entrada.modo, "quadros");
});

test("pedido fora do contrato não inicia processo", async () => {
  const { analisador, processos } = criar();
  const invalidos = [
    undefined, { ...pedido, arquivo: "trecho.wav" }, { ...pedido, arquivo: "\\\\servidor\\pasta\\a.wav" },
    { ...pedido, arquivo: "//servidor/a.wav" }, { ...pedido, taxaHz: 16000 }, { ...pedido, canal: 0 },
    { ...pedido, canal: 33 }, { ...pedido, duracaoS: 121 }, { ...pedido, duracaoS: 0.5 }, { ...pedido, signal: {} },
  ];
  for (const invalido of invalidos) {
    assert.deepEqual(await analisador.medirEspectro(invalido), { estado: "entrada_invalida" });
  }
  assert.deepEqual(await analisador.medirQuadros({ ...pedido, duracaoS: 1.2 }), { estado: "entrada_invalida" });
  assert.equal(processos.length, 0);
  assert.throws(() => criarAnalisadorEspectral(), /python/);
  assert.throws(() => criarAnalisadorEspectral({ python: "p", prazoMs: 0 }), /prazoMs/);
});

test("resultados sem medição do worker são repassados e saída fora do contrato é falha", async () => {
  const aceitos = [
    { estado: "curto" }, { estado: "silencioso" }, { estado: "falha", motivo: "wav_invalido" },
    { estado: "falha", motivo: "arquivo_inacessivel" }, { estado: "falha", motivo: "motor_indisponivel" },
  ];
  for (const resposta of aceitos) {
    assert.deepEqual(await criar({ resposta }).analisador.medirEspectro(pedido), resposta);
  }
  const recusados = [
    "nao e json", { estado: "curto", medicao }, { estado: "falha", motivo: "C:/caminho/segredo" },
    { estado: "medido" }, { estado: "medido", medicao: { ...medicao, duracaoAtivaS: 0 } },
    { estado: "medido", medicao: { ...medicao, bandas: [{ frequenciaHz: 1000 }] } }, quadros,
  ];
  for (const resposta of recusados) {
    assert.deepEqual(await criar({ resposta }).analisador.medirEspectro(pedido),
      { estado: "falha", motivo: "falha_execucao" }, JSON.stringify(resposta));
  }
  const curtos = { ...quadros, quadros: [{ instanteS: 0.34, niveisDb: [-20] }] };
  assert.deepEqual(await criar({ resposta: curtos }).analisador.medirQuadros(pedido),
    { estado: "falha", motivo: "falha_execucao" });
  assert.deepEqual(await criar({ resposta: { estado: "silencioso" }, codigo: 1 }).analisador.medirEspectro(pedido),
    { estado: "falha", motivo: "falha_execucao" });
});

test("prazo, cancelamento e saída excessiva encerram o processo", async () => {
  const lento = criar({ opcoes: { prazoMs: 20 } });
  assert.deepEqual(await lento.analisador.medirEspectro(pedido), { estado: "falha", motivo: "prazo_excedido" });
  assert.equal(lento.processos[0].morto, "SIGKILL");

  const cancelado = criar();
  const controle = new AbortController();
  const andamento = cancelado.analisador.medirQuadros({ ...pedido, signal: controle.signal });
  controle.abort();
  assert.deepEqual(await andamento, { estado: "cancelado" });
  assert.equal(cancelado.processos[0].morto, "SIGKILL");
  assert.deepEqual(await cancelado.analisador.medirEspectro({ ...pedido, signal: controle.signal }), { estado: "cancelado" });
  assert.equal(cancelado.processos.length, 1);

  const enorme = criar({ resposta: " ".repeat(LIMITE_SAIDA_ANALISE + 1) });
  assert.deepEqual(await enorme.analisador.medirEspectro(pedido), { estado: "falha", motivo: "falha_execucao" });
  assert.equal(enorme.processos[0].morto, "SIGKILL");
});

test("Python ausente é motor indisponível, na chamada ou no evento do processo", async () => {
  const erro = Object.assign(new Error("nao encontrado"), { code: "ENOENT" });
  const esperado = { estado: "falha", motivo: "motor_indisponivel" };
  assert.deepEqual(await criar({ erro }).analisador.medirEspectro(pedido), esperado);
  const sincrono = criarAnalisadorEspectral({ python: "p", spawn: () => { throw erro; } });
  assert.deepEqual(await sincrono.medirEspectro(pedido), esperado);
});
