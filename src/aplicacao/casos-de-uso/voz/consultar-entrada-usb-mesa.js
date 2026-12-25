import { origensDoMomento } from "../../../dominio/voz/entrada-usb-mesa.js";
import { mesmoDispositivo, situacaoEntradaComputador } from "../../../dominio/voz/vinculo-entrada-computador.js";
import { listarEntradasComputador } from "./listar-entradas-computador.js";

/** A seleção, os usos, os vínculos e o patch pertencem à mesma leitura do documento. */
export function lerOrigens(banco, eventoAtual, aoIdentificar) {
  return banco.relacoesCadastro.ler((retrato) => {
    const salvos = banco.entradasComputador.consultar();
    const evento = eventoAtual();
    const palavra = banco.palavraDeAviso.consultar().palavra;
    const { entradaUsbMesa } = salvos;
    if (!entradaUsbMesa) return { ...salvos, evento, palavra, origens: [] };
    if (entradaUsbMesa.mesa !== retrato.mesa) return { ...salvos, evento, palavra, origens: [] };
    const patch = banco.patchMesa.consultar(entradaUsbMesa.mesa);
    const atual = banco.eventos.consultarEventoComRevisao(evento);
    const origens = origensDoMomento(retrato, atual.evento, patch, aoIdentificar);
    for (const fixo of salvos.vinculos) {
      if (!fixo.pessoaAtiva || !mesmoDispositivo(fixo, entradaUsbMesa)) continue;
      for (const origem of origens) {
        if (origem.via !== fixo.via) continue;
        origem.situacao = fixo.situacao = "via_repetida";
        delete origem.pessoa;
      }
    }
    const revisoes = [atual.revisao, retrato.revisaoVinculos, patch?.revisao, salvos.revisao];
    return { ...salvos, evento, palavra, origens, revisoes };
  });
}

export async function consultarEntradaUsbMesa({ banco, eventoAtual, descoberta }) {
  const { entradaUsbMesa, revisao, origens } = lerOrigens(banco, eventoAtual);
  if (!entradaUsbMesa) return { estado: "lido", revisao, entradaUsbMesa: null, origens };
  const listagem = await listarEntradasComputador({ descoberta });
  const entradas = listagem.estado === "lido" ? listagem.entradas : null;
  return {
    estado: "lido", revisao, entradaUsbMesa, situacao: situacaoEntradaComputador(entradaUsbMesa, entradas),
    origens: origens.map((item) => item.via === undefined ? item : {
      ...item,
      situacaoDispositivo: situacaoEntradaComputador({ ...entradaUsbMesa, via: item.via }, entradas),
    }),
    ...(entradas ? {} : { descoberta: { motivo: listagem.motivo, orientacao: listagem.orientacao } }),
  };
}
