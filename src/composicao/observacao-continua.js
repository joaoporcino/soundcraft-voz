import {
  iniciarObservacaoContinuaSoundcraft,
} from "../integracoes/adapters/soundcraft-ui-observacao-continua.js";

/** Escolhe o adapter de observação contínua usado pelo processo separado da CLI. */
export function criarObservacaoContinua({ publicar }) {
  return ({ mesa, endereco }) => iniciarObservacaoContinuaSoundcraft({ mesa, endereco, publicar });
}
