import { isDeepStrictEqual } from "node:util";
import { validarSemanticaLote } from "./validar-semantica-lote.js";

/**
 * Confere os argumentos contra a declaração da operação. Referência é a chave de uma opção oferecida.
 * `regra` é a condição entre parâmetros que os tipos não expressam.
 */
function argumentosValidos(operacao, parametros, opcoes, regra) {
  const preflight = { valido: true, plano: { acoes: [{ posicao: 1, operacao_id: operacao.id, parametros }] } };
  return validarSemanticaLote({ preflight, catalogo: { operacoes: [operacao] } }).estado === "valido_no_recorte"
    && operacao.parametros.every(({ nome, tipo }) => tipo !== "referencia"
      || !Object.hasOwn(parametros, nome) || opcoes.has(parametros[nome]))
    && (!regra || regra(parametros) === true);
}

/** Laço de escolha e argumentos. `regras` associa o ID da operação à regra declarada no catálogo comum. */
export async function planejarRetornoTexto({ catalogo, opcoes }, { escolher, resolver }, limiteAcoes, regras = {}) {
  const acoes = [];
  while (true) {
    const escolha = await escolher(acoes);
    if (escolha.estado === "fim") return acoes.length ? { estado: "proposta", acoes } : { estado: "sem_comando" };
    if (escolha.estado !== "operacao") return escolha;
    if (acoes.length >= limiteAcoes) return { estado: "limite" };
    const operacao = catalogo.operacoes.find(({ id }) => id === escolha.id);
    if (!operacao) return { estado: "interpretacao_invalida" };

    // Operação sem parâmetros não tem rodada de argumentos.
    const argumentos = operacao.parametros.length
      ? await resolver(acoes, operacao.id) : { estado: "argumentos", parametros: {} };
    if (argumentos.estado !== "argumentos") return argumentos;
    const { parametros } = argumentos;
    if (!argumentosValidos(operacao, parametros, opcoes, Object.hasOwn(regras, operacao.id) && regras[operacao.id])) {
      return { estado: "interpretacao_invalida" };
    }
    if (acoes.some((acao) => acao.operacao_id === operacao.id && isDeepStrictEqual(acao.parametros, parametros))) {
      return { estado: "duvida" };
    }
    acoes.push({ posicao: acoes.length + 1, operacao_id: operacao.id, parametros: structuredClone(parametros) });
  }
}
