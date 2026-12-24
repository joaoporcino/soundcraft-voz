import assert from "node:assert/strict";
import test from "node:test";
import { executarTesteVozPiloto } from "../../../../src/aplicacao/casos-de-uso/voz/index.js";

const pedido = { pessoa: "bia", dispositivo: "7", api: "ASIO", autorizarLocal: true, autorizarJev: true, duracao: 500 };
const vinculo = { id: "bia", canal_microfone: 3, canal_usb: 30, aux_retorno: 10 };
const config = {
  pessoas: [vinculo], fontes: [{ canal: 3 }],
  travas: { passo: 1, passo_maximo: 1, teto: 1, duracao_maxima_fala_ms: 1000 },
};
const alvo = { mesa: "mesa-1", canal: 3, aux: 10, revisao: 2 };
const escolha = { intencao: "aumentar", pessoa: "bia", fonte: 3 };

function portas(comando = escolha) {
  const chamadas = [];
  return {
    chamadas,
    lerConfig: () => ({ config }),
    validarPreparacao: () => true,
    prepararEscolha: () => () => ({ comando }),
    criarTranscricao: () => ({
      iniciar: () => ({ estado: "pronto" }),
      transcrever: () => ({ estado: "transcrito", texto: "aumenta a voz" }),
      encerrar: () => {},
    }),
    capturar(captura) {
      chamadas.push(captura);
      return { estado: "capturado", origem: { indice: 7, nome: "Mic", api: "ASIO" } };
    },
    comissionamento: {
      alvo,
      validar: () => ({ alvo }),
      executar(dados) {
        chamadas.push(dados);
        return { estado: "comprovado" };
      },
    },
  };
}

test("comissionamento exige vínculo, fonte única e travas de um ponto antes de capturar", async () => {
  const deps = portas();
  for (const alteracao of [
    { pessoas: [{ ...vinculo, aux_retorno: 9 }] }, { pessoas: [{ ...vinculo, canal_microfone: 4 }] },
    { fontes: [{ canal: 4 }] }, { fontes: [{ canal: 3 }, { canal: 4 }] },
    ...["passo", "passo_maximo", "teto"].map((campo) => ({ travas: { ...config.travas, [campo]: 2 } })),
  ]) {
    deps.lerConfig = () => ({ config: { ...config, ...alteracao } });
    assert.deepEqual(await executarTesteVozPiloto(pedido, deps), { estado: "configuracao_invalida" });
  }
  assert.deepEqual(deps.chamadas, []);
});

test("só a escolha de aumentar da pessoa e do canal combinados comissiona o alvo autorizado", async () => {
  for (const alteracao of [{ intencao: "diminuir" }, { pessoa: "caio" }, { fonte: 4 }]) {
    const deps = portas({ ...escolha, ...alteracao });
    const resultado = await executarTesteVozPiloto(pedido, deps);
    assert.equal(resultado.motivo, "escolha_fora_do_comissionamento");
    assert.equal(resultado.estado, "recusado");
    assert.deepEqual(deps.chamadas, [{ dispositivo: "7", api: "ASIO", canal: 30, taxa: undefined, duracao: 500 }]);
  }
  const deps = portas();
  assert.equal((await executarTesteVozPiloto(pedido, deps)).estado, "comprovado");
  assert.deepEqual(deps.chamadas.slice(1), [{ ...alvo, sinal: undefined }]);
});

test("a entrada vinculada sem índice verificado recusa antes da captura", async () => {
  const deps = portas();
  deps.resolverEntrada = () => ({
    estado: "disponivel", vinculo: { via: 30, canalMesa: 3 }, entrada: { identificador: "sem-indice", api: "ASIO" },
  });
  deps.indiceDaDescoberta = () => undefined;
  const resultado = await executarTesteVozPiloto({ ...pedido, dispositivo: undefined, api: undefined }, deps);
  assert.deepEqual(resultado, { estado: "recusado", motivo: "entrada_computador_nao_verificado" });
  assert.deepEqual(deps.chamadas, []);
});
