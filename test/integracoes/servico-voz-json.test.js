import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { criarBancoJsonTeste, abrirBancoJsonTeste } from "../fixtures/banco-local-json.js";

test("o JSON antigo aceita alterações parciais, limpeza e conflito sem perder a revisão", (t) => {
  const pasta = mkdtempSync("servico-voz-");
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  const arquivo = join(pasta, "cadastro.json");
  const banco = criarBancoJsonTeste(arquivo);
  const antes = readFileSync(arquivo, "utf8");
  assert.equal(banco.servicoVoz.consultar().revisao, 0);
  assert.equal(readFileSync(arquivo, "utf8"), antes);
  banco.servicoVoz.definir({ revisao: 0, python: "C:/ficticio/python.exe", passo: 2 });
  assert.deepEqual(JSON.parse(readFileSync(arquivo)).cadastros.servicoVoz, {
    revisao: 1, transcricao: { adapter: "parakeet-local", python: "C:/ficticio/python.exe" },
    interpretacao: { adapter: "jev", passo: 2 },
  });
  const { servicoVoz } = abrirBancoJsonTeste(arquivo);
  servicoVoz.definir({ revisao: 1, modelo: "C:/ficticio/modelo", limpar: ["passo"] });
  const salvo = readFileSync(arquivo, "utf8");
  assert.deepEqual(servicoVoz.consultar(), {
    revisao: 2, transcricao: { adapter: "parakeet-local", python: "C:/ficticio/python.exe", modelo: "C:/ficticio/modelo" },
    interpretacao: { adapter: "jev" },
  });
  assert.equal(servicoVoz.definir({ revisao: 2, limpar: ["passo"] }).estado, "inalterado");
  assert.throws(() => banco.servicoVoz.definir({ revisao: 1, passo: 5 }), /conflito_revisao/);
  assert.throws(() => banco.servicoVoz.definir({ revisao: 2, passo: 101 }), /configuracao_voz_invalida/);
  assert.equal(readFileSync(arquivo, "utf8"), salvo);
  servicoVoz.definir({ revisao: 2, limpar: ["python", "modelo"] });
  assert.equal(abrirBancoJsonTeste(arquivo).servicoVoz.consultar().revisao, 3);
});
