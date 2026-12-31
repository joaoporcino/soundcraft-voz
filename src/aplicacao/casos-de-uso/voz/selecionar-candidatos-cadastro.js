/**
 * Operações e candidatos de um pedido de cadastro por voz, reduzidos ao que a pessoa que fala pode fazer.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/selecionar-candidatos-cadastro.md.
 */
import { FILTROS_CANDIDATO } from "./listar-candidatos-cadastro.js";

/** O retrato autoriza as operações e os campos antes de consultar candidatos. */
export async function selecionarCandidatosCadastro({ operacoes }, { permitido, campos, listar }) {
  const concedidas = [];
  for (const operacao of operacoes) {
    if (await permitido(operacao.id) === true) concedidas.push(operacao);
  }
  if (!concedidas.length) return { estado: "recusado", motivo: "nada_concedido" };
  const tipos = new Set(concedidas.flatMap(({ parametros }) => parametros
    .filter(({ tipo }) => tipo === "referencia").map(({ restricoes }) => restricoes.tipo)));
  const cadastros = {};
  for (const tipo of tipos) {
    let autorizados;
    try { autorizados = await campos(tipo); } catch { autorizados = undefined; }
    const requisitos = FILTROS_CANDIDATO[tipo];
    const autorizado = autorizados instanceof Set && Array.isArray(requisitos)
      && requisitos.every((campo) => autorizados.has(campo));
    const nomePermitido = autorizado && autorizados.has("nome")
      && (!tipo.startsWith("modelo.equipamento") || autorizados.has("equipamento.modelo"));
    const codigoPortaPermitido = autorizado && tipo === "modelo.porta_equipamento" && autorizados.has("porta.codigo");
    cadastros[tipo] = autorizado && (nomePermitido || autorizados.has("id") || codigoPortaPermitido)
      ? await listar(tipo, autorizados) : [];
  }
  return { estado: "selecionado", operacoes: concedidas, cadastros };
}
