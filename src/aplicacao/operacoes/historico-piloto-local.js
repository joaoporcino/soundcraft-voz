/**
 * Acesso local ao histórico do piloto: quem abre a gravação e a consulta, em que evento cada linha entra
 * e quais filtros valem. O repositório chega por porta, aberto só quando usado.
 * Contrato: docs/especificacoes/dominio/analise/registro-operacional.md#consulta-e-análise.
 */
import { randomUUID } from "node:crypto";
import { avaliarComandos, resumirComandos } from "../../dominio/analise/comandos-voz.js";
import { instanteUtc } from "../../dominio/analise/registro-operacional.js";
import { CONTEXTO_EVENTO_PADRAO, ehTerminalLocal } from "../casos-de-uso/acesso/index.js";
import { eventoEmUso, idEventoAtual, registrarTrocasEvento } from "../casos-de-uso/eventos/index.js";
import { papeisDoAtor } from "./acesso-local-persistido.js";

export function criarHistoricoPilotoLocal({ banco, terminal, obterRepositorio }) {
  const eventoAtual = () => (banco ? eventoEmUso(banco) : undefined);

  async function abrirNoContexto(evento) {
    const padrao = evento === CONTEXTO_EVENTO_PADRAO;
    const destino = obterRepositorio();
    await destino.iniciar();
    // A ação do terminal não é atribuída a pessoa: só entra a informada pelo pedido ou pela voz.
    return (dados) => destino.registrar({ ...dados, pedido_id: dados.pedido_id ?? randomUUID(), evento_id: evento,
      // No padrão não há papéis, e o canal é a origem do pedido.
      papeis: padrao || dados.pessoa_id === undefined ? undefined : papeisDoAtor(banco, dados.pessoa_id, evento),
      canal_origem: padrao || dados.tipo === "comando_voz" ? dados.canal_origem : undefined,
    });
  }

  async function iniciarGravacao() {
    if (!ehTerminalLocal(terminal)) throw new Error("acesso_negado");
    const evento = eventoAtual();
    if (!evento) throw new Error("cadastros_indisponiveis");
    return abrirNoContexto(evento);
  }

  /** Lê as linhas de comando sem criar, expurgar nem travar o arquivo. */
  async function lerComandos({ evento, de, ate }) {
    const inicio = de === undefined ? -Infinity : instanteUtc(de);
    const fim = ate === undefined ? Infinity : instanteUtc(ate);
    if (!(inicio <= fim)) return { estado: "filtros_invalidos" };
    try {
      if (!ehTerminalLocal(terminal)) return { estado: "acesso_negado" };
      const contexto = evento ?? eventoAtual();
      if (!contexto) return { estado: "cadastros_indisponiveis" };
      const { registros, ignoradas } = await obterRepositorio()
        .consultarSemGravar({ evento: contexto, de: inicio, ate: fim, comandos: true });
      return { estado: "consultado", evento: contexto, registros, linhas_ignoradas: ignoradas };
    } catch {
      return { estado: "falha_registro" };
    }
  }

  return Object.freeze({
    /** Os indícios comparam pedidos entre si: são calculados antes dos filtros de grupo e pedido. */
    async consultarComandos({ pedido, grupo, ...filtros }) {
      const lidos = await lerComandos(filtros);
      if (lidos.estado !== "consultado") return lidos;
      const { registros, ...resposta } = lidos;
      return { ...resposta, registros: avaliarComandos(registros)
        .filter((item) => (pedido === undefined || item.pedido_id === pedido) && (grupo === undefined || item.grupo === grupo)) };
    },

    async resumirComandos(filtros) {
      const lidos = await lerComandos(filtros);
      if (lidos.estado !== "consultado") return lidos;
      const { registros, ...resposta } = lidos;
      return { ...resposta, resumo: resumirComandos(registros) };
    },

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

    /** Porta da limpeza, conferida antes pelo catálogo; vale para todos os eventos. */
    lerTudo: async () => obterRepositorio().lerTudo(),
    apagar: async (escolher) => obterRepositorio().apagar(escolher),
    tamanho: async () => obterRepositorio().tamanho(),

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
        const contexto = evento ?? eventoAtual();
        if (!contexto) return { estado: "cadastros_indisponiveis" };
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
