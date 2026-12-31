import test from "node:test";
import assert from "node:assert/strict";
import { medirPedido } from "../../../../src/aplicacao/casos-de-uso/voz/apoio/medicao-do-pedido.js";
import { executarPlanoDoLaco } from "../../../../src/aplicacao/casos-de-uso/voz/executar-pedido-pelo-laco.js";
import { avaliarComandos } from "../../../../src/dominio/analise/comandos-voz.js";
import { criarRegistroOperacional } from "../../../../src/dominio/analise/registro-operacional.js";
import { executarFilaSimulada } from "../../../../src/harness/executar-fila-simulada.js";

const FALA = { fala: 1, fila: 0, transcricao: 1, transcritoEm: 0, chegou: 0, saturado: false };
let pedidos = 0;

/** A linha como o histórico a guarda, já com grupo e indícios. */
async function registrar({ tipo = "som", acoes = ["x", "x"], executar, chamadas = [], etapa = "conferencia", ...extras }) {
  const medicao = medirPedido({ fala: FALA, escuta: {}, agora: () => performance.now() });
  medicao.definirTipo(tipo);
  medicao.propor(acoes.map((operacao) => ({ operacao, origem: "interprete" })));
  medicao.entrar(etapa);
  for (const chamada of chamadas) medicao.chamada({ provedor: "jev", desfecho: "interpretado", duracao_ms: 1, ...chamada });
  let resultado = extras.resultado;
  if (executar) {
    try { resultado = await medicao.executar(executar); } catch { resultado = { estado: "falha_execucao" }; }
  }
  const linha = medicao.linha({ pedidoId: `p${pedidos += 1}`, data: "2026-12-30T12:00:00.000Z", vinculo: { pessoa: "ana" },
    resultado, divulgado: extras.divulgado });
  return avaliarComandos([criarRegistroOperacional({ ...linha, evento_id: "culto" })])[0];
}
const resumo = ({ grupo, etapa_final, acoes }) => [grupo, etapa_final, acoes.map(({ resultado }) => resultado)];

/** O laço e a fila reais, com o despachante e a autorização do teste. */
function peloLaco(despachante, { autorizar = async () => true, sinal } = {}) {
  const plano = [1, 2].map((posicao) => ({ posicao, operacao_id: "x", parametros: {}, trecho: "t" }));
  return () => executarPlanoDoLaco({ sinal, pedidoId: "p", provedor: "jev", consentimentoId: "c", texto: "t", via: "usb-1", geradoEm: "z",
    contexto: { mapa: { mesa: "m", destinos: {}, canais: {} }, revisoes: { acl: "1" }, catalogo: [] }, acoes: plano }, {
    validar: () => ({ valido: true, plano: { acoes: plano } }),
    async despachar(preflight, signal) {
      return { ...await executarFilaSimulada(preflight, { despachantes: { x: despachante }, autorizarAcao: autorizar, signal, continuarNegados: true }),
        execucoes: [] };
    },
  });
}

test("COMANDO-VOZ-SEM-CONFIRMACAO: execução que para sem retorno não afirma que nada foi tentado", async () => {
  const lancar = async () => { throw new Error("porta fechou"); };
  assert.deepEqual(resumo(await registrar({ executar: peloLaco(lancar) })), ["desconhecido", "execucao", ["desconhecida", "nao_tentada"]]);
  const controle = new AbortController();
  const cancelar = async () => { controle.abort(); throw new Error("cancelado"); };
  assert.deepEqual(resumo(await registrar({ executar: peloLaco(cancelar, { sinal: controle.signal }) })),
    ["desconhecido", "execucao", ["desconhecida", "nao_tentada"]]);
  assert.deepEqual(resumo(await registrar({ executar: lancar })), ["desconhecido", "execucao", ["desconhecida", "nao_tentada"]]);
  assert.deepEqual(resumo(await registrar({ tipo: "leitura", acoes: ["x"], executar: lancar })), ["falhou", "execucao", ["falha"]]);
  const troca = { posicao: 1, operacao: "etapa_trocar", resultado: "falha", motivo: "troca_nao_confirmada" };
  assert.deepEqual(resumo(await registrar({ tipo: "cadastro", acoes: ["etapa_trocar"],
    executar: async () => ({ estado: "falha", motivo: "troca_nao_confirmada", acoes: [troca] }) })), ["desconhecido", "execucao", ["desconhecida"]]);
});

test("COMANDO-VOZ-ETAPA: a recusa de acesso termina na autorização, e etapa não alcançada fica sem tempo", async () => {
  assert.deepEqual(resumo(await registrar({ executar: peloLaco(async () => assert.fail(), { autorizar: async () => false }) })),
    ["recusado", "autorizacao", ["nao_tentada", "nao_tentada"]]);
  const negada = { posicao: 1, operacao: "x", resultado: "recusado", motivo: "negado" };
  const cadastro = await registrar({ tipo: "cadastro", executar: async () => ({ estado: "recusado", motivo: "negado", acoes: [negada],
    pendentes: [{ posicao: 2, operacao: "x", motivo: "dependencia_nao_concluida" }] }) });
  assert.deepEqual([...resumo(cadastro), cadastro.acoes[1].motivo],
    ["recusado", "autorizacao", ["recusada", "nao_tentada"], "dependencia_nao_concluida"]);
  const duvida = await registrar({ tipo: "cadastro", acoes: ["pessoa_cadastrar"], executar: async () => ({ estado: "duvida", motivo: "numero_nao_usado", acoes: [] }) });
  assert.deepEqual([...resumo(duvida), duvida.tempos_ms.execucao], ["nao_entendido", "conferencia", ["duvida"], undefined]);
});

test("COMANDO-VOZ-GRUPO: cancelar depois de concluir é atendido, e desfazer sem ajuste é recusa", async () => {
  const feitas = [1, 2].map((posicao) => ({ posicao, estado: "aplicado_simulado" }));
  assert.equal((await registrar({ executar: async () => ({ estado: "cancelado", acoes: feitas }) })).grupo, "atendido");
  assert.equal((await registrar({ executar: async () => ({ estado: "cancelado", acoes: feitas.slice(0, 1) }) })).grupo, "parcial");
  assert.equal((await registrar({ acoes: ["desfazer_ajuste"],
    executar: async () => ({ estado: "sem_ajuste_para_desfazer", acoes: [{ posicao: 1, estado: "sem_ajuste_para_desfazer" }] }) })).grupo, "recusado");
});

test("COMANDO-VOZ-SEM-CONTEUDO: texto no nome do modelo ou na moeda é omitido sem perder a linha", async () => {
  const { chamadas } = await registrar({ resultado: { estado: "duvida" }, chamadas: [
    { modelo: "aumenta cinco no violão da Bia", custo: { valor: 1, moeda: "violão" } }, { modelo: "x".repeat(201) }, { modelo: "jev-2.1" },
  ] });
  assert.deepEqual(chamadas.map(({ modelo, custo }) => [modelo, custo]), [[undefined, undefined], [undefined, undefined], ["jev-2.1", undefined]]);
});

test("COMANDO-VOZ-CONSULTA-NEGADA: a consulta que a pessoa não recebeu fica recusada", async () => {
  const acoes = [{ posicao: 1, operacao: "x", resultado: "concluido", consulta: { itens: [] } }];
  assert.deepEqual(resumo(await registrar({ tipo: "cadastro", acoes: ["x"], executar: async () => ({ estado: "concluido", acoes }),
    divulgado: { estado: "recusado", motivo: "consulta_nao_autorizada", acoes: [{ posicao: 1, operacao: "x", resultado: "concluido" }] } })),
  ["recusado", "autorizacao", ["recusada"]]);
});

test("COMANDO-VOZ-ETAPAS-JEV: sem resposta à pergunta do canal, a linha mantém a regra que recusou o plano", () => {
  const linhaDepois = (retomada) => {
    const medicao = medirPedido({ fala: FALA, escuta: {}, agora: () => performance.now() });
    medicao.conferir("nivel");
    medicao.suspender();
    medicao.retomar(retomada);
    return medicao.linha({ pedidoId: "p", data: "2026-12-30T12:00:00.000Z", vinculo: { pessoa: "ana" }, resultado: { estado: "duvida" } });
  };
  assert.deepEqual(linhaDepois({ refazer: false }).conferencia, { resultado: "recusada", regra: "nivel" });
  assert.equal(linhaDepois({ refazer: true }).conferencia, undefined);
});
