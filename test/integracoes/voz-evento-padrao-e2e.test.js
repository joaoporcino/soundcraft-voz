import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { criarLacoVozPiloto } from "../../src/composicao/voz-piloto.js";
import { cadastrarPerfis, concederEnvios } from "../fixtures/perfis.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { TERMINAL } from "../fixtures/terminal.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { criarPortaMesaPontos } from "../fixtures/porta-mesa-pontos.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { ajuste, criarFala, operacao } from "../fixtures/fala-pelo-laco.js";

const ENDERECO = "mesa.invalid";
const AUX_BIA = "i.3.aux.9.value";
const MASTER = "i.3.mix";
// Bia é pessoa cadastrada na instalação; a via do Caio não tem pessoa vinculada no cadastro.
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
const MASTER_BIA = { mesa: ENDERECO, canal: "canal-4", saida: "principal" };
const NO_AUX = [operacao("ajustar_nivel"), ajuste()];
const NA_MASTER = [operacao("ajustar_nivel"), ajuste({ destino: "d3" })];
const DA_MASTER = "aumenta cinco no violão no master";
const NOS_DOIS = "aumenta cinco no violão no meu retorno e no master";
const FIM = [operacao("fim")];

/** Banco JSON sem concessão alguma e sem evento selecionado; `ev` só concede o próprio AUX à Bia. */
async function preparar(t, { envolverMesa = (porta) => porta, envolverBanco = (banco) => banco } = {}) {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "soundcraft-voz-padrao-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivoBanco = path.join(pasta, "banco.json");
  const banco = criarBancoJsonTeste(arquivoBanco);
  banco.pessoas.cadastrarPessoa({ id: "bia", nome: "Bia Fictícia" });
  banco.pessoas.cadastrarPapel({ id: "musico-bia", codigo: "musico-bia", nome: "musico-bia" });
  cadastrarPerfis(banco);
  banco.pessoas.associarOpcaoPapel("bia", "administrador");
  banco.eventos.criarEvento({
    id: "ev", nome: "Culto", participantes: [{ id: "p-bia", evento: "ev", pessoa: "bia", papeis: ["musico-bia"] }],
  });

  const simulador = criarMesaUiSimulada({ sobrescritas: { [AUX_BIA]: 0.5, [MASTER]: 0.4 } });
  const porta = await simulador.listen();
  t.after(() => simulador.close());
  const chamadas = [];
  const portaMesa = criarPortaMesaPontos({ porta, chamadas });
  t.after(() => portaMesa.encerrar());
  const mesa = envolverMesa(portaMesa, banco);
  const laco = criarLacoVozPiloto({
    banco: envolverBanco(banco), mesa, registrarUso: () => {}, limiteBytes: 65536, maximoAcoes: 3,
  });
  const falar = criarFala({ arquivo: path.join(pasta, "piloto.json"), laco, config: CONFIG });
  const escritas = () => chamadas.filter(([nome]) => nome !== "observar");
  const documento = () => readFileSync(arquivoBanco, "utf8");
  const concederAoMusico = () => concederEnvios(banco, "ev", "musico-bia", [ENVIO_BIA]);
  return { banco, simulador, chamadas, escritas, falar, arquivoBanco, documento, concederAoMusico };
}

/** Troca o contexto depois da interpretação e antes do primeiro efeito. */
const antesDoEfeito = (trocar) => (laco) => ({
  interpretar: laco.interpretar,
  executar(comando, sinal) { trocar(); return laco.executar(comando, sinal); },
});

test("sem seleção, via com e sem pessoa vinculada ajusta o envio e a master sem gravar na ACL", async (t) => {
  const c = await preparar(t);
  const antes = c.documento();

  const comPessoa = await c.falar([...NO_AUX, ...NA_MASTER, ...FIM], { frase: NOS_DOIS });
  assert.equal(comPessoa.resultado.estado, "aplicado_simulado");
  assert.deepEqual(comPessoa.corpos[0].state.destinos,
    [{ id: "d1", rotulo: "meu retorno", proprio: true }, { id: "d2", rotulo: "retorno 9" }, { id: "d3", rotulo: "master" }]);
  assert.deepEqual(c.escritas(), [
    ["aplicarNivel", ENVIO_BIA, { valor: 55, unidade: "pontos" }],
    ["aplicarNivel", MASTER_BIA, { valor: 45, unidade: "pontos" }],
  ]);

  const semPessoa = await c.falar([
    operacao("ajustar_nivel"), ajuste({ destino: "d2" }), ...NA_MASTER, ...FIM,
  ], { pessoa: "caio", frase: "aumenta cinco no violão no retorno 9 e no master" });
  assert.equal(semPessoa.resultado.motivo, "nada_concedido");
  assert.deepEqual(semPessoa.corpos, []);
  assert.deepEqual(c.simulador.comandos, ["3:::SETD^" + AUX_BIA + "^0.55", "3:::SETD^" + MASTER + "^0.45"]);
  assert.equal(c.documento(), antes);
});

test("com evento selecionado vale só a ACL dele e a via sem vínculo é negada sem escrita", async (t) => {
  const c = await preparar(t);
  c.concederAoMusico();
  c.banco.calendario.selecionar("ev");
  const antes = c.documento();

  const semVinculo = await c.falar([...NO_AUX, ...FIM], { pessoa: "caio" });
  assert.equal(semVinculo.resultado.motivo, "nada_concedido");
  assert.equal(semVinculo.corpos.length, 0);
  const forjado = await c.falar([operacao("ajustar_nivel"), ajuste({ destino: "d3" })]);
  assert.equal(forjado.resultado.estado, "falha");
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(c.simulador.comandos, []);

  const proprio = await c.falar([...NO_AUX, ...FIM]);
  assert.equal(proprio.resultado.estado, "aplicado_simulado");
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${AUX_BIA}^0.55`]);
  assert.equal(c.documento(), antes);
});

test("falha de leitura, documento ausente e evento não encontrado negam sem cair no evento padrão", async (t) => {
  let sumido = false;
  const c = await preparar(t, { envolverBanco: (banco) => ({
    ...banco,
    eventos: { ...banco.eventos,
      consultarEvento: (id) => (sumido ? undefined : banco.eventos.consultarEvento(id)),
      consultarEventoComRevisao: (id) => (sumido ? undefined : banco.eventos.consultarEventoComRevisao(id)),
    },
  }) });
  async function negado() {
    const { resultado, corpos } = await c.falar([...NA_MASTER, ...FIM], { frase: DA_MASTER });
    assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "indisponivel"]);
    assert.equal(corpos.length, 0);
  }
  c.banco.calendario.selecionar("ev");
  sumido = true;
  await negado();
  const integro = c.documento();
  writeFileSync(c.arquivoBanco, "{");
  await negado();
  rmSync(c.arquivoBanco);
  await negado();

  writeFileSync(c.arquivoBanco, integro);
  c.banco.calendario.encerrar({});
  const { resultado } = await c.falar([...NA_MASTER, ...FIM], { frase: DA_MASTER,
    intervir: antesDoEfeito(() => rmSync(c.arquivoBanco)),
  });
  assert.notEqual(resultado.estado, "aplicado_simulado");
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(c.simulador.comandos, []);
});

test("evento selecionado entre a interpretação e o efeito reavalia cada ação e nega o que não permite", async (t) => {
  const c = await preparar(t);
  c.concederAoMusico();
  const trocar = antesDoEfeito(() => c.banco.calendario.selecionar("ev"));

  const master = await c.falar([...NA_MASTER, ...FIM], { frase: DA_MASTER, intervir: trocar });
  assert.equal(master.resultado.estado, "negado");
  assert.deepEqual(c.escritas(), []);

  c.banco.calendario.encerrar({});
  c.banco.pessoas.cadastrarPessoa({ id: "caio", nome: "Caio" });
  c.banco.pessoas.associarOpcaoPapel("caio", "administrador");
  const semVinculo = await c.falar([...NA_MASTER, ...FIM], { frase: DA_MASTER, pessoa: "caio", intervir: trocar });
  assert.equal(semVinculo.resultado.estado, "negado");
  assert.deepEqual(c.escritas(), []);
  assert.deepEqual(c.simulador.comandos, []);

  c.banco.calendario.encerrar({});
  const plano = await c.falar([...NO_AUX, ...NA_MASTER, ...FIM], { frase: NOS_DOIS, intervir: trocar });
  assert.equal(plano.resultado.estado, "negado");
  assert.deepEqual(plano.resultado.acoes.map(({ estado }) => estado), ["aplicado_simulado", "negado"]);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${AUX_BIA}^0.55`]);
});

test("troca de evento entre a leitura da mesa e a escrita nega sem emitir", async (t) => {
  const c = await preparar(t, { envolverMesa: (porta, banco) => ({
    ...porta,
    async observar(alvo) { banco.calendario.selecionar("ev"); return porta.observar(alvo); },
  }) });
  const { resultado } = await c.falar([...NA_MASTER, ...FIM], { frase: DA_MASTER });
  assert.equal(resultado.estado, "negado");
  assert.deepEqual(c.escritas(), []);
  assert.deepEqual(c.simulador.comandos, []);
});

test("com evento, o perfil Administrador dado pelo terminal abre a principal e sem ele nada é enviado", async (t) => {
  const c = await preparar(t);
  c.concederAoMusico();
  c.banco.calendario.selecionar("ev");
  const pedirPerfil = async (acao, pessoa) => {
    let saida = "";
    await executarCli(["pessoa", acao, "--id", pessoa, "--papel", "administrador", "--evento", "ev", "--json"], {
      cadastros: c.banco, terminal: TERMINAL, stdout: { write: (parte) => { saida += parte; } }, stderr: { write() {} },
    });
    return JSON.parse(saida).estado;
  };
  const semPerfil = async () => {
    const { resultado } = await c.falar([...NA_MASTER, ...FIM], { frase: DA_MASTER });
    assert.notEqual(resultado.estado, "aplicado_simulado");
  };

  await semPerfil();
  assert.deepEqual(c.escritas(), []);
  assert.deepEqual(c.simulador.comandos, []);

  assert.equal(await pedirPerfil("associar-papel", "bia"), "papel_associado");
  const antes = c.documento();
  const comPerfil = await c.falar([...NA_MASTER, ...FIM], { frase: DA_MASTER });
  assert.equal(comPerfil.resultado.estado, "aplicado_simulado");
  assert.deepEqual(c.escritas(), [["aplicarNivel", MASTER_BIA, { valor: 45, unidade: "pontos" }]]);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${MASTER}^0.45`]);
  // A consulta não grava concessões.
  assert.equal(c.documento(), antes);

  c.banco.pessoas.cadastrarPessoa({ id: "dora", nome: "Dora Fictícia" });
  c.banco.eventos.adicionarParticipante("ev", { id: "p-dora", pessoa: "dora", papeis: ["administrador"] });
  assert.equal(await pedirPerfil("remover-papel", "bia"), "papel_removido");
  await semPerfil();
  assert.equal(c.simulador.comandos.length, 1);
});

