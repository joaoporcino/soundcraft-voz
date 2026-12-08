import { randomUUID } from "node:crypto";
import { criarPortaInterpretacao } from "../harness/porta-interpretacao.js";
import { montarContextoRetornoTexto, validarPropostaRetornoTexto } from "../harness/retorno-texto.js";
import { interpretarJevRetornoTexto } from "../integracoes/adapters/jev-retorno-texto.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import { normalizarNome } from "../integracoes/configuracao-piloto.js";
import {
  criarLeitorSessaoRetornoTexto, NIVEL_ENVIO, podeAjustarFonte, projetarFontesRetorno,
} from "./acesso-retorno-texto.js";
import { criarSessaoRetornoSoundcraft, executarAjusteSupervisionado } from "./composicao-controle-retorno.js";
import { nivelPilotoValido } from "./sessao-retorno.js";

const OPERACAO = {
  id: NIVEL_ENVIO,
  descricao: "Ajustar o nível absoluto de uma fonte no próprio retorno.",
  parametros: [
    { nome: "fonte", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.canal" } },
    { nome: "nivel", tipo: "inteiro", obrigatorio: true, restricoes: { minimo: 0, maximo: 100 } },
  ],
  efeito: "mesa", capacidade: "nivel_envio", confirmacao: "politica_local", revisao_exigida: true,
};
const LIMITE_BYTES = 8192;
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

export async function executarRetornoTextoAcl({ arquivoSessao, texto, prazoMs, autorizarJev, sinal }, {
  fetchImpl, obterCredencial, aoPossuirTransporte,
}) {
  if (autorizarJev !== true) return { estado: "provedor_nao_autorizado" };
  if (sinal?.aborted) return { estado: "cancelado" };
  const lerSessao = criarLeitorSessaoRetornoTexto(arquivoSessao);
  const base = await lerSessao();
  if (base.estado) return { estado: base.estado };

  const fontes = await projetarFontesRetorno(base);
  const { estado, frase, comando } = prepararFrase(texto, fontes);
  if (estado) return { estado };
  const consentimentoId = randomUUID();
  const dados = montarContextoRetornoTexto({
    fontes, revisao: base.revisao, operacao: OPERACAO, texto: frase, consentimentoId,
  });
  const selecao = { id: "jev", revisao: "jev-latest" };
  const transportar = criarTransporteJev({
    fetchImpl, obterCredencial, endpoint: "https://api.typesafe.ai/v1/systemone",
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
  const interpretado = await interpretarJevRetornoTexto({
    texto: dados.pedido.texto, operacao: dados.catalogo.operacoes[0], opcoes: dados.opcoes, comando,
  }, (projecao) => porta.interpretar({ selecao, consentimentoId, projecao, signal: sinal }));
  if (interpretado.estado !== "proposta") {
    const estados = { recusado: "contexto_obsoleto", falha: "falha_provedor" };
    return { estado: estados[interpretado.estado] ?? interpretado.estado };
  }
  const alvo = validarPropostaRetornoTexto(dados, interpretado);
  if (!alvo) return { estado: "interpretacao_invalida" };

  const sessao = criarSessaoRetornoSoundcraft({
    config: base.config, prazoMs,
    async autorizarAjuste(destino) {
      const atual = await lerSessao();
      return atual.revisao === base.revisao
        && destino.pessoa === atual.pessoa && destino.aux === atual.aux && destino.canal === alvo.canal
        && await podeAjustarFonte(atual, destino.canal);
    },
  });
  return executarAjusteSupervisionado({
    sessao, alvo: { pessoa: base.pessoa, canal: alvo.canal, aux: base.aux },
    nivel: alvo.nivel, sinal, aoPossuirTransporte,
  });
}
