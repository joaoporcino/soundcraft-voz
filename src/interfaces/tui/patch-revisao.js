import { createElement as h, useState } from "react";
import { Text, useInput } from "ink";
import { RevisarPatch } from "./assistente.js";
import { Tela } from "./componentes.js";
import { useOperacoes } from "./contexto.js";

const RECUSAS = {
  patch_indisponivel: "A mesa ainda não informou o patch.", observacao_indisponivel: "A mesa está sem conexão.",
  observacao_desatualizada: "O patch mudou na mesa durante a revisão. Revise de novo.",
  conflito_revisao: "O patch salvo mudou durante a revisão. Revise de novo.",
  conflito_conexao: "A conexão da mesa mudou. Revise de novo.", conexao_alterada: "A conexão da mesa mudou. Revise de novo.",
};
const recusa = ({ motivo }) => ({ tipo: "aviso", texto: RECUSAS[motivo] ?? "O patch não pôde ser revisado ou salvo. Nada foi gravado." });

/** Revisão do patch divergente: a proposta vale para a observação em que foi mostrada. */
function TelaRevisaoPatch({ ativo, voltar }) {
  const { porta } = useOperacoes();
  const [proposta] = useState(() => porta.revisarPatch());
  const revisada = proposta.estado === "patch_revisado";
  useInput((_entrada, tecla) => { if (tecla.escape || tecla.return) voltar(); }, { isActive: ativo && !revisada });
  if (!revisada) {
    const mensagem = proposta.estado === "patch_inalterado"
      ? { tipo: "aviso", texto: "O patch salvo já é igual ao da mesa." } : recusa(proposta);
    return h(Tela, { teclas: "Enter ou Esc: voltar", mensagens: [mensagem] }, h(Text, null, "Nada a revisar."));
  }
  return h(RevisarPatch, {
    proposta, cancelar: () => voltar(),
    concluir: () => {
      const resposta = porta.confirmarPatch(proposta.proposta);
      voltar({ aviso: resposta.estado === "patch_salvo" ? "Patch da mesa salvo." : recusa(resposta) });
    },
  });
}

export const TELAS_PATCH = { "patch-revisao": TelaRevisaoPatch };
