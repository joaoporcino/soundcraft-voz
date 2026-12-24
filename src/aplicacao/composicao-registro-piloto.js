import { randomUUID } from "node:crypto";
import { instanteUtc } from "../dominio/analise/registro-operacional.js";
import { criarRepositorioRegistroJsonl } from "../integracoes/registro-piloto-jsonl.js";
import { papeisDoAtor } from "./acesso-local-persistido.js";
import { ehTerminalLocal } from "./casos-de-uso/acesso/index.js";
import { registrarTrocasEvento } from "./casos-de-uso/eventos/index.js";
import { idEventoAtual } from "./casos-de-uso/eventos/consultar-evento-atual.js";

export function criarComposicaoRegistroPiloto({ caminho, banco, terminal, repositorio }) {
  let arquivo = repositorio;
  const obterRepositorio = () => arquivo ??= criarRepositorioRegistroJsonl({ caminho });
  const eventoAtual = () => (banco ? idEventoAtual(banco) : undefined);

  async function iniciarGravacao() {
    if (!ehTerminalLocal(terminal)) throw new Error("acesso_negado");
    const evento = eventoAtual();
    if (!evento) throw new Error("sem_evento_atual");
    const destino = obterRepositorio();
    await destino.iniciar();
    // A ação do terminal não é atribuída a pessoa: só entra a informada pelo pedido ou pela voz.
    return (dados) => destino.registrar({ ...dados, pedido_id: dados.pedido_id ?? randomUUID(), evento_id: evento,
      papeis: dados.pessoa_id === undefined ? undefined : papeisDoAtor(banco, dados.pessoa_id, evento),
    });
  }

  return Object.freeze({
    iniciarGravacao,

    /** Porta do cadastro por voz: falha aqui recusa o pedido antes de qualquer escrita. */
    async iniciarGravacaoCadastro() {
      const gravar = await iniciarGravacao();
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
        const contexto = evento ?? eventoAtual();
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
