/** Montagem da pasta de gravações e do gravador da escuta. */
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import path from "node:path";
import { criarGravadorDaEscuta } from "../aplicacao/casos-de-uso/voz/index.js";
import { criarArmazemGravacoes, motivoDaPasta } from "../integracoes/gravacoes-voz-locais.js";

export function pastaDasGravacoes(ambiente, plataforma = process.platform) {
  if (ambiente.SOUNDCRAFT_GRAVACOES?.trim()) return path.resolve(ambiente.SOUNDCRAFT_GRAVACOES.trim());
  const base = plataforma === "win32" ? ambiente.LOCALAPPDATA || path.join(homedir(), "AppData", "Local")
    : ambiente.XDG_DATA_HOME || path.join(homedir(), ".local", "share");
  return path.join(base, "soundcraft-voz", "gravacoes");
}

export const criarArmazemDoAmbiente = (ambiente) => criarArmazemGravacoes({
  pasta: pastaDasGravacoes(ambiente), conferirPasta: (pasta) => motivoDaPasta(pasta, { ambiente }),
});

export function montarGravador({ banco, ambiente, escolhas, gravar, minutos, aoEvento, armazem = criarArmazemDoAmbiente(ambiente) }) {
  if (!banco.registroVoz || (gravar === undefined && !escolhas.frase && !escolhas.contexto)) return undefined;
  return criarGravadorDaEscuta({ escolhas, audio: gravar, minutos }, {
    armazem, situacao: banco.registroVoz.situacao, novoId: randomUUID, aoEvento,
  });
}
