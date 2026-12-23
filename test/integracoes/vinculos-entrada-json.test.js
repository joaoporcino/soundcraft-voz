import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

const mesa = "mesa-topologia";

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-vinculo-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const id of ["mic", "violao"]) {
    banco.equipamentos.cadastrarEquipamento({ id, tipo: "microfone", nome: id, portas: [{ codigo: "xlr", nome: "xlr", funcaoAudio: "saida" }] });
  }
  return { banco, arquivo };
}
const pedido = { mesa, equipamento: "mic", porta: "xlr", entrada: 5, canal: 7, revisao: 0 };

test("vínculo gravado é relido por outra abertura e a remoção avança a revisão", (t) => {
  const { banco, arquivo } = preparar(t);
  assert.equal(banco.vinculosEntrada.definir(pedido).revisao, 1);
  const lido = abrirBancoJsonTeste(arquivo).vinculosEntrada.consultar(mesa);
  assert.deepEqual(lido, { mesa, revisao: 1, vinculos: [{ equipamento: "mic", porta: "xlr", entradaFisica: 5,
    canaisMesaInformados: [7], canaisPatch: null, situacao: "sem_patch" }] });
  assert.deepEqual(banco.vinculosEntrada.remover({ ...pedido, revisao: 1 }), { revisao: 2 });
  assert.deepEqual(abrirBancoJsonTeste(arquivo).vinculosEntrada.consultar(mesa), { mesa, revisao: 2, vinculos: [] });
});

test("revisão vencida, entrada ocupada, trava e valores iguais não alteram o arquivo", (t) => {
  const { banco, arquivo } = preparar(t);
  banco.vinculosEntrada.definir(pedido);
  const antes = readFileSync(arquivo, "utf8");
  // Outra abertura com a revisão anterior à gravação.
  const outra = abrirBancoJsonTeste(arquivo).vinculosEntrada;
  assert.deepEqual(outra.definir({ ...pedido, entrada: 6 }), { estado: "recusado", motivo: "conflito_revisao" });
  assert.deepEqual(outra.remover(pedido), { estado: "recusado", motivo: "conflito_revisao" });
  assert.deepEqual(outra.definir({ ...pedido, equipamento: "violao", revisao: 1 }),
    { estado: "recusado", motivo: "entrada_ocupada", equipamento: "mic" });
  assert.equal(outra.definir({ ...pedido, revisao: 1 }).estado, "inalterado");
  writeFileSync(arquivo + ".lock", "escrita em curso");
  assert.throws(() => outra.definir({ ...pedido, entrada: 6, revisao: 1 }), /repositorio_ocupado/);
  assert.equal(readFileSync(arquivo, "utf8"), antes);
});
