import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { criarAcessoPorContexto } from "../../src/aplicacao/operacoes/acesso-concessoes.js";
import { executarMuteEnvio } from "../../src/aplicacao/operacoes/executar-mute-envio.js";
import { executarFilaSimulada } from "../../src/harness/executar-fila-simulada.js";
import { preflightLoteProposto } from "../../src/harness/preflight-lote-proposto.js";
import { criarTranscritorLocal } from "../../src/integracoes/transcricao-porta.js";
import { criarMesaSimulada } from "../../src/integracoes/mesa-simulada.js";
import { criarPersistenciaAcessoSQLite } from "../../src/integracoes/persistencia-acesso-sqlite.js";

const ESCOPO = "transcricao-fixture-local";
const EVENTO = "evento-transcricao-fixture";
const ATOR = "operador-transcricao-fixture";
const PEDIDO_ID = "pedido-transcricao-fixture";
const RETRATO_ID = "retrato-transcricao-fixture";
const CATALOGO_VERSAO = "catalogo-transcricao-fixture";
const CONSENTIMENTO_ID = "consentimento-processamento-fixture";
const ALVO = Object.freeze({ mesa: "mesa-transcricao", canal: "canal-transcricao", saida: "aux-transcricao" });

function ref(tipo, id) {
  return { tipo, id, escopo: ESCOPO };
}

const ORIGEM_VOZ = Object.freeze(ref("modelo.origem_captura_voz", "microfone-fixture"));

function criarContexto({ modoOrigem = "resolvida" } = {}) {
  const entidades = [
    { ref: ref("modelo.equipamento_mesa", ALVO.mesa), fonte: { origem: "fixture", revisao: "m1", observado_em: null }, atributos: {}, relacoes: [] },
    { ref: ref("modelo.canal", ALVO.canal), fonte: { origem: "fixture", revisao: "c1", observado_em: null }, atributos: {}, relacoes: [] },
    { ref: ref("modelo.saida_digital", ALVO.saida), fonte: { origem: "fixture", revisao: "s1", observado_em: null }, atributos: {}, relacoes: [] },
  ];
  if (modoOrigem === "resolvida") {
    entidades.push({ ref: { ...ORIGEM_VOZ }, fonte: { origem: "fixture", revisao: "mic1", observado_em: null }, atributos: {}, relacoes: [] });
  }
  return {
    versao: "harness.v1",
    retrato_id: RETRATO_ID,
    gerado_em: "2026-11-28T15:00:00Z",
    completude: "completa_no_escopo",
    escopo: ESCOPO,
    entidades,
    observacoes: [],
  };
}

function criarCatalogo() {
  return {
    versao: CATALOGO_VERSAO,
    completude: "completa_no_escopo",
    operacoes: [{
      id: "mute_envio",
      descricao: "Definir mute do envio simulado.",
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
    }],
  };
}

function criarPedido(texto, origemVoz = { ...ORIGEM_VOZ }) {
  return {
    versao: "harness.v1",
    pedido_id: PEDIDO_ID,
    texto,
    origem: "transcricao",
    origem_voz: origemVoz,
    provedor: "motor-fixture-local",
    consentimento_id: CONSENTIMENTO_ID,
    retrato_id: RETRATO_ID,
    catalogo_versao: CATALOGO_VERSAO,
  };
}

function criarResultado(texto) {
  return {
    versao: "harness.v1",
    pedido_id: PEDIDO_ID,
    retrato_id: RETRATO_ID,
    catalogo_versao: CATALOGO_VERSAO,
    tipo: "proposta",
    // Proposta totalmente fake e fixa: não interpreta texto nem usa LLM.
    acoes: [{
      posicao: 1,
      operacao_id: "mute_envio",
      parametros: {
        mesa: ref("modelo.equipamento_mesa", ALVO.mesa),
        canal: ref("modelo.canal", ALVO.canal),
        saida: ref("modelo.saida_digital", ALVO.saida),
        mute: true,
      },
      trecho: texto,
    }],
    esclarecimento: null,
    erro: null,
  };
}

function preparar(t, {
  permitirMute = true,
  consentirProcessamento = true,
  modoOrigem = "resolvida",
  resultadoMotor = { estado: "transcrito", texto: "silencie o envio" },
} = {}) {
  const banco = new DatabaseSync(":memory:");
  t.after(() => banco.close());
  const persistencia = criarPersistenciaAcessoSQLite(banco);
  if (permitirMute) {
    persistencia.conceder({ papel: "operador", permissao: "mute_envio", contexto: EVENTO, escopo: ALVO });
  }
  const contextoConfiavel = Object.freeze({ fixture: "identidade-local" });
  const acesso = criarAcessoPorContexto(contextoConfiavel, {
    resolverIdentidade: async (contexto) => contexto === contextoConfiavel ? { ator: ATOR, contexto: EVENTO } : null,
    mapearPermissao: async (operacao) => operacao === "mute_envio" ? "mute_envio" : null,
    carregarPolitica: async ({ contexto }) => ({
      papeis: ["operador"],
      regras: persistencia.listar({ papeis: ["operador"], contexto }),
    }),
  });
  const mesaInterna = criarMesaSimulada([{ alvo: ALVO, mute: false, suportado: true }]);
  const contagem = { motor: 0, provedorFake: 0, preflight: 0, autorizacoesFila: 0, handlers: 0, leiturasMesa: 0, escritasMesa: 0 };
  const mesa = {
    observar: async (alvo) => { contagem.leiturasMesa += 1; return mesaInterna.observar(alvo); },
    aplicarMute: async (pedido) => { contagem.escritasMesa += 1; return mesaInterna.aplicarMute(pedido); },
    consultarParaTeste: (alvo) => mesaInterna.consultarParaTeste(alvo),
  };
  const transcritor = criarTranscritorLocal({ motor: async () => {
    contagem.motor += 1;
    if (resultadoMotor instanceof Error) throw resultadoMotor;
    return resultadoMotor;
  } });
  const consentimentosDeProcessamento = new Set(consentirProcessamento ? [CONSENTIMENTO_ID] : []);

  async function consultarProvedorFake(texto) {
    contagem.provedorFake += 1;
    return criarResultado(texto);
  }

  async function executar({ consentirTranscricao = true, sinal, origemVoz } = {}) {
    const transcricao = await transcritor.transcrever({
      solicitacao: PEDIDO_ID,
      audio: Object.freeze({ fixture: "payload-opaco" }),
      consentimento: consentirTranscricao,
      signal: sinal,
    });
    if (transcricao.estado !== "transcrito") return { etapa: "transcricao", transcricao };

    const pedido = criarPedido(transcricao.texto, origemVoz === undefined ? { ...ORIGEM_VOZ } : origemVoz);
    // Este consentimento autoriza somente o processamento da solicitação no provedor fake.
    // Não representa aprovação do comando; a execução segue para preflight e fila.
    if (!consentimentosDeProcessamento.has(pedido.consentimento_id)) {
      return { etapa: "consentimento_processamento", transcricao, enviadoAoProvedor: false };
    }
    const contexto = criarContexto({ modoOrigem });
    const catalogo = criarCatalogo();
    const resultado = await consultarProvedorFake(transcricao.texto);
    contagem.preflight += 1;
    const preflight = preflightLoteProposto({ pedido, contexto, catalogo, resultado });
    if (!preflight.valido) return { etapa: "preflight", transcricao, preflight };

    const fila = await executarFilaSimulada(preflight, {
      autorizarAcao: async (acao) => {
        contagem.autorizacoesFila += 1;
        const parametros = acao.parametros;
        return acesso.permite({
          operacao: acao.operacao_id,
          alvo: { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id },
        });
      },
      despachantes: {
        mute_envio: async (acao) => {
          contagem.handlers += 1;
          const parametros = acao.parametros;
          const aplicado = await executarMuteEnvio({
            ator: ATOR,
            alvo: { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id },
            mute: parametros.mute,
            acesso,
            mesa,
          });
          return aplicado.estado === "aplicado_simulado"
            ? { estado: "concluido", retorno: aplicado }
            : { estado: aplicado.estado === "negado" ? "negado" : aplicado.estado === "resultado_desconhecido" ? "resultado_desconhecido" : "falha" };
        },
      },
    });
    return { etapa: "fila", transcricao, preflight, fila };
  }

  return { executar, consultarMute: () => mesaInterna.consultarParaTeste(ALVO), contagem };
}

test("origem verificável, consentimentos separados e proposta fake chegam à fila/mesa simulada", async (t) => {
  const ambiente = preparar(t);
  const resultado = await ambiente.executar({ consentirTranscricao: true });

  assert.equal(resultado.etapa, "fila");
  assert.equal(resultado.transcricao.estado, "transcrito");
  assert.equal(resultado.preflight.valido, true);
  assert.equal(resultado.fila.estado, "concluido");
  assert.equal(resultado.fila.resultados[0].resposta.retorno.estado, "aplicado_simulado");
  assert.deepEqual(ambiente.contagem, { motor: 1, provedorFake: 1, preflight: 1, autorizacoesFila: 1, handlers: 1, leiturasMesa: 1, escritasMesa: 1 });
  assert.equal(ambiente.consultarMute().mute, true);
});

test("consentimento de transcrição ausente impede motor, proposta, preflight, ACL e mesa", async (t) => {
  const ambiente = preparar(t);
  const resultado = await ambiente.executar({ consentirTranscricao: false });

  assert.equal(resultado.etapa, "transcricao");
  assert.equal(resultado.transcricao.estado, "recusado");
  assert.deepEqual(ambiente.contagem, { motor: 0, provedorFake: 0, preflight: 0, autorizacoesFila: 0, handlers: 0, leiturasMesa: 0, escritasMesa: 0 });
  assert.equal(ambiente.consultarMute().mute, false);
});

test("sem fala, falha do motor e cancelamento não produzem proposta", async (t) => {
  for (const { motor, sinal, estado } of [
    { motor: { estado: "sem_fala" }, estado: "sem_fala" },
    { motor: new Error("falha fixture"), estado: "falha" },
    { motor: { estado: "transcrito", texto: "tarde" }, sinal: (() => { const c = new AbortController(); c.abort(); return c.signal; })(), estado: "cancelado" },
  ]) {
    const ambiente = preparar(t, { resultadoMotor: motor });
    const resultado = await ambiente.executar({ sinal });
    assert.equal(resultado.etapa, "transcricao");
    assert.equal(resultado.transcricao.estado, estado);
    assert.equal(ambiente.contagem.preflight, 0);
    assert.equal(ambiente.contagem.autorizacoesFila, 0);
    assert.equal(ambiente.contagem.escritasMesa, 0);
    assert.equal(ambiente.consultarMute().mute, false);
  }
});

test("origem de captura ausente ou não resolvida falha no preflight antes da ACL e mesa", async (t) => {
  const casos = [
    { origemVoz: null, modoOrigem: "resolvida", erro: "origem_voz_ausente" },
    { origemVoz: { ...ORIGEM_VOZ }, modoOrigem: "ausente", erro: "referencia_nao_resolvida" },
  ];
  for (const caso of casos) {
    const ambiente = preparar(t, { modoOrigem: caso.modoOrigem });
    const resultado = await ambiente.executar({ origemVoz: caso.origemVoz });
    assert.equal(resultado.etapa, "preflight");
    assert.equal(resultado.preflight.valido, false);
    assert.equal(resultado.preflight.erro, caso.erro);
    assert.equal(ambiente.contagem.preflight, 1);
    assert.equal(ambiente.contagem.autorizacoesFila, 0);
    assert.equal(ambiente.contagem.handlers, 0);
    assert.equal(ambiente.contagem.leiturasMesa, 0);
    assert.equal(ambiente.contagem.escritasMesa, 0);
    assert.equal(ambiente.consultarMute().mute, false);
  }
});

test("consentimento de processamento ausente impede chamada ao provedor fake", async (t) => {
  const ambiente = preparar(t, { consentirProcessamento: false });
  const resultado = await ambiente.executar();

  assert.equal(resultado.etapa, "consentimento_processamento");
  assert.equal(resultado.transcricao.estado, "transcrito");
  assert.equal(resultado.enviadoAoProvedor, false);
  assert.equal(ambiente.contagem.motor, 1);
  assert.equal(ambiente.contagem.provedorFake, 0);
  assert.equal(ambiente.contagem.preflight, 0);
  assert.equal(ambiente.contagem.autorizacoesFila, 0);
  assert.equal(ambiente.contagem.handlers, 0);
  assert.equal(ambiente.contagem.leiturasMesa, 0);
  assert.equal(ambiente.contagem.escritasMesa, 0);
  assert.equal(ambiente.consultarMute().mute, false);
});

test("ACL nega proposta transcrita antes do handler e de qualquer acesso à mesa", async (t) => {
  const ambiente = preparar(t, { permitirMute: false });
  const resultado = await ambiente.executar();

  assert.equal(resultado.preflight.valido, true);
  assert.equal(resultado.fila.estado, "recusado");
  assert.equal(resultado.fila.parou_em.etapa, "autorizacao");
  assert.equal(ambiente.contagem.autorizacoesFila, 1);
  assert.equal(ambiente.contagem.handlers, 0);
  assert.equal(ambiente.contagem.leiturasMesa, 0);
  assert.equal(ambiente.contagem.escritasMesa, 0);
  assert.equal(ambiente.consultarMute().mute, false);
});
