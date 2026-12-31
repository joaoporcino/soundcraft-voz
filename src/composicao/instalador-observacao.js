import { randomUUID } from "node:crypto";
import { setTimeout as esperar } from "node:timers/promises";
import { ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";
import { criarCadastroPatchObservado } from "../aplicacao/casos-de-uso/equipamentos/index.js";
import { criarSessaoEstadoMesa } from "../aplicacao/casos-de-uso/mesa/index.js";
import { criarObservacaoContinua } from "./observacao-continua.js";

const recusar = (motivo) => ({ estado: "recusado", motivo });

/** Sessão privada do instalador: a proposta só vale durante a mesma observação. */
export function criarObservacaoInstalador({ banco, terminal, iniciarFonte = criarObservacaoContinua, aguardar = esperar } = {}) {
  let sessao;
  let iniciando = false;
  const autorizada = () => ehTerminalLocal(terminal);
  function conexaoVigente(conexao) {
    const atual = banco?.conexaoMesa?.consultar(conexao.mesa);
    return atual?.mesa === conexao.mesa && atual.endereco === conexao.endereco
      && atual.adapter === "fork-fixado" && atual.revisao === conexao.revisao;
  }
  async function encerrar() {
    const anterior = sessao;
    sessao = undefined;
    if (!anterior) return;
    anterior.estado.invalidar();
    await anterior.parar();
  }
  return Object.freeze({
    async iniciar(conexao) {
      if (!autorizada()) return recusar("acesso_negado");
      if (iniciando || sessao) return recusar("observacao_em_andamento");
      if (!banco?.patchMesa || !conexaoVigente(conexao)) return recusar("conexao_alterada");
      iniciando = true;
      try {
        const estado = criarSessaoEstadoMesa({ mesa: conexao.mesa, publicar() {} });
        const cadastro = criarCadastroPatchObservado({
          conexao, repositorio: banco.patchMesa, consultarObservacoes: estado.consultarPatch, gerarId: randomUUID,
        });
        const parar = iniciarFonte({ publicar: estado.receber })({ mesa: conexao.mesa, endereco: conexao.endereco });
        sessao = { estado, cadastro, conexao, parar };
        await aguardar(1000);
        if (!conexaoVigente(conexao) || !estado.consultarPatch().geracao) {
          await encerrar();
          return recusar("observacao_indisponivel");
        }
        return { estado: "pronta" };
      } catch {
        try { await encerrar(); } catch { /* recusa preserva estado incerto */ }
        return recusar("observacao_indisponivel");
      } finally { iniciando = false; }
    },
    revisar() {
      if (!autorizada()) return recusar("acesso_negado");
      if (!sessao || !conexaoVigente(sessao.conexao)) return recusar("conexao_alterada");
      try { return sessao.cadastro.revisar(); } catch { return recusar("falha_consulta"); }
    },
    confirmar(proposta) {
      if (!autorizada()) return recusar("acesso_negado");
      if (!sessao || !conexaoVigente(sessao.conexao)) return recusar("conexao_alterada");
      return sessao.cadastro.confirmar(proposta);
    },
    encerrar,
  });
}
