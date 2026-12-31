import test from "node:test";
import assert from "node:assert/strict";
import { executarFaderEnvioSimulado } from "../../src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js";
import { criarFaderSimulado } from "../../src/integracoes/fader-simulada.js";

const alvo = Object.freeze({ mesa: "mesa-fixture", canal: "canal-fixture", saida: "saida-fixture" });
const capacidade = Object.freeze({ suportado: true, unidade: "unidade-simulada", minimo: -20, maximo: 5 });

function cenario() {
  let permissoes = true;
  let leituras = 0;
  let escritas = 0;
  const etapas = [];
  const acesso = {
    permite: async ({ ator, operacao, alvo: destino }) => {
      etapas.push(["autorizar", { ator, operacao, alvo: destino }]);
      return permissoes && ator === "ana" && operacao === "nivel_envio"
        && JSON.stringify(destino) === JSON.stringify(alvo);
    },
  };
  const mesa = criarFaderSimulado([{
    alvo,
    nivel: { valor: 0, unidade: capacidade.unidade },
    capacidade,
  }]);
  const observar = mesa.observar;
  const aplicarNivel = mesa.aplicarNivel;
  mesa.observar = async (destino) => {
    etapas.push(["observar", destino]);
    leituras += 1;
    return observar(destino);
  };
  mesa.aplicarNivel = async (pedido) => {
    etapas.push(["aplicar", pedido]);
    escritas += 1;
    return aplicarNivel(pedido);
  };
  return {
    acesso,
    mesa,
    etapas,
    pedido: () => ({ ator: "ana", alvo, nivel: { valor: -10, unidade: capacidade.unidade }, acesso, mesa }),
    estado: () => ({ ...mesa.consultarParaTeste(alvo), leituras, escritas }),
    revogar: () => { permissoes = false; },
  };
}

test("aplica nível absoluto apenas ao envio autorizado", async () => {
  const c = cenario();
  assert.deepEqual(await executarFaderEnvioSimulado(c.pedido()), { estado: "aplicado_simulado" });
  const permissao = { ator: "ana", operacao: "nivel_envio", alvo };
  assert.deepEqual(c.etapas, [
    ["autorizar", permissao], ["observar", alvo], ["autorizar", permissao],
    ["aplicar", { alvo, nivel: { valor: -10, unidade: capacidade.unidade }, revisao: "1" }],
  ]);
  assert.equal(c.estado().nivel.valor, -10);
  assert.equal(c.estado().revisao, "2");
  assert.equal(c.estado().leituras, 1);
  assert.equal(c.estado().escritas, 1);
});

test("ator de entrada passa pela ACL antes de ler e escrever; ator malformado não chama portas", async () => {
  const c = cenario();
  const ator = Object.freeze({ tipo: "entrada", dispositivo: "Interface", api: "ASIO", via: 2 });
  const chamadas = [];
  c.acesso.permite = async (pedido) => { chamadas.push(pedido); return pedido.ator === ator; };
  assert.equal((await executarFaderEnvioSimulado({ ...c.pedido(), ator })).estado, "aplicado_simulado");
  assert.deepEqual(chamadas.map(({ ator: recebido, operacao, alvo: destino }) => [recebido, operacao, destino]),
    [[ator, "nivel_envio", alvo], [ator, "nivel_envio", alvo]]);
  const recusado = cenario();
  const malformado = { tipo: "entrada", dispositivo: "Interface", api: "ASIO", via: 0 };
  assert.equal((await executarFaderEnvioSimulado({ ...recusado.pedido(), ator: malformado })).estado, "invalido");
  assert.deepEqual(recusado.etapas, []);
  assert.equal(recusado.estado().escritas, 0);
});

test("recusa dados inválidos, permissão ausente e falha do acesso sem leitura/escrita", async () => {
  const c = cenario();
  for (const alteracao of [
    { ator: "" },
    { alvo: { ...alvo, canal: "" } },
    { nivel: { valor: Infinity, unidade: capacidade.unidade } },
  ]) {
    assert.equal((await executarFaderEnvioSimulado({ ...c.pedido(), ...alteracao })).estado, "invalido");
  }
  assert.equal((await executarFaderEnvioSimulado({ ...c.pedido(), ator: "outra" })).estado, "negado");
  c.acesso.permite = async () => { throw new Error("falha do acesso"); };
  assert.equal((await executarFaderEnvioSimulado(c.pedido())).estado, "negado");
  assert.equal(c.estado().leituras, 0);
  assert.equal(c.estado().escritas, 0);

  for (const nivel of [
    { valor: -10, unidade: "outra" },
    { valor: -21, unidade: capacidade.unidade },
  ]) {
    const caso = cenario();
    assert.equal((await executarFaderEnvioSimulado({ ...caso.pedido(), nivel })).estado, "invalido");
    assert.equal(caso.estado().leituras, 1);
    assert.equal(caso.estado().escritas, 0);
  }
});

test("recusa capacidade sem suporte, revisão ausente ou observação indisponível", async () => {
  for (const resposta of [
    null,
    { suportado: false, unidade: capacidade.unidade, minimo: -20, maximo: 5, revisao: "1" },
    { suportado: true, unidade: capacidade.unidade, minimo: -20, maximo: 5, revisao: " " },
  ]) {
    const c = cenario();
    c.mesa.observar = async () => resposta;
    assert.equal((await executarFaderEnvioSimulado(c.pedido())).estado, "indisponivel");
    assert.equal(c.estado().escritas, 0);
  }
  const c = cenario();
  c.mesa.observar = async () => { throw new Error("indisponível"); };
  assert.equal((await executarFaderEnvioSimulado(c.pedido())).estado, "indisponivel");
});

test("getter de retrato que lança é tratado como capacidade indisponível", async () => {
  const c = cenario();
  c.mesa.observar = async () => ({
    get suportado() { throw new Error("retrato inválido"); },
  });
  assert.deepEqual(await executarFaderEnvioSimulado(c.pedido()), { estado: "indisponivel" });
  assert.equal(c.estado().escritas, 0);
});

test("revogação entre leitura e escrita impede alteração", async () => {
  const c = cenario();
  const observar = c.mesa.observar;
  c.mesa.observar = async (destino) => { const valor = await observar(destino); c.revogar(); return valor; };
  assert.equal((await executarFaderEnvioSimulado(c.pedido())).estado, "negado");
  const permissao = { ator: "ana", operacao: "nivel_envio", alvo };
  assert.deepEqual(c.etapas, [["autorizar", permissao], ["observar", alvo], ["autorizar", permissao]]);
  assert.equal(c.estado().escritas, 0);
  assert.equal(c.estado().nivel.valor, 0);
});

test("mudança concorrente da revisão gera conflito sem sobrescrever", async () => {
  const c = cenario();
  const primeiro = c.mesa.aplicarNivel;
  c.mesa.aplicarNivel = async (pedido) => {
    const observacao = await c.mesa.observar(pedido.alvo);
    await primeiro({ ...pedido, revisao: observacao.revisao });
    return primeiro(pedido);
  };
  assert.equal((await executarFaderEnvioSimulado(c.pedido())).estado, "conflito");
  assert.equal(c.estado().nivel.valor, -10);
});

test("cancelamento antes ou após leitura impede escrita", async () => {
  const c = cenario();
  const controle = new AbortController();
  controle.abort();
  assert.equal((await executarFaderEnvioSimulado({ ...c.pedido(), sinal: controle.signal })).estado, "cancelado");
  assert.equal(c.estado().leituras, 0);
  const c2 = cenario();
  const outro = new AbortController();
  const observar = c2.mesa.observar;
  c2.mesa.observar = async (destino) => { const valor = await observar(destino); outro.abort(); return valor; };
  assert.equal((await executarFaderEnvioSimulado({ ...c2.pedido(), sinal: outro.signal })).estado, "cancelado");
  assert.equal(c2.estado().escritas, 0);
});

test("falha após tentativa de escrita retorna resultado desconhecido", async () => {
  const c = cenario();
  const aplicar = c.mesa.aplicarNivel;
  c.mesa.aplicarNivel = async (pedido) => { await aplicar(pedido); throw new Error("resposta perdida"); };
  assert.equal((await executarFaderEnvioSimulado(c.pedido())).estado, "resultado_desconhecido");
  assert.equal(c.estado().nivel.valor, -10);
});

test("duas solicitações com mesma revisão não sobrescrevem", async () => {
  const c = cenario();
  const nivel2 = { valor: 3, unidade: capacidade.unidade };
  const resultados = await Promise.all([
    executarFaderEnvioSimulado(c.pedido()),
    executarFaderEnvioSimulado({ ...c.pedido(), nivel: nivel2 }),
  ]);
  assert.deepEqual(resultados.map((resultado) => resultado.estado).sort(), ["aplicado_simulado", "conflito"]);
  assert.equal(c.estado().revisao, "2");
});
