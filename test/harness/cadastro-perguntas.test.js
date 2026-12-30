import test from "node:test";
import assert from "node:assert/strict";
import { conferirParesDePortas, montarContextoCadastro, traduzirReferenciasCadastro } from "../../src/harness/contexto-cadastro.js";
import { planejarRetornoTexto } from "../../src/harness/planejar-retorno-texto.js";
import { criarEtapasInterpretacao, criarPortaInterpretacaoAcl } from "../../src/harness/porta-interpretacao-acl.js";
import { preflightLoteProposto } from "../../src/harness/preflight-lote-proposto.js";
import { projetarOperacoesHarness } from "../../src/harness/projetar-catalogo.js";
import { validarSemanticaLote } from "../../src/harness/validar-semantica-lote.js";
import { criarAdapterJevInterpretacao } from "../../src/integracoes/adapters/jev-interpretacao.js";
import { perguntasCadastro, traduzirCadastro } from "../../src/integracoes/adapters/jev-cadastro.js";
import { criarTransporteJev } from "../../src/integracoes/adapters/jev-transporte.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";

const FRASE = "cadastra a Maria Souza, cadastra o microfone dela, um SM58, e põe na entrada 5";
const PESSOA = "modelo.pessoa";
const EQUIPAMENTO = "modelo.equipamento";

test("VOZ-PORTAS: exige código e equipamento completos e mantém escopo local", () => {
  const tipo = "modelo.porta_equipamento";
  const catalogo = [{ parametros: [{ tipo: "referencia", restricoes: { tipo } }] }];
  const lista = [
    { id: "AUX1", escopo: "segredo-mesa", rotulo: "AUX1 — Mesa principal", rotuloPorta: "AUX1", rotuloEquipamento: "Mesa principal" },
    { id: "IN13", escopo: "segredo-medusa", rotulo: "IN13 — Medusa", rotuloPorta: "IN13", rotuloEquipamento: "Medusa" },
  ];
  const contexto = (pedido) => montarContextoCadastro({ pedido, catalogo, cadastros: { [tipo]: lista } });
  const valido = contexto("conecte porta AUX1 do equipamento Mesa principal à porta IN13 do equipamento Medusa");
  assert.equal(valido.projecao.candidatos[tipo].length, 2);
  assert.deepEqual(Object.values(valido.mapa.referencias).map(({ escopo }) => escopo), ["segredo-mesa", "segredo-medusa"]);
  assert.doesNotMatch(JSON.stringify(valido.projecao), /segredo-mesa|segredo-medusa|rotuloPorta|rotuloEquipamento/);
  for (const pedido of ["conecte Mesa principal", "conecte porta AUX1", "porta AUX10 do equipamento Mesa principal",
    "porta AUX1 do equipamento Mesa", "porta AUX1 do equipamento Mesa principal extra",
    "porta AUX1 de Mesa principal", "porta AUX1 do equipamento Mesa principal e algo"]) {
    assert.deepEqual(contexto(pedido).projecao.candidatos[tipo], [], pedido);
  }
});

test("VOZ-PORTAS: plano cobre pares ditos sem cruzar, duplicar ou omitir", () => {
  const tipo = "modelo.porta_equipamento";
  const catalogo = [{ parametros: [{ tipo: "referencia", restricoes: { tipo } }] }];
  const itens = [["A1", "Alpha"], ["B2", "Beta"], ["C3", "Gama"], ["D4", "Delta"]]
    .map(([codigo, equipamento]) => ({ id: codigo, escopo: equipamento.toLowerCase(), rotulo: `${codigo} — ${equipamento}`,
      rotuloPorta: codigo, rotuloEquipamento: equipamento }));
  const pedido = "conecte porta A1 do equipamento Alpha com porta B2 do equipamento Beta, conecte porta C3 do equipamento Gama com porta D4 do equipamento Delta";
  const contexto = montarContextoCadastro({ pedido, catalogo, cadastros: { [tipo]: itens } });
  const id = (codigo) => Object.entries(contexto.mapa.referencias).find(([, ref]) => ref.id === codigo)?.[0];
  const acao = (a, b) => ({ operacao_id: "conexao_portas_conectar", parametros: { "porta-a": id(a), "porta-b": id(b) } });
  assert.equal(conferirParesDePortas([acao("A1", "B2"), acao("C3", "D4")], contexto), true);
  assert.equal(conferirParesDePortas([acao("A1", "D4"), acao("C3", "B2")], contexto), false);
  assert.equal(conferirParesDePortas([acao("A1", "B2")], contexto), false);
  assert.equal(conferirParesDePortas([acao("A1", "B2"), acao("A1", "B2")], contexto), false);
  for (const texto of ["conecte porta A1 do equipamento Alpha com porta B2 do equipamento Beta e porta C3 do equipamento Gama",
    "conecte o computador e verifique a porta A1 do equipamento Alpha com porta B2 do equipamento Beta"]) {
    const invalido = montarContextoCadastro({ pedido: texto, catalogo, cadastros: { [tipo]: itens } });
    assert.equal(conferirParesDePortas([], invalido), false, texto);
  }
});

test("VOZ-ETAPA-RENOMEAR: exige menções distintas e completas antes do nome novo", () => {
  const tipo = "modelo.etapa_em_evento";
  const catalogo = [{ parametros: [{ tipo: "referencia", restricoes: { origem: "referencia", tipo } }] }];
  const candidato = { id: "ensaio", escopo: "culto", rotulo: "Ensaio — Culto especial",
    rotuloEtapa: "Ensaio", rotuloEvento: "Culto especial" };
  const candidatos = (pedido, item = candidato) => montarContextoCadastro({ pedido, catalogo,
    cadastros: { [tipo]: [item] } }).projecao.candidatos[tipo];
  assert.equal(candidatos("no evento Culto especial renomeie a etapa Ensaio para Louvor").length, 1);
  for (const frase of ["no evento Culto especial renomeie a etapa para Oferta",
    "no evento Culto especial renomeie a etapa para Ensaio",
    "renomeie a etapa Ensaio para Louvor", "no Culto especial renomeie Ensaio para Louvor",
    "no evento Culto especial jovem renomeie a etapa Ensaio para Louvor",
    "no evento Culto especial renomeie a etapa Ensaio geral para Louvor"]) {
    assert.deepEqual(candidatos(frase), [], frase);
  }
  assert.deepEqual(candidatos("no evento Ensaio renomeie a etapa Ensaio para Louvor", {
    ...candidato, rotulo: "Ensaio — Ensaio", rotuloEvento: "Ensaio",
  }), []);
});

test("VOZ-REFERENCIA: adapter oferece item criado só à consulta de equipamento compatível", () => {
  const CONSULTAVEL = "modelo.equipamento_consultavel";
  const operacao = { id: "equipamento_consultar", parametros: [{
    nome: "id", tipo: "referencia", obrigatorio: true, restricoes: { origem: "referencia", tipo: CONSULTAVEL },
  }] };
  const rodada = { projecao: { candidatos: {} },
    catalogo: [{ id: "equipamento_cadastrar", cria: EQUIPAMENTO }],
    plano: [{ posicao: 1, operacao_id: "equipamento_cadastrar" }] };
  assert.ok(Object.hasOwn(perguntasCadastro(operacao, rodada).id.criteria, "a1"));
  assert.deepEqual(traduzirCadastro(operacao, rodada, { id: { choice: "a1" } }),
    { estado: "argumentos", parametros: { id: { tipo: CONSULTAVEL, acao: 1 } } });

  const outra = { ...operacao, id: "equipamento_alterar" };
  assert.equal(Object.hasOwn(perguntasCadastro(outra, rodada).id.criteria, "a1"), false);
  assert.equal(traduzirCadastro(outra, rodada, { id: { choice: "a1" } }).estado, "duvida");
  const inversa = { ...operacao, id: "equipamento_alterar", parametros: [{ ...operacao.parametros[0],
    restricoes: { origem: "referencia", tipo: EQUIPAMENTO } }] };
  const rodadaInversa = { ...rodada, catalogo: [{ id: "equipamento_cadastrar", cria: CONSULTAVEL }] };
  assert.equal(Object.hasOwn(perguntasCadastro(inversa, rodadaInversa).id.criteria, "a1"), false);
  assert.equal(traduzirCadastro(inversa, rodadaInversa, { id: { choice: "a1" } }).estado, "duvida");
});

/** Registros fictícios: nenhuma operação real é exposta ao harness nesta etapa. */
function registro(id, parametros, { origens, referencias = {}, valores = {}, cria }) {
  return {
    id, descricao: `Operação fictícia ${id}.`, parametros,
    exposicao: {
      harness: {
        escopo: "cadastro", efeito: "cadastro", capacidade: id, confirmacao: "politica_local",
        revisao_exigida: false, origens, referencias, valores, ...(cria === undefined ? {} : { cria }),
      },
    },
  };
}

const REGISTROS = [
  registro("pessoa_cadastrar", [
    { nome: "id", tipo: "texto", obrigatorio: true }, { nome: "nome", tipo: "texto", obrigatorio: true },
  ], { origens: { id: "local", nome: "trecho" }, cria: PESSOA }),
  registro("equipamento_cadastrar", [
    { nome: "nome", tipo: "texto", obrigatorio: true }, { nome: "tipo", tipo: "texto", obrigatorio: true },
    { nome: "cor", tipo: "texto", obrigatorio: false },
  ], { origens: { nome: "trecho", tipo: "fechado", cor: "trecho" }, valores: { tipo: ["microfone", "fone"] }, cria: EQUIPAMENTO }),
  registro("vinculo_entrada_definir", [
    { nome: "pessoa", tipo: "texto", obrigatorio: true }, { nome: "equipamento", tipo: "texto", obrigatorio: true },
    { nome: "entrada", tipo: "inteiro", minimo: 1, maximo: 20, obrigatorio: false },
  ], {
    origens: { pessoa: "referencia", equipamento: "referencia", entrada: "fechado" },
    referencias: { pessoa: PESSOA, equipamento: EQUIPAMENTO },
  }),
];
const CATALOGO = projetarOperacoesHarness(REGISTROS);

const CADASTROS = {
  [PESSOA]: [{ id: "pessoa-interna-1", rotulo: "João Lima" }, { id: "pessoa-interna-2", rotulo: "Carla Dias" }],
  [EQUIPAMENTO]: [{ id: "equipamento-interno-9", rotulo: "Pedestal da Renata" }],
};

const contextoDe = (pedido, cadastros = CADASTROS) => {
  const contexto = montarContextoCadastro({
    pedido, catalogo: CATALOGO, cadastros, revisoes: { fonte: "revisao-fonte", acl: "revisao-acl" },
  });
  assert.equal(contexto.valido, true);
  return contexto;
};

/** Chave da opção cujo texto é o dado, como o provedor devolveria: a posição, nunca o texto. */
const posicaoDe = (pergunta, texto) => {
  const achada = Object.entries(pergunta.criteria).find(([, descricao]) => descricao === texto);
  assert.ok(achada, `opção ausente: ${texto}`);
  return achada[0];
};

/**
 * `roteiro` descreve cada rodada: texto é a operação escolhida; objeto associa o parâmetro ao texto da
 * opção, a `{ chave }` literal ou a `{ noul }`. Perguntas não citadas ficam `nao_informado` e Noul baixo.
 */
function responder(corpo, rodada) {
  const answers = Object.fromEntries(Object.entries(corpo.questions).map(([id, pergunta]) => {
    if (pergunta.type === "noul") {
      const nome = id.split(":")[0];
      const forcado = rodada[id]?.noul;
      return [id, { type: "noul", noul: forcado ?? (rodada[nome] === undefined ? 0.05 : 0.95) }];
    }
    if (typeof rodada === "string") return [id, { type: "choice", choice: rodada }];
    const dado = rodada[id];
    const choice = dado === undefined ? (id.includes(":pagina:") ? "fora_da_pagina" : "nao_informado")
      : dado.chave ?? posicaoDe(pergunta, dado);
    return [id, { type: "choice", choice }];
  }));
  return { model: "jev-fixture", answers };
}

/** Loop, porta, adapter e transporte reais sobre `fetch` falso, seguidos de preflight e escrita contada. */
async function executar(pedido, roteiro, { cadastros, limiaresNoul = { sim: 0.7, nao: 0.3 } } = {}) {
  const contexto = contextoDe(pedido, cadastros);
  const corpos = [];
  const transportar = criarTransporteJev({
    endpoint: "https://jev.invalid/v1/systemone", model: "jev-fixture", maxBytes: 65536,
    obterCredencial: () => "credencial-falsa",
    async fetchImpl(_url, { body }) {
      corpos.push(JSON.parse(body));
      const rodada = roteiro[corpos.length - 1];
      assert.ok(rodada !== undefined, "chamada além do roteiro");
      return new Response(JSON.stringify(responder(corpos.at(-1), rodada)));
    },
  });
  const porta = criarPortaInterpretacaoAcl({
    provedores: { jev: criarAdapterJevInterpretacao({ transportar, limiaresNoul: limiaresNoul ?? undefined }) },
    autorizarEnvio: () => true, revalidarContexto: () => true, registrarUso: () => {},
    limiteBytes: 65536, prazoMs: 5000,
  });
  const { dados, etapas } = criarEtapasInterpretacao(porta,
    { selecao: { id: "jev", revisao: "jev-fixture" }, consentimentoId: "consent-1", pedidoId: "pedido-1", contexto });
  const resultado = await planejarRetornoTexto(dados, etapas, 5);

  const escritas = [];
  const fachada = criarFachadaOperacoes(REGISTROS.map((item) => ({
    ...item, autorizar: () => true, executar: (parametros) => { escritas.push([item.id, parametros]); },
  })));
  let preflight;
  if (resultado.estado === "proposta") {
    preflight = verificar(pedido, traduzirReferenciasCadastro(resultado.acoes, contexto), contexto);
    for (const acao of preflight.valido ? preflight.plano.acoes : []) {
      await fachada.despachar("harness", { ator: "ator-ficticio", operacao: acao.operacao_id, parametros: acao.parametros }, {});
    }
  }
  return { resultado, preflight, escritas, corpos, contexto };
}

/** Preflight do plano já com referências locais, com um retrato dos cadastros citados. */
function verificar(pedido, acoes, { mapa }) {
  const comum = { versao: "harness.v1", pedido_id: "pedido-1", retrato_id: "r1", catalogo_versao: "c1" };
  return preflightLoteProposto({
    pedido: {
      ...comum, texto: pedido, origem: "texto", origem_voz: null, provedor: "jev", consentimento_id: "consent-1",
    },
    catalogo: { versao: "c1", completude: "completa_no_escopo", operacoes: CATALOGO },
    contexto: {
      versao: "harness.v1", retrato_id: "r1", gerado_em: "2026-12-23T00:00:00Z", completude: "completa_no_escopo",
      escopo: "cadastro", entidades: Object.values(mapa.referencias).map((ref) => ({ ref })), observacoes: [],
    },
    resultado: {
      versao: "harness.v1", pedido_id: "pedido-1", retrato_id: "r1", catalogo_versao: "c1",
      tipo: "proposta", acoes, esclarecimento: null, erro: null,
    },
  });
}

const PESSOA_ARGS = { nome: "Maria Souza" };
const EQUIPAMENTO_ARGS = { nome: "SM58", tipo: "microfone" };
const VINCULO_ARGS = { pessoa: { chave: "a1" }, equipamento: { chave: "a2" }, entrada: "5" };
const ROTEIRO = [
  "pessoa_cadastrar", PESSOA_ARGS, "equipamento_cadastrar", EQUIPAMENTO_ARGS,
  "vinculo_entrada_definir", VINCULO_ARGS, "fim",
];

test("a frase de exemplo vira três ações em ordem, com o vínculo apontando para as ações anteriores", async () => {
  const { resultado, preflight, escritas, corpos } = await executar(FRASE, ROTEIRO);

  assert.deepEqual(resultado, { estado: "proposta", acoes: [
    { posicao: 1, operacao_id: "pessoa_cadastrar", parametros: { nome: "Maria Souza" } },
    { posicao: 2, operacao_id: "equipamento_cadastrar", parametros: { nome: "SM58", tipo: "microfone" } },
    { posicao: 3, operacao_id: "vinculo_entrada_definir", parametros: {
      pessoa: { tipo: PESSOA, acao: 1 }, equipamento: { tipo: EQUIPAMENTO, acao: 2 }, entrada: 5,
    } },
  ] });
  assert.equal(preflight.valido, true);
  assert.deepEqual(validarSemanticaLote({ preflight, catalogo: { operacoes: CATALOGO } }), { estado: "valido_no_recorte" });
  assert.deepEqual(preflight.referencias[2].referencias.map(({ parametro, acao }) => [parametro, acao]),
    [["pessoa", 1], ["equipamento", 2]]);
  assert.deepEqual(escritas.map(([id]) => id), ["pessoa_cadastrar", "equipamento_cadastrar", "vinculo_entrada_definir"]);

  // O provedor só recebe perguntas fechadas; cada trecho leva um Noul.
  assert.ok(corpos.every(({ questions }) => Object.values(questions).every(({ type }) => ["choice", "noul"].includes(type))));
  assert.deepEqual(Object.keys(corpos[3].questions), ["nome", "nome:informado", "tipo", "cor", "cor:informado"]);
  assert.deepEqual(corpos[1].state, {
    pedido: FRASE, plano: [], operacao: "pessoa_cadastrar", posicao: 1,
  });
});

test("o corpo enviado não contém nome que a pessoa não citou nem ID interno", async () => {
  const pedido = "liga o João ao pedestal na entrada 5";
  const { resultado, escritas, corpos } = await executar(pedido, [
    "vinculo_entrada_definir", { pessoa: "João", equipamento: "pedestal", entrada: "5" }, "fim",
  ]);
  assert.equal(resultado.estado, "proposta");
  assert.deepEqual(escritas[0][1], {
    pessoa: { tipo: PESSOA, id: "pessoa-interna-1", escopo: null },
    equipamento: { tipo: EQUIPAMENTO, id: "equipamento-interno-9", escopo: null }, entrada: 5,
  });
  const enviado = JSON.stringify(corpos);
  for (const oculto of ["Lima", "Carla", "Dias", "Renata", "interna-", "interno-", "revisao-"]) {
    assert.equal(enviado.includes(oculto), false, oculto);
  }
});

test("homônimo escolhido vira duvida, sem plano nem escrita", async () => {
  const cadastros = { [PESSOA]: [{ id: "p1", rotulo: "João Lima" }, { id: "p2", rotulo: "João Reis" }],
    [EQUIPAMENTO]: CADASTROS[EQUIPAMENTO] };
  const { resultado, escritas, corpos } = await executar("liga o João ao pedestal",
    ["vinculo_entrada_definir", { pessoa: { chave: "r1" }, equipamento: "pedestal" }], { cadastros });
  assert.deepEqual(resultado, { estado: "duvida", motivo: "alvo_indefinido" });
  assert.deepEqual(escritas, []);
  assert.equal(corpos.length, 2);
});

test("nome mais completo desfaz a ambiguidade somente a favor do candidato que casa mais palavras", () => {
  const contexto = contextoDe("liga o João Reis ao pedestal",
    { [PESSOA]: [{ id: "p1", rotulo: "João Lima" }, { id: "p2", rotulo: "João Reis" }] });
  assert.deepEqual([...contexto.opcoes.values()].map(({ ambiguo }) => ambiguo), [true, false]);
  assert.deepEqual(contexto.projecao.candidatos[PESSOA].map(({ rotulo }) => rotulo), ["João", "João Reis"]);
});

test("resposta fora dos candidatos ou posição inválida recusa o plano inteiro sem escrita", async () => {
  const casos = [
    { nome: { chave: "Maria Lima" } },
    { nome: { chave: "t255" } },
    { nome: { chave: "a1" } },
  ];
  for (const argumentos of casos) {
    const { resultado, escritas } = await executar(FRASE,
      ["pessoa_cadastrar", PESSOA_ARGS, "equipamento_cadastrar", argumentos]);
    assert.deepEqual(resultado, { estado: "falha" }, JSON.stringify(argumentos));
    assert.deepEqual(escritas, []);
  }
  // Na terceira posição só existem as ações 1 e 2 compatíveis: a própria, a futura e a trocada não são opções.
  for (const pessoa of ["a2", "a3", "a4"]) {
    const { resultado, escritas } = await executar(FRASE,
      [...ROTEIRO.slice(0, 5), { ...VINCULO_ARGS, pessoa: { chave: pessoa } }]);
    assert.deepEqual(resultado, { estado: "falha" }, pessoa);
    assert.deepEqual(escritas, []);
  }
});

test("Noul em desacordo, incerto ou sem limiar e obrigatório não informado viram duvida", async () => {
  const casos = [
    [{ nome: "Maria Souza", "nome:informado": { noul: 0.1 } }],
    [{ nome: "Maria Souza", "nome:informado": { noul: 0.5 } }],
    [{ "nome:informado": { noul: 0.9 } }],
    [{}],
  ];
  for (const [argumentos] of casos) {
    const { resultado, escritas } = await executar(FRASE, ["pessoa_cadastrar", argumentos]);
    assert.deepEqual(resultado, { estado: "duvida", motivo: "valor_indefinido" }, JSON.stringify(argumentos));
    assert.deepEqual(escritas, []);
  }
});

test("sem limiares configurados o trecho não é aceito", async () => {
  const { resultado, escritas } = await executar(FRASE, ["pessoa_cadastrar", PESSOA_ARGS], { limiaresNoul: null });
  assert.deepEqual(resultado, { estado: "duvida", motivo: "valor_indefinido" });
  assert.deepEqual(escritas, []);
});

test("preflight recusa trecho inventado e referência para frente, própria, incompatível ou a ação recusada", () => {
  const contexto = contextoDe(FRASE);
  const acao = (posicao, operacao_id, parametros) => ({ posicao, operacao_id, parametros, trecho: FRASE });
  const pessoa = (nome = "Maria Souza") => acao(1, "pessoa_cadastrar", { nome });
  const equipamento = acao(2, "equipamento_cadastrar", EQUIPAMENTO_ARGS);
  const vinculo = (ref) => acao(3, "vinculo_entrada_definir", { pessoa: ref, equipamento: { tipo: EQUIPAMENTO, acao: 2 } });
  const recusa = (acoes) => {
    const { valido, erro, posicao, parametro } = verificar(FRASE, acoes, contexto);
    assert.equal(valido, false);
    return [erro, posicao, parametro];
  };

  assert.deepEqual(recusa([pessoa("Maria Lima")]), ["trecho_fora_do_pedido", 1, "nome"]);
  assert.deepEqual(recusa([pessoa("maria souza")]), ["trecho_fora_do_pedido", 1, "nome"]);
  for (const [ref, erro] of [
    [{ tipo: PESSOA, acao: 4 }, "referencia_a_acao_posterior"],
    [{ tipo: PESSOA, acao: 3 }, "referencia_a_propria_acao"],
    [{ tipo: PESSOA, acao: 2 }, "referencia_a_acao_incompativel"],
    [{ tipo: PESSOA, acao: 0 }, "referencia_invalida"],
    [{ tipo: EQUIPAMENTO, acao: 2 }, "tipo_referencia_divergente"],
  ]) {
    assert.deepEqual(recusa([pessoa(), equipamento, vinculo(ref)]), [erro, 3, "pessoa"], JSON.stringify(ref));
  }
  // A ação citada é recusada: o lote inteiro cai nela, antes de a referência valer.
  assert.deepEqual(recusa([pessoa("Maria Lima"), equipamento, vinculo({ tipo: PESSOA, acao: 1 })]),
    ["trecho_fora_do_pedido", 1, "nome"]);
});

test("laço recusa referência para frente ou incompatível entregue por outro adapter", async () => {
  const contexto = contextoDe(FRASE);
  for (const pessoa of [{ tipo: PESSOA, acao: 1 }, { tipo: PESSOA, acao: 2 }, "r9"]) {
    const escolhas = [{ estado: "operacao", id: "vinculo_entrada_definir" }];
    const resultado = await planejarRetornoTexto(
      { catalogo: { operacoes: CATALOGO }, opcoes: contexto.opcoes, trechos: contexto.projecao.trechos },
      { escolher: async () => escolhas[0], resolver: async () => ({ estado: "argumentos", parametros: { pessoa, equipamento: pessoa } }) },
      3,
    );
    assert.deepEqual(resultado, { estado: "interpretacao_invalida" }, JSON.stringify(pessoa));
  }
});

test("trechos em mais de uma página aceitam uma escolha e recusam conflito sem escrita", async () => {
  const pedido = [...Array.from({ length: 65 }, (_, indice) => `palavra${indice}`), "cadastre", "Maria", "Souza"].join(" ");
  const contexto = contextoDe(pedido);
  const trechos = contexto.projecao.trechos;
  assert.ok(trechos.length > 254);
  const idPagina = (valor) => `nome:pagina:${Math.floor(trechos.indexOf(valor) / 253) + 1}`;
  assert.notEqual(idPagina("palavra0"), idPagina("Maria Souza"));
  const argumentos = { nome: "Maria Souza", [idPagina("Maria Souza")]: "Maria Souza" };
  const aceito = await executar(pedido, ["pessoa_cadastrar", argumentos, "fim"]);
  assert.equal(aceito.preflight.valido, true);
  assert.deepEqual(aceito.escritas, [["pessoa_cadastrar", { nome: "Maria Souza" }]]);
  const perguntas = aceito.corpos[1].questions;
  assert.ok(Object.entries(perguntas).filter(([id]) => id.startsWith("nome:pagina:"))
    .every(([, pergunta]) => Object.keys(pergunta.criteria).length <= 255));
  const conflito = await executar(pedido, ["pessoa_cadastrar", {
    ...argumentos, [idPagina("palavra0")]: "palavra0",
  }]);
  assert.deepEqual(conflito.resultado, { estado: "duvida", motivo: "valor_indefinido" });
  assert.deepEqual(conflito.escritas, []);
  const ambigua = await executar(pedido, ["pessoa_cadastrar", {
    ...argumentos, [idPagina("palavra0")]: { chave: "indefinido" },
  }]);
  assert.deepEqual(ambigua.resultado, { estado: "duvida", motivo: "valor_indefinido" });
  assert.deepEqual(ambigua.escritas, []);
  const semEscolha = await executar(pedido, ["pessoa_cadastrar", { nome: "Maria Souza" }]);
  assert.deepEqual(semEscolha.resultado, { estado: "duvida", motivo: "valor_indefinido" });
  assert.deepEqual(semEscolha.escritas, []);
  const contradicao = await executar(pedido, ["pessoa_cadastrar", {
    ...argumentos, "nome:informado": { noul: 0.05 },
  }]);
  assert.deepEqual(contradicao.resultado, { estado: "duvida", motivo: "valor_indefinido" });
  assert.deepEqual(contradicao.escritas, []);
});

test("transporte recusa resposta Noul fora da faixa ou do tipo, e o contexto recusa excesso de bytes", async () => {
  for (const noul of [1.5, "0.9"]) {
    const { resultado, escritas } = await executar(FRASE,
      ["pessoa_cadastrar", { ...PESSOA_ARGS, "nome:informado": { noul } }]);
    assert.deepEqual(resultado, { estado: "falha" }, String(noul));
    assert.deepEqual(escritas, []);
  }
  const longo = Array.from({ length: 2000 }, (_, indice) => `palavra${indice}`).join(" ");
  assert.deepEqual(montarContextoCadastro({ pedido: longo, catalogo: CATALOGO }), { valido: false, erro: "limite" });
  assert.deepEqual(montarContextoCadastro({ pedido: FRASE, catalogo: CATALOGO, cadastros: { [PESSOA]: [{ id: "p1" }] } }),
    { valido: false, erro: "entrada_invalida" });
});
