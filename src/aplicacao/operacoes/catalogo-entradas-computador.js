/**
 * Operações do vínculo pessoa e entrada de áudio do computador. Hoje só na CLI: a projeção do terminal é
 * fechada e a exposição `tui` entra junto com a tela.
 * Ficam fora do catálogo de gestão, que dá origem a permissões: não há voz nem harness.
 * Contrato: docs/especificacoes/dominio/voz/vinculo-entrada-computador.md#operações.
 */
import { ehTerminalLocal } from "../casos-de-uso/acesso/index.js";
import { consultarEntradasComputador, listarEntradasComputador } from "../casos-de-uso/voz/index.js";

const parametro = (nome, tipo, descricao, extras = {}) => ({ nome, tipo, descricao, obrigatorio: true, ...extras });

function operacao(acao, descricao, parametros, sucesso, executar) {
  return {
    id: `entrada_computador_${acao}`,
    descricao,
    parametros,
    exposicao: { cli: { caminho: ["audio", "entrada-computador", acao] } },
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
  return [
    operacao("listar", "Lista os dispositivos de entrada de áudio do computador, sem abrir nenhum.", [], ["lido"],
      (_valores, { entradasComputador }) => listarEntradasComputador({ descoberta: entradasComputador })),
    operacao("consultar", "Consulta de qual entrada do computador vem a voz de cada pessoa.", [], ["lido"],
      async (_valores, { cadastros, entradasComputador }) => cadastros?.entradasComputador
        ? consultarEntradasComputador({ vinculos: cadastros.entradasComputador, descoberta: entradasComputador })
        : { estado: "cadastros_indisponiveis" }),
    operacao("definir", "Define o dispositivo, a API e a via do computador de uma pessoa; substitui o vínculo anterior.",
      [pessoa,
        parametro("dispositivo", "texto", "Nome do dispositivo como aparece na listagem."),
        parametro("api", "texto", "API de áudio do dispositivo, como ASIO, WASAPI ou MME."),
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
