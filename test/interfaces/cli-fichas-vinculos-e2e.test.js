import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { consultarVinculos } from "../../src/aplicacao/casos-de-uso/instalacao/index.js";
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
  banco.pessoas.cadastrarPapel({ id: "perfil", codigo: "perfil", nome: "Perfil de ensaio" });
  const gravar = (acao, dados) => {
    const { encarnacao, contador } = banco.eventos.consultarEventoComRevisao("culto").revisao;
    const resposta = banco.etapas.executar(acao, { evento: "culto", id: "passagem-de-som",
      encarnacao, revisao: contador, ...dados }, () => true);
    assert.equal(resposta.estado, "alterada");
  };
  gravar("definir_perfil", { papel: "cantor", perfil: "perfil" });
  gravar("vincular_configuracao", { posicao: 1, mesa: "mesa-topologia", tipo: "cue", show: "Culto", nome: "Abertura" });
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
  return { cli, ler, banco };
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
    const papel = { id: "cantor", rotulo: "Cantor", ativo: true };
    const perfil = { id: "perfil", rotulo: "Perfil de ensaio", ativo: true };
    const mesa = { id: "mesa-topologia", rotulo: "Mesa base", ativo: true };
    const culto = { id: "culto", rotulo: "Culto de domingo", ativo: true };
    const etapa = "Passagem de som";
    const configuracao = { posicao: 1, tipo: "cue", show: "Culto", nome: "Abertura" };
    assert.deepEqual(evento.etapas, [{ id: "passagem-de-som", rotulo: "Passagem de som", ativo: true,
      nome: "Passagem de som", acesso: "liberado", atual: true, padrao: true, perfis: [{ papel, perfil }],
      configuracoes: [{ mesa, ...configuracao }] }]);
    const cantor = await ficha("papel", "cantor");
    const ensaio = await ficha("papel", "perfil");
    const digital = await ficha("equipamento", mesa.id);
    assert.deepEqual(cantor.perfisPorEtapa, [{ evento: culto, etapa, perfil }]);
    assert.deepEqual(ensaio.papeisPorEtapa, [{ evento: culto, etapa, papel }]);
    assert.deepEqual(digital.configuracoesPorEtapa, [{ evento: culto, etapa, ...configuracao }]);
    for (const [ficha_, chave, destino, valores] of [
      [cantor, "perfisPorEtapa", culto, [etapa, perfil.rotulo]],
      [ensaio, "papeisPorEtapa", culto, [etapa, papel.rotulo]],
      [digital, "configuracoesPorEtapa", culto, [etapa, "1", "cue", "Culto", "Abertura"]],
      [evento, "perfisEtapa", papel, [etapa, perfil.rotulo]],
      [evento, "papeisEtapa", perfil, [etapa, papel.rotulo]],
      [evento, "configuracoesEtapa", mesa, [etapa, "1", "cue", "Culto", "Abertura"]],
    ]) {
      const { itens, tipo, dono, edicao, operacao } = secao(ficha_, chave);
      const comando = chave === "configuracoesEtapa" ? "evento_etapa_vincular_configuracao" : "evento_etapa_definir_perfil";
      assert.deepEqual([tipo, dono, edicao, operacao], ficha_ === evento
        ? ["referencia", true, "formulario", comando] : ["referencia", false, "leitura", undefined]);
      assert.deepEqual(itens.map(({ id, rotulo, atributos }) => [id, rotulo, atributos.map(({ valor }) => valor)]),
        [[destino.id, destino.rotulo, valores]]);
    }
    assert.deepEqual(nomes(cantor.pessoas), ["Ana"]);
    assert.deepEqual(nomes(cantor.eventos[0].pessoas), ["Ana"]);
    assert.deepEqual((await ficha("equipe", "louvor")).pessoas[0].papeis, [{ id: "cantor", rotulo: "Cantor", ativo: true }]);
    assert.ok(pessoa.secoes.every(({ relacao, rotulo, itens }) => relacao && rotulo && Array.isArray(itens)));
    const ausente = await c.cli("evento", "vinculos", "--id", "fantasma");
    assert.deepEqual([ausente.codigo, ausente.resultado.estado], [1, "nao_encontrado"]);
    assert.deepEqual(c.ler(), antes);
  });

test("ficha do evento usa o mesmo documento para seções, etapa atual e revisão", (t) => {
  const { banco } = preparar(t);
  const revisao = banco.eventos.consultarEventoComRevisao("culto").revisao;
  const retrato = { ler: (...args) => {
    const lido = banco.relacoesCadastro.ler(...args);
    banco.eventos.adicionarParticipante("culto", { id: "p-bia", pessoa: "bia", papeis: [] });
    banco.calendario.encerrar({});
    return lido;
  } };
  banco.pessoas.cadastrarPessoa({ id: "bia", nome: "Bia" });
  const ficha = consultarVinculos({
    retrato, eventoAtual: () => banco.calendario.ler().selecaoEvento?.evento,
    etapas: (evento) => banco.etapas.executar("listar", { evento }, () => true),
  }, { tipo: "evento", id: "culto" });
  assert.deepEqual(ficha.revisao, revisao);
  assert.equal(ficha.atual, true);
  assert.equal(ficha.etapas[0].atual, true);
  assert.equal(ficha.secoes.find(({ chave }) => chave === "participantes").itens.length, 1);
  assert.equal(banco.eventos.consultarEvento("culto").participantes.length, 2);
});
