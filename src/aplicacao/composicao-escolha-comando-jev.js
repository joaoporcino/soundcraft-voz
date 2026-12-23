import { escolherComandoPessoa } from "./casos-de-uso/voz/escolher-comando-pessoa.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import { consultarEscolhaJev } from "../integracoes/adapters/jev-escolha-comando.js";
import { validarConfigPiloto } from "../dominio/instalacao/configuracao-piloto.js";

/** Provisório até a PU-04: mesmos endpoint e modelo do ensaio Jev de retorno. */
export const ENDPOINT = "https://api.typesafe.ai/v1/systemone";
export const MODELO = "jev-latest";
const MAX_BYTES = 16 * 1024;

/** Liga a escolha de comando da pessoa ao transporte Jev com prazo e cancelamento. */
export async function escolherComandoPessoaJev({ config, pessoa, texto, autorizarJev, prazoMs, sinal }, {
  fetchImpl, obterCredencial, local = false,
}) {
  if (!validarConfigPiloto(config)) return { estado: "configuracao_invalida" };
  if (!Number.isSafeInteger(prazoMs) || prazoMs <= 0) throw new TypeError("prazo_invalido");
  const transportar = criarTransporteJev({
    fetchImpl, obterCredencial, local, endpoint: local ? "http://127.0.0.1:1/v1/systemone" : ENDPOINT, model: MODELO, maxBytes: MAX_BYTES,
  });
  const prazo = AbortSignal.timeout(prazoMs);
  const signal = sinal ? AbortSignal.any([sinal, prazo]) : prazo;
  return escolherComandoPessoa(
    { config, pessoa, texto, autorizado: autorizarJev },
    { consultar: (pedido) => consultarEscolhaJev(pedido, { transportar, signal }), sinal },
  );
}
