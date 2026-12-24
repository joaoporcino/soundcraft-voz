import { chaveRotaPatch, normalizarRotasPatch } from "../../../dominio/mesa/patch-mesa.js";

const recusar = (motivo) => ({ estado: "recusado", motivo });

export function criarCadastroPatchObservado({ conexao, repositorio, consultarObservacoes, gerarId }) {
  let pendente;
  return Object.freeze({
    revisar() {
      pendente = undefined;
      const observado = consultarObservacoes();
      const conhecidas = observado.observacoes.filter(({ situacao }) => situacao === "observado");
      if (!observado.geracao || !conhecidas.length) return recusar("patch_indisponivel");
      const atual = repositorio.consultar(conexao.mesa);
      if (!atual) return recusar("mesa_nao_encontrada");
      const rotas = new Map(atual.rotas.map((rota) => [chaveRotaPatch(rota), rota]));
      const mudancas = [];
      for (const { tipo, destino, origem } of conhecidas) {
        const rota = { tipo, destino, origem };
        const chave = chaveRotaPatch(rota);
        const anterior = rotas.get(chave);
        if (anterior?.origem !== origem) {
          rotas.set(chave, rota);
          mudancas.push({ anterior: anterior ?? null, nova: rota });
        }
      }
      const resumo = { mesa: conexao.mesa, revisao: atual.revisao, mudancas,
        destinosIndisponiveis: observado.observacoes.length - conhecidas.length };
      if (!mudancas.length) return { estado: "patch_inalterado", ...resumo };
      pendente = { id: gerarId(), geracao: observado.geracao, revisaoObservacao: observado.revisao,
        revisao: atual.revisao, rotas: normalizarRotasPatch([...rotas.values()]) };
      return { estado: "patch_revisado", proposta: pendente.id, ...resumo };
    },
    confirmar(id) {
      if (!pendente || id !== pendente.id) return recusar("confirmacao_invalida");
      const { geracao, revisaoObservacao, revisao, rotas } = pendente;
      pendente = undefined;
      const atual = consultarObservacoes();
      if (geracao !== atual.geracao || revisaoObservacao !== atual.revisao) return recusar("observacao_desatualizada");
      try {
        const patch = repositorio.salvar({ mesa: conexao.mesa, revisao, revisaoConexao: conexao.revisao, rotas });
        return { estado: "patch_salvo", patch };
      } catch (erro) {
        return recusar(["conflito_revisao", "conflito_conexao"].includes(erro.message) ? erro.message : "falha_gravacao");
      }
    },
  });
}
