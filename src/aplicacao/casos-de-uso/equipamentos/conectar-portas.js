/**
 * Conecta e desconecta portas de equipamentos. Contrato:
 * docs/especificacoes/aplicacao/casos/equipamentos/conectar-portas.md.
 * A porta `topologia.alterar(transformar)` lê e grava a instalação numa só escrita.
 */
import { desligarPortas, ligarPortas } from "../../../dominio/instalacao/conexao-portas.js";

const recusar = (motivo, dados) => ({ resultado: { estado: "recusado", motivo, ...dados } });

/** As duas portas precisam existir e pertencer a equipamentos ativos. */
function recusaDaExtremidade({ equipamentos, inativos }, { equipamento, porta }) {
  const item = equipamentos.find(({ id }) => id === equipamento);
  if (!item) return { motivo: "equipamento_inexistente", equipamento };
  if (inativos.includes(equipamento)) return { motivo: "equipamento_inativo", equipamento };
  if (!item.portas?.some(({ id }) => id === porta)) return { motivo: "porta_inexistente", equipamento, porta };
  return undefined;
}

export function conectarPortas(topologia, pedido, autorizar) {
  return topologia.alterar((atual) => {
    if (autorizar !== undefined) {
      try {
        if (typeof autorizar !== "function") return recusar("acesso_negado");
        const decisao = autorizar();
        if (decisao instanceof Promise) decisao.catch(() => {});
        if (decisao !== true) return recusar("acesso_negado");
      } catch {
        return recusar("acesso_negado");
      }
    }
    for (const extremidade of [pedido.extremidadeA, pedido.extremidadeB]) {
      const recusa = recusaDaExtremidade(atual, extremidade);
      if (recusa) return { resultado: { estado: "recusado", ...recusa } };
    }
    const mudanca = ligarPortas(atual.conexoes, pedido);
    if (mudanca.recusa) return { resultado: { estado: "recusado", ...mudanca.recusa } };
    return { conexoes: mudanca.conexoes, resultado: { estado: "portas_conectadas", conexao: mudanca.conexao } };
  });
}

/** Desconectar só reduz o registro: vale também para equipamento inativo. */
export function desconectarPortas(topologia, { extremidadeA, extremidadeB }) {
  return topologia.alterar((atual) => {
    const mudanca = desligarPortas(atual.conexoes, extremidadeA, extremidadeB);
    if (!mudanca) return recusar("conexao_inexistente");
    return { conexoes: mudanca.conexoes, resultado: { estado: "portas_desconectadas", conexao: mudanca.conexao } };
  });
}
