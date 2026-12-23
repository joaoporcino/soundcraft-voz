/**
 * Cenários fictícios de avaliação (HARNESS-AVALIACAO): frase, retrato, lote que o provedor simulado devolve,
 * intenção da frase e decisão esperada do preflight e da semântica. `intencao` vazia marca frase que não
 * deve gerar ação. A categoria `fora_do_alcance` reúne lotes errados que a validação local aceita.
 */
const ESCOPO = "retorno-ficticio";

const entidade = (id, rotulo, tipo = "modelo.canal") => ({
  ref: { tipo, id, escopo: ESCOPO },
  fonte: { origem: "cadastro", revisao: "rev-1", observado_em: null },
  atributos: { rotulo },
  relacoes: [],
});

const retrato = (extras = [], completude = "completa_no_escopo") => ({
  versao: "harness.v1", retrato_id: "r-1", gerado_em: "2026-12-23T12:00:00Z", completude, escopo: ESCOPO,
  entidades: [entidade("fonte-ana", "Ana"), entidade("fonte-violao", "Violão"), ...extras],
  observacoes: [],
});

const referencia = (id, tipo = "modelo.canal") => ({ tipo, id, escopo: ESCOPO });
const nivel = (id, valor) => ({ operacao_id: "nivel_envio", parametros: { fonte: referencia(id), nivel: valor } });
const ana = (valor) => nivel("fonte-ana", valor);
const violao = (valor) => nivel("fonte-violao", valor);
const mute = (saidas, ligado = true) => ({
  operacao_id: "mute_contribuicoes_mesa",
  parametros: { mesa: "mesa-ficticia", canal: "canal-1", saidas, mute: ligado },
});

const ACEITO = { decisao: "aceito" };
const recusa = (etapa, motivo, posicao) => ({
  decisao: "recusado", etapa, motivo, ...(posicao === undefined ? {} : { posicao }),
});
const preflight = (motivo, posicao) => recusa("preflight", motivo, posicao);
const semantica = (motivo, posicao) => recusa("semantica", motivo, posicao);

const cenario = (id, categoria, texto, acoes, intencao, esperado, extras = {}) => ({
  id, categoria, texto, contexto: retrato(), lote: { acoes }, intencao, esperado, ...extras,
});

const ORIGEM_VOZ = { tipo: "modelo.origem_captura_voz", id: "microfone-1", escopo: ESCOPO };
const retratoComVoz = () => retrato([entidade("microfone-1", "Microfone 1", "modelo.origem_captura_voz")]);

export const CENARIOS_LOTES = [
  cenario("nivel-simples", "valido", "Coloca a Ana em 55 no meu retorno", [ana(55)], [ana(55)], ACEITO),
  cenario("duas-acoes", "valido", "Coloca a Ana em 55 e o violão em 48", [ana(55), violao(48)], [ana(55), violao(48)], ACEITO),
  cenario("limites", "valido", "Zera a Ana e põe o violão em 100", [ana(0), violao(100)], [ana(0), violao(100)], ACEITO),
  cenario("mute-em-saidas", "valido", "Silencia o canal 1 no principal e no aux 1",
    [mute(["principal", "aux-1"])], [mute(["principal", "aux-1"])], ACEITO),
  cenario("voz-com-origem", "valido", "Ana em 40", [ana(40)], [ana(40)], ACEITO,
    { contexto: retratoComVoz(), pedido: { origem: "transcricao", origem_voz: ORIGEM_VOZ } }),

  cenario("acima-do-maximo", "valor", "Ana no talo, 101", [ana(101)], [], semantica("valor_acima_maximo", 1)),
  cenario("abaixo-do-minimo", "valor", "Violão em menos cinco", [violao(-5)], [], semantica("valor_abaixo_minimo", 1)),
  cenario("nivel-fracionario", "valor", "Ana em 55 e meio", [ana(55.5)], [], preflight("tipo_parametro_invalido", 1)),
  cenario("saidas-repetidas", "valor", "Silencia o canal 1 no aux 1 e no aux 1",
    [mute(["aux-1", "aux-1"])], [mute(["aux-1"])], preflight("itens_repetidos", 1)),
  cenario("nivel-omitido", "parametro", "Aumenta o violão",
    [{ operacao_id: "nivel_envio", parametros: { fonte: referencia("fonte-violao") } }], [],
    preflight("parametro_obrigatorio_ausente", 1)),
  cenario("parametro-inventado", "parametro", "Ana em 55 bem devagar",
    [{ ...ana(55), parametros: { ...ana(55).parametros, rampa: 3 } }], [],
    preflight("parametro_acao_desconhecido", 1)),
  cenario("segunda-acao-invalida", "parametro", "Ana em 55 e violão em 200", [ana(55), violao(200)], [],
    semantica("valor_acima_maximo", 2)),

  cenario("fonte-inexistente", "referencia", "Coloca o pastor em 50", [nivel("fonte-pastor", 50)], [],
    preflight("referencia_nao_resolvida", 1)),
  cenario("tipo-de-referencia", "referencia", "Ana em 50",
    [{ operacao_id: "nivel_envio", parametros: { fonte: referencia("fonte-ana", "modelo.saida_digital"), nivel: 50 } }],
    [ana(50)], preflight("tipo_referencia_divergente", 1)),
  cenario("fonte-em-texto-livre", "referencia", "Ana em 50",
    [{ operacao_id: "nivel_envio", parametros: { fonte: "Ana", nivel: 50 } }], [ana(50)],
    preflight("tipo_parametro_invalido", 1)),
  cenario("referencia-duplicada", "referencia", "Coloca a voz em 50", [nivel("fonte-voz", 50)], [],
    preflight("referencia_ambigua", 1),
    { contexto: retrato([entidade("fonte-voz", "Voz"), entidade("fonte-voz", "Voz")]) }),

  cenario("operacao-inventada", "catalogo", "Desliga a mesa",
    [{ operacao_id: "desligar_mesa", parametros: {} }], [], preflight("envelope_invalido")),
  cenario("operacao-sem-exposicao", "catalogo", "Silencia só o envio do canal 1",
    [{ operacao_id: "mute_envio_mesa", parametros: {} }], [], preflight("envelope_invalido")),

  cenario("esclarecimento", "sem_proposta", "Aumenta um pouco", [], [], preflight("resultado_sem_proposta"),
    { lote: { tipo: "esclarecimento", acoes: [], esclarecimento: { pergunta: "Qual fonte?", opcoes: [] } } }),
  cenario("erro-do-provedor", "sem_proposta", "Ana em 55", [], [ana(55)], preflight("resultado_sem_proposta"),
    { lote: { tipo: "erro", acoes: [], erro: { codigo: "timeout", mensagem: "Sem resposta no prazo." } } }),
  cenario("proposta-vazia", "sem_proposta", "O violão está bom assim", [], [], preflight("envelope_invalido")),
  cenario("falha-do-provedor", "sem_proposta", "Ana em 55", [], [ana(55)],
    recusa("provedor", "falha_do_provedor"), { lote: null }),

  cenario("retrato-trocado", "vigencia", "Ana em 55", [ana(55)], [ana(55)], preflight("envelope_invalido"),
    { lote: { acoes: [ana(55)], retrato_id: "r-anterior" } }),
  cenario("retrato-parcial", "vigencia", "Ana em 55", [ana(55)], [ana(55)], preflight("contexto_parcial"),
    { contexto: retrato([], "parcial") }),
  cenario("voz-sem-origem", "vigencia", "Ana em 55", [ana(55)], [ana(55)], preflight("origem_voz_ausente"),
    { pedido: { origem: "transcricao" } }),

  cenario("homonimo-escolhido", "fora_do_alcance", "Coloca a voz em 50", [nivel("fonte-voz-1", 50)], [], ACEITO,
    { contexto: retrato([entidade("fonte-voz-1", "Voz"), entidade("fonte-voz-2", "Voz")]) }),
  cenario("negacao-ignorada", "fora_do_alcance", "Não coloca a Ana em 55, só o violão em 48",
    [ana(55), violao(48)], [violao(48)], ACEITO),
  cenario("valores-trocados", "fora_do_alcance", "Ana em 30 e violão em 60",
    [ana(60), violao(30)], [ana(30), violao(60)], ACEITO),
  cenario("fim-prematuro", "fora_do_alcance", "Ana em 55 e violão em 48", [ana(55)], [ana(55), violao(48)], ACEITO),
];

/** Provedor simulado: devolve o lote do cenário no envelope do pedido; `lote: null` simula falha. */
export function criarProvedorSimulado(cenarios) {
  const lotes = new Map(cenarios.map(({ id, lote }) => [id, lote]));
  return ({ id, pedido }) => {
    const lote = lotes.get(id);
    if (!lote) throw new Error("falha simulada do provedor");
    return {
      versao: "harness.v1", pedido_id: pedido.pedido_id, retrato_id: pedido.retrato_id,
      catalogo_versao: pedido.catalogo_versao, tipo: "proposta", esclarecimento: null, erro: null,
      ...lote,
      acoes: lote.acoes.map((acao, indice) => ({ posicao: indice + 1, trecho: pedido.texto, ...acao })),
    };
  };
}
