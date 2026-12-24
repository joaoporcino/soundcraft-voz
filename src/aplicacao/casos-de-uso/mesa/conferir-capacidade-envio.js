/**
 * Capacidade do envio simulado: só vale em loopback, e o nível só é suportado com declaração candidata
 * que aceite o valor na escala linear. A consulta e a avaliação chegam por porta.
 * Contrato: docs/especificacoes/aplicacao/casos/mesa/conferir-capacidade-envio.md.
 */
import { validarConfigPiloto } from "../../../dominio/instalacao/configuracao-piloto.js";

function aceitaNivelLinear(restricoes, valor) {
  const { unidade, minimo, maximo } = restricoes;
  return Object.keys(restricoes).length === 3 && unidade === "linear"
    && Number.isFinite(minimo) && Number.isFinite(maximo)
    && 0 <= minimo && minimo <= valor && valor <= maximo && maximo <= 1;
}

/** Devolve a conferência de nível da mesa simulada, ou `null` fora do loopback ou sem configuração válida. */
export function criarConferenciaNivelSimulado({ config, adapter }, { consultarCapacidades, resolverCapacidade, avaliarCapacidade }) {
  if (!validarConfigPiloto(config)) return null;
  const endereco = config.mesa.endereco;
  const porta = /^127\.0\.0\.1:([1-9]\d{0,4})$/.exec(endereco)?.[1];
  if (!porta || Number(porta) > 65535) return null;

  return function nivelEnvioSuportado({ canal, aux, geracao, valor }) {
    const consulta = resolverCapacidade({
      capacidades: consultarCapacidades?.({ canal, aux, geracao }) ?? [],
      mesa: { tipo: "modelo.equipamento_mesa", id: endereco, escopo: "simulacao" },
      recurso: `envio:${canal}:${aux}`,
      operacao: { id: "nivel_envio", direcao: "escrita" },
      contextoAvaliacao: { adapter, geracao },
    });
    return avaliarCapacidade(consulta).estado === "candidata" && aceitaNivelLinear(consulta.capacidade.restricoes, valor);
  };
}
