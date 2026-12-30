import { resolverReferenciaContexto } from "./resolver-referencia-contexto.js";

function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function falha(erro, posicao, parametro) {
  return {
    valido: false,
    erro,
    ...(posicao === undefined ? {} : { posicao }),
    ...(parametro === undefined ? {} : { parametro }),
  };
}

/**
 * Referência `{ tipo, acao }` ao item que outra ação do plano cria: só vale para trás e quando a
 * operação daquela posição declara `cria` com o mesmo tipo, ou a compatibilidade restrita de consulta
 * de equipamento. Retorna o código do erro ou `null`.
 */
export function erroReferenciaDeAcao(referencia, posicao, acoes, catalogo, operacaoDestino) {
  const { tipo, acao } = referencia;
  if (Object.keys(referencia).length !== 2 || !textoNaoVazio(tipo) || !Number.isInteger(acao) || acao < 1) {
    return "referencia_invalida";
  }
  if (acao === posicao) return "referencia_a_propria_acao";
  if (acao > posicao) return "referencia_a_acao_posterior";
  const alvo = catalogo.operacoes.find((operacao) => operacao.id === acoes[acao - 1]?.operacao_id);
  const equipamentoConsultavel = operacaoDestino === "equipamento_consultar"
    && tipo === "modelo.equipamento_consultavel" && alvo?.cria === "modelo.equipamento";
  return alvo?.cria === tipo || equipamentoConsultavel ? null : "referencia_a_acao_incompativel";
}

/** Resolve somente os parâmetros explicitamente tipados como referência no catálogo. */
export function resolverReferenciasAcoes(acoes, catalogo, contexto) {
  if (!Array.isArray(acoes) || acoes.length === 0) return falha("acoes_invalidas");
  if (!ehObjeto(catalogo) || !Array.isArray(catalogo.operacoes)) return falha("catalogo_invalido");
  if (!ehObjeto(contexto) || !Array.isArray(contexto.entidades)) return falha("contexto_invalido");

  const resolucoes = [];
  for (let indice = 0; indice < acoes.length; indice += 1) {
    const acao = acoes[indice];
    const numeroAcao = indice + 1;
    if (!ehObjeto(acao) || acao.posicao !== numeroAcao || !textoNaoVazio(acao.operacao_id)
      || !ehObjeto(acao.parametros)) {
      return falha("acao_invalida", numeroAcao);
    }

    const operacoes = catalogo.operacoes.filter((operacao) => ehObjeto(operacao)
      && operacao.id === acao.operacao_id);
    if (operacoes.length !== 1) {
      return falha(operacoes.length === 0 ? "operacao_nao_resolvida" : "operacao_ambigua", numeroAcao);
    }
    const definicoes = operacoes[0].parametros;
    if (!Array.isArray(definicoes)) return falha("parametros_catalogo_invalidos", numeroAcao);

    const nomes = new Set();
    const referenciasResolvidas = [];
    for (const definicao of definicoes) {
      if (!ehObjeto(definicao) || !textoNaoVazio(definicao.nome) || nomes.has(definicao.nome)) {
        return falha("definicao_parametro_invalida", numeroAcao);
      }
      nomes.add(definicao.nome);
      if (definicao.tipo !== "referencia") continue;
      if (typeof definicao.obrigatorio !== "boolean") {
        return falha("obrigatoriedade_referencia_invalida", numeroAcao, definicao.nome);
      }

      const presente = Object.hasOwn(acao.parametros, definicao.nome);
      if (!presente && !definicao.obrigatorio) continue;
      if (!presente) return falha("referencia_obrigatoria_ausente", numeroAcao, definicao.nome);

      if (definicao.restricoes !== undefined && !ehObjeto(definicao.restricoes)) {
        return falha("restricoes_referencia_invalidas", numeroAcao, definicao.nome);
      }
      const tipoEsperado = definicao.restricoes?.tipo;
      if (tipoEsperado !== undefined && !textoNaoVazio(tipoEsperado)) {
        return falha("tipo_referencia_catalogo_invalido", numeroAcao, definicao.nome);
      }

      const referencia = acao.parametros[definicao.nome];
      if (!ehObjeto(referencia)) return falha("referencia_invalida", numeroAcao, definicao.nome);
      if (tipoEsperado !== undefined && referencia.tipo !== tipoEsperado) {
        return falha("tipo_referencia_divergente", numeroAcao, definicao.nome);
      }

      if (Object.hasOwn(referencia, "acao")) {
        const erro = erroReferenciaDeAcao(referencia, numeroAcao, acoes, catalogo, acao.operacao_id);
        if (erro) return falha(erro, numeroAcao, definicao.nome);
        referenciasResolvidas.push({ parametro: definicao.nome, referencia, acao: referencia.acao });
        continue;
      }

      const resolucao = resolverReferenciaContexto(referencia, contexto);
      if (!resolucao.resolvida) return falha(resolucao.erro, numeroAcao, definicao.nome);
      referenciasResolvidas.push({ parametro: definicao.nome, referencia, entidade: resolucao.entidade });
    }

    resolucoes.push({
      posicao: acao.posicao,
      operacao_id: acao.operacao_id,
      referencias: referenciasResolvidas,
    });
  }

  return { valido: true, acoes: resolucoes };
}
