import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { setTimeout as esperar } from "node:timers/promises";
import { trocarEtapaComConfiguracoes } from "../../src/aplicacao/casos-de-uso/eventos/index.js";
import { criarOperacoesComuns, criarComposicaoTerminal } from "../../src/composicao/terminal.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarComposicaoOperacoesMesa } from "../../src/aplicacao/operacoes/acesso-operacoes-mesa.js";
import { preparar } from "../fixtures/cli-mesa-controles.js";

const LISTAS = { shows: { Culto: { snapshots: ["Louvor"], cues: ["Palavra"] } } };
const SNAPSHOT = "3:::LOADSNAPSHOT^Culto^Louvor";
const CUE = "3:::LOADCUE^Culto^Palavra";
const { terminal: TERMINAL } = criarComposicaoTerminal({ ambiente: {} });

/** `ev-1` é o atual e tem a etapa `louvor`; o terminal é o administrador local. */
async function preparado(t, opcoes) {
  const c = await preparar(t, { listas: LISTAS, ...opcoes });
  const comPorta = criarComposicaoOperacoesMesa({ banco: c.banco, terminal: TERMINAL });
  async function etapa(args, { porta = true } = {}) {
    let saida = "";
    const codigo = await executarCli(["evento", "etapa", ...args, "--json"], {
      cadastros: c.banco, terminal: TERMINAL, operacoesMesa: comPorta,
      processamentos: porta ? c.processamentos : undefined,
      stdout: { write: (parte) => { saida += parte; } }, stderr: { write() {} },
    });
    return { codigo, ...JSON.parse(saida) };
  }
  const revisao = async () => {
    const { revisao: atual } = await etapa(["listar", "--evento", "ev-1"]);
    return ["--encarnacao", String(atual.encarnacao), "--revisao", String(atual.contador)];
  };
  await etapa(["criar", "--evento", "ev-1", "--id", "louvor", "--nome", "Louvor",
    ...await revisao()]);
  const vincular = async (posicao, tipo, nome) => {
    const resposta = await etapa(["vincular-configuracao", "--evento", "ev-1", "--id", "louvor",
      "--posicao", String(posicao), "--mesa", "mesa-1", "--tipo", tipo, "--show", "Culto", "--nome", nome,
      ...await revisao()]);
    assert.equal(resposta.estado, "alterada", JSON.stringify(resposta));
  };
  const trocar = (id = "louvor", opcoesTroca) => etapa(["trocar", "--id", id], opcoesTroca);
  const atual = async () => (await etapa(["atual"])).etapa.id;
  return { ...c, etapa, vincular, trocar, atual };
}

const referencias = (itens) => itens.map(({ posicao, tipo, nome, estado }) => [posicao, tipo, nome, estado]);

test("a troca carrega as configurações na ordem das posições e não recarrega a etapa atual", async (t) => {
  const c = await preparado(t);
  await c.vincular(2, "cue", "Palavra");
  await c.vincular(1, "snapshot", "Louvor");
  const trocada = await c.trocar();
  assert.deepEqual([trocada.codigo, trocada.estado], [0, "etapa_trocada"], JSON.stringify(trocada));
  assert.deepEqual(referencias(trocada.tentativas),
    [[1, "snapshot", "Louvor", "observado"], [2, "cue", "Palavra", "observado"]]);
  assert.deepEqual(await c.escritas(), [SNAPSHOT, CUE]);
  assert.equal(await c.atual(), "louvor");
  assert.equal((await c.trocar()).estado, "inalterada");
  assert.deepEqual(await c.escritas(), [SNAPSHOT, CUE]);
  // A passagem de som não tem configurações: troca sem porta de mesa.
  assert.equal((await c.trocar("passagem-de-som", { porta: false })).estado, "etapa_trocada");
});

test("falha parcial tenta os demais, preserva o que entrou e mantém a etapa confirmada", async (t) => {
  const c = await preparado(t);
  await c.vincular(1, "cue", "Inexistente");
  await c.vincular(2, "snapshot", "Louvor");
  const resposta = await c.trocar();
  assert.deepEqual([resposta.codigo, resposta.estado, resposta.motivo, resposta.etapaConfirmada],
    [1, "nao_confirmada", "carregamento_nao_confirmado", "passagem-de-som"]);
  assert.deepEqual(referencias(resposta.tentativas),
    [[1, "cue", "Inexistente", "falhou"], [2, "snapshot", "Louvor", "observado"]]);
  assert.equal(resposta.tentativas[0].motivo, "nome_fora_da_lista");
  assert.deepEqual(referencias(resposta.efeitosObservados).map(([posicao]) => posicao), [2]);
  assert.deepEqual(await c.escritas(), [SNAPSHOT]);
  assert.equal(await c.atual(), "passagem-de-som");
});

test("confirmação perdida é indeterminada, sem reenvio, e a etapa não muda", async (t) => {
  const c = await preparado(t, { atrasoMs: 400, prazoConfirmacaoMs: 50 });
  await c.vincular(1, "snapshot", "Louvor");
  const resposta = await c.trocar();
  assert.deepEqual([resposta.codigo, resposta.estado, resposta.tentativas[0].estado],
    [1, "nao_confirmada", "indeterminado"], JSON.stringify(resposta));
  c.simulador.derrubarClientes();
  await esperar(2600);
  assert.deepEqual(await c.escritas(), [SNAPSHOT]);
  assert.equal(await c.atual(), "passagem-de-som");
});

test("sem porta de mesa ou fora do loopback a etapa com configurações não é trocada nem envia", async (t) => {
  const c = await preparado(t);
  await c.vincular(1, "snapshot", "Louvor");
  const antes = readFileSync(c.arquivo, "utf8");
  const semPorta = await c.trocar("louvor", { porta: false });
  assert.deepEqual([semPorta.codigo, semPorta.motivo], [1, "mesa_indisponivel"]);
  assert.equal(readFileSync(c.arquivo, "utf8"), antes);
  assert.deepEqual(await c.escritas(), []);

  const fora = await preparado(t, { endereco: "192.168.0.10" });
  await fora.vincular(1, "snapshot", "Louvor");
  const recusada = await fora.trocar();
  assert.deepEqual([recusada.estado, recusada.tentativas[0].motivo], ["nao_confirmada", "mesa_fora_da_simulacao"]);
  assert.deepEqual(await fora.escritas(), []);
  assert.equal(await fora.atual(), "passagem-de-som");
});

test("quem pode trocar mas não pode carregar é recusado sem enviar nem trocar", async (t) => {
  const c = await preparado(t);
  await c.vincular(1, "snapshot", "Louvor");
  const antes = readFileSync(c.arquivo, "utf8");
  const trocar = criarOperacoesComuns().find(({ id }) => id === "evento_etapa_trocar");
  let publicado;
  const codigo = await trocar.executar({ id: "louvor" }, {
    cadastros: c.banco, permitirCadastro: () => true, operador: "musico", processamentos: c.processamentos,
    fabricaAcesso: c.composicao("musico").fabricaAcesso, publicar: (resultado) => { publicado = resultado; },
  });
  assert.deepEqual([codigo, publicado.estado, publicado.motivo], [1, "recusado", "negado"]);
  assert.equal(readFileSync(c.arquivo, "utf8"), antes);
  assert.deepEqual(await c.escritas(), []);
});

test("configuração vinculada durante a carga impede confirmar a etapa", async (t) => {
  const c = await preparado(t, { reterAcoes: true, prazoConfirmacaoMs: 30_000 });
  await c.vincular(1, "snapshot", "Louvor");
  const troca = c.trocar();
  let trocaTerminou = false;
  troca.then(() => { trocaTerminou = true; }, () => { trocaTerminou = true; });
  const limite = Date.now() + 20_000;
  while (!c.simulador.comandos.length && !trocaTerminou && Date.now() < limite) await esperar(5, undefined, { signal: t.signal });
  assert.ok(c.simulador.comandos.length, "a carga não chegou à mesa simulada");
  await c.vincular(2, "cue", "Palavra");
  c.simulador.liberarAcoes();
  const resposta = await troca;
  assert.deepEqual([resposta.estado, resposta.motivo, resposta.etapaConfirmada],
    ["nao_confirmada", "conflito_revisao", "passagem-de-som"]);
  assert.deepEqual(referencias(resposta.tentativas), [[1, "snapshot", "Louvor", "observado"]]);
  assert.deepEqual(resposta.efeitosObservados, [{ posicao: 1, mesa: "mesa-1", tipo: "snapshot", show: "Culto", nome: "Louvor" }]);
  assert.deepEqual(await c.escritas(), [SNAPSHOT]);
  assert.equal(await c.atual(), "passagem-de-som");
});

test("configuração surgida antes da troca sem carga recusa a gravação", async (t) => {
  const c = await preparado(t);
  const etapas = (acao, pedido) => {
    if (acao === "trocar") {
      const { encarnacao, contador } = c.banco.eventos.consultarEventoComRevisao("ev-1").revisao;
      assert.equal(c.banco.etapas.executar("vincular_configuracao", {
        evento: "ev-1", id: "louvor", encarnacao, revisao: contador,
        posicao: 1, mesa: "mesa-1", tipo: "cue", show: "Culto", nome: "Palavra",
      }, () => true).estado, "alterada");
    }
    return c.banco.etapas.executar(acao, pedido, () => true);
  };
  const resposta = await trocarEtapaComConfiguracoes({ id: "louvor" }, { etapas });
  assert.deepEqual(resposta, { estado: "recusado", motivo: "conflito_revisao" });
  assert.equal(await c.atual(), "passagem-de-som");
  assert.deepEqual(await c.escritas(), []);
});

test("mudança na escala durante a carga permite confirmar a etapa", async (t) => {
  const c = await preparado(t, { atrasoMs: 400 });
  await c.vincular(1, "snapshot", "Louvor");
  const troca = c.trocar();
  while (!c.simulador.comandos.length) await esperar(5, undefined, { signal: t.signal });
  c.banco.eventos.adicionarPapelParticipante("ev-1", "p-musico", "dirigente");
  assert.equal((await troca).estado, "etapa_trocada");
  assert.equal(await c.atual(), "louvor");
  assert.deepEqual(await c.escritas(), [SNAPSHOT]);
});
