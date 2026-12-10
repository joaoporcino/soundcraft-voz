import { criarSessaoLeituraSoundcraft } from "../integracoes/adapters/soundcraft-ui-sessao-leitura.js";
import { consultarMesaLimitada, prazoValido } from "./casos-de-uso/mesa/consulta-limitada-mesa.js";

/**
 * Compõe a consulta limitada de leitura com a sessão do fork fixado.
 * Valida os prazos antes de criar a sessão; o adapter valida endereço, mesa e índices antes da biblioteca.
 */
export async function consultarLeituraSoundcraft({ prazoObservacaoMs, prazoDesconexaoMs, ...dependenciasSessao }) {
  if (!prazoValido(prazoObservacaoMs) || !prazoValido(prazoDesconexaoMs)) throw new TypeError("dependencias_invalidas");
  const sessao = criarSessaoLeituraSoundcraft(dependenciasSessao);
  return consultarMesaLimitada({ sessao, prazoObservacaoMs, prazoDesconexaoMs });
}
