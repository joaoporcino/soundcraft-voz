import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { orientarFalha } from "../aplicacao/casos-de-uso/instalacao/index.js";
import { criarRegistroFalhas } from "../integracoes/adapters/instalacao-falhas.js";
import { criarProgramasInstalacao, nodeCompativel } from "../integracoes/adapters/instalacao-programas.js";

const RAIZ = fileURLToPath(new URL("../../", import.meta.url));

export async function prepararNode({ confirmar, avisar = () => {}, raiz = RAIZ, versaoNode = process.versions.node, processo,
  localAppData = process.env.LOCALAPPDATA }) {
  if (!nodeCompativel(versaoNode)) return "Instale o Node.js 22.13 ou posterior em https://nodejs.org/";
  const programas = criarProgramasInstalacao({ raiz, processo });
  try {
    if (await programas.verificarNode()) return;
    if (!await confirmar()) return "Instalação cancelada.";
    avisar("Instalando as bibliotecas do Node. Costuma levar de um a três minutos; mantenha esta janela aberta.");
    await programas.instalarNode();
    if (await programas.verificarNode()) return;
  } catch (falha) {
    return orientarFalha(falha, "Confira o npm, a conexão e a pasta do projeto. Execute instalar.cmd novamente.",
      criarRegistroFalhas({ localAppData })("node", falha));
  }
  return "As bibliotecas do Node estão incompletas. Execute instalar.cmd novamente.";
}

export const registrarFalhaInicial = (falha, localAppData = process.env.LOCALAPPDATA) => orientarFalha(falha,
  "Não foi possível abrir o assistente. Confira a instalação e tente novamente.", criarRegistroFalhas({ localAppData })("abertura", falha));

export function comandoLocal(raiz = RAIZ) {
  const arquivo = join(raiz, "soundcraft.cmd");
  return {
    existe: () => existsSync(arquivo),
    criar: () => writeFileSync(arquivo, '@echo off\r\nnode "%~dp0src\\interfaces\\soundcraft.js" %*\r\n', { flag: "wx" }),
  };
}
