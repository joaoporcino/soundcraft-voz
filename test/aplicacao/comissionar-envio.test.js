import test from "node:test";
import assert from "node:assert/strict";
import { comissionarEnvio } from "../../src/aplicacao/casos-de-uso/mesa/comissionar-envio.js";

test("se interrompido após o ajuste observado, comissionamento restaura sem comprovar a capacidade", async () => {
  const interrupcao = new AbortController();
  const alvo = { mesa: "mesa-ficticia", revisao: 1, canal: 20, aux: 10 };
  const comandos = [];
  const estado = (valor, revisao) => ({ estado: "observado", geracao: "1", valor, revisao });
  const controle = {
    iniciar: () => true,
    aguardarObservacao: async () => estado(0, "c1"),
    observar: () => estado(0.01, "c2"),
    async aplicar({ valor, sinal }) {
      comandos.push(valor);
      if (valor === 0) assert.equal(sinal, undefined);
      return { estado: "observado", revisao: valor === 0 ? "c3" : "c2" };
    },
    encerrar: async () => "confirmado",
  };
  const observador = {
    iniciar: () => true,
    async aguardarObservacao({ valor }) {
      if (valor === 0.01) {
        interrupcao.abort();
        return null;
      }
      return estado(0, valor === 0 ? "o3" : "o1");
    },
    encerrar: async () => "confirmado",
  };
  const resultado = await comissionarEnvio(
    { alvo, firmware: "3.4.8318-ui24", sinal: interrupcao.signal },
    { controle, observador, fixarGeracoes() {}, contextoValido: () => true, identificar: () => ({}) },
  );
  assert.deepEqual(comandos, [0.01, 0]);
  assert.equal(resultado.estado, "inconclusivo");
  assert.equal(resultado.motivo, "interrompido");
  assert.equal(resultado.restauracao.observador.valor, 0);
  assert.equal(resultado.recuperacao, undefined);
});
