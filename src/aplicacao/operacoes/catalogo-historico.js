/**
 * Consulta do histórico de pedidos, na CLI (`registro consultar`) e na tela "Pedidos de voz" do terminal.
 * Contrato: docs/especificacoes/dominio/analise/registro-operacional.md#consulta-e-análise.
 */
import { CONSULTAR_HISTORICO } from "../../dominio/analise/registro-operacional.js";
import { ehTerminalLocal } from "../casos-de-uso/acesso/index.js";

const filtro = (nome, descricao, tipo = "texto") => ({ nome, tipo, descricao, obrigatorio: false });

export function criarCatalogoHistorico() {
  return [{
    id: CONSULTAR_HISTORICO,
    descricao: "Consulta o histórico local autorizado do piloto.",
    parametros: [
      filtro("evento", "Evento a consultar. Padrão: o evento atual ou, sem ele, o evento padrão."),
      filtro("pedido", "Identificador do pedido."),
      filtro("resultado", "Estado final do pedido."),
      filtro("de", "Início inclusivo em ISO 8601 UTC."),
      filtro("ate", "Fim inclusivo em ISO 8601 UTC."),
      filtro("somente-leitura", "Lê sem alterar o arquivo e conta as linhas ilegíveis em vez de recusar.", "booleano"),
    ],
    exposicao: { cli: { caminho: ["registro", "consultar"] }, tui: { validarParametros: true } },
    autorizar: (_solicitacao, contexto) => ehTerminalLocal(contexto?.terminal),
    async executar({ "somente-leitura": somenteLeitura, ...filtros }, { registro, publicar }) {
      const semRegistro = somenteLeitura ? "historico_desligado" : "falha_registro";
      const resultado = registro
        ? await registro.consultar({ ...filtros, somenteLeitura }) : { estado: semRegistro };
      publicar(resultado);
      return resultado.estado === "consultado" ? 0 : 1;
    },
  }];
}
