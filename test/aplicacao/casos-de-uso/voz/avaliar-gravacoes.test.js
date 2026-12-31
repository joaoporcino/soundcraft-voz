import assert from "node:assert/strict";
import { test } from "node:test";

import { avaliarGravacoes } from "../../../../src/aplicacao/casos-de-uso/voz/avaliar-gravacoes.js";
import { criarDetectorDeFala } from "../../../../src/dominio/voz/detector-de-fala.js";
import { amplitudeDe, fala, TAXA } from "../../../fixtures/audio-sintetico.js";

/** Cada fala do áudio sintético dura 1600 ms: 300 de silêncio, 500 de voz e 800 de silêncio. */
const PASSO_MS = 1600;

function gravacao(id, itens) {
  const pedidos = itens.map(({ marcacao }, indice) => ({
    pedido_id: `pedido-${indice}`, inicio_ms: indice * PASSO_MS, fim_ms: (indice + 1) * PASSO_MS, desfecho: { estado: "concluido" },
    frase: { palavra: "mesa de som", texto: `muta o canal ${indice + 1}` }, contexto: { tipo: "som", plano: [{ posicao: indice }] },
    marcacao,
  }));
  return {
    dados: { gravacao_id: id, pedidos },
    revisao: { marcacoes: pedidos.map(({ pedido_id, marcacao }) => ({ pedido_id, marcacao })) },
    audio: { bytes: 1 },
    pcm: Buffer.concat(itens.map(({ amplitude }) => fala(amplitude))),
  };
}

/** Portas falsas: a amplitude da fala escolhe o texto de cada perfil, e o conferidor aceita tudo o que não recusar. */
function portas(gravacoes, textos, { recusados = [], ilegiveis = [] } = {}) {
  const chamadas = { detectores: 0, conferidos: [] };
  let relogio = 0;
  return {
    chamadas,
    armazem: {
      listar: async () => ({ gravacoes, ilegiveis }),
      lerAudio: async (id) => {
        const achada = gravacoes.find(({ dados }) => dados.gravacao_id === id);
        return achada.pcm && { taxa: TAXA, pcm: achada.pcm };
      },
    },
    criarDetector: (opcoes) => { chamadas.detectores += 1; return criarDetectorDeFala(opcoes); },
    transcrever: (perfil) => async ({ pcm }) => {
      const texto = textos[perfil][amplitudeDe(pcm)];
      if (texto instanceof Error) throw texto;
      return texto === undefined ? { estado: "sem_fala" } : { estado: "transcrito", texto };
    },
    conferir: ({ texto }) => {
      chamadas.conferidos.push(texto);
      return recusados.includes(texto) ? { resultado: "recusada", regra: "nivel" } : { resultado: "aceita" };
    },
    agora: () => (relogio += 10),
  };
}

const avaliar = (dependencias, perfis = ["a"]) => avaliarGravacoes({ perfis }, dependencias);

test("AVALIACAO-OFFLINE: acusa um plano errado aceito de propósito", async () => {
  const dependencias = portas(
    [gravacao("gravacao-0001", [{ marcacao: "entendeu_errado", amplitude: 1000 }])],
    { a: { 1000: "Mesa de som, muta o canal 1." } },
  );
  const resultado = await avaliar(dependencias);
  assert.equal(resultado.estado, "avaliado");
  assert.equal(resultado.gravacoes, 1);
  assert.equal(resultado.perfis[0].planos_errados_aceitos, 1);
  assert.equal(resultado.perfis[0].transcricoes_diferentes, 0);
  assert.deepEqual(dependencias.chamadas.conferidos, ["muta o canal 1."]);
});

test("AVALIACAO-OFFLINE: pedido perdido sem palavra, sem fala ou com falha da transcrição", async () => {
  const dependencias = portas(
    [gravacao("gravacao-0001", [
      { marcacao: "certo", amplitude: 1000 }, { marcacao: "certo", amplitude: 2000 },
      { marcacao: "certo", amplitude: 3000 }, { marcacao: "certo", amplitude: 4000 },
    ])],
    { a: { 1000: "muta o canal 1", 2000: new Error("motor"), 4000: "mesa de som muta o canal 4" } },
  );
  const [perfil] = (await avaliar(dependencias)).perfis;
  assert.equal(perfil.avaliados, 4);
  assert.equal(perfil.pedidos_perdidos, 3);
  assert.equal(perfil.trechos_sem_fala, 1);
  assert.deepEqual(dependencias.chamadas.conferidos, ["muta o canal 4"]);
});

test("AVALIACAO-OFFLINE: transcrição diferente e plano certo recusado", async () => {
  const dependencias = portas(
    [gravacao("gravacao-0001", [{ marcacao: "certo", amplitude: 1000 }])],
    { a: { 1000: "mesa de som muta o canal 7" } },
    { recusados: ["muta o canal 7"] },
  );
  const [perfil] = (await avaliar(dependencias)).perfis;
  assert.equal(perfil.transcricoes_diferentes, 1);
  assert.equal(perfil.planos_certos_recusados, 1);
  assert.equal(perfil.pedidos_perdidos, 0);
  assert.ok(perfil.tempos_ms.deteccao > 0 && perfil.tempos_ms.transcricao > 0);
});

test("AVALIACAO-OFFLINE: dois perfis com resultados diferentes reaproveitam a detecção", async () => {
  const dependencias = portas(
    [gravacao("gravacao-0001", [{ marcacao: "certo", amplitude: 1000 }])],
    { a: { 1000: "mesa de som muta o canal 1" }, b: { 1000: "muta o canal 1" } },
  );
  const resultado = await avaliar(dependencias, ["a", "b"]);
  assert.deepEqual(resultado.perfis.map(({ perfil, pedidos_perdidos }) => [perfil, pedidos_perdidos]), [["a", 0], ["b", 1]]);
  assert.equal(dependencias.chamadas.detectores, 1);
});

test("AVALIACAO-OFFLINE: pedido não ouvido na sessão é ouvido a partir da posição marcada", async () => {
  const sessao = gravacao("gravacao-0001", [{ marcacao: "certo", amplitude: 1000 }, { marcacao: "certo", amplitude: 2000 }]);
  sessao.revisao.marcacoes = [{ marcacao: "nao_ouviu", posicao_ms: PASSO_MS, complemento: "mesa de som, muta o canal 9" }];
  const [perfil] = (await avaliar(portas([sessao], { a: { 2000: "mesa de som muta o canal 9" } }))).perfis;
  assert.equal(perfil.avaliados, 1);
  assert.equal(perfil.pedidos_perdidos, 0);
  assert.equal(perfil.transcricoes_diferentes, 0);
});

test("AVALIACAO-OFFLINE: sem revisão, ilegível e cancelada", async () => {
  const semRevisao = { ...gravacao("gravacao-0001", [{ marcacao: "certo", amplitude: 1000 }]), revisao: null };
  const semArquivo = { ...gravacao("gravacao-0002", [{ marcacao: "certo", amplitude: 1000 }]), pcm: undefined };
  const dependencias = portas([semRevisao, semArquivo], { a: {} }, { ilegiveis: ["gravacao-0003"] });
  assert.deepEqual(await avaliar(dependencias), {
    estado: "sem_gravacao_revisada", sem_revisao: 1, ilegiveis: ["gravacao-0003", "gravacao-0002"],
  });
  assert.deepEqual(await avaliarGravacoes({ perfis: ["a"], sinal: AbortSignal.abort() }, dependencias), { estado: "cancelado" });
});
