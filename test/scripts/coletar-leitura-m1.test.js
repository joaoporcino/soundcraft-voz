import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";
import { classificarLeitura } from "../../scripts/coletar-leitura-m1.js";
import { validarRelatoriosLeituraM1 } from "../../scripts/validar-leitura-m1.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";

const executar = promisify(execFile);
const script = fileURLToPath(new URL("../../scripts/coletar-leitura-m1.js", import.meta.url));
const chave = "i.16.aux.2.value";

test("coleta as três fases da leitura em loopback e confirma a nova observação sem emitir escrita", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-leitura-m1-"));
  t.after(() => rm(pasta, { recursive: true, force: true }));
  const inicial = criarMesaUiSimulada({ sobrescritas: { [chave]: 0.25 } });
  const restabelecida = criarMesaUiSimulada({ sobrescritas: { [chave]: 0.75 } });
  t.after(() => inicial.close());
  t.after(() => restabelecida.close());
  const porta = await inicial.listen();
  async function coletar(fase) {
    const caminho = join(pasta, fase + ".json");
    const argumentos = [
      script, "--fase", fase, "--mesa", "Ui24R fictícia", "--firmware", "fixture",
      "--endereco", "127.0.0.1:" + porta, "--canal", "17", "--aux", "3",
      "--prazo-ms", "350", "--salvar", caminho,
    ];
    await executar(process.execPath, argumentos, { signal: t.signal, windowsHide: true }).catch(async ({ stdout, stderr }) => {
      // O relatório guarda o motivo da fase não comprovada.
      assert.fail(`coleta ${fase}: ${stdout}${stderr}\n${await readFile(caminho, "utf8").catch(() => "sem relatório")}`);
    });
    return JSON.parse(await readFile(caminho, "utf8"));
  }
  const antes = await coletar("inicial");
  assert.equal(antes.resultado, "leitura_confirmada");
  assert.equal(antes.leitura.observacoes.nivelEnvio.valor, 0.25);
  await inicial.close();
  // A porta continua ocupada durante a queda: nenhum outro teste a recebe antes da recuperação.
  const semMesa = createServer((conexao) => conexao.destroy());
  t.after(() => { if (semMesa.listening) semMesa.close(); });
  semMesa.listen(porta, "127.0.0.1");
  await once(semMesa, "listening");
  const queda = await coletar("indisponivel");
  assert.equal(queda.resultado, "indisponibilidade_observada");
  assert.ok(Object.values(queda.leitura.observacoes ?? {}).every((dado) => !Object.hasOwn(dado, "valor")));
  semMesa.close();
  await once(semMesa, "close");
  await restabelecida.listen({ porta });
  const depois = await coletar("restabelecida");
  assert.equal(depois.resultado, "leitura_confirmada");
  assert.equal(depois.leitura.observacoes.nivelEnvio.valor, 0.75);
  assert.equal(antes.leitura.encerramento, "confirmado");
  assert.equal(depois.leitura.encerramento, "confirmado");
  assert.equal(antes.codigo_cli, 0);
  assert.equal(depois.codigo_cli, 0);
  assert.deepEqual(validarRelatoriosLeituraM1([depois, antes, queda]), {
    estado: "validada",
    fases: [antes, queda, depois].map(({ fase, resultado, leitura }) => ({ fase, resultado, encerramento: leitura.encerramento })),
  });
  assert.equal(inicial.ws.upgradeCount, 1);
  assert.equal(restabelecida.ws.upgradeCount, 1);
  assert.deepEqual([...inicial.comandos, ...restabelecida.comandos], []);
});

test("erro de supervisão sem resposta não comprova que a leitura da mesa ficou indisponível", () => {
  const falha = { status: null, observacoes: null, encerramento: "incerto", motivo: "prazo_inicializacao" };
  assert.equal(classificarLeitura("indisponivel", 1, falha), "fase_nao_comprovada");
  assert.equal(classificarLeitura("indisponivel", 1, null), "falha_coleta");
});
