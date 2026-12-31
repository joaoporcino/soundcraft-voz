import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { setTimeout as esperar } from "node:timers/promises";
import { descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { consultar, PESSOA, preparar } from "../fixtures/voz-cadastro-cli.js";

const LISTAS = { shows: { Culto: { snapshots: ["Louvor"], cues: ["Palavra"] } } };
const CUE = "3:::LOADCUE^Culto^Palavra";
const SNAPSHOT = "3:::LOADSNAPSHOT^Culto^Louvor";
const TROCAR = (nome) => ["evento_etapa_trocar", { id: nome }, "fim"];

/** `ev-voz` é o atual; no coral o tocador vale como `ouvinte`, sem concessão. Ele pode trocar de etapa. */
async function preparado(t) {
  const c = await preparar(t);
  const executar = (acao, pedido) => {
    const { revisao } = c.banco.etapas.executar("listar", { evento: "ev-voz" }, () => true);
    return c.banco.etapas.executar(acao, {
      evento: "ev-voz", ...pedido, encarnacao: revisao.encarnacao, revisao: revisao.contador,
    }, () => true);
  };
  executar("criar", { id: "coral", nome: "Coral" });
  executar("criar", { id: "banda-jovem", nome: "Banda jovem" });
  executar("criar", { id: "banda-visitante", nome: "Banda visitante" });
  c.banco.pessoas.cadastrarPapel({ id: "ouvinte", codigo: "ouv", nome: "Ouvinte" });
  executar("definir_perfil", { id: "coral", papel: "tocador", perfil: "ouvinte" });
  c.banco.acesso.conceder({
    papel: "tocador", permissao: "gestao_evento_etapa_trocar", contexto: "ev-voz", escopo: { cadastro: "evento" },
  });
  for (const permissao of ["ler_etapa_nome", "ler_etapa_evento"]) {
    c.banco.acesso.conceder({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  }
  const atual = async () => (await consultar(c.documento, ["evento", "etapa", "atual"])).etapa?.id;
  const conteudo = () => readFile(c.documento, "utf8").then(JSON.parse)
    .then(({ cadastros, etapaAtual }) => ({ cadastros, etapaAtual }));
  return { ...c, atual, conteudo };
}

test("voz troca a etapa pelo nome e o perfil da etapa recusa quem ele não concede", async (t) => {
  const c = await preparado(t);
  assert.equal(await c.atual(), "passagem-de-som");

  const { codigo, resultado, corpos } = await c.falar(TROCAR("coral"),
    { frase: "troca para o coral", pessoa: "musico" });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(resultado.acoes.map(({ operacao, resultado: desfecho, referencias }) =>
    [operacao, desfecho, referencias]), [["evento_etapa_trocar", "concluido", {}]]);
  assert.equal(await c.atual(), "coral");
  // A voz não muda o perfil de etapa: a operação nem é oferecida.
  assert.doesNotMatch(JSON.stringify(corpos), /definir_perfil|passa a valer pelo perfil/);

  const antes = await c.conteudo();
  const recusado = await c.falar(TROCAR("passagem de som"),
    { frase: "volta para a passagem de som", pessoa: "musico" });
  assert.deepEqual([recusado.resultado.estado, recusado.resultado.motivo, recusado.corpos.length],
    ["recusado", "perfil_da_etapa", 0]);
  assert.match(recusado.resultado.explicacao, /etapa atual \(Coral\), vale para você o perfil Ouvinte/);
  assert.deepEqual(await c.conteudo(), antes);

  const operador = await c.falar(TROCAR("passagem de som"), { frase: "volta para a passagem de som" });
  assert.equal(operador.codigo, 0, JSON.stringify(operador.resultado));
  assert.equal(await c.atual(), "passagem-de-som");
});

test("troca de etapa com dúvida, negação, sem verbo ou sem concessão não grava", async (t) => {
  const c = await preparado(t);
  const antes = await c.conteudo();
  for (const [roteiro, opcoes, esperado] of [
    [TROCAR("banda"), { frase: "troca para a banda" }, ["duvida", "alvo_indefinido"]],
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

/** O coral leva a cue e o snapshot, na mesa cadastrada com a conexão do simulador; a do piloto é outra. */
async function comConfiguracoes(t, { endereco, configuracoes = [[2, "snapshot", "Louvor"], [1, "cue", "Palavra"]],
  ...opcoes } = {}) {
  const c = await preparado(t);
  const simulador = criarMesaUiSimulada({ listas: LISTAS, ...opcoes });
  const porta = await simulador.listen();
  t.after(() => simulador.close());
  c.banco.equipamentos.cadastrarEquipamento({
    id: "mesa-voz", nome: "Mesa", tipo: "mesa_digital", portas: [{ codigo: "AUX1", nome: "AUX1", funcaoAudio: "saida" }],
  });
  c.banco.conexaoMesa.salvar({
    mesa: "mesa-voz", endereco: endereco ?? `127.0.0.1:${porta}`, adapter: "fork-fixado", revisao: 0,
  });
  for (const [posicao, tipo, nome] of configuracoes) {
    const { revisao } = c.banco.etapas.executar("listar", { evento: "ev-voz" }, () => true);
    const vinculada = c.banco.etapas.executar("vincular_configuracao", {
      evento: "ev-voz", id: "coral", posicao, mesa: "mesa-voz", tipo, show: "Culto", nome,
      encarnacao: revisao.encarnacao, revisao: revisao.contador,
    }, () => true);
    assert.equal(vinculada.estado, "alterada", JSON.stringify(vinculada));
  }
  return { ...c, simulador };
}

const desfechos = async (c) => (await c.linhas()).map(({ pessoa_id, resultado, motivo, acoes }) =>
  [pessoa_id, resultado, motivo, acoes.length]);

test("voz troca para etapa com cue e snapshot carregando na ordem das posições antes de gravar", async (t) => {
  const c = await comConfiguracoes(t);
  const { codigo, resultado } = await c.falar(TROCAR("coral"), { frase: "troca para o coral" });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(c.simulador.comandos, [CUE, SNAPSHOT]);
  assert.equal(await c.atual(), "coral");
  assert.deepEqual(await desfechos(c), [["operador", "concluido", undefined, 1]]);
  // Um par de conexões, de escrita e de leitura, encerrado ao fim do teste de voz.
  assert.equal(c.simulador.conexoes, 2);
  await esperar(100);
  assert.equal(c.simulador.clientes, 0);
});

test("voz não carrega para quem pode trocar mas não pode carregar, e a etapa fica", async (t) => {
  const c = await comConfiguracoes(t);
  const antes = await c.conteudo();
  const { codigo, resultado } = await c.falar(TROCAR("coral"), { frase: "troca para o coral", pessoa: "musico" });
  assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, "recusado", "negado"], JSON.stringify(resultado));
  assert.deepEqual([c.simulador.comandos, c.simulador.conexoes], [[], 0]);
  assert.deepEqual(await c.conteudo(), antes);
});

test("voz mantém a etapa sem confirmação da mesa, emite uma vez e não segue o pedido", async (t) => {
  const c = await comConfiguracoes(t, { configuracoes: [[1, "snapshot", "Louvor"]], semRepasse: true });
  const antes = await c.conteudo();
  const { codigo, resultado } = await c.falar(["evento_etapa_trocar", { id: "coral" }, ...PESSOA, "fim"],
    { frase: "troca para o coral e cadastra a Maria Souza" });
  assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, "falha", "troca_nao_confirmada"],
    JSON.stringify(resultado));
  assert.match(resultado.explicacao, /pode ter recebido parte/);
  assert.deepEqual(resultado.acoes.map(({ operacao }) => operacao), ["evento_etapa_trocar"]);
  await esperar(100);
  assert.deepEqual(c.simulador.comandos, [SNAPSHOT]);
  assert.deepEqual(await c.conteudo(), antes);
  assert.deepEqual(await desfechos(c), [["operador", "falha", "troca_nao_confirmada", 1]]);
});

test("voz com uma carga observada e outra recusada pela mesa não diz que nada foi aplicado", async (t) => {
  const c = await comConfiguracoes(t, { configuracoes: [[1, "cue", "Inexistente"], [2, "snapshot", "Louvor"]] });
  const antes = await c.conteudo();
  const { resultado } = await c.falar(TROCAR("coral"), { frase: "troca para o coral" });
  assert.deepEqual([resultado.estado, resultado.motivo], ["falha", "troca_nao_confirmada"], JSON.stringify(resultado));
  assert.deepEqual(c.simulador.comandos, [SNAPSHOT]);
  assert.deepEqual(await c.conteudo(), antes);
});

test("voz recusa a conexão fora do loopback sem emitir e mantém a etapa", async (t) => {
  const c = await comConfiguracoes(t, { endereco: "192.168.0.10" });
  const antes = await c.conteudo();
  const { codigo, resultado } = await c.falar(TROCAR("coral"), { frase: "troca para o coral" });
  assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, "recusado", "mesa_fora_da_simulacao"],
    JSON.stringify(resultado));
  assert.deepEqual([c.simulador.comandos, c.simulador.conexoes], [[], 0]);
  assert.deepEqual(await c.conteudo(), antes);
});

test("voz troca para etapa sem configurações sem abrir conexão com a mesa", async (t) => {
  const c = await comConfiguracoes(t);
  const { codigo, resultado } = await c.falar(TROCAR("banda jovem"), { frase: "troca para a banda jovem" });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.equal(await c.atual(), "banda-jovem");
  assert.deepEqual([c.simulador.comandos, c.simulador.conexoes], [[], 0]);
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
