import { situacaoEntradaComputador } from "../../../dominio/voz/vinculo-entrada-computador.js";
import { listarEntradasComputador } from "./listar-entradas-computador.js";

/**
 * Vínculos salvos com a situação de cada um na descoberta atual. Responde mesmo sem descoberta.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/consultar-entradas-computador.md.
 */
export async function consultarEntradasComputador({ vinculos, descoberta }) {
  const salvos = vinculos.consultar();
  if (!salvos.vinculos.length) return { estado: "lido", revisao: salvos.revisao, vinculos: [],
    ...(salvos.entradaUsbMesa && { entradaUsbMesa: salvos.entradaUsbMesa }) };
  const listagem = await listarEntradasComputador({ descoberta });
  const entradas = listagem.estado === "lido" ? listagem.entradas : null;
  return {
    estado: "lido",
    revisao: salvos.revisao,
    ...(salvos.entradaUsbMesa && { entradaUsbMesa: salvos.entradaUsbMesa }),
    vinculos: salvos.vinculos.map((item) => ({ ...item, situacao: item.situacao ?? situacaoEntradaComputador(item, entradas) })),
    ...(entradas ? {} : { descoberta: { motivo: listagem.motivo, orientacao: listagem.orientacao } }),
  };
}
