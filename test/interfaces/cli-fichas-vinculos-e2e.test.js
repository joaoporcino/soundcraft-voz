import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";

const soundcraft = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-fichas-cli-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  banco.pessoas.cadastrarPapel({ id: "cantor", codigo: "cantor", nome: "Cantor" });
  banco.pessoas.cadastrarPessoa({ id: "ana", nome: "Ana", papeis: ["cantor"] });
  banco.equipamentos.cadastrarEquipamento({ id: "mic", tipo: "microfone", nome: "Microfone azul",
    portas: [{ codigo: "xlr", nome: "xlr", funcaoAudio: "saida" }] });
  banco.pessoas.associarOpcaoEquipamento("ana", "mic");
  banco.equipes.criarEquipe({ id: "louvor", codigo: "lv", nome: "Louvor", integrantes: [{ pessoa: "ana", papeis: ["cantor"] }] });
  banco.eventos.criarEvento({ id: "culto", nome: "Culto de domingo",
    participantes: [{ id: "culto-ana", evento: "culto", pessoa: "ana", papeis: ["cantor"] }],
    usosEquipamento: [{ id: "culto-mic", equipamento: "mic", participante: "culto-ana", canal: 7 }] });
  banco.calendario.selecionar("culto");

  function cli(...argumentos) {
    const ambiente = { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_REGISTRO: "" };
    return new Promise((resolver) => {
      execFile(process.execPath, [soundcraft, ...argumentos, "--json"],
        { encoding: "utf8", env: ambiente, signal: t.signal }, (erro, stdout, stderr) => {
          resolver({ codigo: erro ? erro.code : 0, resultado: stdout ? JSON.parse(stdout) : null, stderr });
        });
    });
  }
  // Todo pedido da CLI carimba a seleção do evento (calendario.md); o resto do documento não pode mudar.
  const ler = () => {
    const documento = JSON.parse(readFileSync(arquivo, "utf8"));
    delete documento.cadastros.selecaoEvento.ultimoPedidoEm;
    return documento;
  };
  return { cli, ler };
}

const nomes = (lista) => lista.map(({ rotulo }) => rotulo);

test("CLI mostra cada vínculo pelos dois lados com nomes, a Passagem de som e sem gravar", { timeout: LIMITE_TRAVAMENTO_MS },
  async (t) => {
    const c = preparar(t);
    const antes = c.ler();
    const ficha = async (tipo, id) => {
      const r = await c.cli(tipo, "vinculos", "--id", id);
      assert.equal(r.codigo, 0, r.stderr);
      return r.resultado;
    };
    const pessoa = await ficha("pessoa", "ana");
    assert.deepEqual([nomes(pessoa.papeis), nomes(pessoa.equipamentos), nomes(pessoa.equipes), nomes(pessoa.eventos)],
      [["Cantor"], ["Microfone azul"], ["Louvor"], ["Culto de domingo"]]);
    assert.equal(pessoa.eventos[0].atual, true);
    const ana = { id: "ana", rotulo: "Ana", ativo: true };
    const equipamento = await ficha("equipamento", "mic");
        assert.deepEqual(equipamento.eventos[0].usos, [{ uso: "culto-mic", pessoa: ana, canal: 7 }]);
    const secao = (ficha_, chave) => ficha_.secoes.find((item) => item.chave === chave);
    assert.deepEqual(equipamento.pessoas, [ana]);
    const evento = await ficha("evento", "culto");
    assert.deepEqual(evento.participantes[0].equipamentos, [{ id: "mic", rotulo: "Microfone azul", ativo: true, canal: 7 }]);
    const participantes = secao(evento, "participantes");
    assert.deepEqual([participantes.tipo, participantes.dono, participantes.multipla, participantes.colunas[0]],
      ["embutida", true, true, { chave: "papeis", rotulo: "Papéis", referencia: "papel" }]);
    assert.deepEqual(participantes.itens[0].atributos[0].links, [{ id: "cantor", rotulo: "Cantor", ativo: true }]);
    assert.equal(secao(pessoa, "eventos").dono, false);
    assert.deepEqual(secao(evento, "etapas").itens.map(({ rotulo }) => rotulo), ["Passagem de som"]);
    assert.deepEqual(secao(equipamento, "portas").itens.map(({ id }) => id), ["xlr"]);
    assert.deepEqual(evento.etapas, [{ id: "passagem-de-som", rotulo: "Passagem de som", ativo: true,
      nome: "Passagem de som", acesso: "liberado", atual: true, padrao: true }]);
    assert.deepEqual(nomes((await ficha("papel", "cantor")).pessoas), ["Ana"]);
    assert.deepEqual(nomes((await ficha("papel", "cantor")).eventos[0].pessoas), ["Ana"]);
    assert.deepEqual((await ficha("equipe", "louvor")).pessoas[0].papeis, [{ id: "cantor", rotulo: "Cantor", ativo: true }]);
    assert.ok(pessoa.secoes.every(({ relacao, rotulo, itens }) => relacao && rotulo && Array.isArray(itens)));
    const ausente = await c.cli("evento", "vinculos", "--id", "fantasma");
    assert.deepEqual([ausente.codigo, ausente.resultado.estado], [1, "nao_encontrado"]);
    assert.deepEqual(c.ler(), antes);
  });
