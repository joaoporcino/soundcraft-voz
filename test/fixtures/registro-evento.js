import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { criarComposicaoRegistroPiloto } from "../../src/aplicacao/composicao-registro-piloto.js";
import { semearPerfisIniciais } from "../../src/aplicacao/perfis-iniciais.js";
import { instanteLocal } from "../../src/dominio/eventos/ocorrencia.js";
import { criarBancoJsonTeste } from "./banco-local-json.js";
import { TERMINAL } from "./terminal.js";

export const FUSO = "America/Sao_Paulo";

/** Cadastro fictício com dois eventos administrados por `ana` e relógio controlado. */
export function prepararRegistroEvento(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-registro-evento-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const historico = path.join(dir, "historico.jsonl");
  let agora;
  const ir = (local) => { agora = instanteLocal(local, FUSO); };
  ir("2026-12-26T10:00");
  const banco = criarBancoJsonTeste(arquivo, { relogio: { agora: () => agora, fuso: () => FUSO } });
  banco.pessoas.cadastrarPessoa({ id: "ana", nome: "Ana" });
  for (const id of ["culto", "ensaio"]) {
    semearPerfisIniciais({ banco, contexto: id, envios: [], canais: [] });
    banco.eventos.criarEvento({ id, nome: id, participantes: [
      { id: `${id}-ana`, evento: id, pessoa: "ana", papeis: ["administrador"] },
    ] });
  }
  const compor = (caminho = historico) => criarComposicaoRegistroPiloto({ banco, terminal: TERMINAL, caminho });
  const linhas = () => {
    try { return readFileSync(historico, "utf8").trim().split("\n").filter(Boolean).map(JSON.parse); }
    catch (erro) { if (erro.code !== "ENOENT") throw erro; return []; }
  };
  return { dir, arquivo, historico, banco, ir, compor, linhas, documento: () => JSON.parse(readFileSync(arquivo, "utf8")) };
}
