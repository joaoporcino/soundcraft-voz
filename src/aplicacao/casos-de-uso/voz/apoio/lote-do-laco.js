/**
 * Traduz o plano do laço, em IDs opacos, para o envelope que o preflight confere. Só referencia itens do
 * mapa local da projeção. Devolve `null` quando o plano cita um ID fora do mapa.
 */
const VERSAO = "harness.v1";
const TIPOS = Object.freeze({ destino: "modelo.saida_digital", saida: "modelo.saida_digital", canal: "modelo.canal" });
const TABELAS = Object.freeze({ destino: "destinos", saida: "destinos", canal: "canais" });

export function montarLoteDoLaco({ pedidoId, provedor, consentimentoId, texto, via, geradoEm, contexto, acoes }) {
  const { mesa } = contexto.mapa;
  const retratoId = `voz-${pedidoId}`;
  const ids = { versao: VERSAO, pedido_id: pedidoId, retrato_id: retratoId, catalogo_versao: contexto.revisoes.acl };
  const origem = { tipo: "modelo.origem_captura_voz", id: via, escopo: mesa };
  const entidades = new Map([[JSON.stringify(origem), { ref: origem }]]);

  const convertidas = [];
  for (const { posicao, operacao_id, parametros } of acoes) {
    const locais = { ...parametros };
    const declarados = contexto.catalogo.find(({ id }) => id === operacao_id)?.parametros;
    for (const [nome, tipo] of Object.entries(TIPOS)) {
      // Na matriz, a saída não é referência da projeção: segue como veio.
      if (!Object.hasOwn(locais, nome)
        || declarados?.some((item) => item.nome === nome && item.tipo !== "referencia")) continue;
      const tabela = contexto.mapa[TABELAS[nome]];
      if (!Object.hasOwn(tabela, locais[nome])) return null;
      const ref = { tipo, id: tabela[locais[nome]], escopo: mesa };
      entidades.set(JSON.stringify(ref), { ref });
      locais[nome] = ref;
    }
    convertidas.push({ posicao, operacao_id, parametros: locais, trecho: texto });
  }

  return {
    pedido: {
      ...ids, texto, origem: "transcricao", origem_voz: origem, provedor, consentimento_id: consentimentoId,
    },
    contexto: {
      versao: VERSAO, retrato_id: retratoId, gerado_em: geradoEm, completude: "completa_no_escopo",
      escopo: mesa, entidades: [...entidades.values()], observacoes: [],
    },
    catalogo: { versao: ids.catalogo_versao, completude: "completa_no_escopo", operacoes: contexto.catalogo },
    resultado: { ...ids, tipo: "proposta", acoes: convertidas, esclarecimento: null, erro: null },
  };
}
