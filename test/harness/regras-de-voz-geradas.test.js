import assert from "node:assert/strict";
import test from "node:test";
import * as fc from "fast-check";
import { paraToda } from "../fixtures/entradas-geradas.js";
import { executarOperacaoMesa } from "../../src/aplicacao/operacoes/executor-operacoes-mesa.js";
import { criarMesaOperacoesSimulada } from "../../src/integracoes/mesa-operacoes-simulada.js";
import { criarPlanoAcoes } from "../../src/harness/criar-plano-acoes.js";
import { executarFilaSimulada } from "../../src/harness/executar-fila-simulada.js";
import { conferirPlanoNivel } from "../../src/harness/valores-nivel.js";

const pontos = fc.integer({ min: 0, max: 100 });
const limite = fc.integer({ min: 1, max: 100 });
const SAIDAS = ["principal", "aux-1", "aux-3"];

test("REGRAS-GERADAS: nenhum ajuste sobe além do máximo, passa do passo sem confirmar ou escreve em outra saída", () =>
  paraToda(
    fc.record({ nivelMaster: limite, passoMaster: limite, nivelAuxiliares: limite, passoAuxiliares: limite }),
    fc.record({ maximo: limite, passo: limite }),
    fc.record({ principal: pontos, "aux-1": pontos, "aux-3": pontos }),
    fc.array(fc.record({
      saida: fc.constantFrom(...SAIDAS), confirma: fc.constantFrom(true, false, undefined),
      ajuste: fc.oneof(fc.record({ valor: pontos }), fc.record({ variacao: fc.integer({ min: -100, max: 100 }).filter(Boolean) })),
    }), { minLength: 1, maxLength: 5 }),
    async (grupos, excecao, niveis, pedidos) => {
      const limites = { ...grupos, excecoesAuxiliares: `3=${excecao.maximo}/${excecao.passo}` };
      const regra = { principal: [grupos.nivelMaster, grupos.passoMaster], "aux-1": [grupos.nivelAuxiliares, grupos.passoAuxiliares],
        "aux-3": [excecao.maximo, excecao.passo] };
      const mesa = criarMesaOperacoesSimulada(SAIDAS.map((saida) => ({
        alvo: { mesa: "ui", canal: "canal-1", saida }, mute: false,
        nivel: { valor: niveis[saida], unidade: "pontos" }, capacidade: { unidade: "pontos", minimo: 0, maximo: 100 },
      })));
      const atual = { ...niveis };
      for (const { saida, confirma, ajuste } of pedidos) {
        const escritas = [];
        const confirmados = [];
        await executarOperacaoMesa({
          operacao: "ajustar_nivel", ator: "ana", historico: new Map(), acesso: { permite: async () => true },
          parametros: { mesa: "ui", canal: "canal-1", destino: saida, ...ajuste },
          mesa: { ...mesa, aplicarNivel(pedido) { escritas.push(pedido); return mesa.aplicarNivel(pedido); } },
          limitesNivel: { limites, exigido: true,
            ...(confirma !== undefined && { confirmar: async ({ de, para }) => { confirmados.push([de, para]); return confirma; } }) },
        });
        assert.ok(escritas.length <= 1);
        for (const { alvo, nivel: { valor } } of escritas) {
          const [maximo, passo] = regra[saida];
          assert.equal(alvo.saida, saida);
          assert.ok(valor <= maximo || valor <= atual[saida], `${saida}: ${atual[saida]} para ${valor}, máximo ${maximo}`);
          if (Math.abs(valor - atual[saida]) > passo) assert.deepEqual([confirma, confirmados], [true, [[atual[saida], valor]]]);
          else assert.deepEqual(confirmados, []);
          atual[saida] = valor;
        }
      }
    },
  ));

const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze",
  "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const porExtenso = (n) => n === 100 ? "cem" : n < 20 ? UNIDADES[n] : DEZENAS[Math.floor(n / 10)] + (n % 10 ? ` e ${UNIDADES[n % 10]}` : "");
const CANAIS = [{ id: "canal-3", numero: 3, rotulo: "Violão" }, { id: "canal-7", numero: 7, rotulo: "Baixo" }];
const DESTINOS = [{ id: "aux-1", rotulo: "meu retorno" }, { id: "principal", rotulo: "master" }];
const mapa = { canais: { "canal-3": "canal-3", "canal-7": "canal-7" }, destinos: { "aux-1": "aux-1", principal: "principal" } };
const aceita = (texto, parametros) => conferirPlanoNivel({ texto, mapa, canais: CANAIS, destinos: DESTINOS, proprio: "aux-1",
  acoes: [{ operacao_id: "ajustar_nivel", parametros: { mesa: "m", canal: "canal-3", destino: "aux-1", ...parametros } }] }) === undefined;

test("REGRAS-GERADAS: só passa o plano com o número, o sentido e o alvo ditos, em algarismos ou por extenso", () =>
  paraToda(
    fc.integer({ min: 2, max: 100 }), pontos, fc.boolean(), fc.constantFrom("aumenta", "sobe", "abaixa", "diminui", "coloca"),
    (dito, outro, extenso, verbo) => {
      const numero = extenso ? porExtenso(dito) : String(dito);
      const sinal = ["abaixa", "diminui"].includes(verbo) ? -1 : 1;
      const absoluto = verbo === "coloca";
      const frase = absoluto ? `coloca o violão em ${numero}` : `${verbo} ${numero} no violão`;
      const certo = absoluto ? { valor: dito } : { variacao: sinal * dito };
      assert.ok(aceita(frase, certo), `${frase} deveria valer ${JSON.stringify(certo)}`);
      if (outro !== dito) assert.equal(aceita(frase, absoluto ? { valor: outro } : { variacao: sinal * outro }), false, `${frase} aceitou ${outro}`);
      for (const errado of [absoluto ? { variacao: dito } : { valor: dito }, ...(absoluto ? [] : [{ variacao: -sinal * dito }]),
        { ...certo, canal: "canal-7" }, { ...certo, destino: "principal" }]) {
        assert.equal(aceita(frase, errado), false, `${frase} aceitou ${JSON.stringify(errado)}`);
      }
    },
  ));

// As respostas que deixam a fila seguir pesam mais: sem isso quase não se chega às dependências.
const RESPOSTAS = ["concluido", "concluido", "concluido", "negado", "negado", "negado", "resultado_desconhecido", "falha", "indisponivel",
  "cancelado", "lanca"];

test("REGRAS-GERADAS: a fila nunca repete uma ação, não executa sem autorização e para na perda de confirmação", () =>
  paraToda(
    fc.array(fc.record({ resposta: fc.constantFrom(...RESPOSTAS), autoriza: fc.nat(9).map((n) => n > 0),
      depende: fc.option(fc.nat(7), { nil: undefined }) }),
      { minLength: 1, maxLength: 8 }),
    fc.boolean(),
    async (acoes, continuarNegados) => {
      const plano = criarPlanoAcoes(acoes.map(({ depende }, indice) => ({
        posicao: indice + 1, operacao_id: "som.mute", trecho: `ação ${indice + 1}`,
        parametros: depende !== undefined && indice ? { alvo: { tipo: "modelo.item", acao: (depende % indice) + 1 } } : {},
      })));
      assert.equal(plano.valido, true);
      const despachadas = [];
      // A fila trata exceção do despachante como falha da ação; a violação é guardada e conferida fora dela.
      const violacoes = [];
      const exigir = (valido, motivo) => { if (!valido) violacoes.push(motivo); };
      const concluidas = new Set();
      const resultado = await executarFilaSimulada(plano, {
        continuarNegados, autorizarAcao: ({ posicao }) => acoes[posicao - 1].autoriza,
        despachantes: { "som.mute": ({ posicao, parametros }) => {
          const { resposta, autoriza } = acoes[posicao - 1];
          exigir(autoriza, "sem autorização");
          exigir(posicao > (despachadas.at(-1) ?? 0), "ação repetida ou fora de ordem");
          const anterior = despachadas.length ? acoes[despachadas.at(-1) - 1].resposta : "concluido";
          exigir(anterior === "concluido" || (continuarNegados && anterior === "negado"), `seguiu depois de ${anterior}`);
          if (parametros.alvo) exigir(concluidas.has(parametros.alvo.acao), "dependência não concluída");
          despachadas.push(posicao);
          if (resposta === "lanca") throw new Error("queda");
          if (resposta === "concluido") concluidas.add(posicao);
          return resposta === "concluido" ? { estado: resposta, retorno: true } : { estado: resposta };
        } },
      });
      assert.deepEqual(violacoes, []);
      assert.equal(resultado.estado === "concluido" && !resultado.pendentes, concluidas.size === acoes.length);
    },
  ));
