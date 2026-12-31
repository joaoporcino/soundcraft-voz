import assert from "node:assert/strict";
import test from "node:test";
import { avaliarConferencia, planosErrados } from "../../src/harness/avaliar-conferencia.js";
import { conferirPlanoNivel } from "../../src/harness/valores-nivel.js";
import { analisarPedidoProcessamento, conferirPlanoProcessamento } from "../../src/harness/valores-processamento.js";
import { CANAIS, DESTINOS, FRASES, RECUSAS_CONHECIDAS } from "../fixtures/frases-conferencia.js";

const identidade = (itens) => Object.fromEntries(itens.map(({ id }) => [id, id]));
const mapa = { canais: identidade(CANAIS), destinos: identidade(DESTINOS) };
/** As duas conferências na ordem do laço de voz. */
const conferir = (texto, acoes, canais = CANAIS) => conferirPlanoNivel({
  texto, acoes, mapa, canais: CANAIS, destinos: DESTINOS, proprio: "aux-1", passo: 5,
}) === undefined && conferirPlanoProcessamento({ analise: analisarPedidoProcessamento(texto), acoes, canais });
const alvos = { canais: CANAIS.map(({ id }) => id), destinos: DESTINOS.map(({ id }) => id) };

test("BATERIA-CONFERENCIA: nenhum plano errado passa, e as frases válidas recusadas são só as conhecidas", () => {
  const { frases, planos_errados, aceitos_indevidos, recusados_sem_necessidade } = avaliarConferencia(FRASES, { conferir, ...alvos });
  assert.deepEqual(aceitos_indevidos, []);
  assert.deepEqual(recusados_sem_necessidade, RECUSAS_CONHECIDAS);
  assert.equal(frases, FRASES.length);
  assert.ok(planos_errados > 500, `${planos_errados} planos errados`);
});

test("BATERIA-CONFERENCIA: uma conferência que aceita ou recusa tudo é reprovada", () => {
  const permissiva = avaliarConferencia(FRASES, { conferir: () => true, ...alvos });
  assert.equal(permissiva.aceitos_indevidos.length, permissiva.planos_errados);
  const fechada = avaliarConferencia(FRASES, { conferir: () => false, ...alvos });
  assert.deepEqual(fechada.recusados_sem_necessidade, FRASES.filter(({ duvida }) => !duvida).map(({ frase }) => frase));
});

test("BATERIA-CONFERENCIA: os erros gerados cobrem canal, retorno, valor, sinal, chave e ação, sem repetir o plano certo", () => {
  const nivel = (canal, variacao) => ({ operacao_id: "ajustar_nivel", parametros: { canal, destino: "aux-1", variacao } });
  const acoes = [nivel("c3", 5), nivel("c5", 2), { operacao_id: "definir_mute", parametros: { canal: "c7", destino: "aux-1", mute: true } }];
  assert.deepEqual([...new Set(planosErrados(acoes, alvos).map(({ erro }) => erro))].sort(),
    ["ação a menos", "canais cruzados", "canal a mais", "canal trocado", "chave invertida", "retorno trocado", "sinal trocado", "valor trocado"]);
  assert.ok(!planosErrados([nivel("c3", 5), nivel("c5", 5)], alvos).some(({ erro }) => erro === "canais cruzados"));
});

test("BATERIA-CONFERENCIA: com um canal dito sem concessão, nenhum plano com processamento passa", () => {
  const processa = (acoes) => acoes.some(({ operacao_id }) => operacao_id.endsWith("_canal_mesa"));
  let conferidos = 0;
  for (const { frase, acoes } of FRASES.filter((caso) => !caso.duvida && processa(caso.acoes))) {
    for (const negado of new Set(acoes.map(({ parametros }) => parametros.canal))) {
      const canais = CANAIS.map((canal) => (canal.id === negado ? { ...canal, id: `sem-concessao:${canal.id}` } : canal));
      for (const plano of [acoes, ...planosErrados(acoes, alvos).map((errado) => errado.acoes)]) {
        // O laço nunca oferece o canal negado ao intérprete.
        if (!processa(plano) || plano.some(({ parametros }) => parametros.canal === negado)) continue;
        conferidos += 1;
        assert.equal(conferir(frase, plano, canais), false, `${frase} sem ${negado}: ${JSON.stringify(plano)}`);
      }
    }
  }
  assert.ok(conferidos > 100, `${conferidos} planos`);
});
