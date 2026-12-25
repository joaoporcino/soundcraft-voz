import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { criarProgramasInstalacao, nodeCompativel } from "../integracoes/adapters/instalacao-programas.js";

const RAIZ = fileURLToPath(new URL("../../", import.meta.url));

export async function prepararNode({ confirmar, raiz = RAIZ, versaoNode = process.versions.node, processo }) {
  if (!nodeCompativel(versaoNode)) return "Instale o Node.js 22.13 ou posterior em https://nodejs.org/";
  const programas = criarProgramasInstalacao({ raiz, processo });
  try {
    if (await programas.verificarNode()) return;
    if (!await confirmar()) return "Instalação cancelada.";
    await programas.instalarNode();
    if (await programas.verificarNode()) return;
  } catch {
    return "Confira o npm, a conexão e a pasta do projeto. Execute instalar.cmd novamente.";
  }
  return "As bibliotecas do Node estão incompletas. Execute instalar.cmd novamente.";
}

export function comandoLocal(raiz = RAIZ) {
  const arquivo = join(raiz, "soundcraft.cmd");
  return {
    existe: () => existsSync(arquivo),
    criar: () => writeFileSync(arquivo, '@echo off\r\nnode "%~dp0src\\interfaces\\soundcraft.js" %*\r\n', { flag: "wx" }),
  };
}
