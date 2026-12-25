import {
  camposVinculoComputador, mesmoDispositivo, situacaoEntradaComputador,
} from "../../../dominio/voz/vinculo-entrada-computador.js";
import { listarEntradasComputador } from "./listar-entradas-computador.js";

const ORIENTAR_DEFINICAO = "Defina o vínculo com audio entrada-computador definir ou informe --dispositivo e --api.";
const recusado = (motivo, dados) => ({ estado: "recusado", motivo, ...dados });

/** Outra fonte que afirme via ou canal da mesa diferentes para a mesma pessoa: nenhuma das duas é escolhida. */
export const diverge = (vinculo, { via, canalMesa }) => (via !== undefined && via !== vinculo.via)
  || (canalMesa !== undefined && canalMesa !== vinculo.canalMesa);

/**
 * Entrada do computador por onde a voz da pessoa chega agora. Só lê: não grava nem abre fluxo.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/resolver-entrada-da-pessoa.md.
 */
export async function resolverEntradaDaPessoa({ pessoa, declarado = {} }, { vinculos, descoberta }) {
  let salvo;
  try {
    if (!vinculos) return recusado("cadastros_indisponiveis");
    salvo = vinculos.consultar().vinculos.find((item) => item.pessoa === pessoa);
  } catch {
    return recusado("cadastros_indisponiveis");
  }
  if (!salvo) return recusado("entrada_computador_nao_definida", { orientacao: ORIENTAR_DEFINICAO });
  if (salvo.situacao === "via_repetida") return recusado("via_repetida");
  if (salvo.situacao === "substituido_pelo_microfone") return recusado("dispositivo_da_mesa");
  if (salvo.pessoaAtiva !== true) return recusado("pessoa_inativa");
  const vinculo = camposVinculoComputador(salvo);
  if (diverge(vinculo, declarado)) return recusado("entrada_computador_divergente_do_piloto");

  let resposta;
  const listagem = await listarEntradasComputador({ descoberta: descoberta && {
    async listar() { return (resposta = await descoberta.listar()); },
  } });
  const situacao = situacaoEntradaComputador(vinculo, listagem.estado === "lido" ? listagem.entradas : null);
  if (situacao !== "disponivel") {
    return recusado(`entrada_computador_${situacao}`, listagem.estado === "lido" ? {}
      : { descoberta: { motivo: listagem.motivo, orientacao: listagem.orientacao } });
  }
  const { identificador, api, taxas } = resposta.entradas.find((entrada) => mesmoDispositivo(vinculo, entrada));
  return { estado: "disponivel", vinculo, entrada: { identificador, api, ...(taxas && { taxas }) } };
}
