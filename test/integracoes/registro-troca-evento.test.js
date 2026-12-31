import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { criarComposicaoRegistroPiloto } from "../../src/composicao/registro-piloto.js";
import { criarOperacoesComuns } from "../../src/composicao/terminal.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { prepararRegistroEvento } from "../fixtures/registro-evento.js";
import { TERMINAL } from "../fixtures/terminal.js";

const resumo = (linha) => [linha.causa, linha.origem_anterior, linha.evento_anterior, linha.origem_nova, linha.evento_novo];

test("CAL-ORIGEM: revisão muda ao atravessar uma ocorrência e retornar ao padrão sem observação", (t) => {
  const c = prepararRegistroEvento(t);
  c.ir("2099-01-01T10:00");
  c.banco.calendario.criarOcorrencia({ id: "ensaio-agendado", evento: "culto",
    inicio: "2099-01-02T18:00", fim: "2099-01-02T20:00" });
  const antes = c.banco.calendario.revisaoOrigem();
  c.ir("2099-01-01T11:00");
  assert.equal(c.banco.calendario.revisaoOrigem(), antes);
  c.ir("2099-01-02T21:00");
  const depois = c.banco.calendario.revisaoOrigem();
  assert.notEqual(depois, antes);
  assert.equal(c.banco.calendario.ler().selecaoEvento, null);
  c.banco.calendario.selecionar("ensaio");
  c.banco.calendario.encerrar({});
  assert.notEqual(c.banco.calendario.revisaoOrigem(), depois);
});

test("CAL-ORIGEM: renovar pedido da mesma seleção não invalida origem vigente", (t) => {
  const c = prepararRegistroEvento(t);
  c.ir("2099-01-01T10:00");
  c.banco.calendario.selecionar("ensaio");
  const antes = c.banco.calendario.revisaoOrigem();
  c.ir("2099-01-01T10:01");
  c.banco.calendario.iniciarPedido().confirmar();
  assert.equal(c.banco.calendario.revisaoOrigem(), antes);
  c.banco.calendario.selecionar("culto");
  assert.notEqual(c.banco.calendario.revisaoOrigem(), antes);
});

test("CAL-10: cada causa de troca é registrada com os instantes efetivo e percebido", async (t) => {
  // Datas do futuro: a retenção usa o relógio do sistema e não expurga as linhas.
  const c = prepararRegistroEvento(t);
  const { calendario } = c.banco;
  const registro = c.compor();
  const perceber = () => registro.registrarTrocas();
  const marcar = (id, dia) => calendario.criarOcorrencia(
    { id, evento: "culto", inicio: `${dia}T18:00`, fim: `${dia}T20:00` });

  c.ir("2099-01-01T10:00");
  calendario.selecionar("ensaio");
  calendario.selecionar("ensaio");
  calendario.encerrar({});
  marcar("domingo", "2099-01-02");
  await perceber();
  // Ninguém pede nada durante a ocorrência: início e fim saem na resolução seguinte.
  c.ir("2099-01-02T23:00");
  await perceber();
  await perceber();
  calendario.selecionar("ensaio");
  c.ir("2099-01-03T08:00");
  await perceber();
  calendario.iniciarSessaoServico();
  calendario.selecionar("ensaio");
  calendario.encerrarSessaoServico();
  await perceber();

  const linhas = c.linhas();
  assert.deepEqual(linhas.map(resumo), [
    ["selecao", "padrao", undefined, "manual", "ensaio"],
    ["encerramento", "manual", "ensaio", "padrao", undefined],
    ["inicio_ocorrencia", "padrao", undefined, "ocorrencia", "culto"],
    ["fim_ocorrencia", "ocorrencia", "culto", "padrao", undefined],
    ["selecao", "padrao", undefined, "manual", "ensaio"],
    ["inatividade", "manual", "ensaio", "padrao", undefined],
    ["selecao", "padrao", undefined, "manual", "ensaio"],
    ["encerramento_servico", "manual", "ensaio", "padrao", undefined],
  ]);
  // São Paulo, UTC-3.
  assert.deepEqual([linhas[2].efetivo_em, linhas[2].percebido_em], ["2099-01-02T21:00:00.000Z", "2099-01-03T02:00:00.000Z"]);
  assert.equal(linhas[3].efetivo_em, "2099-01-02T23:00:00.000Z");
  assert.deepEqual([linhas[5].efetivo_em, linhas[5].percebido_em], ["2099-01-03T05:00:00.000Z", "2099-01-03T11:00:00.000Z"]);
  assert.deepEqual(c.documento().cadastros.trocasEvento.pendentes, []);
});

test("CAL-10: troca durante ocorrência, fim da seleção com ela e exclusão do evento atual", async (t) => {
  const c = prepararRegistroEvento(t);
  const { calendario } = c.banco;
  c.ir("2099-02-01T19:00");
  calendario.criarOcorrencia({ id: "domingo", evento: "culto", inicio: "2099-02-01T18:00", fim: "2099-02-01T20:00" });
  calendario.selecionar("ensaio");
  c.ir("2099-02-01T21:00");
  await c.compor().registrarTrocas();
  calendario.selecionar("ensaio");
  c.banco.eventos.excluirEvento("ensaio");
  await c.compor().registrarTrocas();
  assert.deepEqual(c.linhas().map(resumo), [
    ["inicio_ocorrencia", "padrao", undefined, "ocorrencia", "culto"],
    ["selecao", "ocorrencia", "culto", "manual", "ensaio"],
    ["fim_ocorrencia", "manual", "ensaio", "padrao", undefined],
    ["selecao", "padrao", undefined, "manual", "ensaio"],
    ["encerramento", "manual", "ensaio", "padrao", undefined],
  ]);
});

test("CAL-10: a consulta mostra a troca nos dois eventos com a ACL, junto ao registro anterior", async (t) => {
  const c = prepararRegistroEvento(t);
  appendFileSync(c.historico, JSON.stringify({
    versao: "soundcraft.registro_operacional.v1", pedido_id: "antigo", iniciado_em: new Date().toISOString(),
    origem: "cli", resultado: "aplicado_simulado", evento_id: "culto", ciclos: [],
  }) + "\n");
  c.ir("2099-03-01T10:00");
  c.banco.calendario.selecionar("culto");
  c.banco.calendario.selecionar("ensaio");
  const registro = c.compor();
  await registro.registrarTrocas();
  const de = async (evento) => (await registro.consultar({ evento })).registros;
  assert.deepEqual((await de("culto")).map((item) => [item.tipo, item.pedido_id === "antigo" || resumo(item)]), [
    [undefined, true],
    ["troca_evento", ["selecao", "padrao", undefined, "manual", "culto"]],
    ["troca_evento", ["selecao", "manual", "culto", "manual", "ensaio"]],
  ]);
  assert.equal((await de("ensaio")).length, 1);
  const semTerminal = criarComposicaoRegistroPiloto({ banco: c.banco, caminho: c.historico });
  assert.deepEqual(await semTerminal.consultar({ evento: "ensaio" }), { estado: "acesso_negado" });
});

test("CAL-10: falha ao gravar a troca é publicada sem negar o pedido e a pendência é gravada depois", async (t) => {
  const c = prepararRegistroEvento(t);
  const fachada = criarFachadaOperacoes(criarOperacoesComuns());
  const avisos = [];
  const despachar = (registro) => fachada.despachar("cli", {
    ator: "ana", operacao: "evento_selecionar", parametros: { id: "culto" },
  }, {
    cadastros: c.banco, terminal: TERMINAL, registro, publicar() {}, stderr: { write: (texto) => avisos.push(texto) },
  });
  const resposta = await despachar(c.compor(path.join(c.dir, "pasta-ausente", "h.jsonl")));
  assert.deepEqual(resposta, { estado: "executado", resultado: 0 });
  assert.deepEqual(avisos, ["Falha ao registrar a troca de evento.\n"]);
  assert.equal(c.documento().cadastros.trocasEvento.pendentes.length, 1);
  await despachar(c.compor());
  assert.deepEqual(c.linhas().map(resumo), [["selecao", "padrao", undefined, "manual", "culto"]]);

  // Linha gravada e confirmação perdida: a repetição não duplica.
  c.banco.calendario.selecionar("ensaio");
  const semConfirmacao = { ...c.banco, calendario: { ...c.banco.calendario, confirmarTrocas() { throw new Error("queda"); } } };
  await assert.rejects(criarComposicaoRegistroPiloto({ banco: semConfirmacao, caminho: c.historico }).registrarTrocas());
  assert.equal(c.linhas().length, 2);
  await c.compor().registrarTrocas();
  assert.equal(c.linhas().length, 2);
});

test("CAL-10: dois processos percebendo a mesma transição gravam uma única linha", async (t) => {
  const c = prepararRegistroEvento(t);
  c.ir("2099-01-01T10:00");
  c.banco.calendario.selecionar("culto");
  await c.compor().registrarTrocas();
  c.ir("2099-01-02T10:00");
  const antes = c.linhas().length;

  const modulo = (caminho) => JSON.stringify(pathToFileURL(path.resolve(caminho)).href);
  const script = `
    const { abrirBancoJsonTeste } = await import(${modulo("test/fixtures/banco-local-json.js")});
    const { criarComposicaoRegistroPiloto } = await import(${modulo("src/composicao/registro-piloto.js")});
    const relogio = { agora: () => Date.parse("2099-01-02T13:00:00Z"), fuso: () => "America/Sao_Paulo" };
    const banco = abrirBancoJsonTeste(${JSON.stringify(c.arquivo)}, { relogio });
    const registro = criarComposicaoRegistroPiloto({ banco, caminho: ${JSON.stringify(c.historico)} });
    // Disputa pela trava é a falha recuperável: a pendência permanece.
    try { await registro.registrarTrocas(); } catch {}
  `;
  const rodar = () => new Promise((resolver, rejeitar) => {
    const filho = spawn(process.execPath, ["--input-type=module", "-e", script], { stdio: "inherit" });
    filho.on("error", rejeitar);
    filho.on("exit", (codigo) => (codigo === 0 ? resolver() : rejeitar(new Error(`codigo ${codigo}`))));
  });
  await Promise.all([rodar(), rodar(), rodar()]);
  await rodar();
  const novas = c.linhas().slice(antes);
  assert.deepEqual(novas.map((linha) => linha.causa), ["inatividade"]);
});

test("CAL-10: pendências no documento são opcionais e, malformadas, falham a leitura", async (t) => {
  const c = prepararRegistroEvento(t);
  assert.equal(c.documento().cadastros.trocasEvento, undefined);
  c.banco.calendario.selecionar("culto");
  const documento = c.documento();
  documento.cadastros.trocasEvento.pendentes[0].novo = { origem: "manual" };
  writeFileSync(c.arquivo, JSON.stringify(documento));
  assert.throws(() => c.banco.eventos.listarEventos(), /cadastro_invalido/);
  assert.deepEqual(c.banco.calendario.trocasPendentes(), []);
});
