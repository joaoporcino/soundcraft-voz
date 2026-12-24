import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

const PASSAGEM = "passagem-de-som";

async function cli(banco, ...args) {
  let saida = "";
  const codigo = await executarCli([...args, "--json"], {
    cadastros: banco, terminal: TERMINAL,
    stdout: { write: (parte) => { saida += parte; } }, stderr: { write() {} },
  });
  return { codigo, ...JSON.parse(saida) };
}

const etapa = (banco, ...args) => cli(banco, "evento", "etapa", ...args);
const revisao = async (banco) => {
  const { revisao: atual } = await etapa(banco, "listar", "--evento", "culto");
  return ["--encarnacao", String(atual.encarnacao), "--revisao", String(atual.contador)];
};
const definir = async (banco, id, papel, perfil) => etapa(banco, "definir-perfil", "--evento", "culto", "--id", id,
  "--papel", papel, "--perfil", perfil, ...await revisao(banco));
const remover = async (banco, id, papel) => etapa(banco, "remover-perfil", "--evento", "culto", "--id", id,
  "--papel", papel, ...await revisao(banco));

function preparar(t) {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-etapa-perfis-"));
  const arquivo = join(pasta, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  t.after(() => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  for (const id of ["cantor", "cantor-passagem-de-som", "tecnico", "administrador"]) {
    banco.pessoas.cadastrarPapel({ id, codigo: id, nome: id });
  }
  for (const [id, nome] of [["ana", "Ana Fictícia"], ["beto", "Beto Fictício"], ["caio", "Caio Fictício"]]) {
    banco.pessoas.cadastrarPessoa({ id, nome });
  }
  banco.eventos.criarEvento({ id: "culto", nome: "Culto", participantes: [
    { id: "culto-ana", pessoa: "ana", papeis: ["cantor"] },
    { id: "culto-beto", pessoa: "beto", papeis: ["tecnico"] },
    { id: "culto-caio", pessoa: "caio", papeis: ["administrador"] },
  ] });
  const conceder = (papel, permissao, escopo) => banco.acesso.conceder({ papel, permissao, contexto: "culto", escopo });
  conceder("cantor", "nivel_envio_mesa", { mesa: "mesa-1", canal: "canal-1", saida: "aux-3" });
  for (const canal of ["canal-1", "canal-2"]) {
    conceder("cantor-passagem-de-som", "nivel_envio_mesa", { mesa: "mesa-1", canal, saida: "aux-3" });
    conceder("cantor-passagem-de-som", "mute_envio_mesa", { mesa: "mesa-1", canal, saida: "aux-3" });
  }
  conceder("cantor-passagem-de-som", "gestao_evento_etapa_trocar", { cadastro: "evento" });
  conceder("cantor-passagem-de-som", "gestao_evento_etapa_excluir", { cadastro: "evento" });
  return { banco, arquivo, texto: () => readFileSync(arquivo, "utf8") };
}

/** O alcance do administrador e o de quem só tem concessões fixas, como a consulta os devolve. */
const TUDO = { onde: "qualquer", permissoes: ["todas"], alvos: [] };
const ALVOS_DE_ANA = [{ cadastro: "evento" },
  ...["canal-1", "canal-2"].map((canal) => ({ mesa: "mesa-1", canal, saida: "aux-3" }))];
const link = (id, rotulo = id, ativo = true) => ({ id, rotulo, ativo });
const pessoas = async (banco, id) => Object.fromEntries(
  (await etapa(banco, "consultar", "--evento", "culto", "--id", id)).pessoas.map((item) => [item.pessoa.id, item]));

test("a etapa indica o perfil de um papel e a consulta diz o alcance de cada pessoa", async (t) => {
  const c = preparar(t);
  const antes = await etapa(c.banco, "listar", "--evento", "culto");
  const inicial = c.texto();

  const definida = await definir(c.banco, PASSAGEM, "cantor", "cantor-passagem-de-som");
  assert.deepEqual([definida.codigo, definida.estado], [0, "alterada"]);
  assert.deepEqual(definida.etapa.perfis, [{ papel: "cantor", perfil: "cantor-passagem-de-som" }]);
  const depois = await etapa(c.banco, "listar", "--evento", "culto");
  assert.deepEqual(depois.etapas.map(({ id }) => id), antes.etapas.map(({ id }) => id));

  const reaberto = abrirBancoJsonTeste(c.arquivo);
  reaberto.pessoas.cadastrarPessoa({ id: "outra-ana", nome: "Ana Fictícia" });
  reaberto.acesso.conceder({
    papel: "tecnico", permissao: "gestao_evento_etapa_trocar", contexto: "culto", escopo: { cadastro: "evento" },
  });
  reaberto.pessoas.inativarPessoa("beto");
  const { ana, beto, caio } = await pessoas(reaberto, PASSAGEM);
  assert.deepEqual(ana, {
    pessoa: link("ana", "Ana Fictícia · ana"), nome: "Ana Fictícia",
    papeis: [link("cantor")], perfis: [link("cantor-passagem-de-som")],
    alcance: [{ onde: "fixo",
      permissoes: ["gestao_evento_etapa_excluir", "gestao_evento_etapa_trocar", "mute_envio_mesa", "nivel_envio_mesa"],
      alvos: ALVOS_DE_ANA,
    }],
  });
  assert.deepEqual([beto.pessoa, beto.perfis, beto.alcance], [link("beto", "Beto Fictício", false), [link("tecnico")], []]);
  assert.deepEqual(caio.alcance, [TUDO]);

  assert.equal((await definir(reaberto, PASSAGEM, "cantor", "cantor-passagem-de-som")).estado, "inalterada");
  assert.equal((await remover(reaberto, PASSAGEM, "cantor")).estado, "alterada");
  // Sem nada próprio, a passagem de som deixa de ser gravada.
  assert.deepEqual(JSON.parse(c.texto()).cadastros.eventos[0].etapas,
    JSON.parse(inicial).cadastros.eventos[0].etapas);
  assert.deepEqual((await pessoas(reaberto, PASSAGEM)).ana.perfis, [link("cantor")]);
});

test("sem perfil indicado valem os da participação e a etapa não restringe", async (t) => {
  const c = preparar(t);
  await etapa(c.banco, "criar", "--evento", "culto", "--id", "louvor", "--nome", "Louvor", ...await revisao(c.banco));
  const consulta = await etapa(c.banco, "consultar", "--evento", "culto", "--id", "louvor");
  assert.deepEqual([consulta.perfis, consulta.configuracoes], [[], []]);
  const sem = await pessoas(c.banco, "louvor");
  assert.deepEqual([sem.ana.perfis, sem.beto.perfis], [[link("cantor")], [link("tecnico")]]);
  assert.equal(sem.ana.alcance.length, 1);
  assert.deepEqual(sem.caio.alcance, [TUDO]);
  await definir(c.banco, "louvor", "cantor", "cantor-passagem-de-som");
  const com = await pessoas(c.banco, "louvor");
  assert.deepEqual(com.ana.perfis, [link("cantor-passagem-de-som")]);
  assert.deepEqual(com.ana.alcance.map(({ onde, alvos }) => [onde, alvos]), [["fixo", ALVOS_DE_ANA]]);
  assert.deepEqual(com.beto.perfis, [link("tecnico")]);
});

test("definir perfil substitui só o do papel, com uma revisão e sem gravar se repetido ou vencido", async (t) => {
  const c = preparar(t);
  await definir(c.banco, PASSAGEM, "tecnico", "cantor");
  const anterior = await definir(c.banco, PASSAGEM, "cantor", "cantor-passagem-de-som");
  const vencida = await revisao(c.banco);
  const trocada = await definir(c.banco, PASSAGEM, "cantor", "tecnico");
  const esperados = [{ papel: "cantor", perfil: "tecnico" }, { papel: "tecnico", perfil: "cantor" }];
  assert.deepEqual([trocada.estado, trocada.etapa.perfis, trocada.revisao.contador],
    ["alterada", esperados, anterior.revisao.contador + 1]);
  const gravado = c.texto();
  const repetida = await definir(c.banco, PASSAGEM, "cantor", "tecnico");
  assert.deepEqual([repetida.estado, repetida.revisao], ["inalterada", trocada.revisao]);
  const recusada = await etapa(c.banco, "definir-perfil", "--evento", "culto", "--id", PASSAGEM,
    "--papel", "cantor", "--perfil", "cantor-passagem-de-som", ...vencida);
  assert.equal(recusada.motivo, "conflito_revisao");
  assert.equal(c.texto(), gravado);
  const lida = await etapa(abrirBancoJsonTeste(c.arquivo), "consultar", "--evento", "culto", "--id", PASSAGEM);
  assert.deepEqual(lida.etapa.perfis, esperados);
  assert.deepEqual(lida.perfis, esperados.map(({ papel, perfil }) => ({ papel: link(papel), perfil: link(perfil) })));
  assert.deepEqual(lida.pessoas[0].perfis, [link("tecnico")]);
});

test("o ID da etapa sai do nome e só colide no mesmo evento", async (t) => {
  const c = preparar(t);
  c.banco.eventos.criarEvento({ id: "outro", nome: "Outro" });
  const criar = async (evento, nome) => {
    const { revisao: atual } = await etapa(c.banco, "listar", "--evento", evento);
    return etapa(c.banco, "criar", "--evento", evento, "--nome", nome,
      "--encarnacao", String(atual.encarnacao), "--revisao", String(atual.contador));
  };
  for (const evento of ["culto", "outro"]) {
    const criada = await criar(evento, "Oração e Louvor");
    assert.deepEqual([criada.estado, criada.etapa.evento, criada.etapa.id], ["alterada", evento, "oracao-e-louvor"]);
  }
  const gravado = c.texto();
  for (const [nome, motivo] of [["ORACAO E LOUVOR", "id_duplicado"], ["Passagem de som", "id_duplicado"],
    ["!!!", "nome_invalido"]]) {
    const recusada = await criar("culto", nome);
    assert.deepEqual([recusada.codigo, recusada.motivo], [1, motivo]);
    assert.equal(c.texto(), gravado);
  }
});

test("perfil recusado não altera o arquivo e papel usado em etapa não é excluído", async (t) => {
  const c = preparar(t);
  await definir(c.banco, PASSAGEM, "cantor", "cantor-passagem-de-som");
  const gravado = c.texto();
  for (const [papel, perfil, motivo] of [
    ["inexistente", "cantor", "papel_nao_encontrado"],
    ["cantor", "inexistente", "papel_nao_encontrado"],
    ["tecnico", "tecnico", "perfil_igual_ao_papel"],
  ]) {
    const recusado = await definir(c.banco, PASSAGEM, papel, perfil);
    assert.deepEqual([recusado.codigo, recusado.motivo], [1, motivo], `${papel} como ${perfil}`);
    assert.equal(c.texto(), gravado);
  }
  assert.equal((await remover(c.banco, PASSAGEM, "tecnico")).motivo, "perfil_nao_encontrado");
  assert.equal((await definir(c.banco, "inexistente", "tecnico", "cantor")).motivo, "etapa_nao_encontrada");
  const vencida = await etapa(c.banco, "definir-perfil", "--evento", "culto", "--id", PASSAGEM, "--papel", "tecnico",
    "--perfil", "cantor", "--encarnacao", "1", "--revisao", "99");
  assert.equal(vencida.motivo, "conflito_revisao");
  assert.equal(c.texto(), gravado);
  await etapa(c.banco, "criar", "--evento", "culto", "--id", "louvor", "--nome", "Louvor", ...await revisao(c.banco));
  await definir(c.banco, "louvor", "cantor-passagem-de-som", "cantor");
  const antesDaExclusao = c.texto();
  for (const id of ["cantor", "cantor-passagem-de-som"]) {
    const excluido = await cli(c.banco, "papel", "excluir", "--id", id);
    assert.deepEqual(excluido, { codigo: 1, estado: "recusado", motivo: "papel_em_uso_na_etapa",
      etapas: [{ evento: "culto", etapa: PASSAGEM }, { evento: "culto", etapa: "louvor" }] });
    assert.equal(c.texto(), antesDaExclusao);
  }
  assert.equal((await cli(c.banco, "papel", "excluir", "--id", "tecnico")).estado, "papel_excluido");
});

const daPessoa = async (banco, id, pessoa, perfil) => etapa(banco, "definir-perfil", "--evento", "culto", "--id", id,
  "--pessoa", pessoa, "--perfil", perfil, ...await revisao(banco));

test("o perfil da pessoa prevalece sobre o do papel, é consultado com o link dela e volta à participação", async (t) => {
  const c = preparar(t);
  await definir(c.banco, PASSAGEM, "cantor", "tecnico");
  const definida = await daPessoa(c.banco, PASSAGEM, "ana", "cantor-passagem-de-som");
  assert.deepEqual([definida.codigo, definida.etapa.perfis], [0,
    [{ papel: "cantor", perfil: "tecnico" }, { pessoa: "ana", perfil: "cantor-passagem-de-som" }]]);
  const lida = await etapa(abrirBancoJsonTeste(c.arquivo), "consultar", "--evento", "culto", "--id", PASSAGEM);
  assert.deepEqual(lida.perfis[1], { pessoa: link("ana", "Ana Fictícia"), perfil: link("cantor-passagem-de-som") });
  assert.deepEqual((await pessoas(c.banco, PASSAGEM)).ana.perfis, [link("cantor-passagem-de-som")]);
  const ficha = await cli(c.banco, "pessoa", "vinculos", "--id", "ana");
  assert.deepEqual(ficha.perfisProprios,
    [{ evento: link("culto", "Culto"), etapa: "Passagem de som", perfil: link("cantor-passagem-de-som") }]);
  assert.equal((await daPessoa(c.banco, PASSAGEM, "ana", "cantor-passagem-de-som")).estado, "inalterada");
  const trocada = await daPessoa(c.banco, PASSAGEM, "ana", "cantor");
  assert.equal(trocada.etapa.perfis.length, 2);
  const retirada = await etapa(c.banco, "remover-perfil", "--evento", "culto", "--id", PASSAGEM, "--pessoa", "ana",
    ...await revisao(c.banco));
  assert.equal(retirada.estado, "alterada");
  assert.deepEqual((await pessoas(c.banco, PASSAGEM)).ana.perfis, [link("tecnico")]);
});

test("perfil próprio recusado não grava: fora da escala, inexistente, com papel e pessoa ou sem nenhum", async (t) => {
  const c = preparar(t);
  c.banco.pessoas.cadastrarPessoa({ id: "davi", nome: "Davi Fictício" });
  const gravado = c.texto();
  for (const [pessoa, perfil, motivo] of [["davi", "cantor", "pessoa_fora_da_escala"],
    ["ninguem", "cantor", "pessoa_nao_encontrada"], ["ana", "inexistente", "papel_nao_encontrado"]]) {
    const recusado = await daPessoa(c.banco, PASSAGEM, pessoa, perfil);
    assert.deepEqual([recusado.codigo, recusado.motivo], [1, motivo]);
  }
  for (const alvo of [["--papel", "cantor", "--pessoa", "ana"], []]) {
    const recusado = await etapa(c.banco, "definir-perfil", "--evento", "culto", "--id", PASSAGEM, ...alvo,
      "--perfil", "tecnico", ...await revisao(c.banco));
    assert.equal(recusado.motivo, "dados_invalidos");
  }
  assert.equal(c.texto(), gravado);
});

test("retirar a pessoa da escala retira os perfis dela nas etapas na mesma gravação", async (t) => {
  for (const retirar of [["evento", "remover-participante", "--id", "culto", "--pessoa", "ana"],
    ["evento", "vincular-pessoas", "--id", "culto", "--remover", "ana"]]) {
    const c = preparar(t);
    await etapa(c.banco, "criar", "--evento", "culto", "--id", "louvor", "--nome", "Louvor", ...await revisao(c.banco));
    await daPessoa(c.banco, PASSAGEM, "ana", "tecnico");
    await daPessoa(c.banco, "louvor", "ana", "tecnico");
    await daPessoa(c.banco, "louvor", "beto", "cantor");
    const antes = (await etapa(c.banco, "listar", "--evento", "culto")).revisao;
    const resposta = await cli(c.banco, ...retirar);
    assert.equal(resposta.codigo, 0, JSON.stringify(resposta));
    const depois = await etapa(c.banco, "listar", "--evento", "culto");
    assert.equal(depois.revisao.contador, antes.contador + 1);
    assert.deepEqual(depois.etapas.map(({ id, perfis }) => [id, perfis]),
      [["louvor", [{ pessoa: "beto", perfil: "cantor" }]], [PASSAGEM, undefined]]);
    assert.deepEqual(JSON.parse(c.texto()).cadastros.eventos[0].etapas.map(({ id }) => id), ["louvor"]);
  }
});

test("o terminal dá o perfil de administrador pela etapa e quem não tem a permissão é recusado", async (t) => {
  const c = preparar(t);
  const gravado = c.texto();
  const { revisao: atual } = await etapa(c.banco, "listar", "--evento", "culto");
  const pedido = { evento: "culto", id: PASSAGEM, pessoa: "ana", perfil: "administrador",
    encarnacao: atual.encarnacao, revisao: atual.contador };
  assert.deepEqual(c.banco.etapas.executar("definir_perfil", pedido, () => true),
    { estado: "recusado", motivo: "acesso_negado", permissao: "atribuir_perfil_administrador" });
  assert.equal(c.texto(), gravado);
  assert.equal((await daPessoa(c.banco, PASSAGEM, "ana", "administrador")).estado, "alterada");
  assert.equal((await definir(c.banco, PASSAGEM, "cantor", "administrador")).estado, "alterada");
  assert.deepEqual(c.banco.etapas.executar("remover_perfil",
    { evento: "culto", id: PASSAGEM, pessoa: "ana", ...await (async () => {
      const { revisao: lida } = await etapa(c.banco, "listar", "--evento", "culto");
      return { encarnacao: lida.encarnacao, revisao: lida.contador };
    })() }, () => true),
    { estado: "recusado", motivo: "acesso_negado", permissao: "atribuir_perfil_administrador" });
});

test("o evento com perfil só na passagem de som continua podendo ser excluído", async (t) => {
  const c = preparar(t);
  await definir(c.banco, PASSAGEM, "cantor", "cantor-passagem-de-som");
  assert.equal((await cli(c.banco, "evento", "excluir", "--id", "culto")).estado, "evento_excluido");
});

test("o SQLite experimental recusa o perfil por etapa sem gravar", async (t) => {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-etapa-perfis-sqlite-"));
  const banco = criarBancoLocalSQLite(join(pasta, "banco.sqlite"), { criar: true });
  t.after(() => {
    banco.fechar();
    rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  banco.eventos.criarEvento({ id: "culto" });
  const antes = readFileSync(join(pasta, "banco.sqlite"));
  const recusado = await etapa(banco, "definir-perfil", "--evento", "culto", "--id", PASSAGEM, "--papel", "cantor",
    "--perfil", "tecnico", "--encarnacao", "1", "--revisao", "0");
  assert.equal(recusado.motivo, "armazenamento_sem_suporte");
  assert.deepEqual(readFileSync(join(pasta, "banco.sqlite")), antes);
});

const vincular = async (banco, id, posicao, { mesa = "mesa-topologia", tipo = "cue", show = "Culto", nome = "Palavra" } = {}) =>
  etapa(banco, "vincular-configuracao", "--evento", "culto", "--id", id, "--posicao", String(posicao), "--mesa", mesa,
    "--tipo", tipo, "--show", show, "--nome", nome, ...await revisao(banco));
const desvincular = async (banco, id, posicao) => etapa(banco, "desvincular-configuracao", "--evento", "culto",
  "--id", id, "--posicao", String(posicao), ...await revisao(banco));

test("a etapa vincula cues e snapshots em ordem, sem carregar nada", async (t) => {
  const c = preparar(t);
  const inicial = JSON.parse(c.texto()).cadastros.eventos[0].etapas;
  await vincular(c.banco, PASSAGEM, 2);
  const segunda = await vincular(c.banco, PASSAGEM, 1, { tipo: "snapshot", nome: "Abertura" });
  assert.deepEqual([segunda.codigo, segunda.estado], [0, "alterada"]);
  const reaberto = abrirBancoJsonTeste(c.arquivo);
  const { etapa: lida, configuracoes } = await etapa(reaberto, "consultar", "--evento", "culto", "--id", PASSAGEM);
  assert.deepEqual(lida.configuracoes, [
    { posicao: 1, mesa: "mesa-topologia", tipo: "snapshot", show: "Culto", nome: "Abertura" },
    { posicao: 2, mesa: "mesa-topologia", tipo: "cue", show: "Culto", nome: "Palavra" },
  ]);
  assert.deepEqual(configuracoes, lida.configuracoes.map((item) => ({ ...item, mesa: link("mesa-topologia", "Mesa base") })));
  assert.equal((await vincular(reaberto, PASSAGEM, 2)).estado, "inalterada");

  const gravado = c.texto();
  for (const [posicao, dados, motivo] of [
    [2, { nome: "Outra" }, "posicao_ocupada"],
    [3, { mesa: "mesa-que-nao-existe" }, "mesa_nao_encontrada_ou_inativa"],
  ]) {
    const recusado = await vincular(reaberto, PASSAGEM, posicao, dados);
    assert.deepEqual([recusado.codigo, recusado.motivo], [1, motivo]);
  }
  assert.equal((await desvincular(reaberto, PASSAGEM, 9)).motivo, "configuracao_nao_encontrada");
  assert.equal((await vincular(reaberto, "inexistente", 1)).motivo, "etapa_nao_encontrada");
  assert.equal(c.texto(), gravado);

  assert.equal((await desvincular(reaberto, PASSAGEM, 1)).estado, "alterada");
  assert.equal((await desvincular(reaberto, PASSAGEM, 2)).estado, "alterada");
  assert.deepEqual(JSON.parse(c.texto()).cadastros.eventos[0].etapas, inicial);
});

test("o evento com configuração só na passagem de som continua podendo ser excluído", async (t) => {
  const c = preparar(t);
  await vincular(c.banco, PASSAGEM, 1);
  assert.equal((await cli(c.banco, "evento", "excluir", "--id", "culto")).estado, "evento_excluido");
});

test("o SQLite experimental recusa a configuração por etapa sem gravar", async (t) => {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-etapa-configuracao-sqlite-"));
  const banco = criarBancoLocalSQLite(join(pasta, "banco.sqlite"), { criar: true });
  t.after(() => {
    banco.fechar();
    rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  banco.eventos.criarEvento({ id: "culto" });
  const antes = readFileSync(join(pasta, "banco.sqlite"));
  const recusado = await etapa(banco, "vincular-configuracao", "--evento", "culto", "--id", PASSAGEM, "--posicao", "1",
    "--mesa", "mesa-1", "--tipo", "cue", "--show", "Culto", "--nome", "Palavra", "--encarnacao", "1", "--revisao", "0");
  assert.equal(recusado.motivo, "armazenamento_sem_suporte");
  assert.deepEqual(readFileSync(join(pasta, "banco.sqlite")), antes);
});

test("excluir etapa com perfis ou configurações recusa com as quantidades sem gravar", async (t) => {
  const c = preparar(t);
  const args = ["--evento", "culto", "--id", "louvor"];
  await etapa(c.banco, "criar", ...args, "--nome", "Louvor", ...await revisao(c.banco));
  const conferir = async (perfis, configuracoes) => {
    const antes = c.texto();
    const resposta = await etapa(c.banco, "excluir", ...args, ...await revisao(c.banco));
    assert.deepEqual(resposta, { codigo: 1, estado: "recusado", motivo: "etapa_com_vinculos", perfis, configuracoes });
    assert.equal(c.texto(), antes);
  };
  await definir(c.banco, "louvor", "cantor", "tecnico");
  await conferir(1, 0);
  await vincular(c.banco, "louvor", 1);
  await conferir(1, 1);
  await remover(c.banco, "louvor", "cantor");
  await conferir(0, 1);
});
