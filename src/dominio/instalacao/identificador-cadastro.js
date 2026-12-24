/**
 * Identificador de um cadastro derivado do nome, o mesmo na voz e na gestão
 * (docs/especificacoes/aplicacao/vinculos-cadastro.md#identificador-derivado-do-nome).
 */
import { normalizarNome } from "./configuracao-piloto.js";

/** Sem acentos, em minúsculas e com hífens; vazio quando o nome não tem letra nem número. */
export const identificadorDoNome = (nome) => normalizarNome(nome)
  .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");

/** O ID informado vale como veio; o derivado recusa nome sem identificador e colisão, sem inventar sufixo. */
export function idDoCadastro({ id, nome }, existe) {
  if (id !== undefined) return id;
  const derivado = identificadorDoNome(nome);
  if (!derivado) throw new RangeError("nome_invalido");
  if (existe(derivado)) throw new RangeError("id_duplicado");
  return derivado;
}
