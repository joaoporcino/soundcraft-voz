import { randomUUID } from "node:crypto";
import { preflightLoteProposto } from "./preflight-lote-proposto.js";
import { criarRetratoContexto } from "./retrato-evento.js";
import { validarSemanticaLote } from "./validar-semantica-lote.js";

const ESCOPO = "proprio_retorno";

export function projetarOperacoesRetorno(registros) {
  return registros.filter(({ exposicao }) => exposicao.harness.escopo === ESCOPO).map(({ id, descricao, parametros, exposicao }) => {
    const { referencias, efeito, capacidade, confirmacao, revisao_exigida } = exposicao.harness;
    return {
      id, descricao, efeito, capacidade, confirmacao, revisao_exigida,
      parametros: parametros.map(({ nome, tipo, obrigatorio, minimo, maximo }) => ({
        nome, tipo: referencias[nome] ? "referencia" : tipo, obrigatorio,
        restricoes: referencias[nome] ? { tipo: referencias[nome] } : { minimo, maximo },
      })),
    };
  });
}

export function montarContextoRetornoTexto({ fontes, revisao, operacoes, texto, consentimentoId }) {
  const entidades = fontes.map(({ rotulo }, indice) => ({
    ref: { tipo: "modelo.canal", id: `fonte_${indice + 1}`, escopo: ESCOPO },
    fonte: { origem: "cadastro", revisao, observado_em: null },
    atributos: { rotulo },
    relacoes: [],
  }));
  const contexto = criarRetratoContexto({
    retratoId: randomUUID(), geradoEm: new Date().toISOString(), escopo: ESCOPO, entidades,
    completude: "completa_no_escopo",
  });
  const catalogo = {
    versao: "retorno-texto-acl.v1", completude: "completa_no_escopo", operacoes,
  };
  const pedido = {
    versao: contexto.versao, pedido_id: randomUUID(), texto, origem: "texto", origem_voz: null,
    provedor: "jev", consentimento_id: consentimentoId,
    retrato_id: contexto.retrato_id, catalogo_versao: catalogo.versao,
  };
  const opcoes = new Map(entidades.map(({ ref, atributos }, indice) => [
    ref.id, { ref, rotulo: atributos.rotulo, canal: fontes[indice].canal },
  ]));
  return { pedido, catalogo, contexto, opcoes };
}

export function validarPropostaRetornoTexto({ pedido, catalogo, contexto, opcoes }, acoes) {
  if (acoes.some(({ fonte }) => !opcoes.has(fonte))) return null;
  const resultado = {
    versao: pedido.versao, pedido_id: pedido.pedido_id, retrato_id: pedido.retrato_id,
    catalogo_versao: pedido.catalogo_versao, tipo: "proposta", esclarecimento: null, erro: null,
    acoes: acoes.map(({ operacao_id, fonte, nivel }, indice) => ({
      posicao: indice + 1, operacao_id, trecho: pedido.texto,
      parametros: { fonte: opcoes.get(fonte).ref, nivel },
    })),
  };
  const preflight = preflightLoteProposto({ pedido, catalogo, contexto, resultado });
  if (validarSemanticaLote({ preflight, catalogo }).estado !== "valido_no_recorte") return null;
  return preflight.plano.acoes.map(({ operacao_id, parametros: { fonte, nivel } }) => ({
    operacao: operacao_id, parametros: { fonte: opcoes.get(fonte.id).canal, nivel },
  }));
}
