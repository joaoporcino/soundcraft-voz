import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { consultar, preparar } from "../fixtures/voz-cadastro-cli.js";

async function preparado(t) {
  const c = await preparar(t);
  for (const [id, nome] of [["maria-souza", "Maria Souza"], ["maria-lima", "Maria Lima"]]) {
    c.banco.pessoas.cadastrarPessoa({ id, nome });
  }
  for (const [id, nome] of [["mic-azul", "Microfone azul"], ["mic-preto", "Microfone preto"]]) {
    c.banco.equipamentos.cadastrarEquipamento({
      id, tipo: "microfone", nome, portas: [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }],
    });
  }
  c.banco.vinculosEntrada.definir({
    mesa: "mesa-topologia", equipamento: "mic-azul", porta: "saida", entrada: 5, revisao: 0,
  });
  descartarTrocasPreparo(c.banco);
  const conteudo = () => readFile(c.documento, "utf8").then(JSON.parse)
    .then(({ cadastros, equipamentos, fontesNoMixer }) => ({ cadastros, equipamentos, fontesNoMixer }));
  const vinculos = async () => (await consultar(c.documento,
    ["instalacao", "vinculo", "consultar", "--mesa", "mesa-topologia"])).vinculos
    .map(({ equipamento, porta, entradaFisica }) => [equipamento, porta, entradaFisica]);
  const feito = async (roteiro, frase) => {
    const { codigo, resultado } = await c.falar([...roteiro, "fim"], { frase });
    assert.equal(codigo, 0, JSON.stringify(resultado));
    return resultado.acoes.map(({ operacao, referencias }) => [operacao, referencias]);
  };
  /** Cada caso: roteiro, opções da fala e desfecho; ao fim, o cadastro é o mesmo. */
  const recusas = async (casos) => {
    const antes = await conteudo();
    for (const [roteiro, opcoes, esperado] of casos) {
      const { codigo, resultado } = await c.falar(roteiro.length ? [...roteiro, "fim"] : roteiro, opcoes);
      assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, ...esperado], opcoes.frase);
    }
    assert.deepEqual(await conteudo(), antes);
  };
  const semAcesso = (frase) => [[], { frase, pessoa: "musico" }, ["recusado", "nada_concedido"]];
  const duvida = (roteiro, frase) => [roteiro, { frase }, ["duvida", "duvida"]];
  return { ...c, vinculos, feito, recusas, semAcesso, duvida };
}

test("VOZ-CADASTROS C7: alterar o nome de uma pessoa muda só o nome, com o mesmo ID", async (t) => {
  const c = await preparado(t);
  await c.recusas([
    c.semAcesso("muda o nome da Maria Souza para Maria Alves"),
    c.duvida(["pessoa_atualizar", { id: "Maria", nome: "Joana" }], "muda o nome da Maria para Joana"),
    [["pessoa_atualizar", { id: "Maria Souza", nome: "Maria Lima" }],
      { frase: "muda o nome da Maria Souza para Maria Lima" }, ["recusado", "nome_duplicado"]],
  ]);
  assert.deepEqual(await c.feito(["pessoa_atualizar", { id: "Maria Souza", nome: "Joana Alves" }],
    "muda o nome da Maria Souza para Joana Alves"), [["pessoa_atualizar", { id: "maria-souza" }]]);
  const { pessoa } = await consultar(c.documento, ["pessoa", "consultar", "--id", "maria-souza"]);
  assert.equal(pessoa.nome, "Joana Alves");
});

test("VOZ-CADASTROS C7: inativar pessoa pede o verbo, um alvo só e a concessão", async (t) => {
  const c = await preparado(t);
  const inativar = (id) => ["pessoa_inativar", { id }];
  await c.recusas([
    c.semAcesso("inativa a Maria Souza"),
    c.duvida(inativar("Maria"), "inativa a Maria"),
    [inativar("Maria Souza"), { frase: "a Maria Souza saiu" }, ["duvida", "pedido_sem_verbo_explicito"]],
    [inativar("Operador"), { frase: "inativa o Operador" }, ["recusado", "ultimo_administrador"]],
  ]);
  assert.deepEqual(await c.feito(inativar("Maria Souza"), "inativa a Maria Souza"),
    [["pessoa_inativar", { id: "maria-souza" }]]);
  const { pessoas } = await consultar(c.documento, ["pessoa", "listar"]);
  assert.deepEqual(pessoas.filter(({ nome }) => nome.startsWith("Maria")).map(({ id }) => id), ["maria-lima"]);
});

test("VOZ-CADASTROS C7: alterar equipamento grava só o que foi dito", async (t) => {
  const c = await preparado(t);
  const alterar = (id, dados) => ["equipamento_atualizar", { id, ...dados }];
  await c.recusas([
    c.semAcesso("o Microfone preto é com fio"),
    c.duvida(alterar("microfone", { conexao: "com_fio" }), "o microfone é com fio"),
    [alterar("preto", {}), { frase: "altera o preto" }, ["recusado", "alteracao_invalida"]],
    [alterar("Microfone preto", { nome: "Microfone azul" }), { frase: "o preto agora se chama Microfone azul" },
      ["recusado", "nome_duplicado"]],
  ]);
  await c.feito(alterar("Microfone preto", { conexao: "com_fio" }), "o Microfone preto é com fio");
  const { equipamento } = await consultar(c.documento, ["equipamento", "consultar", "--id", "mic-preto"]);
  assert.deepEqual([equipamento.nome, equipamento.tipo, equipamento.conexao, equipamento.cor],
    ["Microfone preto", "microfone", "com_fio", undefined]);
});

test("VOZ-CADASTROS C7: inativar equipamento retira só o citado", async (t) => {
  const c = await preparado(t);
  const inativar = (id) => ["equipamento_inativar", { id }];
  await c.recusas([
    c.semAcesso("desativa o Microfone preto"),
    c.duvida(inativar("microfone"), "desativa o microfone"),
    [inativar("preto"), { frase: "o preto quebrou" }, ["duvida", "pedido_sem_verbo_explicito"]],
  ]);
  assert.deepEqual(await c.feito(inativar("preto"), "desativa o preto"),
    [["equipamento_inativar", { id: "mic-preto" }]]);
  const { equipamentos } = await consultar(c.documento, ["equipamento", "listar"]);
  assert.deepEqual(equipamentos.filter(({ id }) => id.startsWith("mic-")).map(({ id }) => id), ["mic-azul"]);
});

test("VOZ-CADASTROS C7: trocar e remover o vínculo usam a porta e a revisão locais", async (t) => {
  const c = await preparado(t);
  const trocar = (equipamento, entrada) => ["vinculo_entrada_definir", { equipamento, entrada }];
  const remover = (equipamento) => ["vinculo_entrada_remover", { equipamento }];
  await c.recusas([
    c.semAcesso("tira o azul da entrada"),
    c.duvida(remover("microfone"), "tira o microfone da entrada"),
    c.duvida(trocar("microfone", "6"), "põe o microfone na entrada 6"),
    [remover("preto"), { frase: "tira o preto da entrada" }, ["recusado", "vinculo_nao_encontrado"]],
    [trocar("preto", "5"), { frase: "põe o preto na entrada 5" }, ["recusado", "entrada_ocupada"]],
  ]);
  assert.deepEqual(await c.feito(trocar("azul", "8"), "passa o azul para a entrada 8"),
    [["vinculo_entrada_definir", { mesa: "mesa-topologia", equipamento: "mic-azul", entrada: 8 }]]);
  assert.deepEqual(await c.vinculos(), [["mic-azul", "saida", 8]]);

  assert.deepEqual(await c.feito(remover("azul"), "tira o azul da entrada"),
    [["vinculo_entrada_remover", { mesa: "mesa-topologia", equipamento: "mic-azul" }]]);
  assert.deepEqual(await c.vinculos(), []);
});
