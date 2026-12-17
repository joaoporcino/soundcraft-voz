import assert from "node:assert/strict";
import fs, { appendFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { criarRegistroOperacional } from "../../src/dominio/analise/registro-operacional.js";
import { criarRepositorioRegistroJsonl } from "../../src/integracoes/registro-piloto-jsonl.js";

const inicio = "2026-12-11T10:20:01.005Z";
const agora = () => Date.parse(inicio);
const dados = (pedido_id, iniciado_em = inicio) => ({
  pedido_id, iniciado_em, evento_id: "ev-1", origem: "simulacao", resultado: "observado",
  ciclos: [{ etapa: "entrada", instante: iniciado_em, resultado: "recebido" }],
});
const linha = (pedido) => JSON.stringify(criarRegistroOperacional(pedido)) + "\n";
const criterios = { evento: "ev-1", de: -Infinity, ate: Infinity };

async function preparar(t) {
  const dir = await mkdtemp(join(tmpdir(), "soundcraft-jsonl-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const caminho = join(dir, "historico.jsonl");
  return { caminho, repo: criarRepositorioRegistroJsonl({ caminho, agora }) };
}

test("expurga só pedidos com mais de 30 dias e preserva os anteriores à nova gravação", async (t) => {
  const { caminho, repo } = await preparar(t);
  const limite = "2026-11-11T10:20:01.005Z";
  await writeFile(caminho, linha(dados("antigo", "2026-11-11T10:20:01.004Z")) + linha(dados("limite", limite)));
  await repo.iniciar();
  await repo.registrar(dados("novo"));
  const outroProcesso = criarRepositorioRegistroJsonl({ caminho, agora });
  const registros = await outroProcesso.consultar(criterios);
  assert.deepEqual(registros.map((r) => r.pedido_id), ["limite", "novo"]);
  assert.equal((await readFile(caminho, "utf8")).split("\n").length, 3);
  const naData = await repo.consultar({ ...criterios, de: Date.parse(limite), ate: Date.parse(limite) });
  assert.deepEqual(naData.map((r) => r.pedido_id), ["limite"]);
});

test("recupera final interrompido e protege um arquivo com linha completa inválida", async (t) => {
  const { caminho, repo } = await preparar(t);
  const primeira = linha(dados("valido"));
  await writeFile(caminho, primeira + '{"pedido_id":');
  assert.equal((await repo.consultar(criterios)).length, 1);
  assert.equal(await readFile(caminho, "utf8"), primeira);
  const corrompido = primeira + "invalido\n";
  await writeFile(caminho, corrompido);
  const reaberto = criarRepositorioRegistroJsonl({ caminho, agora });
  await assert.rejects(reaberto.iniciar());
  assert.equal(await readFile(caminho, "utf8"), corrompido);
});

test("gravações concorrentes e expurgo de outra instância preservam todos os pedidos vigentes", async (t) => {
  const { caminho, repo } = await preparar(t);
  await writeFile(caminho, linha(dados("antigo", "2026-11-01T00:00:00.000Z")));
  const segunda = criarRepositorioRegistroJsonl({ caminho, agora });
  await Promise.all([repo.registrar(dados("um")), segunda.registrar(dados("dois")), repo.registrar(dados("tres"))]);
  assert.deepEqual((await segunda.consultar(criterios)).map((r) => r.pedido_id).sort(), ["dois", "tres", "um"]);
});

test("uma operação local espera a posse anterior sem disputar a trava do arquivo", async (t) => {
  const { caminho, repo } = await preparar(t);
  const segunda = criarRepositorioRegistroJsonl({ caminho, agora });
  const { lstat, open } = fs;
  const ocupada = Promise.withResolvers();
  const liberar = Promise.withResolvers();
  let primeiraLeitura = true;
  let aguardandoLiberacao = false;
  let acessosConcorrentes = 0;

  t.mock.method(fs, "lstat", async (arquivo, ...opcoes) => {
    if (arquivo === caminho && primeiraLeitura) {
      primeiraLeitura = false;
      aguardandoLiberacao = true;
      ocupada.resolve();
      await liberar.promise;
    }
    return lstat(arquivo, ...opcoes);
  });
  t.mock.method(fs, "open", (arquivo, ...opcoes) => {
    if (aguardandoLiberacao && arquivo === `${caminho}.lock`) acessosConcorrentes += 1;
    return open(arquivo, ...opcoes);
  });
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });

  const primeira = repo.registrar(dados("um"));
  await Promise.race([ocupada.promise, primeira]);
  const proxima = segunda.registrar(dados("dois"));
  try {
    await new Promise(setImmediate);
    assert.equal(acessosConcorrentes, 0, "a segunda instância tentou abrir a trava já ocupada");
  } finally {
    aguardandoLiberacao = false;
    liberar.resolve();
    await Promise.allSettled([primeira, proxima]);
  }
  await Promise.all([primeira, proxima]);
  assert.deepEqual((await segunda.consultar(criterios)).map((r) => r.pedido_id).sort(), ["dois", "um"]);
});

test("uma falha local libera a fila para a próxima instância", async (t) => {
  const { caminho, repo } = await preparar(t);
  const invalido = criarRepositorioRegistroJsonl({ caminho, agora: () => NaN });
  await Promise.all([
    assert.rejects(invalido.iniciar(), { message: "relogio_registro_invalido" }),
    repo.registrar(dados("valido")),
  ]);
  assert.deepEqual((await repo.consultar(criterios)).map((r) => r.pedido_id), ["valido"]);
});

test("gravação após inicialização recupera só o fim interrompido e preserva os pedidos completos", async (t) => {
  const { caminho, repo } = await preparar(t);
  await repo.registrar(dados("anterior"));
  await appendFile(caminho, '{"interrompido":');
  await assert.rejects(repo.consultar(criterios), { message: "escrita_anterior_incompleta" });

  await repo.registrar(dados("posterior"));
  await repo.registrar(dados("seguinte"));

  assert.deepEqual((await repo.consultar(criterios)).map((r) => r.pedido_id), ["anterior", "posterior", "seguinte"]);
  assert.equal(await readFile(caminho, "utf8"), ["anterior", "posterior", "seguinte"].map((id) => linha(dados(id))).join(""));
});

test("gravação após inicialização recusa linha completa inválida e preserva o arquivo", async (t) => {
  const { caminho, repo } = await preparar(t);
  await repo.registrar(dados("anterior"));
  const corrompido = linha(dados("anterior")) + 'invalida\n{"interrompido":';
  await appendFile(caminho, 'invalida\n{"interrompido":');

  await assert.rejects(repo.registrar(dados("recusado")), SyntaxError);
  assert.equal(await readFile(caminho, "utf8"), corrompido);
});

test("trava existente preserva dados e permite tentar nova inicialização após a liberação", async (t) => {
  const { caminho, repo } = await preparar(t);
  const original = linha(dados("valido"));
  await writeFile(caminho, original);
  await writeFile(caminho + ".lock", "");
  await assert.rejects(repo.iniciar(), { code: "EEXIST" });
  assert.equal(await readFile(caminho, "utf8"), original);
  await rm(caminho + ".lock");
  assert.equal((await repo.consultar(criterios)).length, 1);
});
