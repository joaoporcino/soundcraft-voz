/**
 * Troca a etapa atual carregando as configurações da mesa vinculadas a ela. Contrato:
 * docs/especificacoes/aplicacao/casos/eventos/trocar-etapa-com-configuracoes.md.
 */
import { concluirTroca, emOrdem } from "./apoio/conclusao-troca.js";

/** Só o que a porta observou conta; sem confirmação é indeterminado, e o resto não alterou a mesa. */
const OBSERVADOS = new Set(["aplicado_simulado", "sem_alteracao"]);
function classificar(resposta) {
  if (OBSERVADOS.has(resposta?.estado)) return { estado: "observado" };
  if (resposta?.estado === "resultado_desconhecido") return { estado: "indeterminado" };
  return { estado: "falhou", motivo: resposta?.motivo ?? resposta?.estado };
}

/**
 * Portas: `etapas(acao, pedido)` é o cadastro já autorizado; `carregar(configuracao)` emite uma vez pelo
 * executor de mesa; `podeCarregar(configuracao)` confere a permissão antes de qualquer emissão. Sem
 * `carregar`, uma etapa com configurações não é trocada.
 */
export async function trocarEtapaComConfiguracoes({ evento, id }, { etapas, carregar, podeCarregar }) {
  const informado = evento === undefined ? {} : { evento };
  const atual = etapas("atual", informado);
  if (atual.estado !== "lido") return atual;
  const destino = etapas("consultar", { evento: atual.evento, id });
  if (destino.estado !== "lido") return destino;
  const configuracoes = emOrdem(destino.etapa.configuracoes ?? []);
  // O cadastro confere, na própria gravação, se as configurações do destino ainda são as carregadas.
  if (destino.atual || !configuracoes.length) {
    return etapas("trocar", { ...informado, id, configuracoesCarregadas: [] });
  }
  if (!carregar) return { estado: "recusado", motivo: "mesa_indisponivel" };
  for (const configuracao of configuracoes) {
    if (await podeCarregar(configuracao) !== true) return { estado: "recusado", motivo: "negado" };
  }

  const resultados = [];
  for (const configuracao of configuracoes) {
    let resposta;
    // Falha da porta depois do envio não diz o que a mesa fez; nunca há reenvio.
    try { resposta = await carregar(configuracao); } catch { resposta = { estado: "resultado_desconhecido" }; }
    resultados.push({ alvo: configuracao, ...classificar(resposta) });
  }
  const { confirmada, tentativas, efeitosObservados } = concluirTroca(resultados);
  const relato = { tentativas, efeitosObservados };
  const naoConfirmada = (motivo) => ({
    estado: "nao_confirmada", motivo, etapaConfirmada: atual.etapa.id, ...relato,
  });
  if (!confirmada) return naoConfirmada("carregamento_nao_confirmado");
  let trocada;
  // O evento vai junto: se deixou de ser o atual durante os carregamentos, a etapa não é gravada.
  try { trocada = etapas("trocar", { evento: atual.evento, id, configuracoesCarregadas: configuracoes }); } catch { return naoConfirmada("falha_persistencia"); }
  return trocada.estado === "etapa_trocada" ? { ...trocada, ...relato } : naoConfirmada(trocada.motivo);
}
