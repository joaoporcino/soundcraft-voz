import { randomUUID } from "node:crypto";
import { ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";
import { criarCadastroPatchObservado } from "../aplicacao/casos-de-uso/equipamentos/index.js";
import { criarConferenciaPatchSalvo, criarSessaoEstadoMesa } from "../aplicacao/casos-de-uso/mesa/index.js";

const recusar = (motivo) => ({ estado: "recusado", motivo });

function agendarComRelogio(executar, prazo) {
  const timer = setTimeout(executar, prazo);
  timer.unref();
  return () => clearTimeout(timer);
}

/**
 * Conferência do patch salvo da mesa da instalação enquanto o processo está aberto. Só lê a mesa.
 * `iniciarFonte({ publicar, aoFalhar })(conexao)` abre a observação e devolve como encerrá-la.
 */
export function criarConferenciaPatch({ banco, terminal, iniciarFonte, agendar = agendarComRelogio }) {
  const observadores = new Set();
  let resultado;
  let sessao;
  let iniciada = false;
  let encerrada = false;
  let fila = Promise.resolve();
  let reabrindo = false;

  function publicar(novo, situacao) {
    resultado = novo;
    for (const observar of observadores) {
      try { observar(novo, situacao); } catch { /* observador indisponível */ }
    }
  }
  const naoConferido = (motivo, mesa) => {
    const novo = { estado: "nao_conferido", ...(mesa && { mesa }), motivo };
    if (JSON.stringify(novo) !== JSON.stringify(resultado)) publicar(novo, { avisar: true });
  };

  async function fechar() {
    const anterior = sessao;
    sessao = undefined;
    if (!anterior) return;
    anterior.conferencia.encerrar();
    try { await anterior.parar?.(); } catch { /* o encerramento da observação não impede o da voz */ }
  }

  function abrir() {
    let mesa;
    let conexao;
    try {
      mesa = banco.relacoesCadastro.ler(({ mesa: id }) => id);
      conexao = banco.conexaoMesa.consultar(mesa);
    } catch { return naoConferido("falha_consulta", mesa); }
    if (!conexao) return naoConferido("conexao_nao_cadastrada", mesa);
    const estado = criarSessaoEstadoMesa({ mesa, publicar() {} });
    const nova = { conexao, falhou: false, cadastro: criarCadastroPatchObservado({
      conexao, repositorio: banco.patchMesa, consultarObservacoes: estado.consultarPatch, gerarId: randomUUID,
    }) };
    nova.conferencia = criarConferenciaPatchSalvo({
      conexao, agendar, consultarPatchSalvo: banco.patchMesa.consultar, consultarConexao: banco.conexaoMesa.consultar,
      consultarObservacoes: estado.consultarPatch,
      publicar(novo, situacao) {
        publicar(novo, situacao);
        if (novo.motivo === "conexao_alterada") reabrir();
      },
    });
    sessao = nova;
    const falhar = () => { nova.falhou = true; estado.invalidar(); nova.conferencia.falhar(); };
    nova.conferencia.iniciar();
    try {
      nova.parar = iniciarFonte({
        publicar(evento) { estado.receber(evento); nova.conferencia.aoEvento(evento); }, aoFalhar: falhar,
      })(conexao);
    } catch { falhar(); }
  }

  /** Uma observação por vez: a anterior termina antes de a próxima abrir. */
  function reabrir() {
    if (reabrindo) return;
    reabrindo = true;
    fila = fila.then(fechar).then(() => {
      reabrindo = false;
      if (!encerrada) abrir();
    }).catch(() => naoConferido("falha_consulta"));
  }

  function conexaoVigente() {
    try {
      const atual = banco.conexaoMesa.consultar(sessao.conexao.mesa);
      return atual?.revisao === sessao.conexao.revisao && atual.endereco === sessao.conexao.endereco;
    } catch { return false; }
  }
  function comSessao(executar) {
    if (!ehTerminalLocal(terminal)) return recusar("acesso_negado");
    if (!sessao || sessao.falhou) return recusar("observacao_indisponivel");
    if (!conexaoVigente()) return recusar("conexao_alterada");
    try { return executar(sessao); } catch { return recusar("falha_consulta"); }
  }

  return Object.freeze({
    /** Não espera a mesa: a abertura do sistema segue. */
    iniciar() {
      if (iniciada || encerrada || !ehTerminalLocal(terminal)) return false;
      iniciada = true;
      reabrir();
      return true;
    },
    consultar: () => resultado,
    observar(observar) {
      observadores.add(observar);
      if (resultado) observar(resultado, { avisar: resultado.estado !== "conferindo" && resultado.estado !== "conferido" });
      return () => observadores.delete(observar);
    },
    /** Relê o cadastro: outra tela ou outro processo pode ter mudado o patch ou a conexão. */
    reconferir() {
      if (!iniciada || encerrada) return;
      if (!sessao || sessao.falhou || !conexaoVigente()) reabrir();
      else sessao.conferencia.conferir();
    },
    revisar: () => comSessao(({ cadastro }) => cadastro.revisar()),
    confirmar: (proposta) => comSessao(({ cadastro, conferencia }) => {
      const resposta = cadastro.confirmar(proposta);
      if (resposta.estado === "patch_salvo") conferencia.conferir();
      return resposta;
    }),
    async encerrar() {
      encerrada = true;
      observadores.clear();
      sessao?.conferencia.encerrar();
      await fila;
      await fechar();
    },
  });
}
