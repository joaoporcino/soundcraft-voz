import assert from "node:assert/strict";
import { test } from "node:test";

import { esperadoDaMarcacao, mesmaFala, prepararCaso, resumirAvaliacao } from "../../src/dominio/analise/avaliacao-gravacoes.js";

const contexto = () => ({
  tipo: "som",
  alvos: {
    proprio: "aux-2",
    canais: [
      { id: "canal-3", numero: 3, rotulo: "Violão do Caio ou Caio" },
      { id: "canal-4", numero: 4, rotulo: "Lia (canal 4)" },
    ],
    destinos: [{ id: "aux-2", rotulo: "meu retorno" }, { id: "aux-3", rotulo: "Caio" }, { id: "principal", rotulo: "master" }],
  },
  plano: [{ posicao: 1, operacao_id: "mesa.ajustar_envio", parametros: { canal: "canal-3", destino: "aux-2", nivel: 5 } }],
});

const gravacao = (pedido = {}) => ({
  gravacao_id: "gravacao-0001", pessoa_id: "pessoa-caio", iniciado_em: "2026-12-31T10:00:00Z",
  pedidos: [{
    pedido_id: "pedido-0001", desfecho: { estado: "concluido" },
    frase: { palavra: "mesa de som", texto: "aumenta o violão do caio no meu retorno, caio" }, contexto: contexto(), ...pedido,
  }],
});

const revisao = (marcacao, complemento) => ({
  marcacoes: [{ marcacao, pedido_id: "pedido-0001", revisado_em: "2026-12-31T11:00:00Z", ...(complemento && { complemento }) }],
});

const NOMES = ["Caio Andrade", "Lia", "Violão do Caio", "Microfone de voz"];
const caso = (dados = {}) => prepararCaso({ gravacao: gravacao(), revisao: revisao("certo"), nomes: NOMES, ...dados });

test("GRAVACAO-REVISAO: caso promovido sai sem nome, id nem data", () => {
  const promovido = caso();
  assert.deepEqual(promovido, {
    versao: "soundcraft.caso_voz.v1",
    texto: "aumenta o Canal Alfa no meu retorno, Canal Beta",
    alvos: {
      proprio: "aux-2",
      canais: [
        { id: "canal-3", numero: 3, rotulo: "Canal Alfa ou Canal Beta" },
        { id: "canal-4", numero: 4, rotulo: "Canal Gama (canal 4)" },
      ],
      destinos: [{ id: "aux-2", rotulo: "meu retorno" }, { id: "aux-3", rotulo: "Canal Beta" }, { id: "principal", rotulo: "master" }],
    },
    plano: contexto().plano,
    esperado: "aceitar",
  });
  assert.doesNotMatch(JSON.stringify(promovido), /caio|lia|violão|pedido|pessoa|gravacao|2026/i);
});

test("GRAVACAO-REVISAO: a marcação decide o esperado e ouviu_errado usa a frase corrigida", () => {
  assert.equal(caso({ revisao: revisao("entendeu_errado") }).esperado, "recusar");
  assert.equal(caso({ revisao: revisao("recusou_certo") }).esperado, "recusar");
  const corrigido = caso({ revisao: revisao("ouviu_errado", "Mesa de som, abaixa a Lia") });
  assert.equal(corrigido.texto, "abaixa a Canal Gama");
  assert.equal(corrigido.esperado, "recusar");
});

test("GRAVACAO-REVISAO: nome que sobra na frase ou no plano recusa", () => {
  const sobra = gravacao({ frase: { texto: "aumenta o andrade" } });
  assert.throws(() => caso({ gravacao: sobra }), /nome_na_frase/);
  const noPlano = contexto();
  noPlano.plano[0].parametros.faixa = "tema do Andrade";
  assert.throws(() => caso({ gravacao: gravacao({ contexto: noPlano }) }), /nome_na_frase/);
});

test("GRAVACAO-REVISAO: marcação que não vira caso é recusada", () => {
  assert.throws(() => caso({ revisao: revisao("nao_era_pedido") }), /marcacao_nao_promovivel/);
  assert.throws(() => caso({ revisao: null }), /gravacao_sem_revisao/);
  assert.throws(() => caso({ gravacao: gravacao({ frase: undefined }) }), /conteudo_apagado/);
  assert.throws(() => caso({ gravacao: gravacao({ contexto: undefined }) }), /conteudo_apagado/);
  assert.throws(() => caso({ gravacao: gravacao({ contexto: { ...contexto(), tipo: "cadastro" } }) }), /marcacao_nao_promovivel/);
  assert.throws(() => caso({ gravacao: gravacao({ contexto: { ...contexto(), plano: [] } }) }), /marcacao_nao_promovivel/);
});

test("AVALIACAO-OFFLINE: comparação ignora acento, caixa e pontuação, mas não converte número", () => {
  assert.equal(mesmaFala("Aumenta o  violão, 5!", "aumenta o violao 5"), true);
  assert.equal(mesmaFala("aumenta cinco", "aumenta 5"), false);
});

test("AVALIACAO-OFFLINE: esperado vem da frase, do complemento ou de nenhum pedido", () => {
  const pedido = { frase: { palavra: "mesa de som", palavra_fim: "fim do pedido", texto: "muta o 3" } };
  assert.equal(esperadoDaMarcacao({ marcacao: "certo" }, pedido), "muta o 3");
  assert.equal(esperadoDaMarcacao({ marcacao: "ouviu_errado", complemento: "Mesa de som, muta o 4, fim do pedido" }, pedido), "muta o 4");
  assert.equal(esperadoDaMarcacao({ marcacao: "nao_ouviu", complemento: "muta o 5" }), "muta o 5");
  assert.equal(esperadoDaMarcacao({ marcacao: "nao_era_pedido" }, pedido), null);
  assert.equal(esperadoDaMarcacao({ marcacao: "certo" }, {}), undefined);
});

test("AVALIACAO-OFFLINE: resumo soma por marcação e tira a mediana dos tempos", () => {
  const item = (marcacao, resto) => ({ marcacao, esperado: "a", obtido: "a", sem_fala: 0, ...resto });
  assert.deepEqual(resumirAvaliacao([
    item("entendeu_errado", { conferencia: "aceita", deteccao_ms: 1 }),
    item("certo", { conferencia: "recusada", deteccao_ms: 4 }),
    item("recusou_certo", { conferencia: "aceita", obtido: "b" }),
    item("nao_ouviu", { obtido: undefined, sem_fala: 2 }),
    item("nao_era_pedido", { esperado: null }),
    item("certo", { esperado: undefined, conferencia: "sem_conferencia" }),
  ]), {
    avaliados: 6, pedidos_perdidos: 1, pedidos_a_mais: 1, trechos_sem_fala: 2, transcricoes_diferentes: 1,
    planos_errados_aceitos: 1, planos_certos_recusados: 1, sem_conferencia: 1, sem_frase: 1, tempos_ms: { deteccao: 3 },
  });
});
