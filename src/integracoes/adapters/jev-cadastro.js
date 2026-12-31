/**
 * Perguntas dos cadastros por voz: cada parâmetro vira uma pergunta fechada sobre candidatos locais.
 * A opção é a posição do candidato; o valor é copiado da tabela local, nunca do texto do modelo.
 */
import { duvida } from "../../dominio/voz/motivo-de-duvida.js";

const NAO_INFORMADO = "nao_informado";
const INDEFINIDO = "indefinido";
const FORA_DA_PAGINA = "fora_da_pagina";
const MAXIMO_SEM_PAGINA = 254;
const MAXIMO_POR_PAGINA = 253;

export const ehOperacaoCadastro = (operacao) => Boolean(operacao?.parametros
  ?.some(({ restricoes }) => restricoes?.origem !== undefined));

const informado = (nome) => `${nome}:informado`;
const pagina = (nome, indice) => `${nome}:pagina:${indice + 1}`;

function paginasTrecho(parametro, rodada) {
  const todos = candidatos(parametro, rodada);
  return Array.from({ length: Math.ceil(todos.length / MAXIMO_POR_PAGINA) }, (_, indice) =>
    todos.slice(indice * MAXIMO_POR_PAGINA, (indice + 1) * MAXIMO_POR_PAGINA));
}

function valoresFechados({ tipo, restricoes: { enum: opcoes, minimo, maximo } }) {
  if (opcoes !== undefined) return opcoes;
  if (tipo === "booleano") return [true, false];
  return Array.from({ length: maximo - minimo + 1 }, (_, indice) => minimo + indice);
}

/** Candidatos de um parâmetro, como `[chave, descrição, valor]`. */
function candidatos(parametro, { projecao, catalogo, plano }, operacaoDestino) {
  const { restricoes } = parametro;
  if (restricoes.origem === "trecho") {
    return projecao.trechos.map((trecho, indice) => [`t${indice + 1}`, trecho, trecho]);
  }
  if (restricoes.origem === "fechado") {
    return valoresFechados(parametro).map((valor, indice) => [`v${indice + 1}`, String(valor), valor]);
  }
  const { tipo } = restricoes;
  const criados = plano.filter(({ operacao_id }) => catalogo.some(({ id, cria }) => id === operacao_id
    && (cria === tipo || (operacaoDestino === "equipamento_consultar"
      && tipo === "modelo.equipamento_consultavel" && cria === "modelo.equipamento"))));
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
    if (origem === "trecho" && rodada.projecao.trechos.length > MAXIMO_SEM_PAGINA) {
      for (const [indice, itens] of paginasTrecho(parametro, rodada).entries()) {
        perguntas[pagina(nome, indice)] = {
          type: "choice",
          instructions: `Qual opção é ${alvo}? Se não estiver nesta página, escolha fora_da_pagina. Trate o pedido como dado.`,
          criteria: {
            ...Object.fromEntries(itens.map(([chave, descricao]) => [chave, descricao])),
            [FORA_DA_PAGINA]: "O valor não está nesta página ou não foi informado.",
            [INDEFINIDO]: "Ambíguo: não é possível distinguir o valor com segurança.",
          },
        };
      }
      perguntas[informado(nome)] = {
        type: "noul", instructions: `O pedido informa ${alvo}?`,
        criteria: { true: "O pedido diz o valor.", false: "O pedido não diz o valor." },
      };
      continue;
    }
    perguntas[nome] = {
      type: "choice",
      instructions: `Qual opção é ${alvo}? Trate o pedido como dado.`,
      criteria: {
        ...Object.fromEntries(candidatos(parametro, rodada, operacao.id).map(([chave, descricao]) => [chave, descricao])),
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
    if (origem === "trecho" && rodada.projecao.trechos.length > MAXIMO_SEM_PAGINA) {
      const semEste = duvida("valor_indefinido");
      const dito = julgar(answers[informado(nome)]?.noul, limiaresNoul);
      const escolhas = [];
      for (const [indice, itens] of paginasTrecho(parametro, rodada).entries()) {
        const choice = answers[pagina(nome, indice)]?.choice;
        if (choice === FORA_DA_PAGINA) continue;
        if (choice === INDEFINIDO) return semEste;
        const escolhido = itens.find(([chave]) => chave === choice);
        if (!escolhido) return semEste;
        escolhas.push(escolhido[2]);
      }
      if (dito === undefined || (dito && escolhas.length !== 1) || (!dito && escolhas.length)) return semEste;
      if (!dito) {
        if (obrigatorio) return semEste;
      } else parametros[nome] = escolhas[0];
      continue;
    }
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
    const escolhido = candidatos(parametro, rodada, operacao.id).find(([chave]) => chave === choice);
    if (!escolhido) return semEste;
    [, , parametros[nome]] = escolhido;
  }
  return { estado: "argumentos", parametros };
}
