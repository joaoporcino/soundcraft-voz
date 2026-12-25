import { entradaUsbMesaValida } from "../dominio/voz/entrada-usb-mesa.js";
import { mesaAtiva } from "./acesso-mesa-json.js";
import {
  camposVinculoComputador, definirVinculoComputador, mesmoDispositivo, removerVinculoComputador,
} from "../dominio/voz/vinculo-entrada-computador.js";
import { buscar, incrementar } from "./cadastros-json.js";

const recusado = (motivo, dados) => ({ estado: "recusado", motivo, ...dados });
const lista = (banco) => banco.vinculosEntradaComputador ?? [];
const revisaoDe = (banco) => banco.revisaoEntradasComputador ?? 0;

/** Vínculos pessoa e entrada do computador: validação e escrita sob a mesma trava do documento. */
export function criarEntradasComputadorJson(ler, alterar) {
  function escrever(revisao, executar) {
    return alterar((banco, documento) => revisaoDe(banco) === revisao ? executar(banco, documento) : recusado("conflito_revisao"));
  }
  function publicar(banco, vinculos) {
    if (vinculos) banco.vinculosEntradaComputador = vinculos;
    banco.revisaoEntradasComputador = incrementar(revisaoDe(banco));
    return banco.revisaoEntradasComputador;
  }

  return Object.freeze({
    consultar: () => ler((banco, documento) => ({
      revisao: revisaoDe(banco),
      ...(banco.entradaUsbMesa && { entradaUsbMesa: banco.entradaUsbMesa }),
      vinculos: lista(banco).map((item) => ({
        ...camposVinculoComputador(item),
        ...(banco.entradaUsbMesa?.mesa === documento.mesa.id && mesmoDispositivo(item, banco.entradaUsbMesa)
          && { situacao: "substituido_pelo_microfone" }),
        pessoaAtiva: !banco.pessoasInativas.includes(item.pessoa),
      })),
    })),
    definirUsbMesa: ({ revisao, ...pedido }) => escrever(revisao, (banco, documento) => {
      if (!entradaUsbMesaValida(pedido)) return recusado("alteracao_invalida");
      const { mesa, dispositivo, api } = pedido;
      if (!mesaAtiva(banco, documento, mesa)) return recusado("mesa_nao_encontrada_ou_inativa");
      if (documento.mesa.id !== mesa) return recusado("mesa_sem_vinculos");
      const entradaUsbMesa = { mesa, dispositivo: dispositivo.trim(), api: api.trim() };
      if (JSON.stringify(banco.entradaUsbMesa) === JSON.stringify(entradaUsbMesa)) {
        return { estado: "inalterado", revisao, entradaUsbMesa };
      }
      banco.entradaUsbMesa = entradaUsbMesa;
      return { revisao: publicar(banco), entradaUsbMesa };
    }),
    removerUsbMesa: ({ mesa, revisao }) => escrever(revisao, (banco) => {
      if (banco.entradaUsbMesa?.mesa !== mesa) return undefined;
      delete banco.entradaUsbMesa;
      return { revisao: publicar(banco) };
    }),
    definir: ({ revisao, ...pedido }) => escrever(revisao, (banco, documento) => {
      if (banco.entradaUsbMesa?.mesa === documento.mesa.id && mesmoDispositivo(pedido, banco.entradaUsbMesa)) {
        return recusado("dispositivo_da_mesa");
      }
      if (!buscar(banco.pessoas, pedido.pessoa) || banco.pessoasInativas.includes(pedido.pessoa)) {
        return recusado("pessoa_nao_encontrada_ou_inativa");
      }
      const mudanca = definirVinculoComputador(lista(banco), pedido);
      if (mudanca.recusa) return { estado: "recusado", ...mudanca.recusa };
      if (mudanca.inalterado) return { estado: "inalterado", revisao, vinculo: mudanca.vinculo };
      return { revisao: publicar(banco, mudanca.vinculos), vinculo: mudanca.vinculo };
    }),
    remover: ({ pessoa, revisao }) => escrever(revisao, (banco) => {
      const mudanca = removerVinculoComputador(lista(banco), pessoa);
      return mudanca && { revisao: publicar(banco, mudanca.vinculos) };
    }),
  });
}
