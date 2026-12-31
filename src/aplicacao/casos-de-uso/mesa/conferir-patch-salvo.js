import { compararPatch } from "../../../dominio/mesa/patch-mesa.js";

/** A leitura inicial chega em partes: compara após o silêncio, sem passar do limite. */
export const ESTABILIDADE_MS = 1000;
export const LIMITE_LEITURA_MS = 6000;

/**
 * Compara o patch salvo com a observação e publica o resultado, sem gravar nem alterar a mesa.
 * `publicar(resultado, { avisar })`: `avisar` só é verdadeiro para um aviso que ainda não foi dado.
 */
export function criarConferenciaPatchSalvo({
  conexao, consultarPatchSalvo, consultarConexao, consultarObservacoes, agendar, publicar,
}) {
  const { mesa } = conexao;
  let geracao = null;
  let encerrada = false;
  let ultimo;
  let ultimoAviso;
  let cancelarEspera;
  let cancelarLimite;

  function cancelarPrazos() {
    cancelarEspera?.();
    cancelarLimite?.();
    cancelarEspera = cancelarLimite = undefined;
  }

  function divulgar(resultado) {
    const assinatura = JSON.stringify(resultado);
    if (encerrada || assinatura === ultimo) return;
    ultimo = assinatura;
    let avisar = resultado.estado === "nao_conferido";
    if (!avisar && resultado.estado !== "conferindo") {
      // A revisão do cadastro muda sem mudar a diferença, que é o que a pessoa precisa saber.
      const aviso = JSON.stringify({ ...resultado, revisao: undefined });
      avisar = resultado.estado !== "conferido" && aviso !== ultimoAviso;
      ultimoAviso = aviso;
    }
    publicar(resultado, { avisar });
  }

  const naoConferido = (motivo) => divulgar({ estado: "nao_conferido", mesa, motivo });

  function comparar() {
    // Sem geração, o limite em curso é o que declara a mesa indisponível.
    if (encerrada || geracao === null) return;
    cancelarPrazos();
    let resultado;
    try {
      const atual = consultarConexao(mesa);
      if (!atual || atual.revisao !== conexao.revisao || atual.endereco !== conexao.endereco) {
        return naoConferido("conexao_alterada");
      }
      const patch = consultarPatchSalvo(mesa);
      if (!patch) return naoConferido("falha_consulta");
      if (patch.revisao === 0) resultado = { estado: "sem_patch_salvo", mesa, revisao: 0 };
      else {
        const { mudancas, naoReconhecidas, naoRecebidas } = compararPatch(patch.rotas, consultarObservacoes().observacoes);
        const estado = mudancas.length ? "divergente"
          : naoReconhecidas.length || naoRecebidas.length ? "parcial" : "conferido";
        resultado = { estado, mesa, revisao: patch.revisao, mudancas, naoReconhecidas, naoRecebidas };
      }
    } catch {
      return naoConferido("falha_consulta");
    }
    divulgar(resultado);
  }

  function aguardarLeitura() {
    cancelarEspera?.();
    cancelarEspera = agendar(comparar, ESTABILIDADE_MS);
    cancelarLimite ??= agendar(comparar, LIMITE_LEITURA_MS);
  }

  return Object.freeze({
    iniciar() {
      divulgar({ estado: "conferindo", mesa });
      cancelarLimite = agendar(() => { cancelarPrazos(); naoConferido("mesa_indisponivel"); }, LIMITE_LEITURA_MS);
    },
    /** Chamado depois que a sessão de estado recebeu o mesmo evento. */
    aoEvento(evento) {
      if (encerrada || typeof evento?.geracao !== "string") return;
      if (evento.tipo === "geracao_aberta" && evento.geracao !== geracao) {
        cancelarPrazos();
        geracao = evento.geracao;
        divulgar({ estado: "conferindo", mesa });
        aguardarLeitura();
      } else if (evento.geracao !== geracao) {
        return;
      } else if (evento.tipo === "geracao_encerrada") {
        cancelarPrazos();
        geracao = null;
        naoConferido("mesa_indisponivel");
      } else if (evento.tipo === "rota") {
        aguardarLeitura();
      }
    },
    /** Compara de novo, sem esperar rota nova. Durante a leitura inicial, a espera em curso já fará isso. */
    conferir() { if (!cancelarEspera) comparar(); },
    falhar() {
      cancelarPrazos();
      geracao = null;
      naoConferido("falha_consulta");
    },
    encerrar() {
      encerrada = true;
      cancelarPrazos();
    },
  });
}
