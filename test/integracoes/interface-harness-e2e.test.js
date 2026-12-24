import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { criarAcessoPorContexto } from "../../src/aplicacao/operacoes/acesso-concessoes.js";
import { executarFaderEnvioSimulado } from "../../src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js";
import { executarMuteEnvio } from "../../src/aplicacao/operacoes/executar-mute-envio.js";
import { executarFilaSimulada } from "../../src/harness/executar-fila-simulada.js";
import { preflightLoteProposto } from "../../src/harness/preflight-lote-proposto.js";
import { DespachanteOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarFaderSimulado } from "../../src/integracoes/fader-simulada.js";
import { criarMesaSimulada } from "../../src/integracoes/mesa-simulada.js";
import { criarPersistenciaAcessoSQLite } from "../../src/integracoes/persistencia-acesso-sqlite.js";

const ESCOPO = "interface-fixture";
const ALVO = Object.freeze({ mesa: "mesa-interface", canal: "canal-interface", saida: "aux-interface" });
const UNIDADE = "unidade-interface-fixture";
const ATOR = "operador-interface-fixture";
const CONTEXTO = "evento-interface-fixture";
const PEDIDO = Object.freeze({
  versao: "harness.v1",
  pedido_id: "pedido-interface-1",
  texto: "defina nível e mute",
  origem: "texto",
  origem_voz: null,
  provedor: "fixture-local",
  consentimento_id: "consentimento-interface-1",
  retrato_id: "retrato-interface-1",
  catalogo_versao: "catalogo-interface-1",
});

function referencia(tipo, id) {
  return { tipo, id, escopo: ESCOPO };
}

function acaoNivel(posicao, valor) {
  return {
    posicao,
    operacao_id: "nivel_envio",
    parametros: {
      mesa: referencia("modelo.equipamento_mesa", ALVO.mesa),
      canal: referencia("modelo.canal", ALVO.canal),
      saida: referencia("modelo.saida_digital", ALVO.saida),
      nivel: { valor, unidade: UNIDADE },
    },
    trecho: `defina o nível em ${valor}`,
  };
}

function acaoMute(posicao, mute = true) {
  return {
    posicao,
    operacao_id: "mute_envio",
    parametros: {
      mesa: referencia("modelo.equipamento_mesa", ALVO.mesa),
      canal: referencia("modelo.canal", ALVO.canal),
      saida: referencia("modelo.saida_digital", ALVO.saida),
      mute,
    },
    trecho: mute ? "silencie o envio" : "ative o envio",
  };
}

function criarEntrada(acoes) {
  return {
    pedido: { ...PEDIDO },
    contexto: {
      versao: "harness.v1",
      retrato_id: PEDIDO.retrato_id,
      gerado_em: "2026-11-28T14:00:00Z",
      completude: "completa_no_escopo",
      escopo: ESCOPO,
      entidades: [
        { ref: referencia("modelo.equipamento_mesa", ALVO.mesa), fonte: { origem: "cadastro", revisao: "m1", observado_em: null }, atributos: {}, relacoes: [] },
        { ref: referencia("modelo.canal", ALVO.canal), fonte: { origem: "cadastro", revisao: "c1", observado_em: null }, atributos: {}, relacoes: [] },
        { ref: referencia("modelo.saida_digital", ALVO.saida), fonte: { origem: "cadastro", revisao: "s1", observado_em: null }, atributos: {}, relacoes: [] },
      ],
      observacoes: [],
    },
    catalogo: {
      versao: PEDIDO.catalogo_versao,
      completude: "completa_no_escopo",
      operacoes: [
        {
          id: "nivel_envio",
          descricao: "Definir nível absoluto do envio.",
          parametros: [
            { nome: "mesa", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.equipamento_mesa" } },
            { nome: "canal", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.canal" } },
            { nome: "saida", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.saida_digital" } },
            { nome: "nivel", tipo: "objeto", obrigatorio: true, restricoes: { schema: {
              type: "object", properties: { valor: { type: "number" }, unidade: { type: "string" } },
              required: ["valor", "unidade"], additionalProperties: false,
            } } },
          ],
          efeito: "mesa", capacidade: "fixture.nivel_envio", confirmacao: "politica_local", revisao_exigida: true,
        },
        {
          id: "mute_envio",
          descricao: "Definir mute do envio.",
          parametros: [
            { nome: "mesa", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.equipamento_mesa" } },
            { nome: "canal", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.canal" } },
            { nome: "saida", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.saida_digital" } },
            { nome: "mute", tipo: "booleano", obrigatorio: true, restricoes: {} },
          ],
          efeito: "mesa", capacidade: "fixture.mute_envio", confirmacao: "politica_local", revisao_exigida: true,
        },
      ],
    },
    resultado: {
      versao: PEDIDO.versao,
      pedido_id: PEDIDO.pedido_id,
      retrato_id: PEDIDO.retrato_id,
      catalogo_versao: PEDIDO.catalogo_versao,
      tipo: "proposta",
      acoes,
      esclarecimento: null,
      erro: null,
    },
  };
}

function prepararAmbiente(t, { permissoes = ["nivel_envio", "mute_envio"], consentido = true, falharMuteAposAplicar = false } = {}) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const acl = criarPersistenciaAcessoSQLite(db);
  for (const permissao of permissoes) {
    acl.conceder({ papel: "operador", permissao, contexto: CONTEXTO, escopo: ALVO });
  }

  const contextoConfiavel = Object.freeze({ fonte: "tui-fixture" });
  const acesso = criarAcessoPorContexto(contextoConfiavel, {
    resolverIdentidade: async (contexto) => contexto === contextoConfiavel
      ? { ator: ATOR, contexto: CONTEXTO }
      : null,
    mapearPermissao: async (operacao) => ["nivel_envio", "mute_envio"].includes(operacao) ? operacao : null,
    carregarPolitica: async ({ contexto }) => ({
      papeis: ["operador"],
      regras: acl.listar({ papeis: ["operador"], contexto }),
    }),
  });

  const faderInterno = criarFaderSimulado([{
    alvo: ALVO,
    nivel: { valor: 0, unidade: UNIDADE },
    capacidade: { suportado: true, unidade: UNIDADE, minimo: -20, maximo: 5 },
  }]);
  const muteInterno = criarMesaSimulada([{ alvo: ALVO, mute: false, suportado: true }]);
  const contagem = { dispatches: [], autorizacoesFila: 0, autorizarHandler: 0, handlerExecutar: 0 };
  const consentimentosExplicitamenteConcedidos = new Set(consentido ? [PEDIDO.consentimento_id] : []);

  const despachanteInterface = new DespachanteOperacoes([
    {
      id: "nivel_envio",
      autorizar: async ({ ator, operacao, parametros }) => {
        contagem.autorizarHandler += 1;
        const alvo = { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id };
        return ator === ATOR && acesso.permite({ operacao, alvo });
      },
      executar: async ({ ator, parametros }) => {
        contagem.handlerExecutar += 1;
        return executarFaderEnvioSimulado({
          ator,
          alvo: { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id },
          nivel: parametros.nivel,
          acesso,
          mesa: faderInterno,
        });
      },
    },
    {
      id: "mute_envio",
      autorizar: async ({ ator, operacao, parametros }) => {
        contagem.autorizarHandler += 1;
        const alvo = { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id };
        return ator === ATOR && acesso.permite({ operacao, alvo });
      },
      executar: async ({ ator, parametros }) => {
        contagem.handlerExecutar += 1;
        const mesa = {
          observar: (alvo) => muteInterno.observar(alvo),
          aplicarMute: async (pedido) => {
            const resultado = await muteInterno.aplicarMute(pedido);
            if (falharMuteAposAplicar) throw new Error("resposta simulada perdida");
            return resultado;
          },
        };
        return executarMuteEnvio({
          ator,
          alvo: { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id },
          mute: parametros.mute,
          acesso,
          mesa,
        });
      },
    },
  ]);

  function traduzirRetornoInterface(resposta) {
    if (resposta.estado === "negado") return { estado: "negado" };
    if (resposta.estado !== "executado") return { estado: "falha" };
    const resultado = resposta.resultado;
    if (resultado?.estado === "aplicado_simulado") return { estado: "concluido", retorno: resultado };
    if (resultado?.estado === "resultado_desconhecido") return { estado: "resultado_desconhecido" };
    if (resultado?.estado === "negado") return { estado: "negado" };
    return { estado: "falha" };
  }

  async function executar(entrada) {
    if (!consentimentosExplicitamenteConcedidos.has(entrada.pedido.consentimento_id)) {
      return { consentimentoValido: false, fila: { estado: "recusado", resultados: [] } };
    }
    const preflight = preflightLoteProposto(entrada);
    const fila = await executarFilaSimulada(preflight, {
      autorizarAcao: async (acao) => {
        contagem.autorizacoesFila += 1;
        const parametros = acao.parametros;
        const alvo = { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id };
        return acesso.permite({ operacao: acao.operacao_id, alvo });
      },
      despachantes: Object.fromEntries(["nivel_envio", "mute_envio"].map((operacao) => [operacao, async (acao) => {
        contagem.dispatches.push(acao.operacao_id);
        const resposta = await despachanteInterface.despachar({
          ator: ATOR,
          operacao: acao.operacao_id,
          parametros: acao.parametros,
        });
        return traduzirRetornoInterface(resposta);
      }])),
    });
    return { consentimentoValido: true, preflight, fila };
  }

  return {
    acl,
    executar,
    faderInterno,
    muteInterno,
    contagem,
  };
}

test("interface dispatcher conduz fader e mute com consentimento e ACL SQLite", async (t) => {
  const ambiente = prepararAmbiente(t);
  const execucao = await ambiente.executar(criarEntrada([acaoNivel(1, -5), acaoMute(2)]));

  assert.equal(execucao.consentimentoValido, true);
  assert.equal(execucao.preflight.valido, true);
  assert.equal(execucao.fila.estado, "concluido");
  assert.deepEqual(ambiente.contagem.dispatches, ["nivel_envio", "mute_envio"]);
  assert.equal(ambiente.contagem.autorizacoesFila, 2);
  assert.equal(ambiente.contagem.autorizarHandler, 2);
  assert.equal(ambiente.contagem.handlerExecutar, 2);
  assert.deepEqual(ambiente.faderInterno.consultarParaTeste(ALVO).nivel, { valor: -5, unidade: UNIDADE });
  assert.equal(ambiente.muteInterno.consultarParaTeste(ALVO).mute, true);
});

test("ACL da interface nega mute após fader e fila preserva primeiro efeito sem rollback", async (t) => {
  const ambiente = prepararAmbiente(t, { permissoes: ["nivel_envio"] });
  const execucao = await ambiente.executar(criarEntrada([acaoNivel(1, -5), acaoMute(2), acaoNivel(3, 4)]));

  assert.equal(execucao.preflight.valido, true);
  assert.equal(execucao.fila.estado, "recusado");
  assert.equal(execucao.fila.resultados.length, 1);
  assert.deepEqual(ambiente.contagem.dispatches, ["nivel_envio"]);
  assert.equal(ambiente.contagem.autorizacoesFila, 2);
  assert.equal(ambiente.contagem.autorizarHandler, 1);
  assert.equal(ambiente.contagem.handlerExecutar, 1);
  assert.deepEqual(ambiente.faderInterno.consultarParaTeste(ALVO).nivel, { valor: -5, unidade: UNIDADE });
  assert.equal(ambiente.muteInterno.consultarParaTeste(ALVO).mute, false);
});

test("resultado desconhecido do handler interrompe sem despacho da terceira ação", async (t) => {
  const ambiente = prepararAmbiente(t, { falharMuteAposAplicar: true });
  const execucao = await ambiente.executar(criarEntrada([acaoNivel(1, -5), acaoMute(2), acaoNivel(3, 4)]));

  assert.equal(execucao.fila.estado, "falha");
  assert.deepEqual(execucao.fila.resultados.map((item) => [item.posicao, item.resposta.estado]), [
    [1, "concluido"], [2, "resultado_desconhecido"],
  ]);
  assert.deepEqual(ambiente.contagem.dispatches, ["nivel_envio", "mute_envio"]);
  assert.deepEqual(ambiente.faderInterno.consultarParaTeste(ALVO).nivel, { valor: -5, unidade: UNIDADE });
  assert.equal(ambiente.muteInterno.consultarParaTeste(ALVO).mute, true);
});

test("sem consentimento explícito não chega ao preflight, ACL nem dispatcher", async (t) => {
  const ambiente = prepararAmbiente(t, { consentido: false });
  const execucao = await ambiente.executar(criarEntrada([acaoNivel(1, -5), acaoMute(2)]));

  assert.deepEqual(execucao, { consentimentoValido: false, fila: { estado: "recusado", resultados: [] } });
  assert.deepEqual(ambiente.contagem, { dispatches: [], autorizacoesFila: 0, autorizarHandler: 0, handlerExecutar: 0 });
  assert.equal(ambiente.faderInterno.consultarParaTeste(ALVO).nivel.valor, 0);
  assert.equal(ambiente.muteInterno.consultarParaTeste(ALVO).mute, false);
});

test("dispatcher protege parâmetros contra alteração entre autorização e execução", async () => {
  let parametrosExecutados;
  const parametros = { nivel: { valor: -5, unidade: UNIDADE } };
  const dispatcher = new DespachanteOperacoes([{
    id: "nivel_envio",
    autorizar: async ({ parametros: autorizados }) => {
      autorizados.nivel.valor = 4;
      return true;
    },
    executar: async ({ parametros: executados }) => {
      parametrosExecutados = structuredClone(executados);
      return { estado: "aplicado_simulado" };
    },
  }]);

  const resposta = await dispatcher.despachar({
    ator: ATOR,
    operacao: "nivel_envio",
    parametros,
  });

  assert.equal(resposta.estado, "executado");
  assert.deepEqual(parametrosExecutados, { nivel: { valor: -5, unidade: UNIDADE } });
});
