/**
 * Consulta do histórico de pedidos, na CLI (`registro consultar`) e na tela "Pedidos de voz" do terminal.
 * Contrato: docs/especificacoes/dominio/analise/registro-operacional.md#consulta-e-análise.
 */
import { CONSULTAR_COMANDOS, GRUPOS, RESUMIR_COMANDOS } from "../../dominio/analise/comandos-voz.js";
import { CONSULTAR_HISTORICO } from "../../dominio/analise/registro-operacional.js";
import { ehTerminalLocal } from "../casos-de-uso/acesso/index.js";

const filtro = (nome, descricao, tipo = "texto") => ({ nome, tipo, descricao, obrigatorio: false });

const PERIODO = [
  filtro("evento", "Evento a consultar. Padrão: o evento atual ou, sem ele, o evento padrão."),
  filtro("de", "Início inclusivo em ISO 8601 UTC."),
  filtro("ate", "Fim inclusivo em ISO 8601 UTC."),
];

/** Leitura do registro de comandos: sem conteúdo do que foi dito e só do terminal local. */
function leituraDeComandos({ id, descricao, parametros, caminho, metodo, tui }) {
  return {
    id, descricao, parametros, semEscritaLocal: true,
    exposicao: { cli: { caminho }, ...(tui && { tui: { validarParametros: true } }) },
    autorizar: (_solicitacao, contexto) => ehTerminalLocal(contexto?.terminal),
    async executar(filtros, { registro, publicar }) {
      const resultado = registro ? await registro[metodo](filtros) : { estado: "historico_desligado" };
      publicar(resultado);
      return resultado.estado === "consultado" ? 0 : 1;
    },
  };
}

export function criarCatalogoHistorico() {
  return [leituraDeComandos({
    id: CONSULTAR_COMANDOS, metodo: "consultarComandos", caminho: ["registro", "comandos", "consultar"],
    descricao: "Lista os comandos de voz identificados e o desfecho de cada um, sem o que foi dito.",
    parametros: [...PERIODO, filtro("pedido", "Identificador do pedido."),
      { ...filtro("grupo", "Grupo do desfecho.", "enum"), valores: [...GRUPOS] }],
  }), leituraDeComandos({
    id: RESUMIR_COMANDOS, metodo: "resumirComandos", caminho: ["registro", "comandos", "resumir"], tui: true,
    descricao: "Resume os comandos de voz do evento: desfechos, motivos, tempos e chamadas.",
    parametros: PERIODO,
  }), {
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
