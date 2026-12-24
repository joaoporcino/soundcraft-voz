import { readFile } from "node:fs/promises";
import { ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";
import { simularTrocaEtapa } from "../aplicacao/casos-de-uso/eventos/index.js";

export async function executarCliSimulacaoEtapa({ evento, id, anterior, arquivo }, { cadastros, terminal, publicar }) {
  const recusar = (motivo) => {
    publicar({ estado: "recusado", motivo });
    return 1;
  };
  if (!cadastros?.etapas) return recusar("cadastros_indisponiveis");
  const autorizar = () => ehTerminalLocal(terminal);
  let revisao;
  try {
    const cadastradas = cadastros.etapas.executar("listar", { evento }, autorizar);
    if (cadastradas.estado !== "lido") return recusar(cadastradas.motivo);
    if (!cadastradas.etapas.some((etapa) => etapa.id === id)
      || (anterior !== undefined && !cadastradas.etapas.some((etapa) => etapa.id === anterior))) {
      return recusar("etapa_nao_encontrada");
    }
    revisao = cadastradas.revisao;
  } catch {
    return recusar("falha_persistencia");
  }
  let cenario;
  try { cenario = JSON.parse(await readFile(arquivo, "utf8")); }
  catch { return recusar("cenario_invalido"); }
  try {
    const atual = cadastros.etapas.executar("consultar", { evento, id }, autorizar);
    if (atual.estado !== "lido") return recusar(atual.motivo);
    if (atual.revisao.encarnacao !== revisao.encarnacao || atual.revisao.contador !== revisao.contador) {
      return recusar("conflito_revisao");
    }
  } catch {
    return recusar("falha_persistencia");
  }
  const resultado = simularTrocaEtapa({ anterior, destino: id, cenario });
  publicar(resultado);
  return resultado.estado === "simulada" ? 0 : 1;
}
