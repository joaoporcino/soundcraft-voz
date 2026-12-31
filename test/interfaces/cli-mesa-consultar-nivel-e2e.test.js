import assert from "node:assert/strict";
import test from "node:test";
import { criarComposicaoOperacoesMesa } from "../../src/aplicacao/operacoes/acesso-operacoes-mesa.js";
import { criarComposicaoMesaOperacoes } from "../../src/composicao/mesa-operacoes.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { operadorRestrito, preparar, PAR_CANAL } from "../fixtures/cli-mesa-controles.js";

const NIVEIS = { "i.0.mix": 0.62, "i.0.mute": 0, "i.0.aux.0.value": 0.4, "i.0.aux.0.mute": 1 };
const PRINCIPAL = { mesa: "mesa-1", canal: "canal-1", destino: "principal" };
const AUX = { ...PRINCIPAL, destino: "aux-1" };
const NEGADO = { codigo: 1, resultado: { estado: "negado" } };

async function montar(t, sobrescritas = {}) {
  const c = await preparar(t, { sobrescritas: { ...NIVEIS, ...sobrescritas } });
  const mesa = criarComposicaoMesaOperacoes({ consultarConexao: (id) => c.banco.conexaoMesa.consultar(id), prazoObservacaoMs: 1500 });
  t.after(() => mesa.encerrar());
  async function consultar(campos, operador = "dirigente", porta = mesa) {
    let saida = "";
    const codigo = await executarCli(["mesa", "nivel", "consultar",
      ...Object.entries(campos).flatMap(([nome, valor]) => [`--${nome}`, valor]), "--json"], {
      operacoesMesa: criarComposicaoOperacoesMesa({ banco: c.banco, mesa: porta, operador }), cadastros: c.banco,
      stdout: { write: (x) => { saida += x; } }, stderr: { write() {} },
    });
    return { codigo, resultado: saida ? JSON.parse(saida) : null };
  }
  return { ...c, mesaOperacoes: mesa, consultar };
}

const lido = (dados) => ({ codigo: 0, resultado: { estado: "consultado", canal: "canal-1", unidade: "pontos", vinculo_estereo: false, ...dados } });

test("LEITURA-MESA-NIVEL: lê nível e mute na principal e no AUX sem escrever", async (t) => {
  const c = await montar(t);
  assert.deepEqual(await c.consultar(PRINCIPAL), lido({ destino: "principal", nivel: 62, mute: false }));
  assert.deepEqual(await c.consultar(AUX), lido({ destino: "aux-1", nivel: 40, mute: true }));
  assert.deepEqual(await c.escritas(), []);
});

test("LEITURA-MESA-NIVEL: o par estéreo é sinalizado e o AUX em matriz é recusado só no envio", async (t) => {
  const par = await montar(t, PAR_CANAL);
  assert.deepEqual(await par.consultar(PRINCIPAL), lido({ destino: "principal", nivel: 62, mute: false, vinculo_estereo: true }));
  const matriz = await montar(t, { "a.0.matrix": 1 });
  assert.deepEqual(await matriz.consultar(AUX), { codigo: 1, resultado: { estado: "escopo_negado", motivo: "aux_em_modo_matriz" } });
  assert.equal((await matriz.consultar(PRINCIPAL)).resultado.estado, "consultado");
});

test("LEITURA-MESA-NIVEL: sem observação completa responde indisponível, sem valor", async (t) => {
  const c = await montar(t);
  assert.deepEqual(await c.consultar({ ...PRINCIPAL, canal: "canal-99" }),
    { codigo: 1, resultado: { estado: "indisponivel", motivo: "topologia_indisponivel" } });
  const falha = { observar: async () => { throw new Error("caiu"); } };
  assert.deepEqual(await c.consultar(PRINCIPAL, "dirigente", falha),
    { codigo: 1, resultado: { estado: "indisponivel", motivo: "leitura_falhou" } });
});

test("LEITURA-MESA-PERFIS: a permissão de ajustar não concede a de consultar, e a negada não abre conexão", async (t) => {
  const c = await montar(t);
  assert.deepEqual(await c.consultar(AUX, "musico"), NEGADO);
  assert.deepEqual(await c.consultar(PRINCIPAL, "musico"), NEGADO);
  assert.equal(c.simulador.clientes, 0);
  const envio = operadorRestrito(c, [["consultar_nivel_envio_mesa", { alcance: "qualquer" }]]);
  const operador = typeof envio === "string" ? envio : "restrito";
  assert.equal((await c.consultar(AUX, operador)).codigo, 0);
  assert.deepEqual(await c.consultar(PRINCIPAL, operador), NEGADO);
});

test("LEITURA-MESA-ACESSO: a perda de acesso durante a leitura não devolve o valor", async (t) => {
  const c = await montar(t);
  let revogado = false;
  const porta = { async observar(alvo) {
    const retrato = await c.mesaOperacoes.observar(alvo);
    c.banco.acesso.revogar({ papel: "dirigente", permissao: "consultar_nivel_canal_mesa", contexto: "todos-os-eventos",
      escopo: { alcance: "qualquer" } });
    revogado = true;
    return retrato;
  } };
  assert.deepEqual(await c.consultar(PRINCIPAL, "dirigente", porta), NEGADO);
  assert.equal(revogado, true);
});
