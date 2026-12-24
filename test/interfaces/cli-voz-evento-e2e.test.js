import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { semearPerfisIniciais } from "../../src/aplicacao/operacoes/perfis-iniciais.js";
import { descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { consultar, preparar } from "../fixtures/voz-cadastro-cli.js";

const SELECIONAR = (nome) => ["evento_selecionar", { id: nome }, "fim"];
const ENCERRAR = (dados = {}) => ["evento_encerrar", dados, "fim"];

/** Além do evento atual do preparo: dois cultos com operador de mesa e um ensaio sem ninguém no comando. */
async function preparado(t) {
  const c = await preparar(t);
  const criar = (id, nome, papeis) => {
    semearPerfisIniciais({ banco: c.banco, contexto: id, envios: [], canais: [] });
    c.banco.eventos.criarEvento({ id, nome, participantes: [
      { id: `${id}-operador`, evento: id, pessoa: "operador", papeis },
    ] });
  };
  criar("culto-domingo", "Culto de domingo", ["administrador"]);
  criar("culto-quarta", "Culto de quarta", ["administrador"]);
  criar("ensaio", "Ensaio geral", ["tocador"]);
  descartarTrocasPreparo(c.banco);
  const atual = async () => (await consultar(c.documento, ["evento", "atual"]));
  const conteudo = () => readFile(c.documento, "utf8").then(JSON.parse)
    .then(({ cadastros, selecaoEvento, ocorrencias }) => ({ cadastros, selecaoEvento, ocorrencias }));
  return { ...c, atual, conteudo };
}

const acoes = (resultado) => resultado.acoes.map(({ operacao, resultado: desfecho, motivo, referencias }) =>
  [operacao, desfecho, motivo, referencias]);

test("VOZ-CADASTROS C6: selecionar pelo nome vira o evento atual e passa a valer o perfil dele", async (t) => {
  const c = await preparado(t);
  c.banco.calendario.encerrar({});
  descartarTrocasPreparo(c.banco);
  // Sem evento, qualquer microfone seleciona: quem fala é o músico.
  const { codigo, resultado } = await c.falar(SELECIONAR("culto de domingo"),
    { frase: "agora é o culto de domingo", pessoa: "musico" });

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(acoes(resultado), [["evento_selecionar", "concluido", undefined, { id: "culto-domingo" }]]);
  assert.equal((await c.atual()).evento.id, "culto-domingo");

  // No evento selecionado o músico não tem papel: nada é oferecido nem gravado.
  const depois = await c.falar(ENCERRAR(), { frase: "encerra o evento", pessoa: "musico" });
  assert.deepEqual([depois.resultado.motivo, depois.corpos.length], ["nada_concedido", 0]);
  assert.equal((await c.atual()).evento.id, "culto-domingo");
});

test("VOZ-CADASTROS C6: seleção ambígua, sem pedido explícito, negada, sem ACL ou sem operador não grava", async (t) => {
  const c = await preparado(t);
  const antes = await c.conteudo();
  for (const [roteiro, opcoes, esperado] of [
    [SELECIONAR("culto de"), { frase: "seleciona o culto de" }, ["duvida", "duvida"]],
    [SELECIONAR("culto de domingo"), { frase: "o culto de domingo foi bom" }, ["duvida", "pedido_sem_verbo_explicito"]],
    [[], { frase: "não seleciona o culto de domingo" }, ["duvida", "negacao_na_frase"]],
    [SELECIONAR("culto de domingo"), { frase: "seleciona o culto de domingo às 9" }, ["duvida", "numero_nao_usado"]],
    [SELECIONAR("Ensaio geral"), { frase: "seleciona o Ensaio geral" }, ["recusado", "evento_sem_operador"]],
    [[], { frase: "seleciona o culto de domingo", pessoa: "musico" }, ["recusado", "nada_concedido"]],
  ]) {
    const { codigo, resultado } = await c.falar(roteiro, opcoes);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, ...esperado], opcoes.frase);
  }
  assert.deepEqual(await c.conteudo(), antes);
});

test("VOZ-CADASTROS C6: encerrar o evento atual volta ao padrão, com o ID exato", async (t) => {
  const c = await preparado(t);
  const antes = await c.conteudo();
  for (const [roteiro, opcoes, esperado] of [
    [ENCERRAR({ evento: "culto de domingo" }), { frase: "encerra o culto de domingo" },
      ["recusado", "evento_nao_e_o_atual"]],
    [ENCERRAR({ evento: "culto de" }), { frase: "encerra o culto de" }, ["duvida", "duvida"]],
    [ENCERRAR(), { frase: "o evento acabou não" }, ["duvida", "negacao_na_frase"]],
    [[], { frase: "encerra o evento", pessoa: "musico" }, ["recusado", "nada_concedido"]],
  ]) {
    const { resultado } = await c.falar(roteiro, opcoes);
    assert.deepEqual([resultado.estado, resultado.motivo], esperado, opcoes.frase);
  }
  assert.deepEqual(await c.conteudo(), antes);

  const { codigo, resultado } = await c.falar(ENCERRAR(), { frase: "encerra o evento atual" });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(acoes(resultado), [["evento_encerrar", "concluido", undefined, { evento: "ev-voz" }]]);
  assert.equal((await c.atual()).origem, "padrao");

  const semEvento = await c.falar(ENCERRAR(), { frase: "encerra o evento atual" });
  assert.deepEqual([semEvento.resultado.estado, semEvento.resultado.motivo], ["recusado", "sem_evento_atual"]);
});

const CANTATA = "teremos um novo evento, será a cantata de natal, usaremos o microfone azul sem fio para a Michele, "
  + "violão no canal 7 da medusa e quem vai tocar é o Felipe, o Felipe vai cantar no microfone preto com fio "
  + "na entrada 4 e ele será o dirigente";
const EVENTO = ["evento_criar", { nome: "cantata de natal" }];
const microfone = (cor, conexao) => ["equipamento_cadastrar",
  { nome: `microfone ${cor}`, tipo: "microfone", cor, conexao }];
const participante = (pessoa, papel) => ["evento_adicionar_participante",
  { id: { chave: "a1" }, pessoa, ...(papel ? { papel } : {}) }];
const uso = (equipamento, pessoa, canal) => ["evento_adicionar_equipamento",
  { id: { chave: "a1" }, equipamento: { chave: equipamento }, pessoa, ...(canal ? { canal } : {}) }];
const PLANO_CANTATA = [
  ...EVENTO,
  ...microfone("azul", "sem_fio"),
  "equipamento_cadastrar", { nome: "violão", tipo: "instrumento" },
  ...microfone("preto", "com_fio"),
  "vinculo_entrada_definir", { equipamento: { chave: "a4" }, entrada: "4" },
  "pessoa_cadastrar", { nome: "Michele" },
  ...participante({ chave: "a6" }),
  ...participante("Felipe", "dirigente"),
  ...uso("a2", { chave: "a6" }),
  ...uso("a3", "Felipe", "7"),
  ...uso("a4", "Felipe"),
];
const ORDEM = [
  "evento_criar", "equipamento_cadastrar", "equipamento_cadastrar", "equipamento_cadastrar",
  "vinculo_entrada_definir", "pessoa_cadastrar", "evento_adicionar_participante", "evento_adicionar_participante",
  "evento_adicionar_equipamento", "evento_adicionar_equipamento", "evento_adicionar_equipamento",
];
const PLANO_LONGO = { SOUNDCRAFT_VOZ_NOUL_SIM: "0.7", SOUNDCRAFT_VOZ_NOUL_NAO: "0.3",
  SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0", SOUNDCRAFT_VOZ_MAXIMO_ACOES: "15" };

async function cantata(t) {
  const c = await preparado(t);
  c.banco.pessoas.cadastrarPessoa({ id: "felipe", nome: "Felipe" });
  const falarCantata = (roteiro, frase = CANTATA) => c.falar([...roteiro, "fim"], { frase, limites: PLANO_LONGO });
  const eventos = async () => (await consultar(c.documento, ["evento", "listar"])).eventos.map(({ id }) => id);
  return { ...c, falarCantata, eventos };
}

test("VOZ-CADASTROS C6: a cantata grava evento, equipamentos, vínculo, escala e usos, sem selecionar", async (t) => {
  const c = await cantata(t);
  const { codigo, resultado } = await c.falarCantata(PLANO_CANTATA);

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(resultado.acoes.map(({ operacao }) => operacao), ORDEM);
  assert.ok(resultado.acoes.every(({ resultado: desfecho }) => desfecho === "concluido"));
  const { evento } = await consultar(c.documento, ["evento", "consultar", "--id", "cantata-de-natal"]);
  assert.equal(evento.nome, "cantata de natal");
  assert.deepEqual(evento.participantes.map(({ pessoa, papeis }) => [pessoa, papeis]),
    [["michele", []], ["felipe", ["dirigente"]]]);
  assert.deepEqual(evento.usosEquipamento.map(({ equipamento, participante: quem, canal }) => [equipamento, quem, canal]), [
    ["microfone-azul", "cantata-de-natal-michele", undefined], ["violao", "cantata-de-natal-felipe", 7],
    ["microfone-preto", "cantata-de-natal-felipe", undefined],
  ]);
  const { equipamento } = await consultar(c.documento, ["equipamento", "consultar", "--id", "microfone-azul"]);
  assert.deepEqual([equipamento.cor, equipamento.conexao], ["azul", "sem_fio"]);
  const vinculos = await consultar(c.documento, ["instalacao", "vinculo", "consultar", "--mesa", "mesa-topologia"]);
  assert.deepEqual(vinculos.vinculos.map(({ equipamento: id, entradaFisica }) => [id, entradaFisica]), [["microfone-preto", 4]]);
  // Os perfis dos papéis nascem no evento novo, com os alvos de mesa da configuração.
  const { regras } = c.banco.acesso.listarComRevisao({ papeis: ["dirigente"], contexto: "cantata-de-natal" });
  assert.ok(regras.some(({ permissao }) => permissao === "nivel_envio_mesa"));
  assert.ok(regras.some(({ permissao }) => permissao === "gestao_evento_encerrar"));
  assert.equal((await c.atual()).evento.id, "ev-voz");
});

test("VOZ-CADASTROS C6: pedir para ativar o evento sem operador grava o resto e explica a recusa", async (t) => {
  const c = await cantata(t);
  const { codigo, resultado } = await c.falarCantata(
    [...PLANO_CANTATA, "evento_selecionar", { id: { chave: "a1" } }], `${CANTATA}, já ativa o evento`);

  assert.equal(codigo, 1);
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "evento_sem_operador"]);
  assert.match(resultado.explicacao, /operador de mesa/);
  assert.deepEqual(resultado.acoes.map(({ resultado: desfecho }) => desfecho),
    [...ORDEM.map(() => "concluido"), "recusado"]);
  assert.ok((await c.eventos()).includes("cantata-de-natal"));
  assert.equal((await c.atual()).evento.id, "ev-voz");
});

test("VOZ-CADASTROS C6: falha numa ação do meio mantém o gravado e não tenta o resto", async (t) => {
  const c = await cantata(t);
  c.banco.pessoas.cadastrarPessoa({ id: "outra", nome: "Michele" });
  c.banco.pessoas.inativarPessoa("outra");
  const { resultado } = await c.falarCantata(PLANO_CANTATA);

  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "nome_duplicado"]);
  assert.deepEqual(resultado.acoes.map(({ posicao, resultado: desfecho }) => [posicao, desfecho]),
    [...[1, 2, 3, 4, 5].map((posicao) => [posicao, "concluido"]), [6, "recusado"]]);
  const { evento } = await consultar(c.documento, ["evento", "consultar", "--id", "cantata-de-natal"]);
  assert.deepEqual([evento.participantes, evento.usosEquipamento], [[], []]);
  assert.equal((await c.atual()).evento.id, "ev-voz");
});

test("VOZ-CADASTROS C6: operador de mesa, número sem uso, homônimo, evento existente e falta de ACL são recusados", async (t) => {
  const c = await cantata(t);
  c.banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  c.banco.pessoas.cadastrarPessoa({ id: "maria-lima", nome: "Maria Lima" });
  for (const cor of ["azul", "preto"]) {
    c.banco.equipamentos.cadastrarEquipamento({ id: `mic-${cor}`, tipo: "microfone", nome: `Microfone ${cor}`,
      portas: [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }] });
  }
  const antes = await c.conteudo();
  const existente = (operacao, parametros) => [operacao, { id: "culto de domingo", ...parametros }];
  for (const [roteiro, opcoes, esperado] of [
    [PLANO_CANTATA, { frase: `${CANTATA}, o operador da mesa vai usar o canal 20`, limites: PLANO_LONGO },
      ["duvida", "numero_nao_usado"]],
    [existente("evento_adicionar_participante", { pessoa: "Maria" }), { frase: "põe a Maria no culto de domingo" },
      ["duvida", "duvida"]],
    [existente("evento_adicionar_participante", { pessoa: "Felipe" }), { frase: "põe o Felipe no culto de domingo" },
      ["recusado", "evento_fora_do_pedido"]],
    [existente("evento_adicionar_equipamento", { equipamento: { chave: "nao_informado" } }),
      { frase: "põe no culto de domingo" }, ["duvida", "duvida"]],
    [[...EVENTO, "evento_adicionar_equipamento", { id: { chave: "a1" }, equipamento: "microfone" }],
      { frase: "cria a cantata de natal e usa o microfone" }, ["duvida", "duvida"]],
    [["evento_criar", { nome: "Culto de quarta" }], { frase: "cria o evento Culto de quarta" },
      ["recusado", "nome_duplicado"]],
    [["evento_criar", {}], { frase: "cria um evento novo" }, ["duvida", "duvida"]],
    [[], { frase: CANTATA, pessoa: "musico", limites: PLANO_LONGO }, ["recusado", "nada_concedido"]],
  ]) {
    const { resultado } = await c.falar(roteiro.length ? [...roteiro, "fim"] : roteiro, opcoes);
    assert.deepEqual([resultado.estado, resultado.motivo], esperado, opcoes.frase);
  }
  assert.deepEqual(await c.conteudo(), antes);

  // Atribuir o operador de mesa é recusado na ação; o evento criado antes dela permanece.
  const { resultado } = await c.falar([...EVENTO, ...participante("Felipe", "Administrador"), "fim"],
    { frase: "cria a cantata de natal com o Felipe de Administrador" });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "privilegio_protegido"]);
  const { evento } = await consultar(c.documento, ["evento", "consultar", "--id", "cantata-de-natal"]);
  assert.deepEqual(evento.participantes, []);
});
