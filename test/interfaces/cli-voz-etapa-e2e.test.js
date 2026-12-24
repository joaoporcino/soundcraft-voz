import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { consultar, preparar } from "../fixtures/voz-cadastro-cli.js";

const TROCAR = (nome) => ["evento_etapa_trocar", { id: nome }, "fim"];

/** `ev-voz` é o atual, com o coral restrito; o músico recebe a gestão de trocar etapa. */
async function preparado(t) {
  const c = await preparar(t);
  const criar = (id, nome, acesso) => {
    const { revisao } = c.banco.etapas.executar("listar", { evento: "ev-voz" }, () => true);
    c.banco.etapas.executar("criar", {
      evento: "ev-voz", id, nome, acesso, encarnacao: revisao.encarnacao, revisao: revisao.contador,
    }, () => true);
  };
  criar("coral", "Coral", "restrito");
  criar("banda-jovem", "Banda jovem", "liberado");
  criar("banda-visitante", "Banda visitante", "liberado");
  c.banco.acesso.conceder({
    papel: "tocador", permissao: "gestao_evento_etapa_trocar", contexto: "ev-voz", escopo: { cadastro: "evento" },
  });
  const atual = async () => (await consultar(c.documento, ["evento", "etapa", "atual"])).etapa?.id;
  const conteudo = () => readFile(c.documento, "utf8").then(JSON.parse)
    .then(({ cadastros, etapaAtual }) => ({ cadastros, etapaAtual }));
  return { ...c, atual, conteudo };
}

test("voz troca a etapa pelo nome e a etapa restrita recusa quem não é operador", async (t) => {
  const c = await preparado(t);
  assert.equal(await c.atual(), "passagem-de-som");

  const { codigo, resultado, corpos } = await c.falar(TROCAR("coral"),
    { frase: "troca para o coral", pessoa: "musico" });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(resultado.acoes.map(({ operacao, resultado: desfecho, referencias }) =>
    [operacao, desfecho, referencias]), [["evento_etapa_trocar", "concluido", { id: "coral", evento: "ev-voz" }]]);
  assert.equal(await c.atual(), "coral");
  // A voz não muda o acesso de etapa: a operação nem é oferecida.
  assert.doesNotMatch(JSON.stringify(corpos), /definir_acesso|Libera ou restringe/);

  const antes = await c.conteudo();
  const recusado = await c.falar(TROCAR("passagem de som"),
    { frase: "volta para a passagem de som", pessoa: "musico" });
  assert.deepEqual([recusado.resultado.estado, recusado.resultado.motivo, recusado.corpos.length],
    ["recusado", "etapa_restrita", 0]);
  assert.match(recusado.resultado.explicacao, /restrita: agora só o operador de mesa/);
  assert.deepEqual(await c.conteudo(), antes);

  const operador = await c.falar(TROCAR("passagem de som"), { frase: "volta para a passagem de som" });
  assert.equal(operador.codigo, 0, JSON.stringify(operador.resultado));
  assert.equal(await c.atual(), "passagem-de-som");
});

test("troca de etapa com dúvida, negação, sem verbo ou sem concessão não grava", async (t) => {
  const c = await preparado(t);
  const antes = await c.conteudo();
  for (const [roteiro, opcoes, esperado] of [
    [TROCAR("banda"), { frase: "troca para a banda" }, ["duvida", "duvida"]],
    [TROCAR("coral"), { frase: "o coral foi bem" }, ["duvida", "pedido_sem_verbo_explicito"]],
    [[], { frase: "não troca para o coral" }, ["duvida", "negacao_na_frase"]],
    [TROCAR("coral"), { frase: "troca para o coral 2" }, ["duvida", "numero_nao_usado"]],
  ]) {
    const { codigo, resultado } = await c.falar(roteiro, opcoes);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, ...esperado], opcoes.frase);
  }
  assert.deepEqual(await c.conteudo(), antes);
});

test("com o evento encerrado a voz não troca etapa e nada é gravado", async (t) => {
  const c = await preparado(t);
  c.banco.calendario.encerrar({});
  descartarTrocasPreparo(c.banco);
  const antes = await c.conteudo();
  const { codigo, resultado } = await c.falar(TROCAR("nao_informado"), { frase: "troca para o coral" });
  assert.equal(codigo, 1);
  assert.notEqual(resultado.estado, "concluido");
  assert.deepEqual(await c.conteudo(), antes);
});

test("evento criado e selecionado por voz começa em passagem de som", async (t) => {
  const c = await preparado(t);
  c.banco.calendario.encerrar({});
  const limites = { SOUNDCRAFT_VOZ_NOUL_SIM: "0.7", SOUNDCRAFT_VOZ_NOUL_NAO: "0.3",
    SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0", SOUNDCRAFT_VOZ_MAXIMO_ACOES: "3" };
  const criado = await c.falar(["evento_criar", { nome: "vigília" }, "fim"], { frase: "novo evento vigília", limites });
  assert.equal(criado.codigo, 0, JSON.stringify(criado.resultado));
  c.banco.eventos.adicionarParticipante("vigilia", { id: "vigilia-operador", pessoa: "operador", papeis: ["administrador"] });
  await consultar(c.documento, ["evento", "selecionar", "--id", "vigilia"]);
  assert.equal(await c.atual(), "passagem-de-som");
});

test("voz não troca para etapa com configurações da mesa, que ela ainda não carrega", async (t) => {
  const c = await preparado(t);
  c.banco.equipamentos.cadastrarEquipamento({
    id: "mesa-voz", nome: "Mesa", tipo: "mesa_digital", portas: [{ codigo: "AUX1", nome: "AUX1", funcaoAudio: "saida" }],
  });
  const { revisao } = c.banco.etapas.executar("listar", { evento: "ev-voz" }, () => true);
  c.banco.etapas.executar("vincular_configuracao", {
    evento: "ev-voz", id: "coral", posicao: 1, mesa: "mesa-voz", tipo: "cue", show: "Culto", nome: "Palavra",
    encarnacao: revisao.encarnacao, revisao: revisao.contador,
  }, () => true);
  const antes = await c.conteudo();
  const { codigo, resultado } = await c.falar(TROCAR("coral"), { frase: "troca para o coral" });
  assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, "recusado", "mesa_indisponivel"],
    JSON.stringify(resultado));
  assert.match(resultado.explicacao, /a voz ainda não as carrega/);
  assert.deepEqual(await c.conteudo(), antes);
});

test("músico inativo não troca para o coral por voz nem grava a etapa", async (t) => {
  const c = await preparado(t);
  c.banco.pessoas.inativarPessoa("musico");
  const antes = await c.conteudo();
  const { codigo, resultado } = await c.falar(TROCAR("coral"),
    { frase: "troca para o coral", pessoa: "musico" });
  assert.deepEqual(await c.conteudo(), antes);
  assert.equal(codigo, 1, JSON.stringify(resultado));
});
