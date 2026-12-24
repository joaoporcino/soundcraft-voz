import test from "node:test";
import assert from "node:assert/strict";
import { criarSessaoPilotoVoz } from "../../src/aplicacao/casos-de-uso/voz/index.js";

function portas({ carga = { estado: "pronto" }, conecta = true, falhaSincrona = false } = {}) {
  const chamadas = [];
  const falhar = () => { chamadas.push("transcricao.encerrar"); throw new Error("falha"); };
  const sessao = criarSessaoPilotoVoz({
    transcricao: {
      iniciar: async () => { chamadas.push("transcricao.iniciar"); return carga; },
      encerrar: falhaSincrona ? falhar : async () => falhar(),
    },
    mesa: {
      iniciar: () => { chamadas.push("mesa.iniciar"); return conecta; },
      encerrar: async () => { chamadas.push("mesa.encerrar"); return "encerrada"; },
    },
    roteiro: { processarAudio: async () => { chamadas.push("audio"); return { estado: "atendido" }; } },
  });
  return { sessao, chamadas };
}

test("sessão do piloto de voz só atende iniciada e encerra uma vez as duas partes", async () => {
  const { sessao, chamadas } = portas();
  assert.deepEqual(await sessao.processarAudio({}), { estado: "sessao_nao_iniciada" });
  await Promise.all([sessao.iniciar(), sessao.iniciar()]);
  assert.deepEqual(await sessao.processarAudio({}), { estado: "atendido" });
  assert.deepEqual(await sessao.processarCaptura({}), { estado: "recusado", motivo: "captura_indisponivel" });
  const [primeiro, segundo] = await Promise.all([sessao.encerrar(), sessao.encerrar()]);
  assert.deepEqual(primeiro, { transcricao: "incerto", mesa: "encerrada" });
  assert.equal(segundo, primeiro);
  assert.deepEqual(await sessao.processarAudio({}), { estado: "sessao_encerrada" });
  assert.deepEqual(await sessao.iniciar(), { estado: "falha", motivo: "sessao_encerrada" });
  assert.deepEqual(chamadas, ["transcricao.iniciar", "mesa.iniciar", "audio", "transcricao.encerrar", "mesa.encerrar"]);
});

test("sessão do piloto de voz encerra a mesa mesmo com falha síncrona da transcrição", async () => {
  const { sessao, chamadas } = portas({ falhaSincrona: true });
  await sessao.iniciar();
  assert.deepEqual(await sessao.encerrar(), { transcricao: "incerto", mesa: "encerrada" });
  assert.deepEqual(chamadas, ["transcricao.iniciar", "mesa.iniciar", "transcricao.encerrar", "mesa.encerrar"]);
});

test("sessão do piloto de voz não conecta a mesa sem a transcrição pronta", async () => {
  const semCarga = portas({ carga: { estado: "falha", motivo: "carga" } });
  assert.deepEqual(await semCarga.sessao.iniciar(), { estado: "falha", motivo: "carga" });
  assert.deepEqual(semCarga.chamadas, ["transcricao.iniciar"]);
  const semMesa = portas({ conecta: false });
  assert.deepEqual(await semMesa.sessao.iniciar(), { estado: "falha", motivo: "conexao_indisponivel" });
  assert.deepEqual(await semMesa.sessao.processarAudio({}), { estado: "sessao_nao_iniciada" });
});
