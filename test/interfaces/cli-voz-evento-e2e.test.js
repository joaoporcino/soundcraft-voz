import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { criarLacoCadastroVoz, limitesDeVozDoAmbiente } from "../../src/composicao/voz-cadastro.js";
import { CONFIG, consultar, LIMITES, preparar, responder } from "../fixtures/voz-cadastro-cli.js";

const SELECIONAR = (nome) => ["evento_selecionar", { id: nome }, "fim"];
const ENCERRAR = (dados = {}) => ["evento_encerrar", dados, "fim"];

/** Além do evento atual do preparo: dois cultos com operador de mesa e um ensaio sem ninguém no comando. */
async function preparado(t) {
  const c = await preparar(t);
  const criar = (id, nome, papeis) => {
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
  // O comando de teste da CLI não tem diálogo. A composição recebe uma porta falsa de confirmação
  // para provar separadamente o efeito após a aprovação, mantendo as verificações reais de ACL.
  const falarConfirmado = async (roteiro, frase) => {
    const laco = criarLacoCadastroVoz({ banco: c.banco, abrirRegistro: async () => () => {},
      limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536 });
    const corpos = [];
    const { comando } = await laco.interpretar({
      config: CONFIG, pessoa: "operador", texto: frase, autorizarJev: true, prazoMs: 5000, pedidoId: "confirmado",
    }, {
      obterCredencial: () => "credencial-de-teste",
      fetchImpl: async (_url, { body }) => {
        const corpo = JSON.parse(body);
        corpos.push(corpo);
        return Response.json(responder(corpo, roteiro[corpos.length - 1]));
      },
    });
    assert.ok(comando);
    const resultado = await laco.executar(comando, undefined, "confirmado", async () => true);
    return { codigo: resultado.estado === "concluido" ? 0 : 1, resultado, corpos };
  };
  return { ...c, atual, conteudo, falarConfirmado };
}

const acoes = (resultado) => resultado.acoes.map(({ operacao, resultado: desfecho, motivo, referencias }) =>
  [operacao, desfecho, motivo, referencias]);

test("VOZ-CADASTROS C6: selecionar pelo nome vira o evento atual e passa a valer o perfil dele", async (t) => {
  const c = await preparado(t);
  c.banco.calendario.encerrar({});
  descartarTrocasPreparo(c.banco);
  // No evento padrão vale o perfil habitual: o músico não tem nenhum, o operador tem o de administrador.
  const semPerfil = await c.falar(SELECIONAR("culto de domingo"), { frase: "agora é o culto de domingo", pessoa: "musico" });
  assert.deepEqual([semPerfil.resultado.motivo, semPerfil.corpos.length], ["nada_concedido", 0]);
  assert.equal((await c.atual()).origem, "padrao");
  const { codigo, resultado } = await c.falar(SELECIONAR("culto de domingo"), { frase: "agora é o culto de domingo" });

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(acoes(resultado), [["evento_selecionar", "concluido", undefined, { id: "culto-domingo" }]]);
  assert.equal((await c.atual()).evento.id, "culto-domingo");

  // No evento selecionado o músico não tem papel: nada é oferecido nem gravado.
  const depois = await c.falar(ENCERRAR(), { frase: "encerra o evento", pessoa: "musico" });
  assert.deepEqual([depois.resultado.motivo, depois.corpos.length], ["nada_concedido", 0]);
  assert.equal((await c.atual()).evento.id, "culto-domingo");
});

test("VOZ-CADASTROS C6: seleção ambígua, sem pedido explícito, negada ou sem ACL não grava", async (t) => {
  const c = await preparado(t);
  const antes = await c.conteudo();
  for (const [roteiro, opcoes, esperado] of [
    [SELECIONAR("culto de"), { frase: "seleciona o culto de" }, ["duvida", "alvo_indefinido"]],
    [SELECIONAR("culto de domingo"), { frase: "o culto de domingo foi bom" }, ["duvida", "pedido_sem_verbo_explicito"]],
    [[], { frase: "não seleciona o culto de domingo" }, ["duvida", "negacao_na_frase"]],
    [SELECIONAR("culto de domingo"), { frase: "seleciona o culto de domingo às 9" }, ["duvida", "numero_nao_usado"]],
    [[], { frase: "seleciona o culto de domingo", pessoa: "musico" }, ["recusado", "nada_concedido"]],
  ]) {
    const { codigo, resultado } = await c.falar(roteiro, opcoes);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, ...esperado], opcoes.frase);
  }
  assert.deepEqual(await c.conteudo(), antes);

  // Quem seleciona é decidido só pela ACL: não ter operador na escala não impede.
  const { resultado } = await c.falar(SELECIONAR("Ensaio geral"), { frase: "seleciona o Ensaio geral" });
  assert.equal(resultado.estado, "concluido", JSON.stringify(resultado));
  assert.equal((await c.atual()).evento.id, "ensaio");
});

test("VOZ-CADASTROS C6: encerrar o evento atual volta ao padrão, com o ID exato", async (t) => {
  const c = await preparado(t);
  const antes = await c.conteudo();
  for (const [roteiro, opcoes, esperado] of [
    [ENCERRAR({ evento: "culto de domingo" }), { frase: "encerra o culto de domingo" },
      ["recusado", "evento_nao_e_o_atual"]],
    [ENCERRAR({ evento: "culto de" }), { frase: "encerra o culto de" }, ["duvida", "alvo_indefinido"]],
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

  // No evento padrão, encerrar esvazia o próprio padrão, e só para quem tem perfil habitual.
  const musico = await c.falar([], { frase: "encerra o evento atual", pessoa: "musico" });
  assert.deepEqual([musico.resultado.motivo, musico.corpos.length], ["nada_concedido", 0]);
  const noPadrao = await c.falar(ENCERRAR(), { frase: "encerra o evento atual" });
  assert.deepEqual(acoes(noPadrao.resultado),
    [["evento_encerrar", "concluido", undefined, { evento: "evento-padrao" }]]);
});

test("VOZ-CADASTROS C6: escala existente grava e retira pessoa e uso no evento dito ou atual", async (t) => {
  const c = await cantata(t);
  c.banco.equipamentos.cadastrarEquipamento({ id: "violao", nome: "Violão", tipo: "instrumento",
    portas: [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }] });
  const id = "culto-domingo";
  const antes = (await c.conteudo()).cadastros.eventos;
  const evento = async () => (await c.conteudo()).cadastros.eventos.find((item) => item.id === id);
  const falar = async (operacao, parametros, frase, referencias) => {
    const { resultado } = await c.falarConfirmado([operacao, parametros, "fim"], frase);
    assert.deepEqual(acoes(resultado), [[operacao, "concluido", undefined, referencias]]);
  };
  await falar("evento_adicionar_participante", { id: "culto de domingo", pessoa: "Felipe", papel: "Tocador" },
    "põe Felipe como Tocador no culto de domingo", { id, pessoa: "felipe", papel: "tocador" });
  assert.deepEqual((await evento()).participantes, [...antes.find((item) => item.id === id).participantes,
    { id: "culto-domingo-felipe", evento: id, pessoa: "felipe", papeis: ["tocador"] }]);

  c.banco.eventos.registrarUltimoEvento(id);
  descartarTrocasPreparo(c.banco);
  await falar("evento_adicionar_equipamento", { equipamento: "Violão", pessoa: "Felipe", canal: "7" },
    "põe o Violão de Felipe no canal 7", { id, equipamento: "violao", pessoa: "felipe" });
  assert.deepEqual((await evento()).usosEquipamento, [
    { id: "culto-domingo-violao-7", evento: id, equipamento: "violao", participante: "culto-domingo-felipe", canal: 7 },
  ]);
  await falar("evento_remover_participante", { pessoa: "Felipe" }, "tira Felipe da escala", { id, pessoa: "felipe" });
  assert.deepEqual((await evento()).participantes, antes.find((item) => item.id === id).participantes);
  assert.deepEqual((await evento()).usosEquipamento, [
    { id: "culto-domingo-violao-7", evento: id, equipamento: "violao", canal: 7 },
  ]);
  await falar("evento_remover_equipamento", { id: "culto de domingo", equipamento: "Violão" },
    "tira o Violão do culto de domingo", { id, equipamento: "violao" });
  const depois = (await c.conteudo()).cadastros.eventos;
  assert.deepEqual(depois, antes.map((item) => item.id === id
    ? { ...item, revisao: { ...item.revisao, contador: item.revisao.contador + 4 } } : item));

  await falar("evento_remover_participante", { id: "Evento", pessoa: "Músico" },
    "tira o Músico do Evento", { id: "ev-voz", pessoa: "musico" });
  assert.deepEqual((await c.conteudo()).cadastros.eventos.find((item) => item.id === "ev-voz").participantes,
    antes.find((item) => item.id === "ev-voz").participantes.filter(({ pessoa }) => pessoa !== "musico"));
});

test("VOZ-CADASTROS C6: escala recusa sem escrita e só retira o canal indicado", async (t) => {
  const c = await cantata(t);
  c.banco.equipamentos.cadastrarEquipamento({ id: "violao", nome: "Violão", tipo: "instrumento",
    portas: [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }] });
  const id = "culto-domingo";
  for (const canal of [7, 8]) {
    c.banco.eventos.adicionarUsoEquipamento(id, { id: `uso-${canal}`, equipamento: "violao", canal });
  }
  const tirar = (parametros) => ["evento_remover_participante", parametros, "fim"];
  const uso = (canal) => ["evento_remover_equipamento", { id: "culto de domingo", equipamento: "Violão",
    ...(canal ? { canal } : {}) }, "fim"];
  const recusar = async (roteiro, frase, motivo, pessoa) => {
    const antes = await readFile(c.documento, "utf8");
    const { resultado, corpos } = await c.falar(roteiro, { frase, pessoa });
    assert.deepEqual([resultado.estado, resultado.motivo], [motivo === "duvida" ? "duvida" : "recusado", motivo], frase);
    if (pessoa) assert.equal(corpos.length, 0);
    assert.equal(await readFile(c.documento, "utf8"), antes, frase);
  };
  await recusar([], "tira o Violão do culto de domingo", "nada_concedido", "musico");
  await recusar(tirar({ id: "culto de domingo", pessoa: "Operador" }), "tira o Operador do culto de domingo",
    "confirmacao_ausente");
  const protegido = await c.falarConfirmado(tirar({ id: "culto de domingo", pessoa: "Operador" }),
    "tira o Operador do culto de domingo");
  assert.deepEqual([protegido.resultado.estado, protegido.resultado.motivo], ["recusado", "acesso_negado"]);
  await recusar(tirar({ pessoa: "Felipe" }), "tira Felipe da escala", "participante_nao_encontrado");
  await recusar(tirar({ pessoa: "Felipe" }), "tira Felipe do culto de domingo", "duvida");
  await recusar(uso(), "tira o Violão do culto de domingo", "uso_ambiguo");
  await recusar(uso("9"), "tira o Violão do canal 9 do culto de domingo", "uso_nao_encontrado");
  c.banco.calendario.encerrar({});
  descartarTrocasPreparo(c.banco);
  // Sem evento, a escala é a do evento padrão, em que o Felipe não está.
  await recusar(tirar({ pessoa: "Felipe" }), "tira Felipe da escala", "participante_nao_encontrado");
  const { resultado } = await c.falar(uso("8"), { frase: "tira o Violão do canal 8 do culto de domingo" });
  assert.deepEqual(acoes(resultado), [["evento_remover_equipamento", "concluido", undefined,
    { id, equipamento: "violao" }]]);
  assert.deepEqual((await c.conteudo()).cadastros.eventos.find((item) => item.id === id).usosEquipamento,
    [{ id: "uso-7", evento: id, equipamento: "violao", canal: 7 }]);
});

test("VOZ-CADASTROS C6: contexto obsoleto impede a escrita da escala", async (t) => {
  const c = await cantata(t);
  const laco = criarLacoCadastroVoz({ banco: c.banco, abrirRegistro: async () => () => {},
    limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536 });
  const roteiro = ["evento_adicionar_participante", { pessoa: "Felipe" }, "fim"];
  const { comando } = await laco.interpretar({
    config: CONFIG, pessoa: "operador", texto: "põe Felipe na escala", autorizarJev: true, prazoMs: 5000, pedidoId: "escala",
  }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
  });
  assert.equal(comando.plano.estado, "proposta");
  c.banco.eventos.registrarUltimoEvento("culto-domingo");
  descartarTrocasPreparo(c.banco);
  const antes = await readFile(c.documento, "utf8");
  const resultado = await laco.executar(comando);
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "contexto_obsoleto"]);
  assert.equal(await readFile(c.documento, "utf8"), antes);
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
  SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0", SOUNDCRAFT_VOZ_MAXIMO_ACOES: "3" };

async function cantata(t) {
  const c = await preparado(t);
  c.banco.pessoas.cadastrarPessoa({ id: "felipe", nome: "Felipe" });
  const falarCantata = (roteiro, frase = CANTATA) => c.falarConfirmado([...roteiro, "fim"], frase);
  const eventos = async () => (await consultar(c.documento, ["evento", "listar"])).eventos.map(({ id }) => id);
  return { ...c, falarCantata, eventos };
}

test("VOZ-CADASTROS C6: a cantata grava evento, equipamentos, vínculo, escala e usos, sem selecionar", async (t) => {
  const c = await cantata(t);
  const concessoes = async () => (await c.conteudo()).cadastros.acl;
  const acl = await concessoes();
  const { codigo, resultado, corpos } = await c.falarCantata(PLANO_CANTATA);
  assert.equal(corpos.length, 23);
  // Cada escolha recebe o plano já aceito, inclusive depois do antigo teto de três ações.
  const escolhas = corpos.filter(({ questions }) => questions.operacao);
  assert.equal(escolhas.length, ORDEM.length + 1);
  for (const [indice, { state, questions }] of escolhas.entries()) {
    assert.deepEqual(state.plano.map(({ operacao_id }) => operacao_id), ORDEM.slice(0, indice));
    assert.ok(Object.hasOwn(questions.operacao.criteria, ORDEM[indice] ?? "fim"));
    assert.ok(Object.hasOwn(questions.operacao.criteria, "vinculo_retorno_definir"));
    assert.ok(Object.hasOwn(questions.operacao.criteria, "vinculo_retorno_remover"));
  }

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
  // Criar o evento não grava concessões: os perfis são cadastrados uma vez e valem em todos.
  assert.deepEqual(await concessoes(), acl);
  assert.equal((await c.atual()).evento.id, "ev-voz");
});

test("VOZ-CADASTROS C6: pedir para ativar o evento criado grava tudo e o torna atual, sem operador na escala", async (t) => {
  const c = await cantata(t);
  const { codigo, resultado } = await c.falarCantata(
    [...PLANO_CANTATA, "evento_selecionar", { id: { chave: "a1" } }], `${CANTATA}, já ativa o evento`);

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(resultado.acoes.map(({ resultado: desfecho }) => desfecho),
    [...ORDEM, "evento_selecionar"].map(() => "concluido"));
  assert.ok((await c.eventos()).includes("cantata-de-natal"));
  assert.equal((await c.atual()).evento.id, "cantata-de-natal");
});

test("VOZ-CADASTROS C6: recusa mantém o gravado, pula dependentes e executa independentes", async (t) => {
  const c = await cantata(t);
  c.banco.pessoas.cadastrarPessoa({ id: "outra", nome: "Michele" });
  c.banco.pessoas.inativarPessoa("outra");
  const { resultado } = await c.falarCantata(PLANO_CANTATA);

  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "nome_duplicado"]);
  assert.deepEqual(resultado.acoes.map(({ posicao, resultado: desfecho }) => [posicao, desfecho]),
    [...[1, 2, 3, 4, 5].map((posicao) => [posicao, "concluido"]), [6, "recusado"],
      ...[8, 10, 11].map((posicao) => [posicao, "concluido"])]);
  assert.deepEqual(resultado.pendentes.map(({ posicao, motivo }) => [posicao, motivo]),
    [[7, "dependencia_nao_concluida"], [9, "dependencia_nao_concluida"]]);
  const { evento } = await consultar(c.documento, ["evento", "consultar", "--id", "cantata-de-natal"]);
  assert.deepEqual(evento.participantes.map(({ pessoa, papeis }) => [pessoa, papeis]), [["felipe", ["dirigente"]]]);
  assert.deepEqual(evento.usosEquipamento.map(({ equipamento, participante, canal }) => [equipamento, participante, canal]),
    [["violao", "cantata-de-natal-felipe", 7], ["microfone-preto", "cantata-de-natal-felipe", undefined]]);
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
      ["duvida", "alvo_indefinido"]],
    [existente("evento_adicionar_participante", { pessoa: "Operador" }), { frase: "põe o Operador no culto de domingo" },
      ["recusado", "participante_duplicado"]],
    [existente("evento_adicionar_equipamento", { equipamento: { chave: "nao_informado" } }),
      { frase: "põe no culto de domingo" }, ["duvida", "alvo_indefinido"]],
    [[...EVENTO, "evento_adicionar_equipamento", { id: { chave: "a1" }, equipamento: "microfone" }],
      { frase: "cria a cantata de natal e usa o microfone" }, ["duvida", "alvo_indefinido"]],
    [["evento_criar", { nome: "Culto de quarta" }], { frase: "cria o evento Culto de quarta" },
      ["recusado", "nome_duplicado"]],
    [["evento_criar", {}], { frase: "cria um evento novo" }, ["duvida", "valor_indefinido"]],
    [[], { frase: CANTATA, pessoa: "musico", limites: PLANO_LONGO }, ["recusado", "nada_concedido"]],
  ]) {
    const { resultado } = await c.falar(roteiro.length ? [...roteiro, "fim"] : roteiro, opcoes);
    assert.deepEqual([resultado.estado, resultado.motivo], esperado, opcoes.frase);
  }
  assert.deepEqual(await c.conteudo(), antes);

  // Sem a permissão própria, a voz não dá o perfil de administrador; o evento criado antes permanece.
  const { resultado } = await c.falarConfirmado([...EVENTO, ...participante("Felipe", "Administrador"), "fim"],
    "cria a cantata de natal com o Felipe de Administrador");
  assert.deepEqual([resultado.estado, resultado.motivo, resultado.permissao],
    ["recusado", "acesso_negado", "atribuir_perfil_administrador"]);
  const { evento } = await consultar(c.documento, ["evento", "consultar", "--id", "cantata-de-natal"]);
  assert.deepEqual(evento.participantes, []);
});
