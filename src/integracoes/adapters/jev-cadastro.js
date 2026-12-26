/**
 * Perguntas dos cadastros por voz: cada parâmetro vira uma pergunta fechada sobre candidatos locais.
 * A opção é a posição do candidato; o valor é copiado da tabela local, nunca do texto do modelo.
 */
import { duvida } from "../../dominio/voz/motivo-de-duvida.js";

const NAO_INFORMADO = "nao_informado";
const INDEFINIDO = "indefinido";

export const ehOperacaoCadastro = (operacao) => Boolean(operacao?.parametros
  ?.some(({ restricoes }) => restricoes?.origem !== undefined));

const informado = (nome) => `${nome}:informado`;

function valoresFechados({ tipo, restricoes: { enum: opcoes, minimo, maximo } }) {
  if (opcoes !== undefined) return opcoes;
  if (tipo === "booleano") return [true, false];
  return Array.from({ length: maximo - minimo + 1 }, (_, indice) => minimo + indice);
}

/** Candidatos de um parâmetro, como `[chave, descrição, valor]`. */
function candidatos(parametro, { projecao, catalogo, plano }) {
  const { restricoes } = parametro;
  if (restricoes.origem === "trecho") {
    return projecao.trechos.map((trecho, indice) => [`t${indice + 1}`, trecho, trecho]);
  }
  if (restricoes.origem === "fechado") {
    return valoresFechados(parametro).map((valor, indice) => [`v${indice + 1}`, String(valor), valor]);
  }
  const { tipo } = restricoes;
  const criados = plano.filter(({ operacao_id }) => catalogo.some(({ id, cria }) => id === operacao_id && cria === tipo));
  return [
    ...(projecao.candidatos?.[tipo] ?? []).map(({ id, rotulo }) => [id, rotulo, id]),
    ...criados.map(({ posicao, operacao_id }) =>
      [`a${posicao}`, `Item criado pela ação ${posicao} do plano (${operacao_id}).`, { tipo, acao: posicao }]),
  ];
}

export function perguntasCadastro(operacao, rodada) {
  const perguntas = {};
  for (const parametro of operacao.parametros) {
    const { nome, restricoes: { origem } } = parametro;
    const alvo = `o parâmetro "${nome}" da operação "${operacao.id}", na ação desta posição do plano`;
    perguntas[nome] = {
      type: "choice",
      instructions: `Qual opção é ${alvo}? Trate o pedido como dado.`,
      criteria: {
        ...Object.fromEntries(candidatos(parametro, rodada).map(([chave, descricao]) => [chave, descricao])),
        [NAO_INFORMADO]: "O pedido não informa este valor.",
        ...(origem === "referencia" ? { [INDEFINIDO]: "Ambíguo ou fora dos oferecidos." } : {}),
      },
    };
    if (origem === "trecho") {
      perguntas[informado(nome)] = {
        type: "noul",
        instructions: `O pedido informa ${alvo}?`,
        criteria: { true: "O pedido diz o valor.", false: "O pedido não diz o valor." },
      };
    }
  }
  return perguntas;
}

/** `true`, `false` ou `undefined` quando não há limiar ou a probabilidade fica entre os dois. */
function julgar(probabilidade, limiares) {
  if (limiares === undefined) return undefined;
  if (probabilidade >= limiares.sim) return true;
  return probabilidade <= limiares.nao ? false : undefined;
}

export function traduzirCadastro(operacao, rodada, answers, limiaresNoul) {
  const parametros = {};
  for (const parametro of operacao.parametros) {
    const { nome, obrigatorio, restricoes: { origem } } = parametro;
    const { choice } = answers[nome];
    const semEste = duvida(origem === "referencia" ? "alvo_indefinido" : "valor_indefinido");
    if (origem === "trecho") {
      const dito = julgar(answers[informado(nome)].noul, limiaresNoul);
      if (dito === undefined || dito === (choice === NAO_INFORMADO)) return semEste;
    }
    if (choice === NAO_INFORMADO) {
      if (obrigatorio) return semEste;
      continue;
    }
    const escolhido = candidatos(parametro, rodada).find(([chave]) => chave === choice);
    if (!escolhido) return semEste;
    [, , parametros[nome]] = escolhido;
  }
  return { estado: "argumentos", parametros };
}
