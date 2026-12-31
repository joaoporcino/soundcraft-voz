import assert from "node:assert/strict";
import test from "node:test";
import { consultarMesaPorVoz, prepararDivulgacaoConsulta } from "../../src/aplicacao/casos-de-uso/voz/index.js";
import { criarLeituraMesaVoz } from "../../src/composicao/leitura-mesa-voz.js";

const NIVEL = { operacao: "consultar_nivel", canal: "canal-5", destino: "aux-3", campos: ["nivel", "mute"], nome: "Violão" };
const LIDO = { estado: "consultado", nivel: 62.5, unidade: "pontos", mute: false, vinculo_estereo: true };

function portas({ lido = LIDO, permitido = [true], vigente = [true] } = {}) {
  const chamadas = [];
  const proximo = (lista) => () => (lista.length > 1 ? lista.shift() : lista[0]);
  return { chamadas, permitido: proximo(permitido), vigente: proximo(vigente),
    consultar: async () => { chamadas.push("consultar"); return lido; } };
}

test("LEITURA-MESA-ACESSO: sem permissão não lê, e mudança depois da leitura suprime os valores", async () => {
  const negada = portas({ permitido: [false] });
  assert.equal((await consultarMesaPorVoz({ pergunta: NIVEL }, negada)).estado, "negado");
  assert.deepEqual(negada.chamadas, []);

  const mudou = portas({ vigente: [false] });
  const recusada = await consultarMesaPorVoz({ pergunta: NIVEL }, mudou);
  assert.deepEqual([recusada.estado, recusada.motivo, recusada.acoes], ["recusado", "consulta_nao_autorizada", undefined]);

  // Vale depois da leitura e deixa de valer antes de publicar.
  const tardia = prepararDivulgacaoConsulta(await consultarMesaPorVoz({ pergunta: NIVEL }, portas({ vigente: [true, false] })));
  assert.deepEqual([tardia.estado, tardia.motivo], ["recusado", "consulta_nao_autorizada"]);
  assert.doesNotMatch(JSON.stringify(tardia), /62|pontos/);
});

test("LEITURA-MESA-FORMAS: a resposta mostra só o que foi perguntado", async () => {
  const frase = async (pergunta, lido) => (await consultarMesaPorVoz({ pergunta }, portas({ lido }))).acoes[0].consulta.frase;
  assert.equal(await frase(NIVEL), "Canal 5 (Violão), no aux 3: nível 62,5 pontos, mute desligado, par estéreo.");
  assert.equal(await frase({ ...NIVEL, campos: ["mute"] }), "Canal 5 (Violão), no aux 3: mute desligado, par estéreo.");
  const canal = (secao, valor) => frase({ operacao: "controles_canal_mesa", canal: "canal-5", secao },
    { estado: "consultado", controles: { [secao]: valor, outro: { x: 1 } } });
  assert.equal(await canal("pan_canal", { posicao: -30 }), "Pan do canal 5: 30 para a esquerda.");
  assert.equal(await canal("inversao_canal", { invertido: true }), "Polaridade do canal 5: invertida.");
  assert.equal(await canal("delay_canal", { "atraso-ms": 2.5 }), "Atraso do canal 5: 2,5 ms.");
  assert.equal(await frase({ operacao: "controles_grupo_mute_mesa" },
    { estado: "consultado", controles: { 1: { mute: false } }, indisponiveis: { 2: "valor_atual_desconhecido" } }),
  "Nenhum grupo de mute lido está ligado. Sem leitura: 2.");
});

test("LEITURA-MESA-NIVEL: falha ou campo não informado nunca vira valor", async () => {
  for (const [pergunta, lido] of [
    [NIVEL, { estado: "indisponivel", motivo: "leitura_falhou" }],
    [{ operacao: "controles_canal_mesa", canal: "canal-5", nome: "Violão", secao: "ganho_canal" },
      { estado: "consultado", controles: {}, indisponiveis: { ganho_canal: "roteamento_desconhecido" } }],
  ]) {
    const { estado, acoes } = await consultarMesaPorVoz({ pergunta }, portas({ lido }));
    assert.deepEqual([estado, acoes[0].consulta.frase], ["indisponivel", "Não consegui ler o canal 5 (Violão) agora."]);
  }
  assert.deepEqual(await consultarMesaPorVoz({ pergunta: NIVEL, sinal: AbortSignal.abort() }, portas()), { estado: "cancelado" });
});

test("LEITURA-MESA-SEM-AJUSTE: fora da simulação a pergunta é recusada sem tocar a porta", async () => {
  const proibida = () => { throw new Error("porta acionada"); };
  const acesso = { acl: { revalidar: () => true },
    operacoesMesa: { fabricaAcesso: () => ({ permite: () => true }) } };
  const leitura = criarLeituraMesaVoz({ banco: {}, mesa: "mesa", habilitada: false, portas: { mesaOperacoes: { observar: proibida } } });
  const resultado = await leitura.executar({ pergunta: NIVEL, acesso, operador: "bia", revisoes: {} });
  assert.deepEqual([resultado.estado, resultado.motivo], ["indisponivel", "mesa_fora_da_simulacao"]);
});
