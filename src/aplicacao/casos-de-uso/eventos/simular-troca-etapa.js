import { concluirTroca, emOrdem } from "./apoio/conclusao-troca.js";

const tipos = new Set(["cue", "snapshot"]);
const resultados = new Set(["observado", "falhou", "indeterminado"]);
const texto = (valor) => typeof valor === "string" && valor.trim() !== "" && valor.trim() === valor;

function configuracaoValida(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const { posicao, mesa, tipo, referencia, resultado } = item;
  return Object.keys(item).length === 5 && Number.isSafeInteger(posicao) && posicao > 0
    && texto(mesa) && tipos.has(tipo) && texto(referencia) && resultados.has(resultado);
}

export function simularTrocaEtapa({ anterior = null, destino, cenario }) {
  const configuracoes = cenario?.configuracoes;
  if (cenario?.formato !== "soundcraft.simulacao_troca_etapa.v1" || !Array.isArray(configuracoes)
    || ![...configuracoes].every(configuracaoValida) || new Set(configuracoes.map(({ posicao }) => posicao)).size !== configuracoes.length) {
    return { estado: "recusado", motivo: "cenario_invalido" };
  }

  const { confirmada, tentativas, efeitosObservados } = concluirTroca(
    emOrdem(configuracoes).map(({ resultado, ...alvo }) => ({ alvo, estado: resultado })),
  );
  return {
    estado: confirmada ? "simulada" : "nao_confirmada",
    etapaConfirmada: confirmada ? destino : anterior,
    tentativas,
    efeitosObservados,
  };
}
