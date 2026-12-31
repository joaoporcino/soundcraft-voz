import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { criarGravacoesVoz } from "../../src/composicao/portas-gravacoes-voz.js";
import { VERSAO_GRAVACAO, VERSAO_REVISAO } from "../../src/dominio/analise/gravacao-voz.js";
import { criarArmazemGravacoes } from "../../src/integracoes/gravacoes-voz-locais.js";
import { fala, TAXA } from "../fixtures/audio-sintetico.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

const FRASE = "aumenta cinco no violão no meu retorno";
const FALA = fala(1000);
const FALA_MS = FALA.length / 2 / TAXA * 1000;

/** Banco e pasta temporários, com um pedido gravado e revisado por variação do plano. */
async function preparar(t, { variacoes = [], ambiente = {} } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "soundcraft-avaliacao-voz-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const armazem = criarArmazemGravacoes({ pasta: join(dir, "gravacoes"), conferirPasta: () => undefined });
  await armazem.abrir();
  if (variacoes.length) {
    const pedidos = variacoes.map((variacao, i) => ({
      pedido_id: `pedido-${i}`, inicio_ms: i * FALA_MS, fim_ms: (i + 1) * FALA_MS, desfecho: { estado: "aplicado_simulado" },
      frase: { transcricao: `Mesa de som, ${FRASE}`, texto: FRASE, palavra: "mesa de som" },
      contexto: { tipo: "som", passo: 5,
        alvos: { mesa: "mesa", canais: [{ id: "canal-4", rotulo: "violão" }], destinos: [{ id: "aux-10", rotulo: "meu retorno" }], proprio: "aux-10" },
        plano: [{ posicao: 1, operacao_id: "ajustar_nivel", parametros: { canal: "canal-4", destino: "aux-10", variacao } }] },
    }));
    const dados = { versao: VERSAO_GRAVACAO, gravacao_id: "gravacao-a", modo: "pedidos", situacao: "em_curso",
      iniciado_em: new Date().toISOString(), pessoa_id: "ana", via: 1, pedidos };
    await armazem.criar(dados);
    const audio = await armazem.abrirAudio("gravacao-a", { taxa: TAXA });
    await audio.escrever(Buffer.concat(variacoes.map(() => FALA)));
    await audio.encerrar();
    await armazem.salvar({ ...dados, situacao: "completa" });
    await armazem.salvarRevisao("gravacao-a", { versao: VERSAO_REVISAO, gravacao_id: "gravacao-a",
      marcacoes: pedidos.map(({ pedido_id }) => ({ pedido_id, marcacao: "entendeu_errado", revisado_em: new Date().toISOString() })) });
  }
  const sessoes = [];
  const gravacoes = criarGravacoesVoz({
    banco: criarBancoJsonTeste(join(dir, "cadastro.json")), ambiente, armazem,
    criarSessao(opcoes) {
      const sessao = { opcoes, aberta: true };
      sessoes.push(sessao);
      return { iniciar: async () => ({ estado: "pronto" }), encerrar: async () => { sessao.aberta = false; },
        motor: async () => ({ estado: "transcrito", texto: `Mesa de som, ${FRASE}` }) };
    },
  });
  return { gravacoes, sessoes };
}

test("AVALIACAO-OFFLINE: a montagem local usa as regras da escuta, um transcritor por perfil, e fecha todos", async (t) => {
  const c = await preparar(t, { variacoes: [5, 9],
    ambiente: { SOUNDCRAFT_PYTHON: "python-ficticio", SOUNDCRAFT_PARAKEET_MODELO: "modelo-ficticio" } });
  const resultado = await c.gravacoes.avaliar({ perfis: ["original", "ganho"] });
  assert.equal(resultado.estado, "avaliado", JSON.stringify(resultado));
  // Só o plano igual à frase passa pela conferência; o de nove pontos é recusado.
  assert.deepEqual(resultado.perfis.map(({ perfil, avaliados, pedidos_perdidos, planos_errados_aceitos, sem_conferencia }) =>
    [perfil, avaliados, pedidos_perdidos, planos_errados_aceitos, sem_conferencia]), [["original", 2, 0, 1, 0], ["ganho", 2, 0, 1, 0]]);
  assert.deepEqual(c.sessoes.map(({ opcoes, aberta }) => [opcoes.python, opcoes.modelo, opcoes.perfilAudio, aberta]),
    [["python-ficticio", "modelo-ficticio", "original", false], ["python-ficticio", "modelo-ficticio", "ganho", false]]);
});

test("AVALIACAO-OFFLINE: sem o transcritor configurado, a montagem recusa sem abrir sessão", async (t) => {
  const c = await preparar(t);
  assert.deepEqual(await c.gravacoes.avaliar({}), { estado: "recusado", motivo: "configuracao_voz_incompleta" });
  assert.deepEqual(c.sessoes, []);
});
