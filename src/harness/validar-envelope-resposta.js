const TIPOS_RESULTADO = new Set(["proposta", "esclarecimento", "erro"]);

function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

/** Valida a estrutura mínima e a correlação de uma resposta do adapter. */
export function validarEnvelopeResposta(pedido, catalogo, resultado) {
  const erros = [];

  if (!ehObjeto(pedido)) return { valido: false, erros: ["pedido_invalido"] };
  if (!ehObjeto(catalogo)) return { valido: false, erros: ["catalogo_invalido"] };
  if (!ehObjeto(resultado)) return { valido: false, erros: ["resultado_invalido"] };

  for (const campo of ["pedido_id", "retrato_id", "catalogo_versao"]) {
    if (typeof pedido[campo] !== "string" || pedido[campo].trim() === "") {
      erros.push(`pedido_${campo}_invalido`);
    }
    if (typeof resultado[campo] !== "string" || resultado[campo].trim() === "") {
      erros.push(`resultado_${campo}_invalido`);
    }
  }
  for (const campo of ["versao", "pedido_id", "retrato_id", "catalogo_versao"]) {
    if (resultado[campo] !== pedido[campo]) erros.push(`correlacao_${campo}`);
  }
  if (typeof catalogo.versao === "string" && catalogo.versao.trim() !== ""
    && pedido.catalogo_versao !== catalogo.versao) {
    erros.push("catalogo_versao_divergente");
  }
  if (resultado.versao !== "harness.v1") erros.push("versao_resultado_invalida");
  if (!TIPOS_RESULTADO.has(resultado.tipo)) erros.push("tipo_resultado_invalido");

  const operacoes = Array.isArray(catalogo.operacoes) ? catalogo.operacoes : [];
  const idsOperacao = new Set(operacoes.filter(ehObjeto).map((op) => op.id));
  if (!Array.isArray(resultado.acoes)) {
    erros.push("acoes_invalidas");
  } else if (resultado.tipo === "proposta") {
    if (resultado.acoes.length === 0) erros.push("proposta_sem_acoes");
    resultado.acoes.forEach((acao, indice) => {
      if (!ehObjeto(acao)) {
        erros.push(`acao_${indice + 1}_invalida`);
        return;
      }
      if (acao.posicao !== indice + 1) erros.push(`posicao_acao_${indice + 1}_invalida`);
      if (typeof acao.operacao_id !== "string" || !idsOperacao.has(acao.operacao_id)) {
        erros.push(`operacao_acao_${indice + 1}_desconhecida`);
      }
      if (!ehObjeto(acao.parametros)) erros.push(`parametros_acao_${indice + 1}_invalidos`);
    });
    if (resultado.esclarecimento !== null || resultado.erro !== null) erros.push("campos_incompativeis_com_proposta");
  } else if (resultado.tipo === "esclarecimento") {
    if (resultado.acoes.length !== 0) erros.push("esclarecimento_com_acoes");
    if (!ehObjeto(resultado.esclarecimento)
      || typeof resultado.esclarecimento.pergunta !== "string"
      || resultado.esclarecimento.pergunta.trim() === ""
      || !Array.isArray(resultado.esclarecimento.opcoes)) {
      erros.push("esclarecimento_invalido");
    }
    if (resultado.erro !== null) erros.push("campos_incompativeis_com_esclarecimento");
  } else if (resultado.tipo === "erro") {
    if (resultado.acoes.length !== 0) erros.push("erro_com_acoes");
    if (!ehObjeto(resultado.erro)
      || typeof resultado.erro.codigo !== "string"
      || resultado.erro.codigo.trim() === ""
      || typeof resultado.erro.mensagem !== "string"
      || resultado.erro.mensagem.trim() === "") {
      erros.push("erro_invalido");
    }
    if (resultado.esclarecimento !== null) erros.push("campos_incompativeis_com_erro");
  }

  return { valido: erros.length === 0, erros };
}
