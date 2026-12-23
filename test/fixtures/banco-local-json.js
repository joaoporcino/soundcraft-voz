import { writeFileSync } from "node:fs";
import { criarComposicaoInstalacao } from "../../src/aplicacao/composicao-instalacao.js";

export function abrirBancoJsonTeste(arquivo, { relogio } = {}) {
  return criarComposicaoInstalacao({ caminhoPadrao: arquivo, relogio }).banco;
}

export function criarBancoJsonTeste(arquivo, opcoes) {
  const documento = {
    formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
    mesa: { id: "mesa-topologia", tipo: "mesa_digital", marca: "Fictícia", modelo: "Mesa base",
      portas: [{ id: "entrada-1", tipo: "entrada" }], saidasLogicas: [] },
    equipamentos: [], conexoesPortas: [], fontesNoMixer: [], retornosDeOuvido: [],
  };
  writeFileSync(arquivo, JSON.stringify(documento), { flag: "wx" });
  return abrirBancoJsonTeste(arquivo, opcoes);
}

/** Dá por registradas as trocas de evento do preparo, para o histórico do teste começar vazio. */
export function descartarTrocasPreparo(banco) {
  banco.calendario.confirmarTrocas(banco.calendario.trocasPendentes().map(({ id }) => id));
}
