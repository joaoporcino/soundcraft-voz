import { isDeepStrictEqual } from "node:util";
import { duvida } from "../dominio/voz/motivo-de-duvida.js";
import { erroReferenciaDeAcao } from "./resolver-referencias-acoes.js";
import { validarSemanticaLote } from "./validar-semantica-lote.js";

/** Opção oferecida do mesmo tipo, ou item que uma ação anterior do plano cria. */
function referenciaValida(valor, tipoEsperado, { opcoes, acoes, catalogo, operacao }) {
  if (typeof valor !== "object") return opcoes.has(valor) && (opcoes.get(valor)?.tipo ?? tipoEsperado) === tipoEsperado;
  return valor !== null && valor.tipo === tipoEsperado
    && erroReferenciaDeAcao(valor, acoes.length + 1, acoes, catalogo, operacao) === null;
}

/**
 * Confere os argumentos contra a declaração da operação. Referência é a chave de uma opção oferecida.
 * Valor de origem `trecho` precisa ser um dos trechos da transcrição; sem a lista, é recusado.
 * `regra` é a condição entre parâmetros que os tipos não expressam.
 */
function argumentosValidos(operacao, parametros, dados, regra) {
  const { trechos } = dados;
  const preflight = { valido: true, plano: { acoes: [{ posicao: 1, operacao_id: operacao.id, parametros }] } };
  return validarSemanticaLote({ preflight, catalogo: { operacoes: [operacao] } }).estado === "valido_no_recorte"
    && operacao.parametros.every(({ nome, tipo, restricoes }) => !Object.hasOwn(parametros, nome)
      || ((tipo !== "referencia" || referenciaValida(parametros[nome], restricoes.tipo, dados))
        && (restricoes.origem !== "trecho" || trechos.includes(parametros[nome]))))
    && (!regra || regra(parametros) === true);
}

/** Laço de escolha e argumentos. `regras` associa o ID da operação à regra declarada no catálogo comum. */
export async function planejarRetornoTexto({ catalogo, opcoes, trechos = [] }, { escolher, resolver }, limiteAcoes, regras = {}) {
  const acoes = [];
  while (true) {
    const escolha = await escolher(acoes);
    if (escolha.estado === "fim") return acoes.length ? { estado: "proposta", acoes } : { estado: "sem_comando" };
    if (escolha.estado !== "operacao") return escolha;
    if (limiteAcoes !== undefined && acoes.length >= limiteAcoes) return { estado: "limite" };
    const operacao = catalogo.operacoes.find(({ id }) => id === escolha.id);
    if (!operacao) return { estado: "interpretacao_invalida" };

    // Operação sem parâmetros não tem rodada de argumentos.
    const argumentos = operacao.parametros.length
      ? await resolver(acoes, operacao.id) : { estado: "argumentos", parametros: {} };
    if (argumentos.estado !== "argumentos") return argumentos;
    const { parametros } = argumentos;
    const regra = Object.hasOwn(regras, operacao.id) && regras[operacao.id];
    if (!argumentosValidos(operacao, parametros, { catalogo, opcoes, trechos, acoes, operacao: operacao.id }, regra)) {
      return { estado: "interpretacao_invalida" };
    }
    // Homônimo: a opção escolhida não se distingue de outra pelas palavras ditas.
    if (operacao.parametros.some(({ nome, tipo }) => tipo === "referencia" && opcoes.get(parametros[nome])?.ambiguo)) {
      return duvida("alvo_indefinido");
    }
    if (acoes.some((acao) => acao.operacao_id === operacao.id && isDeepStrictEqual(acao.parametros, parametros))) {
      return duvida("pedido_ambiguo");
    }
    acoes.push({ posicao: acoes.length + 1, operacao_id: operacao.id, parametros: structuredClone(parametros) });
  }
}
