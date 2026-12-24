import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { criarAcessoPorContexto } from "../../src/aplicacao/operacoes/acesso-concessoes.js";
import { executarFaderEnvioSimulado } from "../../src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js";
import { executarMuteEnvio } from "../../src/aplicacao/operacoes/executar-mute-envio.js";
import { executarFilaSimulada } from "../../src/harness/executar-fila-simulada.js";
import { preflightLoteProposto } from "../../src/harness/preflight-lote-proposto.js";
import { criarFaderSimulado } from "../../src/integracoes/fader-simulada.js";
import { criarMesaSimulada } from "../../src/integracoes/mesa-simulada.js";
import { criarPersistenciaAcessoSQLite } from "../../src/integracoes/persistencia-acesso-sqlite.js";

const ESCOPO = "fixture-local";
const ALVO = Object.freeze({ mesa: "mesa-fixture", canal: "canal-fixture", saida: "saida-fixture" });
const UNIDADE = "unidade-fixture";
const PEDIDO = Object.freeze({
  versao: "harness.v1",
  pedido_id: "pedido-fader-mute",
  texto: "ajuste o envio e silencie a contribuição",
  origem: "texto",
  origem_voz: null,
  provedor: "fixture-local",
  consentimento_id: "consentimento-fixture-1",
  retrato_id: "retrato-fixture-1",
  catalogo_versao: "catalogo-fixture-1",
});

function ref(tipo, id) {
  return { tipo, id, escopo: ESCOPO };
}

function criarAcao(posicao, operacao, parametros, trecho) {
  return { posicao, operacao_id: operacao, parametros, trecho };
}

function criarEntrada(acoes) {
  return {
    pedido: { ...PEDIDO },
    contexto: {
      versao: "harness.v1",
      retrato_id: PEDIDO.retrato_id,
      gerado_em: "2026-11-28T12:00:00Z",
      completude: "completa_no_escopo",
      escopo: ESCOPO,
      entidades: [
        { ref: ref("modelo.equipamento_mesa", ALVO.mesa), fonte: { origem: "cadastro", revisao: "m-1", observado_em: null }, atributos: {}, relacoes: [] },
        { ref: ref("modelo.canal", ALVO.canal), fonte: { origem: "cadastro", revisao: "c-1", observado_em: null }, atributos: { codigo: "1" }, relacoes: [] },
        { ref: ref("modelo.saida_digital", ALVO.saida), fonte: { origem: "cadastro", revisao: "s-1", observado_em: null }, atributos: {}, relacoes: [] },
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
          efeito: "mesa",
          capacidade: "fixture.nivel_envio",
          confirmacao: "politica_local",
          revisao_exigida: true,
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
          efeito: "mesa",
          capacidade: "fixture.mute_envio",
          confirmacao: "politica_local",
          revisao_exigida: true,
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
    acl.conceder({ papel: "operador", permissao, contexto: "evento-fixture", escopo: ALVO });
  }

  const contextoConfiavel = Object.freeze({ tokenLocal: "contexto-fixture" });
  const acesso = criarAcessoPorContexto(contextoConfiavel, {
    resolverIdentidade: async (contexto) => contexto === contextoConfiavel
      ? { ator: "operador-fixture", contexto: "evento-fixture" }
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
  const contagem = {
    acessosFila: 0,
    despachos: [],
    faderLeituras: 0,
    faderEscritas: 0,
    muteLeituras: 0,
    muteEscritas: 0,
  };

  const fader = {
    observar: async (alvo) => { contagem.faderLeituras += 1; return faderInterno.observar(alvo); },
    aplicarNivel: async (pedido) => { contagem.faderEscritas += 1; return faderInterno.aplicarNivel(pedido); },
    consultarParaTeste: (alvo) => faderInterno.consultarParaTeste(alvo),
  };
  const mute = {
    observar: async (alvo) => { contagem.muteLeituras += 1; return muteInterno.observar(alvo); },
    aplicarMute: async (pedido) => {
      contagem.muteEscritas += 1;
      const aplicado = await muteInterno.aplicarMute(pedido);
      if (falharMuteAposAplicar) throw new Error("resposta simulada perdida após aplicar");
      return aplicado;
    },
    consultarParaTeste: (alvo) => muteInterno.consultarParaTeste(alvo),
  };

  const consentimentosExplicitamenteConcedidos = new Set(consentido ? [PEDIDO.consentimento_id] : []);
  async function executar(entrada) {
    if (!consentimentosExplicitamenteConcedidos.has(entrada.pedido.consentimento_id)) {
      return { consentimentoValido: false, fila: { estado: "recusado", resultados: [] } };
    }
    const preflight = preflightLoteProposto(entrada);
    const fila = await executarFilaSimulada(preflight, {
      autorizarAcao: async (acao) => {
        contagem.acessosFila += 1;
        const parametros = acao.parametros;
        const alvo = { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id };
        return acesso.permite({ operacao: acao.operacao_id, alvo });
      },
      despachantes: {
        nivel_envio: async (acao) => {
          contagem.despachos.push(acao.operacao_id);
          const parametros = acao.parametros;
          const aplicado = await executarFaderEnvioSimulado({
            ator: "operador-fixture",
            alvo: { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id },
            nivel: parametros.nivel,
            acesso,
            mesa: fader,
          });
          return aplicado.estado === "aplicado_simulado"
            ? { estado: "concluido", retorno: aplicado }
            : { estado: aplicado.estado === "negado" ? "negado" : "falha" };
        },
        mute_envio: async (acao) => {
          contagem.despachos.push(acao.operacao_id);
          const parametros = acao.parametros;
          const aplicado = await executarMuteEnvio({
            ator: "operador-fixture",
            alvo: { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id },
            mute: parametros.mute,
            acesso,
            mesa: mute,
          });
          if (aplicado.estado === "aplicado_simulado") return { estado: "concluido", retorno: aplicado };
          return { estado: aplicado.estado === "negado" ? "negado" : aplicado.estado === "resultado_desconhecido" ? "resultado_desconhecido" : "falha" };
        },
      },
    });
    return { consentimentoValido: true, preflight, fila };
  }

  return { acl, executar, fader, mute, contagem };
}

function acaoNivel(posicao, valor) {
  return criarAcao(posicao, "nivel_envio", {
    mesa: ref("modelo.equipamento_mesa", ALVO.mesa),
    canal: ref("modelo.canal", ALVO.canal),
    saida: ref("modelo.saida_digital", ALVO.saida),
    nivel: { valor, unidade: UNIDADE },
  }, `defina nível ${valor}`);
}

function acaoMute(posicao, mute = true) {
  return criarAcao(posicao, "mute_envio", {
    mesa: ref("modelo.equipamento_mesa", ALVO.mesa),
    canal: ref("modelo.canal", ALVO.canal),
    saida: ref("modelo.saida_digital", ALVO.saida),
    mute,
  }, mute ? "silencie envio" : "ative envio");
}

test("preflight e fila executam fader e mute com consentimento e concessões explícitas em SQLite in-memory", async (t) => {
  const ambiente = prepararAmbiente(t);
  const entrada = criarEntrada([acaoNivel(1, -5), acaoMute(2)]);
  const execucao = await ambiente.executar(entrada);

  assert.equal(execucao.consentimentoValido, true);
  assert.equal(execucao.preflight.valido, true);
  assert.equal(execucao.fila.estado, "concluido");
  assert.deepEqual(execucao.fila.resultados.map((resultado) => resultado.operacao_id), ["nivel_envio", "mute_envio"]);
  assert.deepEqual(ambiente.contagem.despachos, ["nivel_envio", "mute_envio"]);
  assert.equal(ambiente.contagem.acessosFila, 2);
  assert.equal(ambiente.contagem.faderLeituras, 1);
  assert.equal(ambiente.contagem.faderEscritas, 1);
  assert.equal(ambiente.contagem.muteLeituras, 1);
  assert.equal(ambiente.contagem.muteEscritas, 1);
  assert.deepEqual(ambiente.fader.consultarParaTeste(ALVO).nivel, { valor: -5, unidade: UNIDADE });
  assert.equal(ambiente.mute.consultarParaTeste(ALVO).mute, true);
});

test("revogação da permissão de mute interrompe a fila após o fader sem rollback", async (t) => {
  const ambiente = prepararAmbiente(t, { permissoes: ["nivel_envio"] });
  const execucao = await ambiente.executar(criarEntrada([acaoNivel(1, -5), acaoMute(2), acaoNivel(3, 4)]));

  assert.equal(execucao.preflight.valido, true);
  assert.equal(execucao.fila.estado, "recusado");
  assert.equal(execucao.fila.resultados.length, 1);
  assert.deepEqual(ambiente.contagem.despachos, ["nivel_envio"]);
  assert.equal(ambiente.contagem.acessosFila, 2);
  assert.deepEqual(ambiente.fader.consultarParaTeste(ALVO).nivel, { valor: -5, unidade: UNIDADE });
  assert.equal(ambiente.mute.consultarParaTeste(ALVO).mute, false);
  assert.equal(ambiente.contagem.faderEscritas, 1);
  assert.equal(ambiente.contagem.muteEscritas, 0);
});

test("falha depois do mute mantém efeitos simulados conhecidos e não executa ação posterior", async (t) => {
  const ambiente = prepararAmbiente(t, { falharMuteAposAplicar: true });
  const execucao = await ambiente.executar(criarEntrada([acaoNivel(1, -5), acaoMute(2), acaoNivel(3, 4)]));

  assert.equal(execucao.preflight.valido, true);
  assert.equal(execucao.fila.estado, "falha");
  assert.deepEqual(execucao.fila.resultados.map((resultado) => [resultado.posicao, resultado.resposta.estado]), [
    [1, "concluido"], [2, "resultado_desconhecido"],
  ]);
  assert.deepEqual(ambiente.contagem.despachos, ["nivel_envio", "mute_envio"]);
  assert.deepEqual(ambiente.fader.consultarParaTeste(ALVO).nivel, { valor: -5, unidade: UNIDADE });
  assert.equal(ambiente.mute.consultarParaTeste(ALVO).mute, true);
  assert.equal(ambiente.contagem.faderEscritas, 1);
  assert.equal(ambiente.contagem.muteEscritas, 1);
});

test("consentimento ausente no fixture recusa antes de preflight, ACL ou mesa", async (t) => {
  const ambiente = prepararAmbiente(t, { consentido: false });
  const execucao = await ambiente.executar(criarEntrada([acaoNivel(1, -5), acaoMute(2)]));

  assert.deepEqual(execucao, { consentimentoValido: false, fila: { estado: "recusado", resultados: [] } });
  assert.equal(ambiente.contagem.acessosFila, 0);
  assert.deepEqual(ambiente.contagem.despachos, []);
  assert.equal(ambiente.contagem.faderLeituras, 0);
  assert.equal(ambiente.contagem.muteLeituras, 0);
  assert.equal(ambiente.fader.consultarParaTeste(ALVO).nivel.valor, 0);
  assert.equal(ambiente.mute.consultarParaTeste(ALVO).mute, false);
});
