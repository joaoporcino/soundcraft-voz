/**
 * Operações do vínculo pessoa e entrada de áudio do computador, na CLI e na tela "Áudio e voz" do terminal.
 * Ficam fora do catálogo de gestão, que dá origem a permissões: não há voz nem harness.
 * Contrato: docs/especificacoes/dominio/voz/vinculo-entrada-computador.md#operações.
 */
import { ehTerminalLocal } from "../casos-de-uso/acesso/index.js";
import { eventoEmUso } from "../casos-de-uso/eventos/index.js";
import { consultarEntradaUsbMesa, consultarEntradasComputador, lerOrigens, listarEntradasComputador } from "../casos-de-uso/voz/index.js";

const parametro = (nome, tipo, descricao, extras = {}) => ({ nome, tipo, descricao, obrigatorio: true, ...extras });

function operacao(acao, descricao, parametros, sucesso, executar, grupo = "entrada-computador") {
  return {
    id: `${grupo.replaceAll("-", "_")}_${acao}`,
    descricao,
    parametros,
    exposicao: { cli: { caminho: ["audio", grupo, acao] }, tui: { validarParametros: true } },
    autorizar: (_solicitacao, contexto) => ehTerminalLocal(contexto?.terminal),
    async executar(valores, contexto) {
      let resultado;
      try {
        resultado = await executar(valores, contexto);
      } catch (erro) {
        resultado = { estado: "recusado", motivo: erro instanceof Error ? erro.message : "falha" };
      }
      contexto.publicar(resultado);
      return sucesso.includes(resultado.estado) ? 0 : 1;
    },
  };
}

/** Executa sobre os vínculos do banco injetado; `estado` do sucesso é o primeiro da lista. */
function sobreVinculos(sucesso, executar) {
  return async (valores, { cadastros }) => {
    const vinculos = cadastros?.entradasComputador;
    if (!vinculos) return { estado: "cadastros_indisponiveis" };
    const dados = await executar(vinculos, valores);
    return dados === undefined ? { estado: "nao_encontrado" } : { estado: sucesso, ...dados };
  };
}

export function criarCatalogoEntradasComputador() {
  const pessoa = parametro("pessoa", "texto", "Identificador da pessoa cadastrada.");
  const revisao = parametro("revisao", "inteiro", "Revisão devolvida pela consulta, zero antes do primeiro vínculo.", { minimo: 0 });
  const mesa = parametro("mesa", "texto", "Identificador da mesa cadastrada.");
  const dispositivo = parametro("dispositivo", "texto", "Nome do dispositivo como aparece na listagem.");
  const api = parametro("api", "texto", "API de áudio do dispositivo, como ASIO, WASAPI ou MME.");
  const usb = "entrada-usb-mesa";
  const administrativa = "entrada-administrativa";
  const via = parametro("via", "inteiro", "Via do dispositivo.", { minimo: 1, maximo: 64 });
  return [
    operacao("consultar", "Consulta as entradas administrativas de voz e seu perfil ACL.", [], ["lido"],
      (_valores, { cadastros }) => cadastros?.acesso?.consultarPoliticaEntradaPadrao
        ? { estado: "lido", ...cadastros.acesso.consultarPoliticaEntradaPadrao() } : { estado: "cadastros_indisponiveis" }, administrativa),
    operacao("definir", "Seleciona uma entrada administrativa e seu perfil ACL para qualquer evento.",
      [dispositivo, api, via, parametro("papel", "texto", "ID do perfil ACL para todas as entradas administrativas."), revisao],
      ["alterada", "inalterada"], (valores, { cadastros }) => cadastros?.acesso?.definirEntradaAdministrativa
        ? cadastros.acesso.definirEntradaAdministrativa(valores) : { estado: "cadastros_indisponiveis" }, administrativa),
    operacao("remover", "Remove uma entrada administrativa de voz.", [dispositivo, api, via, revisao],
      ["alterada", "inalterada"], (valores, { cadastros }) => cadastros?.acesso?.removerEntradaAdministrativa
        ? cadastros.acesso.removerEntradaAdministrativa(valores) : { estado: "cadastros_indisponiveis" }, administrativa),
    operacao("consultar", "Consulta o USB da mesa e as origens de voz do evento atual.", [], ["lido"],
      (_valores, { cadastros: banco, entradasComputador: descoberta }) => banco?.entradasComputador
        ? consultarEntradaUsbMesa({ banco, eventoAtual: () => eventoEmUso(banco), descoberta })
        : { estado: "cadastros_indisponiveis" }, usb),
    operacao("definir", "Define o dispositivo USB da mesa.", [mesa, dispositivo, api, revisao],
      ["vinculo_salvo", "inalterado"], sobreVinculos("vinculo_salvo", (v, pedido) => v.definirUsbMesa(pedido)), usb),
    operacao("remover", "Remove o dispositivo USB da mesa.", [mesa, revisao], ["vinculo_removido"],
      sobreVinculos("vinculo_removido", (v, pedido) => v.removerUsbMesa(pedido)), usb),
    operacao("listar", "Lista os dispositivos de entrada de áudio do computador, sem abrir nenhum.", [], ["lido"],
      (_valores, { entradasComputador }) => listarEntradasComputador({ descoberta: entradasComputador })),
    operacao("consultar", "Consulta de qual entrada do computador vem a voz de cada pessoa.", [], ["lido"],
      async (_valores, { cadastros, entradasComputador }) => cadastros?.entradasComputador
        ? consultarEntradasComputador({
          vinculos: cadastros.relacoesCadastro
            ? { consultar: () => lerOrigens(cadastros, () => eventoEmUso(cadastros)) } : cadastros.entradasComputador,
          descoberta: entradasComputador,
        })
        : { estado: "cadastros_indisponiveis" }),
    operacao("definir", "Define o dispositivo, a API e a via do computador de uma pessoa; substitui o vínculo anterior.",
      [pessoa,
        dispositivo, api,
        parametro("via", "inteiro", "Via do dispositivo.", { minimo: 1, maximo: 64 }),
        parametro("canal-mesa", "inteiro", "Canal da mesa que a via representa; omita se não passa pela mesa.",
          { obrigatorio: false, minimo: 1, maximo: 24 }),
        revisao],
      ["vinculo_salvo", "inalterado"],
      sobreVinculos("vinculo_salvo", (vinculos, { "canal-mesa": canalMesa, ...valores }) =>
        vinculos.definir({ ...valores, canalMesa }))),
    operacao("remover", "Remove o vínculo de uma pessoa com a entrada do computador.", [pessoa, revisao], ["vinculo_removido"],
      sobreVinculos("vinculo_removido", (vinculos, valores) => vinculos.remover(valores))),
  ];
}
