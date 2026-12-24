import { randomUUID } from "node:crypto";
import { instanteUtc } from "../dominio/analise/registro-operacional.js";
import { criarRepositorioRegistroJsonl } from "../integracoes/registro-piloto-jsonl.js";
import { papeisDoAtor } from "../aplicacao/operacoes/acesso-local-persistido.js";
import { CONTEXTO_EVENTO_PADRAO, ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";
import { registrarTrocasEvento } from "../aplicacao/casos-de-uso/eventos/index.js";
import { idEventoAtual } from "../aplicacao/casos-de-uso/eventos/index.js";

export function criarComposicaoRegistroPiloto({ caminho, banco, terminal, repositorio }) {
  let arquivo = repositorio;
  const obterRepositorio = () => arquivo ??= criarRepositorioRegistroJsonl({ caminho });
  const eventoAtual = () => (banco ? idEventoAtual(banco) : undefined);

  async function abrirNoContexto(evento) {
    const padrao = evento === CONTEXTO_EVENTO_PADRAO;
    const destino = obterRepositorio();
    await destino.iniciar();
    // A ação do terminal não é atribuída a pessoa: só entra a informada pelo pedido ou pela voz.
    return (dados) => destino.registrar({ ...dados, pedido_id: dados.pedido_id ?? randomUUID(), evento_id: evento,
      // No padrão não há papéis, e o canal é a origem do pedido.
      papeis: padrao || dados.pessoa_id === undefined ? undefined : papeisDoAtor(banco, dados.pessoa_id, evento),
      canal_origem: padrao ? dados.canal_origem : undefined,
    });
  }

  async function iniciarGravacao() {
    if (!ehTerminalLocal(terminal)) throw new Error("acesso_negado");
    const evento = eventoAtual();
    if (!evento) throw new Error("sem_evento_atual");
    return abrirNoContexto(evento);
  }

  return Object.freeze({
    iniciarGravacao,

    /**
     * Porta do cadastro por voz: falha aqui recusa o pedido antes de qualquer escrita. Sem evento, lido com
     * sucesso, o pedido vai para o contexto do evento padrão (PU-33); falha de leitura e evento não
     * encontrado recusam.
     */
    async iniciarGravacaoCadastro() {
      if (!ehTerminalLocal(terminal)) throw new Error("acesso_negado");
      if (!banco) throw new Error("cadastros_indisponiveis");
      const evento = idEventoAtual(banco);
      if (evento !== undefined && !banco.eventos.consultarEvento(evento)) throw new Error("evento_nao_encontrado");
      const gravar = await abrirNoContexto(evento ?? CONTEXTO_EVENTO_PADRAO);
      await obterRepositorio().verificar();
      return gravar;
    },

    /** Trocas do evento atual percebidas pelo despacho; não dependem de permissão de quem pediu. */
    async registrarTrocas() {
      if (!banco?.calendario) return;
      await registrarTrocasEvento({
        calendario: banco.calendario, registrar: (dados) => obterRepositorio().registrarUnico(dados),
      });
    },

    async consultar({ evento, pedido, resultado, de, ate, somenteLeitura }) {
      const inicio = de === undefined ? -Infinity : instanteUtc(de);
      const fim = ate === undefined ? Infinity : instanteUtc(ate);
      if (!(inicio <= fim)) return { estado: "filtros_invalidos" };

      try {
        if (!ehTerminalLocal(terminal)) return { estado: "acesso_negado" };
        // Sem evento atual, a consulta mostra o que foi gravado no evento padrão.
        const contexto = evento ?? (banco ? eventoAtual() ?? CONTEXTO_EVENTO_PADRAO : undefined);
        if (!contexto) return { estado: "sem_evento_atual" };
        const filtros = { evento: contexto, pedido, resultado, de: inicio, ate: fim };
        if (!somenteLeitura) return { estado: "consultado", registros: await obterRepositorio().consultar(filtros) };
        const { registros, ignoradas } = await obterRepositorio().consultarSemGravar(filtros);
        return { estado: "consultado", evento: contexto, registros, linhas_ignoradas: ignoradas };
      } catch {
        return { estado: "falha_registro" };
      }
    },
  });
}
