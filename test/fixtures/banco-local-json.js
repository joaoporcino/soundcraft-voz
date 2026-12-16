import { writeFileSync } from "node:fs";
import { criarComposicaoInstalacao } from "../../src/aplicacao/composicao-instalacao.js";

export function abrirBancoJsonTeste(arquivo) {
  return criarComposicaoInstalacao({ caminhoPadrao: arquivo }).banco;
}

export function criarBancoJsonTeste(arquivo) {
  const documento = {
    formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
    mesa: { id: "mesa-topologia", tipo: "mesa_digital", marca: "Fictícia", modelo: "Mesa base",
      portas: [{ id: "entrada-1", tipo: "entrada" }], saidasLogicas: [] },
    equipamentos: [], conexoesPortas: [], fontesNoMixer: [], retornosDeOuvido: [],
  };
  writeFileSync(arquivo, JSON.stringify(documento), { flag: "wx" });
  return abrirBancoJsonTeste(arquivo);
}
