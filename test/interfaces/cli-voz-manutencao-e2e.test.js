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
  const duvida = (roteiro, frase) => [roteiro, { frase }, ["duvida", "alvo_indefinido"]];
  return { ...c, vinculos, feito, recusas, semAcesso, duvida };
}

test("VOZ-CADASTROS C7: vínculos de pessoa e equipe seguem a CLI sem duplicar", async (t) => {
  const c = await preparado(t);
  c.banco.equipes.criarEquipe({ id: "coral", codigo: "cor", nome: "Coral" });
  const ler = async () => {
    const { cadastros } = JSON.parse(await readFile(c.documento, "utf8"));
    return [cadastros.pessoas.find(({ id }) => id === "maria-souza"), cadastros.equipes.find(({ id }) => id === "coral")];
  };
  const antes = await ler();
  const pessoa = { id: "Maria Souza" };
  const equipe = { id: "Coral", pessoa: "Maria Souza" };
  const associar = [
    "pessoa_associar_papel", { ...pessoa, papel: "Tocador" },
    "pessoa_associar_equipamento", { ...pessoa, equipamento: "Microfone azul" },
    "equipe_adicionar_integrante", { ...equipe, papel: "Tocador" },
  ];
  const frase = "associa Tocador e Microfone azul à Maria Souza e põe Maria Souza no Coral como Tocador";
  assert.deepEqual(await c.feito(associar, frase), [
    ["pessoa_associar_papel", { id: "maria-souza", papel: "tocador" }],
    ["pessoa_associar_equipamento", { id: "maria-souza", equipamento: "mic-azul" }],
    ["equipe_adicionar_integrante", { id: "coral", pessoa: "maria-souza", papel: "tocador" }],
  ]);
  assert.deepEqual(await ler(), [
    { ...antes[0], papeis: ["tocador"], equipamentos: ["mic-azul"] },
    { ...antes[1], integrantes: [{ pessoa: "maria-souza", papeis: ["tocador"] }] },
  ]);
  associar[3].equipamento = "Microfone azul Maria Souza";
  const gravado = await readFile(c.documento, "utf8");
  for (const [indice, motivo] of [[0, "papel_duplicado"], [2, "equipamento_duplicado"], [4, "integrante_duplicado"]]) {
    const { resultado } = await c.falar([...associar.slice(indice, indice + 2), "fim"],
      { frase: indice === 2 ? "associa Microfone azul à Maria Souza" : frase });
    assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", motivo]);
    assert.equal(await readFile(c.documento, "utf8"), gravado);
  }
  assert.deepEqual(await c.feito([
    "pessoa_remover_papel", { ...pessoa, papel: "Tocador" },
    "pessoa_remover_equipamento", { ...pessoa, equipamento: "Microfone azul Maria Souza" },
    "equipe_remover_integrante", equipe,
  ], "tira o papel Tocador e o Microfone azul da Maria Souza e tira Maria Souza do Coral"), [
    ["pessoa_remover_papel", { id: "maria-souza", papel: "tocador" }],
    ["pessoa_remover_equipamento", { id: "maria-souza", equipamento: "mic-azul" }],
    ["equipe_remover_integrante", { id: "coral", pessoa: "maria-souza" }],
  ]);
  assert.deepEqual(await ler(), antes);
});

test("ACL-VOZ: com a permissão própria concedida, a voz dá o perfil de administrador", async (t) => {
  const c = await preparado(t);
  c.banco.acesso.conceder({ papel: "administrador", permissao: "atribuir_perfil_administrador",
    contexto: "ev-voz", escopo: { cadastro: "pessoa" } });
  const { resultado } = await c.falar(["pessoa_associar_papel", { id: "Maria Souza", papel: "Administrador" }, "fim"],
    { frase: "associa Administrador à Maria Souza" });
  assert.equal(resultado.estado, "concluido", JSON.stringify(resultado));
  assert.deepEqual(c.banco.pessoas.consultarPessoa("maria-souza").papeis.includes("administrador"), true);
});

test("VOZ-CADASTROS C7: vínculos protegem administrador e respeitam a concessão por operação", async (t) => {
  const c = await preparado(t);
  c.banco.equipes.criarEquipe({ id: "coral", codigo: "cor", nome: "Coral",
    integrantes: [{ pessoa: "operador", papeis: ["administrador"] }] });
  c.banco.acesso.conceder({
    papel: "tocador", permissao: "gestao_pessoa_associar_papel", contexto: "ev-voz", escopo: { cadastro: "pessoa" },
  });
  const antes = await readFile(c.documento, "utf8");
  const papel = { id: "Maria Souza", papel: "Administrador" };
  for (const [operacao, parametros, frase] of [
    ["equipe_remover_integrante", { id: "Coral", pessoa: "Operador" }, "tira o Operador do Coral"],
    ["pessoa_associar_papel", papel, "associa Administrador à Maria Souza"],
    ["pessoa_remover_papel", papel, "tira Administrador da Maria Souza"],
    ["equipe_adicionar_integrante", { id: "Coral", pessoa: "Maria Souza", papel: "Administrador" },
      "põe Maria Souza no Coral como Administrador"],
  ]) {
    const { resultado } = await c.falar([operacao, parametros, "fim"], { frase });
    assert.deepEqual([resultado.estado, resultado.motivo, resultado.permissao],
      ["recusado", "acesso_negado", "atribuir_perfil_administrador"]);
    assert.equal(await readFile(c.documento, "utf8"), antes);
  }
  const { resultado, corpos } = await c.falar(["pessoa_associar_papel", { id: "Maria Souza", papel: "Tocador" }, "fim"],
    { pessoa: "musico", frase: "associa Tocador à Maria Souza" });
  assert.deepEqual(resultado.acoes[0].referencias, { id: "maria-souza", papel: "tocador" });
  assert.deepEqual(Object.values(corpos[0].questions).flatMap(({ criteria }) => Object.keys(criteria)).sort(),
    ["duvida", "fim", "pessoa_associar_papel"]);
  assert.deepEqual((await c.cadastrado()).pessoas.find(({ id }) => id === "maria-souza").papeis, ["tocador"]);
});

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

test("RETORNO-VINCULO: voz define e remove o retorno do fone citado, com a mesa e a revisão locais", async (t) => {
  const c = await preparado(t);
  c.banco.equipamentos.cadastrarEquipamento({
    id: "fone-verde", tipo: "fone", nome: "Fone verde", portas: [{ codigo: "p10", nome: "p10", funcaoAudio: "entrada" }],
  });
  descartarTrocasPreparo(c.banco);
  const definir = (equipamento, auxiliar) => ["vinculo_retorno_definir", { equipamento, auxiliar }];
  const remover = (equipamento) => ["vinculo_retorno_remover", { equipamento }];
  const retornos = async () => (await consultar(c.documento,
    ["instalacao", "retorno", "consultar", "--mesa", "mesa-topologia"])).vinculos;
  await c.recusas([
    c.semAcesso("o Fone verde está no auxiliar três"),
    [definir("azul", "5"), { frase: "o azul está no auxiliar 5" }, ["recusado", "equipamento_invalido"]],
    [remover("Fone verde"), { frase: "tira o Fone verde do auxiliar" }, ["recusado", "vinculo_nao_encontrado"]],
  ]);
  assert.deepEqual(await c.feito(definir("Fone verde", "3"), "o Fone verde está no auxiliar três"),
    [["vinculo_retorno_definir", { mesa: "mesa-topologia", equipamento: "fone-verde" }]]);
  assert.deepEqual(await retornos(), [{ equipamento: "fone-verde", auxiliares: [3] }]);
  assert.deepEqual(await c.feito(remover("Fone verde"), "tira o Fone verde do auxiliar"),
    [["vinculo_retorno_remover", { mesa: "mesa-topologia", equipamento: "fone-verde" }]]);
  assert.deepEqual(await retornos(), []);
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
