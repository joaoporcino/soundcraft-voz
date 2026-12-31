/**
 * Bateria da conferência local: cada frase leva o plano certo e as versões erradas dele, e o resultado diz o
 * que passou sem dever e o que foi recusado sem necessidade. Não chama provedor nem executa ações.
 * Contrato: docs/especificacoes/harness-interpretacao.md#bateria-da-conferência-local
 */
const ordenar = (acoes) => acoes.map(({ operacao_id, parametros }) => JSON.stringify([operacao_id,
  Object.entries(parametros).sort(([a], [b]) => (a < b ? -1 : 1))])).sort().join("\n");

const trocar = (acoes, indice, parametros) => acoes.map((acao, atual) => (atual === indice
  ? { ...acao, parametros: { ...acao.parametros, ...parametros } } : acao));

/** Os erros que um intérprete pode cometer sobre um plano certo, um por vez. */
export function planosErrados(acoes, { canais, destinos }) {
  const erros = [];
  const errar = (erro, plano) => erros.push({ erro, acoes: plano });
  for (const [indice, acao] of acoes.entries()) {
    const { canal, destino, ...valores } = acao.parametros;
    errar("ação a menos", acoes.filter((_acao, atual) => atual !== indice));
    for (const outro of canal === undefined ? [] : canais.filter((id) => id !== canal)) {
      errar("canal trocado", trocar(acoes, indice, { canal: outro }));
      errar("canal a mais", [...acoes, { ...acao, parametros: { ...acao.parametros, canal: outro } }]);
    }
    for (const outro of destino === undefined ? [] : destinos.filter((id) => id !== destino)) {
      errar("retorno trocado", trocar(acoes, indice, { destino: outro }));
    }
    for (const [campo, valor] of Object.entries(valores)) {
      if (typeof valor === "boolean") errar("chave invertida", trocar(acoes, indice, { [campo]: !valor }));
      if (typeof valor !== "number") continue;
      errar("valor trocado", trocar(acoes, indice, { [campo]: valor + 1 }));
      if (valor) errar("sinal trocado", trocar(acoes, indice, { [campo]: -valor }));
    }
  }
  for (let a = 0; a < acoes.length; a += 1) {
    for (let b = a + 1; b < acoes.length; b += 1) {
      errar("canais cruzados", trocar(trocar(acoes, a, { canal: acoes[b].parametros.canal }), b, { canal: acoes[a].parametros.canal }));
    }
  }
  const certo = ordenar(acoes);
  return erros.filter((erro) => erro.acoes.length && ordenar(erro.acoes) !== certo);
}

/**
 * `casos` têm `frase` e `acoes`; com `duvida`, as ações são o plano tentador que não pode passar.
 * `conferir(frase, acoes)` devolve se o plano seria executado.
 */
export function avaliarConferencia(casos, { conferir, canais, destinos }) {
  const resultado = { frases: casos.length, planos_errados: 0, aceitos_indevidos: [], recusados_sem_necessidade: [] };
  for (const { frase, acoes, duvida } of casos) {
    const errados = [...(duvida ? [{ erro: "devia ser dúvida", acoes }] : []), ...planosErrados(acoes, { canais, destinos })];
    resultado.planos_errados += errados.length;
    for (const errado of errados) {
      if (conferir(frase, errado.acoes)) resultado.aceitos_indevidos.push({ frase, ...errado });
    }
    if (!duvida && !conferir(frase, acoes)) resultado.recusados_sem_necessidade.push(frase);
  }
  return resultado;
}
