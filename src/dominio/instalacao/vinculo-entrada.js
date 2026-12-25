/**
 * Vínculo de um equipamento com a entrada física da mesa: item de `fontesNoMixer`
 * (docs/especificacoes/dominio/instalacao/vinculo-entrada.md). Funções puras: não gravam nem comandam a mesa.
 */
export const ENTRADA_FISICA_MAXIMA = 20;
export const CANAL_MESA_MAXIMO = 24;

const inteiroAte = (valor, maximo) => Number.isSafeInteger(valor) && valor >= 1 && valor <= maximo;
export const entradaFisicaValida = (valor) => inteiroAte(valor, ENTRADA_FISICA_MAXIMA);
export const canalMesaValido = (valor) => inteiroAte(valor, CANAL_MESA_MAXIMO);

const mesmaPorta = (item, { equipamento, porta }) => item.equipamento === equipamento && item.porta === porta;
const mesmosCanais = (a = [], b = []) => a.length === b.length && a.every((canal, i) => canal === b[i]);

export function proximaRevisaoVinculos(revisao = 0) {
  if (!Number.isSafeInteger(revisao) || revisao < 0 || revisao >= Number.MAX_SAFE_INTEGER) throw new RangeError("limite_revisao");
  return revisao + 1;
}

/** A porta precisa ser do equipamento e, quando tiver função de áudio cadastrada, entregar sinal. */
export function portaVinculavel(equipamento, porta) {
  const item = equipamento.portas?.find(({ id }) => id === porta);
  return item !== undefined && (item.funcaoAudio === undefined || ["saida", "ambas"].includes(item.funcaoAudio));
}

/** Campos do contrato de um item, sem os descritivos que o levantamento possa ter. */
export function camposVinculo({ equipamento, porta, entradaFisica, canaisMesaInformados }) {
  return {
    equipamento,
    ...(porta === undefined ? {} : { porta }),
    ...(entradaFisica === undefined ? {} : { entradaFisica }),
    ...(canaisMesaInformados === undefined ? {} : { canaisMesaInformados: [...canaisMesaInformados] }),
  };
}

export const rotasDeEntrada = (rotas) => rotas.filter(({ tipo }) => tipo === "entrada");

/**
 * Relação do vínculo com o patch observado; nada daqui é gravado.
 * @param {object[] | null} rotas rotas do patch confirmado, ou null quando a mesa não tem patch.
 */
export function situacaoVinculo({ entradaFisica, canaisMesaInformados = [] }, rotas) {
  if (rotas === null) return { canaisPatch: null, situacao: "sem_patch" };
  if (entradaFisica === undefined) return { canaisPatch: [], situacao: "sem_entrada" };
  const canaisPatch = rotasDeEntrada(rotas).filter(({ origem }) => origem === entradaFisica)
    .map(({ destino }) => destino).sort((a, b) => a - b);
  if (!canaisPatch.length) return { canaisPatch, situacao: "entrada_sem_rota" };
  const confere = canaisMesaInformados.every((canal) => canaisPatch.includes(canal));
  return { canaisPatch, situacao: confere ? "confere" : "divergente" };
}

/**
 * Define o vínculo do par equipamento e porta. A entrada e o canal recebidos substituem os anteriores; o único
 * item do equipamento ainda sem porta é completado e, sem canal recebido, conserva os canais informados.
 * Devolve `recusa`, `inalterado` ou a nova lista em `fontes`, sem alterar a recebida.
 */
export function definirVinculo(fontes, { equipamento, porta, entrada, canal }) {
  if (entrada === undefined && canal === undefined) return { recusa: { motivo: "alteracao_invalida" } };
  if ((entrada !== undefined && !entradaFisicaValida(entrada)) || (canal !== undefined && !canalMesaValido(canal))) {
    return { recusa: { motivo: "alteracao_invalida" } };
  }
  let indice = fontes.findIndex((item) => mesmaPorta(item, { equipamento, porta }));
  const completa = indice < 0;
  const semPorta = fontes.filter((item) => item.equipamento === equipamento && item.porta === undefined);
  const ocupante = entrada === undefined ? undefined
    : fontes.find((item, i) => i !== indice && item.entradaFisica === entrada
      && !(completa && semPorta.length === 1 && item === semPorta[0]));
  if (ocupante) return { recusa: { motivo: "entrada_ocupada", equipamento: ocupante.equipamento } };
  if (completa && semPorta.length > 1) return { recusa: { motivo: "fonte_ambigua" } };
  if (completa && semPorta.length === 1) indice = fontes.indexOf(semPorta[0]);

  const anterior = fontes[indice];
  const canais = canal !== undefined ? [canal] : completa ? anterior?.canaisMesaInformados : undefined;
  if (!completa && anterior.entradaFisica === entrada && mesmosCanais(anterior.canaisMesaInformados, canais)) {
    return { inalterado: true, vinculo: camposVinculo(anterior) };
  }
  const item = { ...anterior, equipamento, porta, entradaFisica: entrada, canaisMesaInformados: canais };
  if (entrada === undefined) delete item.entradaFisica;
  if (canais === undefined) delete item.canaisMesaInformados;
  const novas = indice < 0 ? [...fontes, item] : fontes.map((atual, i) => i === indice ? item : atual);
  return { fontes: novas, vinculo: camposVinculo(item) };
}

/**
 * Remove o vínculo do par equipamento e porta. Devolve undefined quando não existe e recusa a remoção do
 * último item de um equipamento ainda usado numa escolha de retorno.
 */
export function removerVinculo(fontes, { equipamento, porta }, escolhasRetorno = []) {
  const restantes = fontes.filter((item) => !mesmaPorta(item, { equipamento, porta }));
  if (restantes.length === fontes.length) return undefined;
  if (escolhasRetorno.some((escolha) => escolha.equipamento === equipamento)
    && !restantes.some((item) => item.equipamento === equipamento)) return { recusa: { motivo: "vinculo_em_uso" } };
  return { fontes: restantes };
}
