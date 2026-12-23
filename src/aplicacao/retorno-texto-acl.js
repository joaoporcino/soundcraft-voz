import { randomUUID } from "node:crypto";
import { criarPortaInterpretacao } from "../harness/porta-interpretacao.js";
import { planejarRetornoTexto } from "../harness/planejar-retorno-texto.js";
import { montarContextoRetornoTexto, projetarOperacoesRetorno, validarPropostaRetornoTexto } from "../harness/retorno-texto.js";
import { criarEtapasJevRetorno, interpretarJevRetornoTexto } from "../integracoes/adapters/jev-retorno-texto.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import { normalizarNome } from "../integracoes/configuracao-piloto.js";
import {
  criarLeitorSessaoRetornoTexto, NIVEL_ENVIO, projetarFontesRetorno,
} from "./acesso-retorno-texto.js";
import { executarAjustesSupervisionados } from "./casos-de-uso/mesa/executar-ajustes-supervisionados.js";
import { avaliarGuardaFrase } from "./casos-de-uso/voz/guarda-frase.js";
import { criarSessaoAutorizadaNivelEnvio } from "./nivel-envio-retorno.js";
import { nivelPilotoValido } from "./casos-de-uso/mesa/sessao-retorno.js";

const LIMITE_BYTES = 8192;
const LIMITE_ACOES_LOOP = 2;
const AJUSTE = /^(?:ajuste|coloque|coloca) (?:[oa] )?(?<rotulo>[a-z]+(?:[ -][a-z]+)*) (?:para|em) (?<nivel>0|[1-9]\d{0,2}) no meu retorno$/;
const COMENTARIO = /^(?:[oa] )?(?<rotulo>[a-z]+(?:[ -][a-z]+)*) esta (?:bom|boa) assim$/;

function prepararFrase(texto, fontes) {
  const frase = normalizarNome(texto).replace(/\s+/g, " ").replace(/[.!]$/, "");
  const ajuste = AJUSTE.exec(frase)?.groups;
  const dados = ajuste ?? COMENTARIO.exec(frase)?.groups;
  if (!dados || (ajuste && !nivelPilotoValido(Number(ajuste.nivel)))) {
    return { estado: "pedido_fora_do_escopo" };
  }
  if (!fontes.some(({ rotulo }) => rotulo === dados.rotulo)) return { estado: "acesso_negado" };
  return { frase, comando: ajuste && { rotulo: ajuste.rotulo, nivel: Number(ajuste.nivel) } };
}

export async function executarRetornoTextoAcl({ arquivoSessao, texto, prazoMs, autorizarJev, sinal, portaJevLocal }, {
  fetchImpl, obterCredencial, aoPossuirTransporte, fachada, ator,
}) {
  if (autorizarJev !== true) return { estado: "provedor_nao_autorizado" };
  if (sinal?.aborted) return { estado: "cancelado" };
  const local = portaJevLocal !== undefined;
  if (local && (typeof portaJevLocal !== "string" || !/^[1-9]\d{0,4}(?![\s\S])/.test(portaJevLocal)
    || Number(portaJevLocal) > 65535)) {
    return { estado: "configuracao_invalida" };
  }
  const lerSessao = criarLeitorSessaoRetornoTexto(arquivoSessao);
  const base = await lerSessao();
  if (base.estado) return { estado: base.estado };

  const fontesAutorizadas = await projetarFontesRetorno(base);
  const fontes = local ? fontesAutorizadas.filter(({ rotulo }) =>
    fontesAutorizadas.filter((fonte) => fonte.rotulo === rotulo).length === 1) : fontesAutorizadas;
  if (local && !fontes.length) return { estado: "acesso_negado" };
  if (local && !texto.trim()) return { estado: "pedido_fora_do_escopo" };
  const { estado, frase, comando } = local ? { frase: texto } : prepararFrase(texto, fontes);
  if (estado) return { estado };
  const registros = fachada.listar("harness");
  const operacoes = projetarOperacoesRetorno(local ? registros : registros.filter(({ id }) => id === NIVEL_ENVIO));
  if (!operacoes.length) return { estado: "pedido_fora_do_escopo" };
  const consentimentoId = randomUUID();
  const dados = montarContextoRetornoTexto({
    fontes, revisao: base.revisao, operacoes, texto: frase, consentimentoId,
  });
  const selecao = { id: "jev", revisao: "jev-latest" };
  const transportar = criarTransporteJev({
    fetchImpl, obterCredencial, local,
    endpoint: local ? `http://127.0.0.1:${portaJevLocal}/v1/systemone` : "https://api.typesafe.ai/v1/systemone",
    model: selecao.revisao, maxBytes: LIMITE_BYTES,
  });
  const porta = criarPortaInterpretacao({
    provedores: { jev: transportar },
    async verificarVigencia(pedido) {
      return pedido.consentimentoId === consentimentoId && pedido.selecao.revisao === selecao.revisao
        && (await lerSessao()).revisao === base.revisao;
    },
    validarResultado: (_projecao, resposta) => Boolean(resposta.answers),
    prazoMs, limiteBytes: LIMITE_BYTES,
  });
  const prazoLoop = local ? AbortSignal.timeout(prazoMs) : undefined;
  const sinalInterpretacao = prazoLoop && sinal ? AbortSignal.any([sinal, prazoLoop]) : prazoLoop ?? sinal;
  const consultar = (projecao) => porta.interpretar({ selecao, consentimentoId, projecao, signal: sinalInterpretacao });
  const entradaJev = { texto: dados.pedido.texto, opcoes: dados.opcoes };
  const interpretado = local
    ? await planejarRetornoTexto(dados, criarEtapasJevRetorno({ ...entradaJev, operacoes }, consultar), LIMITE_ACOES_LOOP)
    : await interpretarJevRetornoTexto({ ...entradaJev, operacao: operacoes[0], comando }, consultar);
  if (sinal?.aborted) return { estado: "cancelado" };
  if (prazoLoop?.aborted) return { estado: "timeout" };
  if (interpretado.estado !== "proposta") {
    const estados = { recusado: "contexto_obsoleto", falha: "falha_provedor" };
    return { estado: estados[interpretado.estado] ?? interpretado.estado };
  }
  // O loop aceita mais de uma ação por contrato; só a negação barra o plano.
  if (local && avaliarGuardaFrase(frase) === "negacao_na_frase") return { estado: "duvida", motivo: "negacao_na_frase" };
  const acoes = interpretado.acoes ?? [{ operacao_id: NIVEL_ENVIO, fonte: interpretado.fonte, nivel: interpretado.nivel }];
  const planos = validarPropostaRetornoTexto(dados, acoes);
  if (!planos) return { estado: "interpretacao_invalida" };
  const sessao = criarSessaoAutorizadaNivelEnvio({ base, lerSessao, prazoMs });
  const lote = await executarAjustesSupervisionados({
    sessao, ajustes: planos, sinal, aoPossuirTransporte,
    async despacharAjuste(pedido, aplicar) {
      const resposta = await fachada.despachar("harness", { ...pedido, ator }, {
        aplicarEmSessao: ({ fonte, nivel }) => aplicar({ alvo: { pessoa: base.pessoa, canal: fonte, aux: base.aux }, nivel }),
      });
      return resposta.estado === "executado" ? resposta.resultado : { estado: "acesso_negado" };
    },
  });
  if (!local) return { ...(lote.resultados[0] ?? { estado: lote.estado }), encerramento: lote.encerramento };
  return { ...lote, resultados: lote.resultados.map((resultado, indice) => ({ posicao: indice + 1, ...resultado })) };
}
