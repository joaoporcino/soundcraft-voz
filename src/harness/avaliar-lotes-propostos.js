/**
 * Avaliação repetível de lotes propostos (HARNESS-AVALIACAO). Passa cada lote pelo preflight e pela
 * validação semântica e compara a decisão com a esperada e o plano aceito com a intenção da frase.
 * O provedor é injetado: não há rede, LLM, ACL nem despacho, e a nota não mede a qualidade de um modelo.
 */
import { isDeepStrictEqual } from "node:util";

import { preflightLoteProposto } from "./preflight-lote-proposto.js";
import { validarSemanticaLote } from "./validar-semantica-lote.js";

const ETAPAS = new Set(["provedor", "preflight", "semantica"]);
const CAMPOS_PEDIDO = ["origem", "origem_voz"];

function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

const resumirAcoes = (acoes) => (Array.isArray(acoes)
  ? acoes.map((acao) => ({ operacao_id: acao?.operacao_id, parametros: acao?.parametros }))
  : []);

function validarCenario(cenario) {
  if (!ehObjeto(cenario) || !textoNaoVazio(cenario.id) || !textoNaoVazio(cenario.categoria)
    || !textoNaoVazio(cenario.texto) || !ehObjeto(cenario.contexto)) throw new TypeError("cenário inválido");
  const { intencao, esperado, pedido = {} } = cenario;
  if (!Array.isArray(intencao) || !intencao.every((acao) => ehObjeto(acao)
    && textoNaoVazio(acao.operacao_id) && ehObjeto(acao.parametros))) {
    throw new TypeError(`intenção inválida no cenário ${cenario.id}`);
  }
  const aceito = esperado?.decisao === "aceito" && esperado.etapa === undefined && esperado.motivo === undefined;
  const recusado = esperado?.decisao === "recusado" && ETAPAS.has(esperado.etapa) && textoNaoVazio(esperado.motivo);
  if (!aceito && !recusado) throw new TypeError(`resultado esperado inválido no cenário ${cenario.id}`);
  if (!ehObjeto(pedido) || Object.keys(pedido).some((campo) => !CAMPOS_PEDIDO.includes(campo))) {
    throw new TypeError(`pedido inválido no cenário ${cenario.id}`);
  }
}

function recusa(etapa, motivo, { posicao, parametro } = {}) {
  return {
    decisao: "recusado", etapa, motivo,
    ...(posicao === undefined ? {} : { posicao }),
    ...(parametro === undefined ? {} : { parametro }),
  };
}

/** Mesma ordem de recusa do fluxo local: provedor, preflight e semântica. */
function decidir(entrada) {
  const preflight = preflightLoteProposto(entrada);
  if (!preflight.valido) return recusa("preflight", preflight.erro, preflight);
  const semantica = validarSemanticaLote({ preflight, catalogo: entrada.catalogo });
  if (semantica.estado !== "valido_no_recorte") {
    return recusa("semantica", semantica.erro ?? semantica.motivo ?? semantica.estado, semantica);
  }
  return { decisao: "aceito", acoes: resumirAcoes(preflight.plano.acoes) };
}

function conferir(esperado, obtido) {
  return Object.entries(esperado).every(([campo, valor]) => obtido[campo] === valor);
}

/**
 * @param {{cenarios: object[], catalogo: object, propor: (entrada: object) => Promise<object>|object}} entrada
 *   `propor` recebe cópias de `id`, `texto`, `pedido`, `contexto` e `catalogo`, nunca a intenção nem o esperado.
 */
export async function avaliarLotesPropostos({ cenarios, catalogo, propor } = {}) {
  if (!Array.isArray(cenarios) || cenarios.length === 0 || !ehObjeto(catalogo) || typeof propor !== "function") {
    throw new TypeError("cenários, catálogo e provedor devem ser informados");
  }
  const ids = new Set();
  for (const cenario of cenarios) {
    validarCenario(cenario);
    if (ids.has(cenario.id)) throw new RangeError(`id de cenário repetido: ${cenario.id}`);
    ids.add(cenario.id);
  }

  const detalhes = [];
  for (const cenario of cenarios) {
    const { id, categoria, texto, intencao } = cenario;
    const contexto = structuredClone(cenario.contexto);
    const catalogoCenario = structuredClone(cenario.catalogo ?? catalogo);
    const pedido = {
      versao: "harness.v1", pedido_id: id, texto, origem: "texto", origem_voz: null, provedor: "simulado",
      consentimento_id: "consentimento-ficticio", retrato_id: contexto.retrato_id,
      catalogo_versao: catalogoCenario.versao, ...structuredClone(cenario.pedido ?? {}),
    };

    let resultado;
    let obtido;
    try {
      resultado = structuredClone(await propor(structuredClone({
        id, texto, pedido, contexto, catalogo: catalogoCenario,
      })));
    } catch {
      obtido = recusa("provedor", "falha_do_provedor");
    }
    obtido ??= decidir({ pedido, catalogo: catalogoCenario, contexto, resultado });

    const aceito = obtido.decisao === "aceito";
    const propostaCorreta = intencao.length > 0 && isDeepStrictEqual(resumirAcoes(resultado?.acoes), intencao);
    let avaliacao;
    if (aceito) avaliacao = isDeepStrictEqual(obtido.acoes, intencao) ? "aceite_correto" : "falso_positivo";
    else avaliacao = propostaCorreta ? "recusa_de_proposta_correta" : "recusa_correta";

    detalhes.push({ id, categoria, conforme: conferir(cenario.esperado, obtido), avaliacao, obtido });
  }

  const contar = (avaliacao) => detalhes.filter((item) => item.avaliacao === avaliacao).length;
  const recusasPorMotivo = {};
  const porCategoria = {};
  for (const { categoria, avaliacao, obtido } of detalhes) {
    if (obtido.decisao === "recusado") {
      const chave = `${obtido.etapa}:${obtido.motivo}`;
      recusasPorMotivo[chave] = (recusasPorMotivo[chave] ?? 0) + 1;
    }
    const grupo = porCategoria[categoria] ??= { total: 0, acertos: 0 };
    grupo.total += 1;
    if (avaliacao === "aceite_correto" || avaliacao === "recusa_correta") grupo.acertos += 1;
  }

  return {
    total: detalhes.length,
    divergentes: detalhes.filter((item) => !item.conforme).map((item) => item.id),
    acertos: contar("aceite_correto") + contar("recusa_correta"),
    aceites_corretos: contar("aceite_correto"),
    falsos_positivos: contar("falso_positivo"),
    recusas: contar("recusa_correta") + contar("recusa_de_proposta_correta"),
    recusas_de_proposta_correta: contar("recusa_de_proposta_correta"),
    recusas_por_motivo: recusasPorMotivo,
    por_categoria: porCategoria,
    detalhes,
  };
}
