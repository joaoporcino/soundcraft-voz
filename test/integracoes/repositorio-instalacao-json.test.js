import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { criarRepositorioInstalacaoJson } from "../../src/integracoes/repositorio-instalacao-json.js";

function preparar(t, renomear, plataforma = "win32") {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-publicacao-json-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = join(pasta, "cadastro.json");
  const original = '{"revisao":1}\n';
  writeFileSync(arquivo, original);
  return { pasta, arquivo, original, repositorio: criarRepositorioInstalacaoJson(arquivo, { plataforma, renomear }) };
}

const erroComCodigo = code => Object.assign(new Error(code), { code });

test("substituição JSON repete EPERM sob a mesma trava sem refazer a transformação", (t) => {
  const fontes = [];
  const f = preparar(t, (temporario, destino) => {
    fontes.push(temporario);
    assert.equal(destino, f.arquivo);
    assert.ok(existsSync(f.arquivo + ".lock"));
    assert.equal(readFileSync(destino, "utf8"), f.original);
    if (fontes.length < 3) throw erroComCodigo("EPERM");
    writeFileSync(destino, readFileSync(temporario));
  });
  let transformacoes = 0;
  const resultado = f.repositorio.atualizarSincrono(cadastro => {
    transformacoes += 1;
    return { cadastro: { revisao: cadastro.revisao + 1 }, resultado: { estado: "atualizado" } };
  });
  assert.deepEqual(resultado, { estado: "atualizado" });
  assert.equal(transformacoes, 1);
  assert.equal(fontes.length, 3);
  assert.equal(new Set(fontes).size, 1);
  assert.deepEqual(f.repositorio.lerSincrono(), { estado: "lido", cadastro: { revisao: 2 } });
  assert.deepEqual(readdirSync(f.pasta), ["cadastro.json"]);
});

test("falha persistente ou não elegível preserva o JSON e libera a trava", (t) => {
  for (const [plataforma, codigo, limite] of [["win32", "EPERM", 5], ["win32", "ENOSPC", 1], ["linux", "EPERM", 1]]) {
    const travas = [];
    const f = preparar(t, () => {
      travas.push(existsSync(f.arquivo + ".lock"));
      throw erroComCodigo(codigo);
    }, plataforma);
    const atualizar = () => ({ cadastro: { revisao: 2 }, resultado: { estado: "atualizado" } });
    assert.deepEqual(f.repositorio.atualizarSincrono(atualizar), { estado: "falha_gravacao" });
    assert.deepEqual(travas, Array(limite).fill(true));
    assert.equal(readFileSync(f.arquivo, "utf8"), f.original);
    assert.deepEqual(readdirSync(f.pasta), ["cadastro.json"]);
  }
});
