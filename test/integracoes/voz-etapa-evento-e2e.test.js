import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { criarComposicaoOperacoesMesa } from "../../src/aplicacao/operacoes/acesso-operacoes-mesa.js";
import { criarLacoVozPiloto } from "../../src/composicao/voz-piloto.js";
import { cadastrarPerfis, concederEnvios } from "../fixtures/perfis.js";
import { criarComposicaoProcessamentos } from "../../src/composicao/processamentos.js";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { criarMesaOperacoesSimulada } from "../../src/integracoes/mesa-operacoes-simulada.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { TERMINAL } from "../fixtures/terminal.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { criarPortaMesaPontos } from "../fixtures/porta-mesa-pontos.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { ajuste, criarFala, operacao, resposta } from "../fixtures/fala-pelo-laco.js";

const ENDERECO = "mesa.invalid";
const AUX_BIA = "i.3.aux.9.value";
const MASTER = "i.3.mix";
const CONFIG = {
  mesa: { endereco: ENDERECO, biblioteca: "fork-fixado" },
  pessoas: [
    { id: "bia", nome: "Bia Fictícia", aux_retorno: 10, canal_microfone: 20, canal_usb: 30 },
    { id: "caio", nome: "Caio Fictício", aux_retorno: 9, canal_microfone: 19, canal_usb: 29 },
  ],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
};
const ENVIO_BIA = { mesa: ENDERECO, canal: "canal-4", saida: "aux-10" };
const NO_AUX = [operacao("ajustar_nivel"), ajuste(), operacao("fim")];
const DA_MASTER = "aumenta cinco no violão no master";
const NA_MASTER = [operacao("ajustar_nivel"), ajuste({ destino: "d3" }), operacao("fim")];

const ARMAZENAMENTOS = {
  JSON: {
    perfis: true,
    criar: (pasta) => criarBancoJsonTeste(path.join(pasta, "banco.json")),
    dadosDoEvento: { nome: "Culto" },
    selecionar: (banco, id) => banco.calendario.selecionar(id),
    acl: (banco) => banco.acesso.revisaoAtual(),
  },
  SQLite: {
    criar: (pasta) => criarBancoLocalSQLite(path.join(pasta, "banco.sqlite"), { criar: true }),
    selecionar: (banco, id) => banco.eventos.registrarUltimoEvento(id),
    acl: (banco) => banco.acesso.revisaoAtual(),
  },
};

const revisaoDe = (banco) => {
  const { revisao } = banco.etapas.executar("listar", { evento: "ev" }, () => true);
  return { encarnacao: revisao.encarnacao, revisao: revisao.contador };
};
const trocar = (banco, id) => banco.etapas.executar("trocar", { id }, () => true).estado;
const definirPerfil = (banco, etapa, alvo) => banco.etapas.executar("definir_perfil",
  { evento: "ev", id: etapa, ...alvo, ...revisaoDe(banco) }, () => true).estado;

/**
 * `bia` é música com o próprio AUX; `caio` é o operador de mesa do evento. No JSON, o coral indica para a
 * música o perfil `ouvinte`, sem concessão; o SQLite experimental não grava perfil por etapa.
 */
async function preparar(t, armazenamento, { envolverMesa = (porta) => porta, envolverBanco = (banco) => banco } = {}) {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "soundcraft-voz-etapa-"));
  const banco = armazenamento.criar(pasta);
  t.after(() => {
    banco.fechar?.();
    try { rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows */ }
  });
  for (const id of ["musico-bia", "ouvinte"]) banco.pessoas.cadastrarPapel({ id, codigo: id, nome: id });
  for (const { id, nome } of CONFIG.pessoas) banco.pessoas.cadastrarPessoa({ id, nome });
  cadastrarPerfis(banco);
  concederEnvios(banco, "ev", "musico-bia", [ENVIO_BIA]);
  banco.eventos.criarEvento({ id: "ev", ...armazenamento.dadosDoEvento, participantes: [
    { id: "p-bia", evento: "ev", pessoa: "bia", papeis: ["musico-bia"] },
    { id: "p-caio", evento: "ev", pessoa: "caio", papeis: ["administrador"] },
  ] });
  armazenamento.selecionar(banco, "ev");
  assert.equal(banco.etapas.executar("criar", {
    evento: "ev", id: "coral", nome: "Coral", ...revisaoDe(banco),
  }, () => true).estado, "alterada");
  if (armazenamento.perfis) {
    assert.equal(definirPerfil(banco, "coral", { papel: "musico-bia", perfil: "ouvinte" }), "alterada");
  }

  const simulador = criarMesaUiSimulada({ sobrescritas: { [AUX_BIA]: 0.5, [MASTER]: 0.4 } });
  const porta = await simulador.listen();
  const portaMesa = criarPortaMesaPontos({ porta, chamadas: [] });
  const processamentos = criarComposicaoProcessamentos({
    consultarConexao: () => ({ endereco: `127.0.0.1:${porta}` }), prazoObservacaoMs: 2000, prazoConfirmacaoMs: 2000,
  });
  t.after(async () => {
    await portaMesa.encerrar();
    await processamentos.encerrar();
    await simulador.close();
  });
  const mesa = envolverMesa(portaMesa, banco);
  const laco = criarLacoVozPiloto({
    banco: envolverBanco(banco), mesa, processamentos, registrarUso: () => {}, limiteBytes: 65536, maximoAcoes: 3,
  });
  const falar = criarFala({ arquivo: path.join(pasta, "piloto.json"), laco, config: CONFIG });
  return { banco, pasta, simulador, falar };
}

/** Troca a etapa depois da interpretação e antes do primeiro efeito. */
const antesDoEfeito = (acao) => (laco) => ({
  interpretar: laco.interpretar,
  executar(comando, sinal) { acao(); return laco.executar(comando, sinal); },
});

const recusadaPelaEtapa = (resultado) => {
  assert.equal(resultado.motivo, "perfil_da_etapa");
  assert.match(resultado.explicacao, /etapa atual \(Coral\), vale para você o perfil ouvinte/);
};

test("SQLite: sem perfil por etapa, trocar de etapa mantém o alcance da participação", async (t) => {
  const c = await preparar(t, ARMAZENAMENTOS.SQLite);
  assert.equal(definirPerfil(c.banco, "coral", { papel: "musico-bia", perfil: "ouvinte" }), "recusado");
  assert.equal(trocar(c.banco, "coral"), "etapa_trocada");
  assert.equal((await c.falar(NO_AUX)).resultado.estado, "aplicado_simulado");
  assert.equal(c.simulador.comandos.length, 1);
});

for (const [nome, armazenamento] of Object.entries(ARMAZENAMENTOS)) {
  test(`${nome}: falha ao ler a etapa recusa inclusive o operador de mesa`, async (t) => {
    let falhar = false;
    const c = await preparar(t, armazenamento, { envolverBanco: (banco) => ({
      db: banco.db, pessoas: banco.pessoas, eventos: banco.eventos, acesso: banco.acesso, calendario: banco.calendario,
      etapas: { atual: (evento) => { if (falhar) throw new Error("falha simulada"); return banco.etapas.atual(evento); } },
    }) });
    falhar = true;
    for (const pessoa of ["bia", "caio"]) {
      const { resultado } = await c.falar(pessoa === "bia" ? NO_AUX : NA_MASTER, { pessoa });
      assert.equal(resultado.estado, "recusado");
    }
    assert.deepEqual(c.simulador.comandos, []);
  });
}

for (const [nome, armazenamento] of Object.entries({ JSON: ARMAZENAMENTOS.JSON })) {
  test(`${nome}: o perfil mais restrito da etapa nega o próprio retorno, aceita o operador e voltar devolve`, async (t) => {
    const c = await preparar(t, armazenamento);
    const revisaoAcl = armazenamento.acl(c.banco);

    assert.equal((await c.falar(NO_AUX)).resultado.estado, "aplicado_simulado");
    assert.equal(c.simulador.comandos.length, 1);

    assert.equal(trocar(c.banco, "coral"), "etapa_trocada");
    const negado = await c.falar(NO_AUX);
    assert.equal(negado.resultado.estado, "recusado");
    recusadaPelaEtapa(negado.resultado);
    assert.equal(negado.corpos.length, 0);
    assert.equal(c.simulador.comandos.length, 1);

    assert.equal((await c.falar(NA_MASTER, { pessoa: "caio", frase: DA_MASTER })).resultado.estado, "aplicado_simulado");
    assert.equal(c.simulador.comandos.length, 2);

    assert.equal(trocar(c.banco, "passagem-de-som"), "etapa_trocada");
    assert.equal((await c.falar(NO_AUX)).resultado.estado, "aplicado_simulado");
    assert.equal(c.simulador.comandos.length, 3);
    assert.equal(armazenamento.acl(c.banco), revisaoAcl);
  });

  test(`${nome}: perfil mais restrito trocado no meio do pedido recusa sem escrever na mesa`, async (t) => {
    let restringirNaLeitura = false;
    const c = await preparar(t, armazenamento, { envolverMesa: (porta, banco) => ({
      ...porta,
      async observar(alvo) {
        if (restringirNaLeitura) trocar(banco, "coral");
        return porta.observar(alvo);
      },
    }) });

    const antes = await c.falar(NO_AUX, { intervir: antesDoEfeito(() => trocar(c.banco, "coral")) });
    assert.equal(antes.resultado.estado, "negado");
    recusadaPelaEtapa(antes.resultado);

    trocar(c.banco, "passagem-de-som");
    restringirNaLeitura = true;
    const entre = await c.falar(NO_AUX);
    assert.equal(entre.resultado.estado, "negado");
    recusadaPelaEtapa(entre.resultado);
    assert.deepEqual(c.simulador.comandos, []);
  });
}

test("o perfil da etapa também recusa o filtro que a concessão permite", async (t) => {
  const c = await preparar(t, ARMAZENAMENTOS.JSON);
  const escopo = { mesa: ENDERECO, canal: "canal-4" };
  c.banco.acesso.conceder({ papel: "musico-bia", permissao: "gate_canal_mesa", contexto: "ev", escopo });
  const pedir = (limiar) => c.falar(
    [operacao("gate_canal_mesa"), resposta({ canal: "c1", "limiar-db": "v1" }), operacao("fim")],
    { frase: `abre o gate do canal 4 com limiar de menos ${limiar} dB` },
  );

  assert.equal((await pedir(40)).resultado.estado, "aplicado_simulado");
  assert.equal(c.simulador.comandos.length, 1);
  assert.match(c.simulador.comandos[0], /SETD\^i\.3\.gate\.thresh\^/);

  assert.equal(trocar(c.banco, "coral"), "etapa_trocada");
  const negado = await pedir(30);
  assert.equal(negado.resultado.estado, "recusado");
  recusadaPelaEtapa(negado.resultado);
  assert.equal(negado.corpos.length, 0);
  assert.equal(c.simulador.comandos.length, 1);
});

test("o terminal local não é limitado pelo perfil da etapa", async (t) => {
  const c = await preparar(t, ARMAZENAMENTOS.JSON);
  trocar(c.banco, "coral");
  const alvo = { mesa: "mesa-1", canal: "canal-1", saida: "aux-1" };
  const mesa = criarMesaOperacoesSimulada([
    { alvo, mute: false, nivel: { valor: 0, unidade: "db" }, capacidade: { unidade: "db", minimo: -60, maximo: 10 } },
  ]);
  let stdout = "";
  const codigo = await executarCli(
    ["mesa", "envio", "mute", "--mesa", "mesa-1", "--canal", "canal-1", "--saida", "aux-1", "--mute", "true", "--json"],
    {
      operacoesMesa: criarComposicaoOperacoesMesa({ banco: c.banco, mesa, terminal: TERMINAL }),
      terminal: TERMINAL,
      stdout: { write: (parte) => { stdout += parte; } }, stderr: { write: (parte) => { stdout += parte; } },
    },
  );
  assert.deepEqual([codigo, JSON.parse(stdout)], [0, { estado: "aplicado_simulado" }]);
  assert.equal(mesa.consultarParaTeste(alvo).mute, true);
  assert.ok(readFileSync(path.join(c.pasta, "banco.json"), "utf8").includes('"etapa": "coral"'));
});

test("o perfil indicado na etapa amplia ou restringe o alcance, e voltar de etapa o devolve", async (t) => {
  const c = await preparar(t, ARMAZENAMENTOS.JSON);
  const definir = (etapa, perfil) => c.banco.etapas.executar("definir_perfil",
    { evento: "ev", id: etapa, papel: "musico-bia", perfil, ...revisaoDe(c.banco) }, () => true).estado;
  for (const id of ["bia-passagem", "bia-sem-alcance"]) c.banco.pessoas.cadastrarPapel({ id, codigo: id, nome: id });
  const conceder = (permissao, escopo) => c.banco.acesso.conceder({ papel: "bia-passagem", permissao, contexto: "ev", escopo });
  conceder("nivel_envio_mesa", ENVIO_BIA);
  conceder("nivel_canal_mesa", { mesa: ENDERECO, canal: "canal-4" });
  assert.equal(c.banco.etapas.executar("criar",
    { evento: "ev", id: "louvor", nome: "Louvor", ...revisaoDe(c.banco) }, () => true).estado, "alterada");

  // Passagem de som: o perfil indicado vale no lugar do papel e, aqui, alcança mais que ele.
  assert.equal((await c.falar(NO_AUX)).resultado.estado, "aplicado_simulado");
  assert.equal(definir("passagem-de-som", "bia-passagem"), "alterada");
  // Para a bia, a master é o segundo destino da projeção.
  const naMaster = [operacao("ajustar_nivel"), ajuste({ destino: "d2" }), operacao("fim")];
  const amplo = await c.falar(naMaster, { frase: DA_MASTER });
  assert.equal(amplo.resultado.estado, "aplicado_simulado", JSON.stringify(amplo.resultado));
  assert.deepEqual(c.simulador.comandos.slice(1), [`3:::SETD^${MASTER}^0.45`]);

  // Um perfil sem concessão: o papel de base não vale nela.
  assert.equal(definir("louvor", "bia-sem-alcance"), "alterada");
  assert.equal(trocar(c.banco, "louvor"), "etapa_trocada");
  const negado = await c.falar(NO_AUX);
  assert.equal(negado.resultado.estado, "recusado");
  assert.equal(negado.resultado.motivo, "perfil_da_etapa");
  assert.match(negado.resultado.explicacao, /etapa atual \(Louvor\), vale para você o perfil bia-sem-alcance/);
  assert.equal(c.simulador.comandos.length, 2);

  // Outra etapa com perfil que alcança: vale o perfil, sem precisar do operador.
  assert.equal(definir("coral", "bia-passagem"), "alterada");
  assert.equal(trocar(c.banco, "coral"), "etapa_trocada");
  assert.equal((await c.falar(NO_AUX)).resultado.estado, "aplicado_simulado");
  assert.equal(c.simulador.comandos.length, 3);

  assert.equal(trocar(c.banco, "passagem-de-som"), "etapa_trocada");
  assert.equal((await c.falar(naMaster, { frase: DA_MASTER })).resultado.estado, "aplicado_simulado");
  assert.equal(c.simulador.comandos.length, 4);
});

test("o perfil da pessoa prevalece sobre o do papel, voltar de etapa o devolve e a troca no meio nega", async (t) => {
  const c = await preparar(t, ARMAZENAMENTOS.JSON);
  c.banco.pessoas.cadastrarPapel({ id: "bia-solo", codigo: "bia-solo", nome: "bia-solo" });
  c.banco.acesso.conceder({ papel: "bia-solo", permissao: "nivel_envio_mesa", contexto: "ev", escopo: ENVIO_BIA });
  // No coral o papel dela vale como ouvinte, mas o perfil próprio a mantém no retorno.
  assert.equal(definirPerfil(c.banco, "coral", { pessoa: "bia", perfil: "bia-solo" }), "alterada");
  assert.equal(trocar(c.banco, "coral"), "etapa_trocada");
  assert.equal((await c.falar(NO_AUX)).resultado.estado, "aplicado_simulado");
  assert.equal(c.simulador.comandos.length, 1);

  // Na passagem de som o perfil próprio é sem concessão: só o dela muda, e voltar de etapa devolve.
  assert.equal(definirPerfil(c.banco, "passagem-de-som", { pessoa: "bia", perfil: "ouvinte" }), "alterada");
  const meio = await c.falar(NO_AUX, { intervir: antesDoEfeito(() => trocar(c.banco, "passagem-de-som")) });
  assert.equal(meio.resultado.estado, "negado");
  assert.equal(meio.resultado.motivo, "perfil_da_etapa");
  assert.equal(c.simulador.comandos.length, 1);
  assert.equal(trocar(c.banco, "coral"), "etapa_trocada");
  assert.equal((await c.falar(NO_AUX)).resultado.estado, "aplicado_simulado");
  assert.equal(c.simulador.comandos.length, 2);
});
