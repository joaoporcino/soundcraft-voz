/**
 * Reconhece o pedido de nível ou mute em que só falta saber de qual canal se fala. A prova é a própria
 * conferência do plano: o trecho dito passa a nomear cada canal possível e a frase inteira precisa ser aceita.
 * Contrato: docs/especificacoes/harness-interpretacao.md#pergunta-do-canal
 */
import { conferirPlanoNivel } from "./valores-nivel.js";
import { citaProcessamento, converterNumeros, normalizarFala, separar } from "./valores-processamento.js";

/** Mais opções que isso não se leem de relance: o pedido fica na dúvida comum. */
export const MAXIMO_DE_OPCOES = 4;

/** Os demais motivos dizem que falta outra coisa além do alvo. */
const PODE_SER_ALVO = new Set(["alvo_indefinido", "acao_indefinida", "confianca_baixa"]);
const LIGACAO = /^(?:o|a|os|as|e|d[oae]s?|n[oa]s?|em|um|uma|com|para|pra|por|meu|minha|mais|menos)$/;
const NUMERO = /^\d+(?:\.\d+)?$/;
/** "Microfone um": sozinho, "um" fica como artigo na conversão. */
const PODE_SER_NUMERO = /^(?:\d+(?:\.\d+)?|uma?)$/;
/** A conferência de nível pula a oração destas grandezas, em vez de recusá-la. */
const OUTRA_GRANDEZA = /\b(?:hz|hertz|khz|k|quilos?|quilohertz|ms|milissegundos?|q)\b/;

const palavrasDe = (texto) => converterNumeros(separar(normalizarFala(texto)));
const semNumero = (nome) => nome.replace(/ \((?:canal|auxiliar) \d+\)$/, "");
const nomesDe = ({ rotulo }) => rotulo.split(" ou ");
const comecaEm = (palavras, trecho, inicio) => trecho.every((palavra, indice) => palavras[inicio + indice] === palavra);

/** O trecho dito vale como mais um nome do canal escolhido e deixa de nomear os outros. Só para a conferência local. */
export function comApelido(canais, { id, trecho }) {
  return canais.flatMap((canal) => {
    const nomes = nomesDe(canal);
    if (canal.id === id) return [{ ...canal, rotulo: [...nomes, trecho].join(" ou ") }];
    const outros = nomes.filter((nome) => palavrasDe(semNumero(nome)).join(" ") !== trecho);
    return outros.length ? [{ ...canal, rotulo: outros.join(" ou ") }] : [];
  });
}

/** Partes dos nomes ditas uma única vez na frase: `trecho` comparável, `dito` como no cadastro e os canais. */
function trechosDosNomes(falado, canais, concedidos) {
  const trechos = new Map();
  const seguidosDeNumero = new Set();
  for (const canal of canais) {
    for (const nome of nomesDe(canal)) {
      const originais = semNumero(nome).split(/\s+/).filter(Boolean);
      const palavras = originais.map((palavra) => palavrasDe(palavra).join(" "));
      for (let inicio = 0; inicio < palavras.length; inicio += 1) {
        for (let fim = inicio + 1; fim <= palavras.length; fim += 1) {
          const parte = palavras.slice(inicio, fim);
          if (LIGACAO.test(parte[0]) || LIGACAO.test(parte.at(-1)) || NUMERO.test(parte[0])) continue;
          const posicoes = falado.keys().filter((posicao) => comecaEm(falado, parte, posicao)).toArray();
          if (posicoes.length !== 1) continue;
          const trecho = parte.join(" ");
          // Em "microfone 5", com um "Microfone 1" cadastrado, o número pode ser o nome e não a quantidade.
          if (PODE_SER_NUMERO.test(falado[posicoes[0] + parte.length] ?? "") && NUMERO.test(palavras[fim] ?? "")) seguidosDeNumero.add(trecho);
          if (!concedidos.has(canal.id)) continue;
          if (!trechos.has(trecho)) trechos.set(trecho, { trecho, dito: originais.slice(inicio, fim).join(" "), ids: new Set() });
          trechos.get(trecho).ids.add(canal.id);
        }
      }
    }
  }
  return [...trechos.values()].filter(({ trecho, ids }) =>
    ids.size > 1 && ids.size <= MAXIMO_DE_OPCOES && !seguidosDeNumero.has(trecho));
}

/** Toda ação de nível ou mute que a frase poderia pedir, com os números ditos, o passo e os extremos. */
function acoesPossiveis(falado, passo) {
  const valores = [...new Set([...falado.filter((palavra) => NUMERO.test(palavra)).map(Number), 0, 1, 100,
    ...(passo === undefined ? [] : [passo])])];
  return [
    ...valores.flatMap((valor) => [{ variacao: valor }, { variacao: -valor }, { valor }])
      .filter(({ variacao }) => variacao !== 0).map((ajuste) => ({ operacao_id: "ajustar_nivel", ajuste })),
    ...[true, false].map((mute) => ({ operacao_id: "definir_mute", ajuste: { mute } })),
  ];
}

/**
 * Devolve `{ trecho, dito, opcoes: [{ id, rotulo }] }` com os canais concedidos que completam a frase, ou
 * `undefined` quando há outra dúvida, mais de uma ação ou menos de dois canais. `contexto` é o projetado pela ACL.
 */
export function alvosAmbiguos({ texto, motivo, contexto: { mapa, projecao }, canais, destinos, proprio, passo }) {
  const falado = palavrasDe(texto);
  const fala = falado.join(" ");
  if (!PODE_SER_ALVO.has(motivo) || texto.includes("?") || citaProcessamento(fala) || OUTRA_GRANDEZA.test(fala)) return undefined;
  const opacos = new Map(Object.entries(mapa.canais).map(([opaco, local]) => [local, opaco]));
  const possiveis = acoesPossiveis(falado, passo);

  /** Há exatamente uma ação, concedida a quem pediu, que a frase aceita quando o trecho é este canal. */
  function completa(id, trecho) {
    const canal = opacos.get(id);
    const locais = comApelido(canais, { id, trecho });
    for (const { destino, canais: concedidos, operacoes } of projecao.permitidos ?? []) {
      if (!concedidos.includes(canal)) continue;
      for (const { operacao_id, ajuste } of possiveis) {
        if (!operacoes.includes(operacao_id)) continue;
        const divergencia = conferirPlanoNivel({
          texto, acoes: [{ operacao_id, parametros: { canal, destino, ...ajuste } }],
          mapa: { canais: { [canal]: id }, destinos: mapa.destinos }, canais: locais, destinos, proprio, passo,
        });
        if (!divergencia) return true;
        // Outro motivo não depende da ação tentada: a frase não se completa só com o canal.
        if (divergencia !== "pedido_ambiguo") return false;
      }
    }
    return false;
  }

  const achados = trechosDosNomes(falado, canais, new Set(opacos.keys()))
    .map((item) => ({ ...item, ids: [...item.ids].filter((id) => completa(id, item.trecho)) }))
    .filter(({ ids }) => ids.length > 1);
  // Dois trechos com canais diferentes: a frase tem mais de uma leitura.
  if (new Set(achados.map(({ ids }) => [...ids].sort().join())).size !== 1) return undefined;
  const { trecho, dito, ids } = achados.sort((a, b) => b.trecho.length - a.trecho.length)[0];
  return { trecho, dito, opcoes: canais.filter(({ id }) => ids.includes(id)).map(({ id, rotulo }) => ({ id, rotulo })) };
}
