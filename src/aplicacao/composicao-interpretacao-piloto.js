import { interpretarFrasePiloto } from "./casos-de-uso/voz/interpretar-frase-piloto.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import { validarConfigPiloto } from "../integracoes/configuracao-piloto.js";

/** Provisório até a PU-04: mesmos endpoint e modelo do ensaio Jev de retorno. */
const ENDPOINT = "https://api.typesafe.ai/v1/systemone";
const MODELO = "jev-latest";
const MAX_BYTES = 16 * 1024;

/** Liga o caso de uso de interpretação ao transporte Jev com prazo e cancelamento. */
export async function interpretarFrasePilotoJev({ config, pessoa, texto, autorizarJev, prazoMs, sinal }, {
  fetchImpl, obterCredencial,
}) {
  if (!validarConfigPiloto(config)) return { estado: "configuracao_invalida" };
  if (!Number.isSafeInteger(prazoMs) || prazoMs <= 0) throw new TypeError("prazo_invalido");
  const transportar = criarTransporteJev({
    fetchImpl, obterCredencial, endpoint: ENDPOINT, model: MODELO, maxBytes: MAX_BYTES,
  });
  const prazo = AbortSignal.timeout(prazoMs);
  const signal = sinal ? AbortSignal.any([sinal, prazo]) : prazo;
  return interpretarFrasePiloto(
    { config, pessoa, texto, autorizado: autorizarJev },
    { consultar: (requisicao) => transportar(requisicao, { signal }), sinal },
  );
}
