import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import {
  CONFIG, consultar, LIMITES, PESSOA, preparar, ROTEIRO, VINCULO,
} from "../fixtures/voz-cadastro-cli.js";

test("VOZ-CADASTROS C5: a frase de exemplo grava pessoa, equipamento e vínculo, vistos por outro processo", async (t) => {
  const c = await preparar(t);
  const { codigo, resultado, corpos } = await c.falar();

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.equal(resultado.estado, "concluido");
  assert.deepEqual(resultado.acoes.map(({ posicao, operacao, resultado: desfecho }) => [posicao, operacao, desfecho]), [
    [1, "pessoa_cadastrar", "concluido"], [2, "equipamento_cadastrar", "concluido"],
    [3, "vinculo_entrada_definir", "concluido"],
  ]);
  const { pessoa } = await consultar(c.documento, ["pessoa", "consultar", "--id", "maria-souza"]);
  assert.equal(pessoa.nome, "Maria Souza");
  const { equipamento } = await consultar(c.documento, ["equipamento", "consultar", "--id", "sm58"]);
  assert.deepEqual([equipamento.nome, equipamento.tipo, equipamento.portas],
    ["SM58", "microfone", [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }]]);
  const vinculos = await consultar(c.documento, ["instalacao", "vinculo", "consultar", "--mesa", "mesa-topologia"]);
  assert.deepEqual(vinculos.vinculos.map(({ equipamento: id, porta, entradaFisica }) => [id, porta, entradaFisica]),
    [["sm58", "saida", 5]]);

  const [registro] = await c.linhas();
  assert.deepEqual([registro.resultado, registro.pessoa_id, registro.evento_id, registro.pedido_id],
    ["concluido", "operador", "ev-voz", resultado.pedido_id]);
  assert.ok(registro.ciclos.length >= 7);
  assert.doesNotMatch(await readFile(c.historico, "utf8"), /Maria|SM58/);
  // Só o que a frase diz sai do computador: nem nome de quem não foi citado nem ID local.
  assert.doesNotMatch(JSON.stringify(corpos), /Operador|Fictício|operador|mesa-topologia|ev-voz|credencial/);
});

test("VOZ-CADASTROS C5: sem concessão, registro ou limites nada é enviado nem gravado", async (t) => {
  const c = await preparar(t);
  const antes = await c.cadastrado();
  for (const [opcoes, esperado] of [
    [{ pessoa: "musico" }, "nada_concedido"],
    [{ ambiente: { SOUNDCRAFT_REGISTRO: "" } }, "registro_indisponivel"],
    [{ limites: {} }, "limites_de_voz_ausentes"],
    [{ limites: { ...LIMITES, SOUNDCRAFT_VOZ_NOUL_SIM: "0.1" } }, "limites_de_voz_invalidos"],
  ]) {
    const { codigo, resultado, corpos, capturas } = await c.falar(ROTEIRO, opcoes);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, "recusado", esperado]);
    assert.equal(corpos.length, 0, esperado);
    if (esperado.startsWith("limites")) assert.equal(capturas, 0);
  }
  assert.deepEqual(await c.cadastrado(), antes);
});

test("VOZ-CADASTROS C5: homônimo, entrada ocupada e frase sem o nome não gravam", async (t) => {
  const c = await preparar(t);
  for (const [id, nome] of [["mic-azul", "Microfone azul"], ["mic-preto", "Microfone preto"]]) {
    c.banco.equipamentos.cadastrarEquipamento({
      id, tipo: "microfone", nome, portas: [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }],
    });
  }
  c.banco.vinculosEntrada.definir({
    mesa: "mesa-topologia", equipamento: "mic-azul", porta: "saida", entrada: 5, revisao: 0,
  });
  const antes = await c.cadastrado();

  const homonimo = await c.falar([VINCULO[0], { equipamento: "microfone", entrada: "6" }],
    { frase: "põe o microfone na entrada 6" });
  assert.equal(homonimo.resultado.estado, "duvida");

  const ocupada = await c.falar([VINCULO[0], { equipamento: "preto", entrada: "5" }, "fim"],
    { frase: "põe o preto na entrada 5" });
  assert.deepEqual([ocupada.resultado.estado, ocupada.resultado.motivo], ["recusado", "entrada_ocupada"]);

  const semNome = await c.falar([PESSOA[0], {}], { frase: "cadastra uma pessoa nova" });
  assert.equal(semNome.resultado.estado, "duvida");

  assert.deepEqual(await c.cadastrado(), antes);
  assert.deepEqual((await c.linhas()).map(({ resultado, motivo }) => [resultado, motivo]),
    [["duvida", "alvo_indefinido"], ["recusado", "entrada_ocupada"], ["duvida", "valor_indefinido"]]);
});

test("VOZ-CADASTROS C5: falha no meio do plano mantém o gravado e não tenta o resto", async (t) => {
  const c = await preparar(t);
  c.banco.equipamentos.cadastrarEquipamento({
    id: "outro-id", tipo: "microfone", nome: "sm58",
    portas: [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }],
  });
  const { resultado } = await c.falar();

  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "nome_duplicado"]);
  assert.deepEqual(resultado.acoes.map(({ posicao, resultado: desfecho }) => [posicao, desfecho]),
    [[1, "concluido"], [2, "recusado"]]);
  const { pessoas, vinculos } = await c.cadastrado();
  assert.ok(pessoas.some(({ id }) => id === "maria-souza"));
  assert.deepEqual(vinculos, []);
  assert.deepEqual((await c.linhas()).at(-1).acoes,
    resultado.acoes.map((acao) => ({ ...acao, referencias: {} })));
});

test("VOZ-CADASTROS C5: perda de confirmação vira resultado desconhecido, sem reenvio", async (t) => {
  const c = await preparar(t);
  let gravacoes = 0;
  // A falha envolve também a vista guardada, que é a que o catálogo usa para gravar.
  const comFalha = (banco) => ({
    ...banco,
    equipamentos: { ...banco.equipamentos, cadastrarEquipamento(dados) {
      gravacoes += 1;
      banco.equipamentos.cadastrarEquipamento(dados);
      throw new Error("conexao_perdida");
    } },
    guardado: (pode) => comFalha(banco.guardado(pode)),
  });
  const { codigo, resultado } = await c.falar(ROTEIRO, { cadastros: comFalha(c.banco) });

  assert.equal(codigo, 1);
  assert.deepEqual([resultado.estado, resultado.motivo], ["falha", "resultado_desconhecido"]);
  assert.equal(resultado.acoes.length, 2);
  assert.equal(gravacoes, 1);
  assert.deepEqual((await c.cadastrado()).vinculos, []);
});

test("VOZ-CADASTROS PU-33: sem evento atual o cadastro grava e a consulta mostra o contexto do evento padrão", async (t) => {
  const c = await preparar(t);
  c.banco.calendario.encerrar({});
  descartarTrocasPreparo(c.banco);
  const { codigo, resultado } = await c.falar();

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.equal(resultado.estado, "concluido");
  const [registro] = await c.linhas();
  assert.deepEqual([registro.evento_id, registro.pessoa_id, registro.canal_origem, registro.papeis],
    ["evento-padrao", "operador", 20, undefined]);
  const consulta = await consultar(c.documento, ["registro", "consultar", "--pedido", resultado.pedido_id], c.historico);
  assert.deepEqual(consulta.registros.filter(({ tipo }) => tipo === "cadastro_voz"), [registro]);
  const eventos = await consultar(c.documento, ["evento", "listar"]);
  assert.deepEqual(eventos.eventos.map(({ id }) => id), ["ev-voz"]);
  await assert.rejects(consultar(c.documento, ["evento", "criar", "--id", "evento-padrao", "--nome", "Outro"]),
    ({ stdout }) => JSON.parse(stdout).motivo === "id_reservado");
});

test("VOZ-CADASTROS PU-33: falha ao ler o evento, evento não encontrado e histórico sem escrita negam", async (t) => {
  const c = await preparar(t);
  const antes = await c.cadastrado();
  const semLeitura = { ...c.banco, calendario: { ...c.banco.calendario, ler() { throw new Error("arquivo_ilegivel"); } } };
  const sumido = { ...c.banco, eventos: { ...c.banco.eventos, consultarEvento: () => undefined } };
  const semEscrita = join(c.historico, "..", "pasta-ausente", "historico.jsonl");
  for (const opcoes of [
    { cadastros: semLeitura }, { cadastros: sumido }, { ambiente: { SOUNDCRAFT_REGISTRO: semEscrita } },
  ]) {
    const { codigo, resultado, corpos, capturas } = await c.falar(ROTEIRO, opcoes);
    assert.deepEqual([codigo, resultado], [1, { estado: "recusado", motivo: "registro_indisponivel" }]);
    assert.deepEqual([corpos.length, capturas], [0, 0]);
  }
  assert.deepEqual(await c.cadastrado(), antes);
  await assert.rejects(readFile(c.historico, "utf8"), { code: "ENOENT" });
});

test("ENTRADA-COMPUTADOR-VOZ: no cadastro por voz o ator é a pessoa do vínculo, não o operador do terminal", async (t) => {
  const c = await preparar(t);
  c.banco.calendario.encerrar({});
  descartarTrocasPreparo(c.banco);
  // Sem via nem canal no arquivo do piloto: só o vínculo diz por onde a pessoa fala.
  await writeFile(c.config, JSON.stringify({ ...CONFIG, pessoas: CONFIG.pessoas.map(({ id, nome, aux_retorno }) =>
    ({ id, nome, aux_retorno })) }));
  c.banco.entradasComputador.definir({
    pessoa: "operador", dispositivo: "Driver USB", api: "ASIO", via: 3, canalMesa: 7, revisao: 0,
  });
  const { codigo, resultado, capturas } = await c.falar(ROTEIRO, { vinculada: true });

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.equal(capturas, 1);
  const [registro] = await c.linhas();
  assert.deepEqual([registro.pessoa_id, registro.canal_origem, registro.resultado], ["operador", 7, "concluido"]);
  assert.equal(c.banco.entradasComputador.consultar().revisao, 1);
});
