/**
 * Vínculo de uma pessoa com a entrada de áudio do computador
 * (docs/especificacoes/dominio/voz/vinculo-entrada-computador.md). Funções puras: não gravam nem abrem dispositivo.
 */
import { canalMesaValido } from "../instalacao/vinculo-entrada.js";

export const VIA_COMPUTADOR_MAXIMA = 64;

const texto = (valor) => typeof valor === "string" && valor.trim() !== "";
const normalizar = (valor) => String(valor).trim().toLowerCase();
const chaveApi = (api) => normalizar(api).replace(/^windows\s+/, "");

/** Nome e API identificam o dispositivo; o índice muda entre reinícios e não participa. */
export const mesmoDispositivo = (a, b) => texto(a?.dispositivo ?? a?.nome) && texto(a?.api) && texto(b?.dispositivo ?? b?.nome)
  && texto(b?.api) && normalizar(a.dispositivo ?? a.nome) === normalizar(b.dispositivo ?? b.nome)
  && chaveApi(a.api) === chaveApi(b.api);

/** Entradas administrativas não precisam de pessoa, e nunca são deduzidas do nome do dispositivo. */
export function entradasAdministrativasValidas(entradas) {
  return Array.isArray(entradas) && entradas.every((entrada, indice) => entrada && typeof entrada === "object"
    && !Array.isArray(entrada) && Object.keys(entrada).every((campo) => ["dispositivo", "api", "via"].includes(campo))
    && texto(entrada.dispositivo) && entrada.dispositivo === entrada.dispositivo.trim()
    && texto(entrada.api) && entrada.api === entrada.api.trim()
    && Number.isSafeInteger(entrada.via) && entrada.via >= 1 && entrada.via <= VIA_COMPUTADOR_MAXIMA
    && entradas.findIndex((outra) => outra?.via === entrada.via && mesmoDispositivo(outra, entrada)) === indice);
}

export function camposVinculoComputador({ pessoa, dispositivo, api, via, canalMesa }) {
  return { pessoa, dispositivo, api, via, ...(canalMesa === undefined ? {} : { canalMesa }) };
}

export function vinculoComputadorValido(item) {
  return item !== null && typeof item === "object" && texto(item.pessoa) && texto(item.dispositivo) && texto(item.api)
    && Number.isSafeInteger(item.via) && item.via >= 1 && item.via <= VIA_COMPUTADOR_MAXIMA
    && (item.canalMesa === undefined || canalMesaValido(item.canalMesa));
}

/** Um vínculo por pessoa e uma pessoa por dispositivo, API e via. */
export function vinculosComputadorValidos(vinculos) {
  return Array.isArray(vinculos) && vinculos.every(vinculoComputadorValido)
    && new Set(vinculos.map(({ pessoa }) => pessoa)).size === vinculos.length
    && vinculos.every((item, i) => vinculos.findIndex((outro) => outro.via === item.via && mesmoDispositivo(outro, item)) === i);
}

/** Devolve `recusa`, `inalterado` ou a nova lista em `vinculos`, sem alterar a recebida. */
export function definirVinculoComputador(vinculos, pedido) {
  if (!vinculoComputadorValido(pedido)) return { recusa: { motivo: "alteracao_invalida" } };
  const vinculo = camposVinculoComputador({ ...pedido, dispositivo: pedido.dispositivo.trim(), api: pedido.api.trim() });
  const ocupante = vinculos.find((item) => item.pessoa !== vinculo.pessoa && item.via === vinculo.via
    && mesmoDispositivo(item, vinculo));
  if (ocupante) return { recusa: { motivo: "via_ocupada", pessoa: ocupante.pessoa } };
  const anterior = vinculos.find((item) => item.pessoa === vinculo.pessoa);
  if (anterior && JSON.stringify(camposVinculoComputador(anterior)) === JSON.stringify(vinculo)) {
    return { inalterado: true, vinculo };
  }
  return {
    vinculos: anterior ? vinculos.map((item) => item === anterior ? vinculo : item) : [...vinculos, vinculo],
    vinculo,
  };
}

/** Devolve undefined quando a pessoa não tem vínculo. */
export function removerVinculoComputador(vinculos, pessoa) {
  const restantes = vinculos.filter((item) => item.pessoa !== pessoa);
  return restantes.length === vinculos.length ? undefined : { vinculos: restantes };
}

/**
 * Situação do vínculo contra a descoberta do momento; nada daqui é gravado.
 * @param {{nome: string, api: string, canais: number | null}[] | null} entradas null quando a descoberta não respondeu.
 */
export function situacaoEntradaComputador(vinculo, entradas) {
  if (entradas === null) return "nao_verificado";
  const candidatas = entradas.filter((entrada) => mesmoDispositivo(vinculo, entrada));
  if (!candidatas.length) return "ausente";
  if (candidatas.length > 1) return "ambiguo";
  const [{ canais }] = candidatas;
  return canais !== null && vinculo.via > canais ? "via_indisponivel" : "disponivel";
}

/** Taxas que a escuta entrega ao detector e à transcrição, na ordem de preferência. */
export const TAXAS_DE_ESCUTA = Object.freeze([16_000, 48_000, 44_100]);

/** `taxas` são as aceitas pelo dispositivo; sem informação, vale 16 kHz e a abertura decide. */
export const taxaDeEscuta = (taxas) => (taxas ? TAXAS_DE_ESCUTA.find((taxa) => taxas.includes(taxa)) : 16_000);
