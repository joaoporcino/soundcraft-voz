import {
  camposVinculoComputador, definirVinculoComputador, removerVinculoComputador,
} from "../dominio/voz/vinculo-entrada-computador.js";
import { buscar, incrementar } from "./cadastros-json.js";

const recusado = (motivo, dados) => ({ estado: "recusado", motivo, ...dados });
const lista = (banco) => banco.vinculosEntradaComputador ?? [];
const revisaoDe = (banco) => banco.revisaoEntradasComputador ?? 0;

/** Vínculos pessoa e entrada do computador: validação e escrita sob a mesma trava do documento. */
export function criarEntradasComputadorJson(ler, alterar) {
  function escrever(revisao, executar) {
    return alterar((banco) => revisaoDe(banco) === revisao ? executar(banco) : recusado("conflito_revisao"));
  }
  function publicar(banco, vinculos) {
    banco.vinculosEntradaComputador = vinculos;
    banco.revisaoEntradasComputador = incrementar(revisaoDe(banco));
    return banco.revisaoEntradasComputador;
  }

  return Object.freeze({
    consultar: () => ler((banco) => ({
      revisao: revisaoDe(banco),
      vinculos: lista(banco).map((item) => ({
        ...camposVinculoComputador(item), pessoaAtiva: !banco.pessoasInativas.includes(item.pessoa),
      })),
    })),
    definir: ({ revisao, ...pedido }) => escrever(revisao, (banco) => {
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
