import { fileURLToPath } from "node:url";
import { criarPassosInstalacao } from "../aplicacao/casos-de-uso/instalacao/index.js";
import { fichasInstalacao } from "../integracoes/adapters/instalacao-fichas.js";
import { criarProgramasInstalacao } from "../integracoes/adapters/instalacao-programas.js";
import { criarRegistroFalhas } from "../integracoes/adapters/instalacao-falhas.js";
import { criarModeloInstalacao } from "../integracoes/adapters/instalacao-modelo.js";
import { consultarLeituraSoundcraft } from "./consulta-leitura.js";

export function criarInstalador({
  porta, raiz = fileURLToPath(new URL("../../", import.meta.url)), localAppData = process.env.LOCALAPPDATA,
  processo, versaoNode, buscar, lerMesa = (conexao) => consultarLeituraSoundcraft({
    ...conexao, indiceCanal: 0, prazoObservacaoMs: 3000, prazoDesconexaoMs: 1000,
  }),
}) {
  const ficha = fichasInstalacao.find(({ tipo }) => tipo === "transcricao");
  const programas = criarProgramasInstalacao({ raiz, requirements: ficha.requisitos.bibliotecas, processo, versaoNode });
  const modelo = criarModeloInstalacao({ localAppData, ficha, buscar });
  const passos = criarPassosInstalacao({ porta, programas, modelo, fichas: fichasInstalacao, lerMesa,
    registrarFalha: criarRegistroFalhas({ localAppData }) });
  return { fichas: fichasInstalacao, passos };
}
