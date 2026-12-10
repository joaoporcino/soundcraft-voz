import { readFile } from "node:fs/promises";

import { campoInvalidoConfigPiloto } from "../dominio/instalacao/configuracao-piloto.js";

export { normalizarNome, validarConfigPiloto } from "../dominio/instalacao/configuracao-piloto.js";

export function bibliotecaControleCompativel(config) {
  return config.mesa.biblioteca === "fork-fixado";
}

export function paresConfiguradosPiloto({ pessoas, fontes }) {
  return pessoas.map(({ id, aux_retorno: aux }) => ({
    pessoa: id,
    pares: fontes.map(({ canal }) => ({ canal, aux })),
  }));
}

export async function lerConfigPiloto(caminho) {
  let conteudo;
  try { conteudo = await readFile(caminho, "utf8"); }
  catch { return { estado: "arquivo_ilegivel" }; }

  let config;
  try { config = JSON.parse(conteudo); }
  catch { return { estado: "json_invalido" }; }

  const campo = campoInvalidoConfigPiloto(config);
  return campo ? { estado: "campo_invalido", campo } : { config };
}

export async function carregarConfigPiloto(caminho) {
  const { config } = await lerConfigPiloto(caminho);
  return config ?? null;
}
