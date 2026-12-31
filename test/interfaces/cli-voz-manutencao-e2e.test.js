import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { CONFIG, consultar, LIMITES, preparar, responder } from "../fixtures/voz-cadastro-cli.js";
import { criarCatalogoGestaoCadastros } from "../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js";
import { executarAcaoCadastro } from "../../src/aplicacao/casos-de-uso/voz/executar-acao-cadastro.js";
import { prepararDivulgacaoConsulta } from "../../src/aplicacao/casos-de-uso/voz/executar-cadastro-voz.js";
import { criarLacoCadastroVoz, criarPermissaoCadastroVoz, limitesDeVozDoAmbiente } from "../../src/composicao/voz-cadastro.js";

/** A confirmação injetada não concede acesso: a porta consulta a ACL real da pessoa do teste. */
function acaoConfirmada(c, operacao, parametros, pessoa = "operador") {
  const registros = criarCatalogoGestaoCadastros();
  const registro = registros.find(({ id }) => id === operacao);
  const permitir = criarPermissaoCadastroVoz({ banco: c.banco, pessoa, conferirOrigem: () => true });
  const portas = {
    vigente: async () => true,
    permitido: async () => permitir(registro),
    motivoDaNegacao: permitir.motivoDaRecusa,
    confirmar: async () => true,
    mesaAtiva: (id) => c.banco.equipamentos.estaAtivo(id),
    conexaoMesa: (id) => c.banco.conexaoMesa.consultar(id),
    async despachar(id, valores) {
      let publicado;
      const contexto = {
        cadastros: c.banco, permitirCadastro: () => permitir(registro),
        podeAtribuirAdministrador: permitir.podeAtribuirAdministrador,
        publicar: (resultado) => { publicado = resultado; },
      };
      if (!registro.autorizar({ operacao: id, parametros: valores }, contexto)) return { motivo: "negado" };
      const codigo = await registro.executar(valores, contexto);
      return { sucesso: codigo === 0, ...publicado };
    },
  };
  return executarAcaoCadastro({
    acao: { posicao: 1, operacao_id: operacao, parametros }, criados: new Map(),
  }, portas);
}

const referencia = (tipo, id) => ({ tipo: `modelo.${tipo}`, id });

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

test("VOZ-CADASTROS: cria equipe e usa seu ID no mesmo pedido, depois atualiza equipe e evento", async (t) => {
  const c = await preparado(t);
  const criar = ["equipe_criar", { nome: "Coral Aurora" },
    "equipe_adicionar_integrante", { id: { chave: "a1" }, pessoa: "Maria Souza" }];
  assert.deepEqual(await c.feito(criar, "cria a equipe Coral Aurora e põe Maria Souza nela"), [
    ["equipe_criar", { id: "coral-aurora" }],
    ["equipe_adicionar_integrante", { id: "coral-aurora", pessoa: "maria-souza" }],
  ]);
  const equipe = () => c.banco.equipes.consultarEquipe("coral-aurora");
  assert.deepEqual(equipe(), {
    id: "coral-aurora", nome: "Coral Aurora", codigo: "coral-aurora", integrantes: [{ pessoa: "maria-souza", papeis: [] }],
  });
  const alterar = ["equipe_atualizar", { id: "Coral Aurora", nome: "Vozes", codigo: "VZ" },
    "evento_atualizar", { id: "Evento ev-voz", nome: "Ensaio" }];
  assert.deepEqual(await c.feito(alterar,
    "renomeia a equipe Coral Aurora para Vozes com código VZ e muda o nome do Evento ev-voz para Ensaio"), [
    ["equipe_atualizar", {}], ["evento_atualizar", {}],
  ]);
  assert.deepEqual(equipe(), {
    id: "coral-aurora", nome: "Vozes", codigo: "VZ", integrantes: [{ pessoa: "maria-souza", papeis: [] }],
  });
  assert.equal(c.banco.eventos.consultarEvento("ev-voz").nome, "Ensaio");
});

test("VOZ-CADASTROS: equipe e evento recusam sem autorização, sem verbo ou com nome duplicado", async (t) => {
  const c = await preparado(t);
  c.banco.equipes.criarEquipe({ id: "coral", nome: "Coral", codigo: "co" });
  c.banco.eventos.criarEvento({ id: "ensaio", nome: "Ensaio" });
  descartarTrocasPreparo(c.banco);
  const antes = await readFile(c.documento, "utf8");
  const negado = await c.falar([], { pessoa: "musico", frase: "cria a equipe Vozes" });
  assert.deepEqual([negado.resultado.estado, negado.resultado.motivo, negado.corpos.length],
    ["recusado", "nada_concedido", 0]);
  assert.equal(await readFile(c.documento, "utf8"), antes);
  await c.recusas([
    [["equipe_criar", { nome: "Coral" }], { frase: "cria a equipe Coral" }, ["recusado", "nome_duplicado"]],
    [["equipe_atualizar", { id: "Coral", nome: "Vozes" }], { frase: "a equipe Coral é Vozes" },
      ["duvida", "pedido_sem_verbo_explicito"]],
    [["equipe_atualizar", { id: "Coral" }], { frase: "altera a equipe Coral" }, ["recusado", "alteracao_invalida"]],
    [["evento_atualizar", { id: "Evento ev-voz", nome: "Ensaio" }],
      { frase: "renomeia o Evento ev-voz para Ensaio" }, ["recusado", "nome_duplicado"]],
    [["evento_atualizar", { id: "Evento ev-voz", nome: "Culto" }],
      { frase: "o Evento ev-voz é Culto" }, ["duvida", "pedido_sem_verbo_explicito"]],
  ]);
});

test("VOZ-PAPEIS: bloqueia criação com ACL pendente e altera papel existente", async (t) => {
  const c = await preparado(t);
  const criar = ["papel_cadastrar", { nome: "Voz Guia", codigo: "VG" },
    "pessoa_associar_papel", { id: "Maria Souza", papel: { chave: "a1" } }];
  const { resultado } = await c.falar([...criar, "fim"],
    { frase: "cadastra o papel Voz Guia com código VG e associa à Maria Souza" });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "politica_acl_pendente"]);
  assert.deepEqual(resultado.acoes.map(({ posicao, resultado: desfecho, motivo }) => [posicao, desfecho, motivo]),
    [[1, "recusado", "politica_acl_pendente"]]);
  assert.deepEqual(resultado.pendentes, [
    { posicao: 2, operacao: "pessoa_associar_papel", motivo: "dependencia_nao_concluida" },
  ]);
  assert.equal(c.banco.pessoas.consultarPapel("voz-guia"), undefined);
  assert.deepEqual(c.banco.pessoas.consultarPessoa("maria-souza").papeis, []);
  assert.deepEqual(await c.feito(["papel_atualizar", { id: "Tocador", nome: "Solista", codigo: "SL" }],
    "altera o papel Tocador para Solista com código SL"), [["papel_atualizar", { id: "tocador" }]]);
  assert.deepEqual(c.banco.pessoas.consultarPapel("tocador"), { id: "tocador", codigo: "SL", nome: "Solista" });
});

test("VOZ-PAPEIS: recusa ausência de ACL, verbo, duplicidade e mudança de perfil administrador", async (t) => {
  const c = await preparado(t);
  const antes = await readFile(c.documento, "utf8");
  const negado = await c.falar([], { pessoa: "musico", frase: "cadastra o papel Cantor" });
  assert.deepEqual([negado.resultado.estado, negado.resultado.motivo, negado.corpos.length],
    ["recusado", "nada_concedido", 0]);
  assert.equal(await readFile(c.documento, "utf8"), antes);
  await c.recusas([
    [["papel_cadastrar", { nome: "Tocador" }], { frase: "cadastra o papel Tocador" }, ["recusado", "politica_acl_pendente"]],
    [["papel_cadastrar", { nome: "Cantor" }], { frase: "o papel Cantor" }, ["duvida", "pedido_sem_verbo_explicito"]],
    [["papel_atualizar", { id: "Tocador", nome: "Cantor" }], { frase: "o papel Tocador é Cantor" },
      ["duvida", "pedido_sem_verbo_explicito"]],
    [["papel_atualizar", { id: "Tocador" }], { frase: "altera o papel Tocador" }, ["recusado", "alteracao_invalida"]],
    [["papel_cadastrar", { nome: "Gerente", codigo: "administrador" }],
      { frase: "cadastra o papel Gerente com código administrador" }, ["recusado", "politica_acl_pendente"]],
    [["papel_atualizar", { id: "Administrador", nome: "Coordenação" }],
      { frase: "altera o papel Administrador para Coordenação" }, ["recusado", "confirmacao_ausente"]],
  ]);
});

test("VOZ-PAPEIS: não exclui papel com política de ACL pendente", async (t) => {
  const c = await preparado(t);
  const antes = await readFile(c.documento, "utf8");
  const { codigo, resultado } = await c.falar(["papel_excluir", { id: "Tocador" }, "fim"],
    { frase: "exclui o papel Tocador" });
  assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, "recusado", "politica_acl_pendente"]);
  assert.equal(await readFile(c.documento, "utf8"), antes);
  assert.equal(c.banco.pessoas.consultarPapel("tocador").nome, "Tocador");
});

test("VOZ-PAPEIS: confirmação não libera exclusão com política de ACL pendente", async (t) => {
  const c = await preparado(t);
  c.banco.pessoas.cadastrarPapel({ id: "coral", nome: "Coral", codigo: "coral" });
  const registro = criarCatalogoGestaoCadastros().find(({ id }) => id === "papel_excluir");
  const desafios = [];
  const despachos = [];
  const portas = {
    vigente: async () => true,
    permitido: async () => true,
    confirmar: async (desafio) => { desafios.push(desafio); return true; },
    async despachar(operacao, parametros) {
      despachos.push({ operacao, parametros });
      let publicado;
      const contexto = {
        cadastros: c.banco, permitirCadastro: () => true,
        podeAtribuirAdministrador: () => false, publicar: (resultado) => { publicado = resultado; },
      };
      assert.equal(registro.autorizar({ operacao, parametros }, contexto), true);
      const codigo = await registro.executar(parametros, contexto);
      return { sucesso: codigo === 0, ...publicado };
    },
  };
  const executar = (id, posicao) => executarAcaoCadastro({
    acao: { posicao, operacao_id: "papel_excluir", parametros: { id: { tipo: "modelo.papel", id } } },
    criados: new Map(),
  }, portas);
  assert.deepEqual(await executar("coral", 1), { estado: "recusado", motivo: "politica_acl_pendente" });
  assert.ok(c.banco.pessoas.consultarPapel("coral"));
  assert.deepEqual(await executar("administrador", 2), { estado: "recusado", motivo: "politica_acl_pendente" });
  assert.ok(c.banco.pessoas.consultarPapel("administrador"));
  assert.deepEqual([desafios, despachos], [[], []]);
});

test("VOZ-PAPEIS: confirmação não concede permissão para criar ou alterar o perfil administrador", async (t) => {
  const c = await preparado(t);
  const catalogo = criarCatalogoGestaoCadastros();
  const antes = await readFile(c.documento, "utf8");
  const desafios = [];
  const portas = {
    vigente: async () => true,
    permitido: async () => true,
    existentes: () => c.banco.pessoas.listarPapeis(),
    confirmar: async (desafio) => { desafios.push(desafio); return true; },
    async despachar(operacao, parametros) {
      let publicado;
      const registro = catalogo.find(({ id }) => id === operacao);
      const contexto = {
        cadastros: c.banco, permitirCadastro: () => true,
        podeAtribuirAdministrador: () => false, publicar: (resultado) => { publicado = resultado; },
      };
      assert.equal(registro.autorizar({ operacao, parametros }, contexto), true);
      const codigo = await registro.executar(parametros, contexto);
      return { sucesso: codigo === 0, ...publicado };
    },
  };
  const acoes = [
    { posicao: 1, operacao_id: "papel_cadastrar", parametros: { nome: "Gerente", codigo: "administrador" } },
    { posicao: 2, operacao_id: "papel_atualizar",
      parametros: { id: { tipo: "modelo.papel", id: "administrador" }, nome: "Coordenação" } },
  ];
  for (const acao of acoes) {
    const resultado = await executarAcaoCadastro({ acao, criados: new Map() }, portas);
    const esperado = acao.operacao_id === "papel_cadastrar"
      ? ["recusado", "politica_acl_pendente", undefined] : ["recusado", "acesso_negado", "atribuir_perfil_administrador"];
    assert.deepEqual([resultado.estado, resultado.motivo, resultado.permissao], esperado);
  }
  assert.deepEqual(desafios.map(({ operacao, parametros }) => [operacao, parametros.id]),
    [["papel_atualizar", "administrador"]]);
  assert.equal(await readFile(c.documento, "utf8"), antes);
});

test("VOZ-EXCLUSAO: equipe e evento exigem concessão, verbo e confirmação", async (t) => {
  const c = await preparado(t);
  c.banco.equipes.criarEquipe({ id: "coral", nome: "Coral", codigo: "coral" });
  c.banco.eventos.criarEvento({ id: "ensaio", nome: "Ensaio" });
  descartarTrocasPreparo(c.banco);
  await c.recusas([
    c.semAcesso("exclui a equipe Coral"),
    c.semAcesso("exclui o evento Ensaio"),
    [["equipe_excluir", { id: "Coral" }], { frase: "a equipe Coral" }, ["duvida", "pedido_sem_verbo_explicito"]],
    [["evento_excluir", { id: "Ensaio" }], { frase: "o evento Ensaio" }, ["duvida", "pedido_sem_verbo_explicito"]],
    [["equipe_excluir", { id: "Coral" }], { frase: "exclui a equipe Coral" }, ["recusado", "confirmacao_ausente"]],
    [["evento_excluir", { id: "Ensaio" }], { frase: "exclui o evento Ensaio" }, ["recusado", "politica_acl_pendente"]],
  ]);
  assert.ok(c.banco.equipes.consultarEquipe("coral"));
  assert.ok(c.banco.eventos.consultarEvento("ensaio"));
});

test("VOZ-EXCLUSAO: confirmação afeta só o alvo e não retira perfil administrador sem permissão própria", async (t) => {
  const c = await preparado(t);
  c.banco.equipes.criarEquipe({ id: "coral", nome: "Coral", codigo: "coral" });
  c.banco.equipes.criarEquipe({ id: "apoio", nome: "Apoio", codigo: "apoio", integrantes: [
    { pessoa: "operador", papeis: ["administrador"] },
  ] });
  c.banco.eventos.criarEvento({ id: "ensaio", nome: "Ensaio" });
  c.banco.eventos.criarEvento({ id: "culto", nome: "Culto", participantes: [
    { id: "p-adm", evento: "culto", pessoa: "operador", papeis: ["administrador"] },
  ] });
  const registros = criarCatalogoGestaoCadastros();
  const desafios = [];
  const despachos = [];
  const portas = {
    vigente: async () => true,
    permitido: async () => true,
    confirmar: async (desafio) => { desafios.push(desafio); return true; },
    async despachar(operacao, parametros) {
      despachos.push({ operacao, parametros });
      const registro = registros.find(({ id }) => id === operacao);
      let publicado;
      const contexto = {
        cadastros: c.banco, permitirCadastro: () => true,
        podeAtribuirAdministrador: () => false, publicar: (resultado) => { publicado = resultado; },
      };
      assert.equal(registro.autorizar({ operacao, parametros }, contexto), true);
      const codigo = await registro.executar(parametros, contexto);
      return { sucesso: codigo === 0, ...publicado };
    },
  };
  const executar = (operacao, tipo, id, posicao) => executarAcaoCadastro({
    acao: { posicao, operacao_id: operacao, parametros: { id: { tipo, id } } }, criados: new Map(),
  }, portas);
  assert.equal((await executar("equipe_excluir", "modelo.equipe", "coral", 1)).estado, "concluido");
  assert.deepEqual(await executar("evento_excluir", "modelo.evento", "ensaio", 2),
    { estado: "recusado", motivo: "politica_acl_pendente" });
  assert.equal(c.banco.equipes.consultarEquipe("coral"), undefined);
  assert.ok(c.banco.eventos.consultarEvento("ensaio"));
  for (const [operacao, tipo, id, posicao] of [
    ["equipe_excluir", "modelo.equipe", "apoio", 3],
  ]) {
    const resultado = await executar(operacao, tipo, id, posicao);
    assert.deepEqual([resultado.estado, resultado.motivo, resultado.permissao],
      ["recusado", "acesso_negado", "atribuir_perfil_administrador"]);
  }
  assert.deepEqual(await executar("evento_excluir", "modelo.evento", "culto", 4),
    { estado: "recusado", motivo: "politica_acl_pendente" });
  assert.ok(c.banco.equipes.consultarEquipe("apoio"));
  assert.ok(c.banco.eventos.consultarEvento("culto"));
  assert.deepEqual(desafios.map(({ posicao, operacao, parametros }) => [posicao, operacao, parametros.id]), [
    [1, "equipe_excluir", "coral"], [3, "equipe_excluir", "apoio"],
  ]);
  assert.deepEqual(despachos.map(({ operacao, parametros }) => [operacao, parametros.id]), [
    ["equipe_excluir", "coral"], ["equipe_excluir", "apoio"],
  ]);
});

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
  const tentativa = await c.falar([...associar, "fim"], { frase });
  assert.deepEqual([tentativa.resultado.estado, tentativa.resultado.motivo], ["recusado", "confirmacao_ausente"]);
  assert.deepEqual(await ler(), antes);
  assert.equal((await acaoConfirmada(c, "pessoa_associar_papel", {
    id: referencia("pessoa", "maria-souza"), papel: referencia("papel", "tocador"),
  })).estado, "concluido");
  assert.deepEqual(await c.feito(associar.slice(2, 4), "associa Microfone azul à Maria Souza"),
    [["pessoa_associar_equipamento", { id: "maria-souza", equipamento: "mic-azul" }]]);
  assert.equal((await acaoConfirmada(c, "equipe_adicionar_integrante", {
    id: referencia("equipe", "coral"), pessoa: referencia("pessoa", "maria-souza"), papel: referencia("papel", "tocador"),
  })).estado, "concluido");
  assert.deepEqual(await ler(), [
    { ...antes[0], papeis: ["tocador"], equipamentos: ["mic-azul"] },
    { ...antes[1], integrantes: [{ pessoa: "maria-souza", papeis: ["tocador"] }] },
  ]);
  associar[3].equipamento = "Microfone azul";
  const gravado = await readFile(c.documento, "utf8");
  for (const [indice, motivo] of [[0, "papel_duplicado"], [2, "equipamento_duplicado"], [4, "integrante_duplicado"]]) {
    const resultado = indice === 2 ? (await c.falar([...associar.slice(indice, indice + 2), "fim"],
      { frase: "associa Microfone azul à Maria Souza" })).resultado
      : await acaoConfirmada(c, indice === 0 ? "pessoa_associar_papel" : "equipe_adicionar_integrante", indice === 0
        ? { id: referencia("pessoa", "maria-souza"), papel: referencia("papel", "tocador") }
        : { id: referencia("equipe", "coral"), pessoa: referencia("pessoa", "maria-souza"), papel: referencia("papel", "tocador") });
    assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", motivo]);
    assert.equal(await readFile(c.documento, "utf8"), gravado);
  }
  const removida = await c.falar([
    "pessoa_remover_papel", { ...pessoa, papel: "Tocador" },
    "pessoa_remover_equipamento", { ...pessoa, equipamento: "Microfone azul" },
    "equipe_remover_integrante", equipe, "fim",
  ], { frase: "tira o papel Tocador e o Microfone azul da Maria Souza e tira Maria Souza do Coral" });
  assert.deepEqual([removida.resultado.estado, removida.resultado.motivo], ["recusado", "confirmacao_ausente"]);
  assert.deepEqual(await ler(), [
    { ...antes[0], papeis: ["tocador"], equipamentos: ["mic-azul"] },
    { ...antes[1], integrantes: [{ pessoa: "maria-souza", papeis: ["tocador"] }] },
  ]);
  assert.equal((await acaoConfirmada(c, "pessoa_remover_papel", {
    id: referencia("pessoa", "maria-souza"), papel: referencia("papel", "tocador"),
  })).estado, "concluido");
  assert.deepEqual(await c.feito(["pessoa_remover_equipamento", { ...pessoa, equipamento: "Microfone azul" }],
    "tira o Microfone azul da Maria Souza"), [["pessoa_remover_equipamento", { id: "maria-souza", equipamento: "mic-azul" }]]);
  assert.equal((await acaoConfirmada(c, "equipe_remover_integrante", {
    id: referencia("equipe", "coral"), pessoa: referencia("pessoa", "maria-souza"),
  })).estado, "concluido");
  assert.deepEqual(await ler(), antes);
});

test("ACL-VOZ: com a permissão própria concedida, a voz dá o perfil de administrador", async (t) => {
  const c = await preparado(t);
  c.banco.acesso.conceder({ papel: "administrador", permissao: "atribuir_perfil_administrador",
    contexto: "ev-voz", escopo: { cadastro: "pessoa" } });
  const { resultado } = await c.falar(["pessoa_associar_papel", { id: "Maria Souza", papel: "Administrador" }, "fim"],
    { frase: "associa Administrador à Maria Souza" });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "confirmacao_ausente"]);
  assert.equal((await acaoConfirmada(c, "pessoa_associar_papel", {
    id: referencia("pessoa", "maria-souza"), papel: referencia("papel", "administrador"),
  })).estado, "concluido");
  assert.deepEqual(c.banco.pessoas.consultarPessoa("maria-souza").papeis.includes("administrador"), true);
});

test("VOZ-CADASTROS C7: vínculos protegem administrador e respeitam a concessão por operação", async (t) => {
  const c = await preparado(t);
  c.banco.equipes.criarEquipe({ id: "coral", codigo: "cor", nome: "Coral",
    integrantes: [{ pessoa: "operador", papeis: ["administrador"] }] });
  c.banco.acesso.conceder({
    papel: "tocador", permissao: "gestao_pessoa_associar_papel", contexto: "ev-voz", escopo: { cadastro: "pessoa" },
  });
  for (const permissao of ["ler_pessoa_nome", "ler_pessoa_ativa", "ler_papel_nome"]) {
    c.banco.acesso.conceder({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  }
  const antes = await readFile(c.documento, "utf8");
  const papel = { id: "Maria Souza", papel: "Administrador" };
  const locais = { "Coral": "coral", "Operador": "operador", "Maria Souza": "maria-souza", "Administrador": "administrador" };
  for (const [operacao, parametros, frase] of [
    ["equipe_remover_integrante", { id: "Coral", pessoa: "Operador" }, "tira o Operador do Coral"],
    ["pessoa_associar_papel", papel, "associa Administrador à Maria Souza"],
    ["pessoa_remover_papel", papel, "tira Administrador da Maria Souza"],
    ["equipe_adicionar_integrante", { id: "Coral", pessoa: "Maria Souza", papel: "Administrador" },
      "põe Maria Souza no Coral como Administrador"],
  ]) {
    const { resultado } = await c.falar([operacao, parametros, "fim"], { frase });
    assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "confirmacao_ausente"]);
    const resolvidos = Object.fromEntries(Object.entries(parametros).map(([nome, valor]) => [nome,
      referencia(nome === "papel" ? "papel" : nome === "pessoa" || operacao.startsWith("pessoa_") ? "pessoa" : "equipe",
        locais[valor])]));
    const confirmada = await acaoConfirmada(c, operacao, resolvidos);
    assert.deepEqual([confirmada.estado, confirmada.motivo, confirmada.permissao],
      ["recusado", "acesso_negado", "atribuir_perfil_administrador"]);
    assert.equal(await readFile(c.documento, "utf8"), antes);
  }
  const { resultado, corpos } = await c.falar(["pessoa_associar_papel", { id: "Maria Souza", papel: "Tocador" }, "fim"],
    { pessoa: "musico", frase: "associa Tocador à Maria Souza" });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "confirmacao_ausente"]);
  assert.deepEqual(Object.values(corpos[0].questions).flatMap(({ criteria }) => Object.keys(criteria)).sort(),
    ["duvida", "fim", "pessoa_associar_papel"]);
  assert.equal((await acaoConfirmada(c, "pessoa_associar_papel", {
    id: referencia("pessoa", "maria-souza"), papel: referencia("papel", "tocador"),
  }, "musico")).estado, "concluido");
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
    [inativar("Operador"), { frase: "inativa o Operador" }, ["recusado", "confirmacao_ausente"]],
    [inativar("Maria Souza"), { frase: "inativa a Maria Souza" }, ["recusado", "confirmacao_ausente"]],
  ]);
  assert.deepEqual(await acaoConfirmada(c, "pessoa_inativar", { id: referencia("pessoa", "operador") }),
    { estado: "recusado", motivo: "ultimo_administrador" });
  assert.equal((await acaoConfirmada(c, "pessoa_inativar", { id: referencia("pessoa", "maria-souza") })).estado, "concluido");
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
    [inativar("preto"), { frase: "desativa o preto" }, ["recusado", "confirmacao_ausente"]],
  ]);
  assert.equal((await acaoConfirmada(c, "equipamento_inativar", { id: referencia("equipamento", "mic-preto") })).estado, "concluido");
  const { equipamentos } = await consultar(c.documento, ["equipamento", "listar"]);
  assert.deepEqual(equipamentos.filter(({ id }) => id.startsWith("mic-")).map(({ id }) => id), ["mic-azul"]);
});

test("VOZ-REATIVAR: só candidatos inativos são oferecidos e a ação exige confirmação", async (t) => {
  const c = await preparado(t);
  c.banco.pessoas.inativarPessoa("maria-souza");
  c.banco.equipamentos.inativarEquipamento("mic-preto");
  descartarTrocasPreparo(c.banco);
  await c.recusas([
    c.semAcesso("reativa a Maria Souza"),
    [["pessoa_reativar", { id: "Maria Souza" }], { frase: "reativa a Maria Souza" }, ["recusado", "confirmacao_ausente"]],
    [["equipamento_reativar", { id: "Microfone preto" }], { frase: "reativa o Microfone preto" },
      ["recusado", "confirmacao_ausente"]],
    [["pessoa_reativar", { id: { chave: "indefinido" } }], { frase: "reativa a Maria Lima" }, ["duvida", "alvo_indefinido"]],
  ]);
  assert.equal(c.banco.pessoas.estaAtiva("maria-souza"), false);
  assert.equal(c.banco.equipamentos.estaAtivo("mic-preto"), false);
  assert.equal((await acaoConfirmada(c, "pessoa_reativar", { id: referencia("pessoa_inativa", "maria-souza") })).estado, "concluido");
  assert.equal((await acaoConfirmada(c, "equipamento_reativar", { id: referencia("equipamento_inativo", "mic-preto") })).estado, "concluido");
  assert.equal(c.banco.pessoas.estaAtiva("maria-souza"), true);
  assert.equal(c.banco.equipamentos.estaAtivo("mic-preto"), true);
});

test("VOZ-CONSULTA: lista e consulta pessoas e equipes autorizadas sem gravar o conteúdo no histórico", async (t) => {
  const c = await preparado(t);
  c.banco.equipes.criarEquipe({ id: "coral", nome: "Coral", codigo: "coral", integrantes: [] });
  c.banco.pessoas.inativarPessoa("maria-lima");
  descartarTrocasPreparo(c.banco);
  const conteudo = async () => {
    const documento = JSON.parse(await readFile(c.documento, "utf8"));
    delete documento.cadastros.selecaoEvento.ultimoPedidoEm;
    delete documento.cadastros.revisaoOrigemEvento;
    return documento;
  };
  const antes = await conteudo();
  const casos = [
    [["pessoa_listar", "fim"], "lista as pessoas", "pessoas"],
    [["pessoa_consultar", { id: "Maria Souza" }, "fim"], "consulta Maria Souza", "pessoa"],
    [["equipe_listar", "fim"], "lista as equipes", "equipes"],
    [["equipe_consultar", { id: "Coral" }, "fim"], "consulta a equipe Coral", "equipe"],
    [["papel_listar", "fim"], "lista os papéis", "papeis"],
    [["papel_consultar", { id: "Tocador" }, "fim"], "consulta o papel Tocador", "papel"],
    [["equipamento_listar", "fim"], "lista os equipamentos", "equipamentos"],
    [["equipamento_consultar", { id: "Microfone preto" }, "fim"], "consulta o Microfone preto", "equipamento"],
    [["evento_listar", "fim"], "lista os eventos", "eventos"],
    [["evento_consultar", { id: "Evento ev-voz" }, "fim"], "consulta o Evento ev-voz", "evento"],
  ];
  for (const [roteiro, frase, campo] of casos) {
    const { codigo, resultado } = await c.falar(roteiro, { frase });
    assert.equal(codigo, 0, JSON.stringify(resultado));
    assert.equal(resultado.estado, "concluido");
    const consulta = resultado.acoes[0].consulta;
    assert.ok(Object.hasOwn(consulta, campo));
    if (campo === "pessoa") {
      assert.equal(consulta.pessoa.nome, "Maria Souza");
      assert.equal(Object.hasOwn(consulta.pessoa, "papeis"), false);
      assert.equal(Object.hasOwn(consulta.pessoa, "equipamentos"), false);
    }
    if (campo === "equipe") {
      assert.equal(consulta.equipe.id, "coral");
      assert.equal(Object.hasOwn(consulta.equipe, "integrantes"), false);
    }
    if (campo === "equipamento") assert.equal(Object.hasOwn(consulta.equipamento, "portas"), false);
    if (campo === "evento") assert.equal(Object.hasOwn(consulta.evento, "participantes"), false);
    if (campo === "pessoas") {
      assert.ok(consulta.pessoas.some(({ id }) => id === "maria-souza"));
      assert.ok(!consulta.pessoas.some(({ id }) => id === "maria-lima"));
    }
  }
  assert.deepEqual(await conteudo(), antes);
  const historico = await c.linhas();
  assert.equal(historico.length, casos.length);
  assert.doesNotMatch(JSON.stringify(historico), /Maria Souza|"consulta"/);
  const negada = await c.falar([], { pessoa: "musico", frase: "lista as pessoas" });
  assert.deepEqual([negada.resultado.estado, negada.resultado.motivo, negada.corpos.length],
    ["recusado", "nada_concedido", 0]);
});

test("VOZ-CONSULTA: consulta o equipamento criado na ação anterior sem enviar seu ID local", async (t) => {
  const c = await preparado(t);
  const frase = "cadastra o microfone Reluzente e consulta o equipamento criado";
  const roteiro = ["equipamento_cadastrar", { nome: "Reluzente", tipo: "microfone" },
    "equipamento_consultar", { id: { chave: "a1" } }, "fim"];
  const { codigo, resultado, corpos } = await c.falar(roteiro, { frase });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(resultado.acoes.map(({ operacao }) => operacao), ["equipamento_cadastrar", "equipamento_consultar"]);
  assert.equal(resultado.acoes[1].consulta.equipamento.nome, "Reluzente");
  assert.equal(c.banco.equipamentos.consultarEquipamento("reluzente").nome, "Reluzente");
  assert.doesNotMatch(JSON.stringify(corpos), /"reluzente"/);
});

test("VOZ-CONSULTA: mesa ativa exige permissão e retorna somente campos autorizados", async (t) => {
  const c = await preparado(t);
  const frase = "consulta a Mesa base";
  const conteudo = async () => {
    const documento = JSON.parse(await readFile(c.documento, "utf8"));
    delete documento.cadastros.selecaoEvento.ultimoPedidoEm;
    delete documento.cadastros.revisaoOrigemEvento;
    return documento;
  };
  let antes = await conteudo();
  const semOperacao = await c.falar([], { pessoa: "musico", frase });
  assert.deepEqual([semOperacao.resultado.estado, semOperacao.resultado.motivo, semOperacao.corpos.length],
    ["recusado", "nada_concedido", 0]);
  assert.deepEqual(await conteudo(), antes);

  c.banco.acesso.conceder({ papel: "tocador", permissao: "gestao_equipamento_consultar", contexto: "ev-voz",
    escopo: { alcance: "qualquer" } });
  antes = await conteudo();
  const semCampo = await c.falar(["equipamento_consultar", {}, "fim"], { pessoa: "musico", frase });
  assert.notEqual(semCampo.resultado.estado, "concluido");
  assert.ok((semCampo.resultado.acoes ?? []).every((acao) => !Object.hasOwn(acao, "consulta")));
  assert.deepEqual(await conteudo(), antes);

  for (const permissao of ["ler_equipamento_nome", "ler_equipamento_modelo", "ler_equipamento_ativo"]) {
    c.banco.acesso.conceder({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  }
  antes = await conteudo();
  const { codigo, resultado } = await c.falar(["equipamento_consultar", { id: "Mesa base" }, "fim"],
    { pessoa: "musico", frase });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(resultado.acoes[0].consulta, { equipamento: { nome: "Mesa base" } });
  assert.deepEqual(resultado.acoes[0].referencias, {});
  assert.deepEqual(await conteudo(), antes);
});

test("VOZ-CONSULTA: mudança de acesso durante o histórico impede divulgação", async (t) => {
  const c = await preparado(t);
  const inicio = Promise.withResolvers();
  const liberar = Promise.withResolvers();
  const laco = criarLacoCadastroVoz({ banco: c.banco, limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536,
    abrirRegistro: async () => async () => { inicio.resolve(); await liberar.promise; } });
  const roteiro = ["pessoa_listar", "fim"];
  const { comando } = await laco.interpretar({ config: CONFIG, pessoa: "operador", texto: "lista as pessoas",
    autorizarJev: true, prazoMs: 5000, pedidoId: "consulta" }, {
    obterCredencial: () => "credencial-ficticia",
    fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
  });
  const execucao = laco.executar(comando);
  await inicio.promise;
  c.banco.pessoas.inativarPessoa("operador");
  liberar.resolve();
  const saida = prepararDivulgacaoConsulta(await execucao);
  assert.deepEqual([saida.estado, saida.motivo], ["recusado", "consulta_nao_autorizada"]);
  assert.ok(saida.acoes.every((acao) => !Object.hasOwn(acao, "consulta")));
  assert.doesNotMatch(JSON.stringify(saida), /Maria Souza/);
});

test("VOZ-CONSULTA: concessão da operação não autoriza campos não concedidos", async (t) => {
  const c = await preparado(t);
  c.banco.acesso.conceder({ papel: "tocador", permissao: "gestao_pessoa_listar", contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  const semCampos = await c.falar(["pessoa_listar", "fim"], { pessoa: "musico", frase: "lista as pessoas" });
  assert.deepEqual([semCampos.resultado.estado, semCampos.resultado.motivo], ["recusado", "campos_nao_autorizados"]);
  assert.doesNotMatch(JSON.stringify(semCampos.resultado), /Maria Souza|maria-souza/);
  c.banco.acesso.conceder({ papel: "tocador", permissao: "ler_pessoa_id", contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  c.banco.acesso.conceder({ papel: "tocador", permissao: "ler_pessoa_ativa", contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  const { codigo, resultado, corpos } = await c.falar(["pessoa_listar", "fim"],
    { pessoa: "musico", frase: "lista as pessoas" });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  const pessoas = resultado.acoes[0].consulta.pessoas;
  assert.ok(pessoas.some(({ id }) => id === "maria-souza"));
  assert.ok(pessoas.every((pessoa) => Object.keys(pessoa).every((campo) => ["id", "ativa"].includes(campo))));
  assert.doesNotMatch(JSON.stringify([resultado, corpos]), /Maria Souza/);
});

test("VOZ-CONSULTA: referência interna não divulga ID sem concessão de leitura", async (t) => {
  const c = await preparado(t);
  for (const permissao of ["gestao_pessoa_consultar", "ler_pessoa_nome", "ler_pessoa_ativa"]) {
    c.banco.acesso.conceder({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  }
  const { codigo, resultado, corpos } = await c.falar(["pessoa_consultar", { id: "Maria Souza" }, "fim"],
    { pessoa: "musico", frase: "consulta Maria Souza" });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(resultado.acoes[0].consulta, { pessoa: { nome: "Maria Souza" } });
  assert.deepEqual(resultado.acoes[0].referencias, {});
  assert.doesNotMatch(JSON.stringify([resultado, corpos, await c.linhas()]), /maria-souza/);
});

test("VOZ-CONSULTA: troca posterior de evento não divulga campos autorizados somente no evento anterior", async (t) => {
  const c = await preparado(t);
  c.banco.eventos.criarEvento({ id: "ensaio", nome: "Ensaio", participantes: [
    { id: "ensaio-musico", evento: "ensaio", pessoa: "musico", papeis: ["tocador"] },
  ] });
  for (const contexto of ["ev-voz", "ensaio"]) {
    for (const permissao of ["gestao_pessoa_consultar", "gestao_evento_selecionar", "ler_pessoa_ativa", "ler_evento_nome", "ler_evento_padrao"]) {
      c.banco.acesso.conceder({ papel: "tocador", permissao, contexto, escopo: { alcance: "qualquer" } });
    }
  }
  c.banco.acesso.conceder({ papel: "tocador", permissao: "ler_pessoa_nome", contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  const { resultado } = await c.falar(["pessoa_consultar", { id: "Maria Souza" },
    "evento_selecionar", { id: "Ensaio" }, "fim"],
  { pessoa: "musico", frase: "consulta Maria Souza e seleciona o Ensaio" });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "consulta_nao_autorizada"]);
  assert.ok(resultado.acoes.every((acao) => !Object.hasOwn(acao, "consulta")));
  assert.doesNotMatch(JSON.stringify(resultado), /Maria Souza|maria-souza/);
  assert.equal(c.banco.eventos.consultarUltimoEvento(), "ensaio");
});

test("VOZ-CONEXAO: alteração de rede exige confirmação e usa a revisão local", async (t) => {
  const c = await preparado(t);
  const mesa = "mesa-topologia";
  const endereco = "127.0.0.1:9999";
  const roteiro = ["conexao_mesa_salvar", { mesa: "Mesa base", endereco }];
  await c.recusas([
    c.semAcesso(`altera a conexão da Mesa base para ${endereco}`),
    [roteiro, { frase: `a conexão da Mesa base é ${endereco}` }, ["duvida", "pedido_sem_verbo_explicito"]],
    [roteiro, { frase: `altera a conexão da Mesa base para ${endereco}` }, ["recusado", "confirmacao_ausente"]],
  ]);
  assert.equal(c.banco.conexaoMesa.consultar(mesa), undefined);
  const resultado = await acaoConfirmada(c, "conexao_mesa_salvar", {
    mesa: referencia("equipamento_mesa", mesa), endereco,
  });
  assert.equal(resultado.estado, "concluido");
  assert.deepEqual(c.banco.conexaoMesa.consultar(mesa), { mesa, endereco, adapter: "fork-fixado", revisao: 1 });
});

test("VOZ-CONEXAO: revisão alterada durante confirmação impede sobrescrita", async (t) => {
  const c = await preparado(t);
  const mesa = "mesa-topologia";
  let despachos = 0;
  const portas = {
    vigente: () => true, permitido: () => true,
    mesaAtiva: (id) => c.banco.equipamentos.estaAtivo(id),
    conexaoMesa: (id) => c.banco.conexaoMesa.consultar(id),
    confirmar: () => {
      c.banco.conexaoMesa.salvar({ mesa, endereco: "127.0.0.1:8888", adapter: "fork-fixado", revisao: 0 });
      return true;
    },
    despachar: () => { despachos += 1; return { sucesso: true }; },
  };
  const acao = { posicao: 1, operacao_id: "conexao_mesa_salvar", parametros: {
    mesa: referencia("equipamento_mesa", mesa), endereco: "127.0.0.1:9999",
  } };
  assert.deepEqual(await executarAcaoCadastro({ acao, criados: new Map() }, portas),
    { estado: "recusado", motivo: "contexto_obsoleto" });
  assert.equal(despachos, 0);
  assert.equal(c.banco.conexaoMesa.consultar(mesa).endereco, "127.0.0.1:8888");
});

test("VOZ-ACL-PENDENTE: cadastro e exclusão de papel e exclusão de evento não alteram concessões", async (t) => {
  const c = await preparado(t);
  c.banco.acesso.conceder({ papel: "tocador", permissao: "todas", contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  descartarTrocasPreparo(c.banco);
  const antes = await readFile(c.documento, "utf8");
  for (const [operacao, parametros] of [
    ["papel_cadastrar", { nome: "Diretor" }],
    ["papel_excluir", { id: referencia("papel", "tocador") }],
    ["evento_excluir", { id: referencia("evento", "ev-voz") }],
  ]) {
    assert.deepEqual(await acaoConfirmada(c, operacao, parametros), { estado: "recusado", motivo: "politica_acl_pendente" });
    assert.equal(await readFile(c.documento, "utf8"), antes);
  }
  // A exclusão administrativa anterior deixa a regra ACL: a voz não pode recriar o mesmo ID e revivê-la.
  assert.equal(c.banco.exclusoes.excluirPapel("tocador"), true);
  const comAclOrfa = await readFile(c.documento, "utf8");
  assert.deepEqual(await acaoConfirmada(c, "papel_cadastrar", { nome: "Tocador" }),
    { estado: "recusado", motivo: "politica_acl_pendente" });
  assert.equal(await readFile(c.documento, "utf8"), comAclOrfa);
  assert.equal(c.banco.pessoas.consultarPapel("tocador"), undefined);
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
    [["vinculo_retorno_definir", { equipamento: "fone-verde" }]]);
  assert.deepEqual(await retornos(), [{ equipamento: "fone-verde", auxiliares: [3] }]);
  assert.deepEqual(await c.feito(remover("Fone verde"), "tira o Fone verde do auxiliar"),
    [["vinculo_retorno_remover", { equipamento: "fone-verde" }]]);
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
    [["vinculo_entrada_definir", { equipamento: "mic-azul" }]]);
  assert.deepEqual(await c.vinculos(), [["mic-azul", "saida", 8]]);

  assert.deepEqual(await c.feito(remover("azul"), "tira o azul da entrada"),
    [["vinculo_entrada_remover", { equipamento: "mic-azul" }]]);
  assert.deepEqual(await c.vinculos(), []);
});
