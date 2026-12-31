/**
 * Consultas por voz que devolvem relações. Cada uma declara as leituras exigidas antes de consultar e projeta
 * somente o que elas permitem. Contrato: docs/especificacoes/harness-interpretacao.md#consultas-de-relações-por-voz.
 */
const EXTREMIDADES = Object.freeze(["equipamento.nome", "equipamento.modelo", "equipamento.ativo", "equipamento.id",
  "porta.codigo", "porta.equipamento"]);
const NOME_EQUIPAMENTO = Object.freeze(["equipamento.nome", "equipamento.modelo"]);

/** Relações das fichas divulgáveis e o que cada uma exige além da identificação do outro cadastro. */
const SECOES = Object.freeze({
  "pessoa-evento": [], "pessoa-equipamento": [], "pessoa-papel": [], "pessoa-equipe": [], "equipamento-evento": [],
  "papel-evento": [], "evento-etapa": ["etapa.evento"], "evento-ocorrencia": ["ocorrencia.inicio", "ocorrencia.fim"],
});

function leitura(permite, nomeDe) {
  const pode = (...campos) => campos.flat().every((campo) => permite(...campo.split(".")) === true);
  const identifica = (tipo) => pode(`${tipo}.id`) || (tipo === "equipamento" ? pode(NOME_EQUIPAMENTO) : pode(`${tipo}.nome`));
  /** Nome e ID de um cadastro, cada um com a própria concessão; `undefined` quando nenhum pode sair. */
  function item(tipo, id) {
    const nome = (tipo === "equipamento" ? pode(NOME_EQUIPAMENTO) : pode(`${tipo}.nome`)) ? nomeDe(tipo, id) : undefined;
    const dados = { ...(nome === undefined ? {} : { nome }), ...(pode(`${tipo}.id`) ? { id } : {}) };
    return Object.keys(dados).length ? dados : undefined;
  }
  return { pode, identifica, item };
}

const listar = (itens, montar) => itens.map(montar).filter((item) => item !== undefined);

function secaoDaFicha({ relacao, chave, rotulo, registro, itens }, { pode, identifica, item }) {
  if (!Object.hasOwn(SECOES, relacao) || !pode(SECOES[relacao])) return [];
  if (relacao === "evento-ocorrencia") {
    return [{ chave, rotulo, itens: itens.map(({ atributos }) => Object.fromEntries(atributos.map((dado) => [dado.chave, dado.valor]))) }];
  }
  if (!identifica(registro) || (registro === "evento" && !pode("evento.padrao"))) return [];
  return [{ chave, rotulo, itens: listar(itens, ({ id, rotulo: nome, atributos }) => {
    const projetado = registro === "etapa"
      ? { ...(pode("etapa.nome") ? { nome } : {}), ...(pode("etapa.id") ? { id } : {}) } : item(registro, id);
    const papeis = atributos.find((atributo) => atributo.chave === "papeis")?.links;
    return papeis && identifica("papel")
      ? { ...projetado, papeis: listar(papeis, (papel) => item("papel", papel.id)) } : projetado;
  }) }];
}

const ficha = (tipo) => ({
  exige: tipo === "evento" ? ["evento.padrao"] : [], identifica: tipo,
  projetar({ id, secoes }, ler) {
    const lidas = secoes.flatMap((secao) => secaoDaFicha(secao, ler));
    return lidas.length ? { [tipo]: ler.item(tipo, id), secoes: lidas } : undefined;
  },
});

const etapaPublica = ({ id, nome }, { pode }) => ({
  ...(pode("etapa.nome") ? { nome } : {}), ...(pode("etapa.id") ? { id } : {}),
});

export const CONSULTAS_RELACAO = Object.freeze({
  evento_atual: { exige: ["evento.padrao"], identifica: "evento",
    projetar: ({ evento }, { item }) => ({ evento: item("evento", evento.id) }) },
  evento_etapa_atual: { exige: ["etapa.evento", "evento.padrao"], identifica: "etapa",
    projetar: ({ etapa, evento }, ler) => ({ evento: ler.item("evento", evento), etapa: etapaPublica(etapa, ler) }) },
  evento_etapa_listar: { exige: ["etapa.evento", "evento.padrao"], identifica: "etapa",
    projetar: ({ etapas, etapaAtual }, ler, { evento }) => ({ evento: ler.item("evento", evento),
      etapas: etapas.map((etapa) => ({ ...etapaPublica(etapa, ler), atual: etapa.id === etapaAtual })) }) },
  evento_ocorrencia_listar: { exige: ["ocorrencia.inicio", "ocorrencia.fim", "evento.padrao"], identifica: "evento",
    projetar: ({ ocorrencias }, { item }, { de, ate }) => ({ periodo: { de, ate },
      ocorrencias: ocorrencias.map(({ evento, inicio, fim }) => ({ evento: item("evento", evento), inicio, fim })) }) },
  vinculo_entrada_consultar: { exige: ["instalacao.mesa", "vinculo_entrada.canal", "vinculo_entrada.entrada"],
    identifica: "equipamento",
    projetar: ({ vinculos }, { item }) => ({ entradas: vinculos.map((vinculo) => ({
      equipamento: item("equipamento", vinculo.equipamento), entrada: vinculo.entradaFisica,
      canais: vinculo.canaisMesaInformados })) }) },
  vinculo_retorno_consultar: { exige: ["instalacao.mesa", "vinculo_retorno.auxiliares"], identifica: "equipamento",
    projetar: ({ vinculos }, { item }) => ({ retornos: vinculos.map(({ equipamento, auxiliares }) => ({
      equipamento: item("equipamento", equipamento), auxiliares })) }) },
  conexao_portas_consultar: { exige: EXTREMIDADES, identifica: "equipamento",
    projetar: ({ conexoes }) => ({ conexoes: conexoes.map(({ extremidadeA, extremidadeB }) =>
      [extremidadeA, extremidadeB].map(({ equipamento, nome, porta }) => ({ equipamento: { nome, id: equipamento }, porta }))) }) },
  pessoa_vinculos_consultar: ficha("pessoa"),
  equipamento_vinculos_consultar: ficha("equipamento"),
  evento_vinculos_consultar: ficha("evento"),
  papel_vinculos_consultar: ficha("papel"),
  equipe_vinculos_consultar: ficha("equipe"),
});

/** Antes de ler: sem todas as leituras exigidas e sem como identificar o item, a consulta não acontece. */
export function podeConsultarRelacao(id, permite) {
  const { exige, identifica } = CONSULTAS_RELACAO[id];
  const ler = leitura(permite);
  return ler.pode(exige) && ler.identifica(identifica);
}

/** O que pode sair da resposta da operação, ou `undefined` quando nada pode. */
export function projetarConsultaRelacao(id, publicado, parametros, { permite, nomeDe }) {
  return podeConsultarRelacao(id, permite)
    ? CONSULTAS_RELACAO[id].projetar(publicado, leitura(permite, nomeDe), parametros) : undefined;
}
