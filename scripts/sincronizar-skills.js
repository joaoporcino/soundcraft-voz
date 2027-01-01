import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

/** Copia as skills da fonte para a pasta lida pelo Claude Code. Contrato: docs/especificacoes/infra/governanca-agentes.md#configuração-do-claude-code. */
const FONTE = ".agents/skills";
const COPIA = ".claude/skills";

const nomes = readdirSync(FONTE, { withFileTypes: true }).filter((item) => item.isDirectory()).map(({ name }) => name);
for (const nome of nomes) {
  const destino = path.join(COPIA, nome);
  rmSync(destino, { recursive: true, force: true });
  cpSync(path.join(FONTE, nome), destino, { recursive: true });
}
console.log(`Skills copiadas para ${COPIA}: ${nomes.length}.`);
const sobras = existsSync(COPIA) ? readdirSync(COPIA).filter((nome) => !nomes.includes(nome)) : [];
if (sobras.length) console.log(`Sem fonte em ${FONTE}, confira e apague se for o caso: ${sobras.join(", ")}.`);
