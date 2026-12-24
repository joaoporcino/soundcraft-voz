/** IDs e nomes dos cadastros feitos por voz. O modelo não vê nem escolhe o ID. */
import { normalizarNome } from "../../../../dominio/instalacao/configuracao-piloto.js";

export const mesmoNome = (a, b) => typeof a === "string" && typeof b === "string"
  && normalizarNome(a).replace(/\s+/gu, " ") === normalizarNome(b).replace(/\s+/gu, " ");

/** Sem acentos, em minúsculas e com hífens; vazio quando o nome não tem letra nem número. */
export const identificadorDoNome = (nome) => normalizarNome(nome)
  .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
