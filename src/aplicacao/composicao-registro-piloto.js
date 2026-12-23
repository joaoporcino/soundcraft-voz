import { randomUUID } from "node:crypto";
import { ALVO_HISTORICO, CONSULTAR_HISTORICO, instanteUtc } from "../dominio/analise/registro-operacional.js";
import { criarRepositorioRegistroJsonl } from "../integracoes/registro-piloto-jsonl.js";
import { criarFabricaAcessoPersistido, papeisDoAtor } from "./acesso-local-persistido.js";
import { registrarTrocasEvento } from "./casos-de-uso/eventos/index.js";
import { idEventoAtual } from "./casos-de-uso/eventos/consultar-evento-atual.js";
import { PAPEL_ADMINISTRADOR } from "./perfis-iniciais.js";

export function criarComposicaoRegistroPiloto({ caminho, banco, operador, repositorio }) {
  const papelObrigatorio = PAPEL_ADMINISTRADOR.id;
  let arquivo = repositorio;
  const obterRepositorio = () => arquivo ??= criarRepositorioRegistroJsonl({ caminho });
  const eventoAtual = () => (banco ? idEventoAtual(banco) : undefined);
  const operadorLocal = typeof operador === "string" && operador.trim() !== "";

  async function iniciarGravacao({ atribuirOperador = false } = {}) {
    const evento = eventoAtual();
    const papeis = evento && operadorLocal ? papeisDoAtor(banco, operador, evento) : [];
    if (!papeis.includes(papelObrigatorio)) throw new Error("acesso_negado");
    const destino = obterRepositorio();
    await destino.iniciar();
    return (dados) => {
      const pessoa = dados.pessoa_id ?? (atribuirOperador ? operador : undefined);
      return destino.registrar({ ...dados, pedido_id: dados.pedido_id ?? randomUUID(), evento_id: evento, pessoa_id: pessoa,
        papeis: pessoa === undefined ? undefined : papeisDoAtor(banco, pessoa, evento),
      });
    };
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

    async consultar({ evento, pedido, resultado, de, ate }) {
      const inicio = de === undefined ? -Infinity : instanteUtc(de);
      const fim = ate === undefined ? Infinity : instanteUtc(ate);
      if (!(inicio <= fim)) return { estado: "filtros_invalidos" };

      try {
        const contexto = evento ?? eventoAtual();
        if (!contexto || !operadorLocal || !banco?.acesso) return { estado: "acesso_negado" };
        const fabricaAcesso = criarFabricaAcessoPersistido({
          banco, papelObrigatorio, contextoConfiavel: { ator: operador, contexto },
          resolverIdentidade: (identidade) => identidade,
          mapearPermissao: (operacao) => operacao,
        });
        const acesso = fabricaAcesso();
        const permite = () => acesso.permite({ operacao: CONSULTAR_HISTORICO, alvo: ALVO_HISTORICO });
        if (!await permite()) return { estado: "acesso_negado" };
        const registros = await obterRepositorio().consultar({ evento: contexto, pedido, resultado, de: inicio, ate: fim });
        if (!await permite()) return { estado: "acesso_negado" };
        return { estado: "consultado", registros };
      } catch {
        return { estado: "falha_registro" };
      }
    },
  });
}
