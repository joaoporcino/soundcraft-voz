import { criarComposicaoTerminal } from "../../src/aplicacao/composicao-terminal.js";

/** Identidade de terminal criada pela composição real, como na CLI e na TUI. */
export const TERMINAL = criarComposicaoTerminal({ ambiente: {} }).terminal;
