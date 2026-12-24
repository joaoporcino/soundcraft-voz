/**
 * Alvos que a tela Mesa oferece em lista e os nomes conhecidos de cada um. Puro.
 * Os identificadores são os que a porta de mesa aceita: `canal-N`, `aux-N`, `fx-N` e `principal`.
 */

const TOTAL_CANAIS = 24;
const TOTAL_AUX = 10;
const numerados = (total) => Array.from({ length: total }, (_, i) => i + 1);

const AUXES = numerados(TOTAL_AUX).map((n) => ({ id: `aux-${n}`, numero: `AUX ${n}` }));
const DESTINOS = [{ id: "principal", numero: "Principal" }, ...AUXES];

/** Parâmetro do catálogo que se escolhe em lista, pelo nome. `mesa` vem do cadastro. */
export const LISTAS = Object.freeze({
  mesa: { titulo: "ESCOLHER MESA" },
  canal: { titulo: "ESCOLHER CANAL", opcoes: numerados(TOTAL_CANAIS).map((n) => ({ id: `canal-${n}`, numero: `canal ${n}` })) },
  destino: { titulo: "ESCOLHER DESTINO", opcoes: DESTINOS },
  saida: { titulo: "ESCOLHER SAÍDA", opcoes: AUXES },
  efeito: { titulo: "ESCOLHER EFEITO", opcoes: numerados(4).map((n) => ({ id: `fx-${n}`, numero: `FX ${n}` })) },
  saidas: { titulo: "ESCOLHER MIXAGENS", opcoes: DESTINOS, varias: true },
});

export const mesasDe = (equipamentos = []) => equipamentos
  .filter(({ tipo, ativo }) => (tipo === "mesa" || tipo === "mesa_digital") && ativo !== false)
  .map(({ id, nome }) => ({ id, numero: id, nome }));

/** Junta os nomes sem repetir; a pessoa vai entre parênteses depois do equipamento. */
function somar(mapa, id, equipamento, pessoa) {
  const atual = mapa.get(id) ?? { equipamentos: new Set(), pessoas: new Set() };
  if (equipamento) atual.equipamentos.add(equipamento);
  if (pessoa) atual.pessoas.add(pessoa);
  mapa.set(id, atual);
}

const emTexto = (mapa) => new Map([...mapa].map(([id, { equipamentos, pessoas }]) => {
  const nomes = [...equipamentos].join(", ");
  const quem = [...pessoas].join(", ");
  return [id, nomes && quem ? `${nomes} (${quem})` : nomes || quem];
}));

const nomesPorId = (lista = []) => new Map(lista.map(({ id, nome }) => [id, nome]));

/**
 * Nomes por canal: vínculo do equipamento com a entrada da mesa, uso no evento atual e entrada de áudio do
 * computador de uma pessoa. Cada fonte é opcional.
 */
export function nomesDosCanais({ equipamentos, pessoas, vinculos = [], evento, entradas = [] }) {
  const equipamento = nomesPorId(equipamentos);
  const pessoa = nomesPorId(pessoas);
  const mapa = new Map();
  for (const vinculo of vinculos) {
    const canais = new Set([...(vinculo.canaisMesaInformados ?? []), ...(vinculo.canaisPatch ?? [])]);
    for (const canal of canais) somar(mapa, `canal-${canal}`, equipamento.get(vinculo.equipamento) ?? vinculo.equipamento);
  }
  const participante = new Map((evento?.participantes ?? []).map((item) => [item.id, item.pessoa]));
  for (const uso of evento?.usosEquipamento ?? []) {
    if (uso.canal === undefined) continue;
    const quem = participante.get(uso.participante);
    somar(mapa, `canal-${uso.canal}`, equipamento.get(uso.equipamento) ?? uso.equipamento, quem && (pessoa.get(quem) ?? quem));
  }
  for (const entrada of entradas) {
    if (entrada.canalMesa === undefined) continue;
    somar(mapa, `canal-${entrada.canalMesa}`, undefined, pessoa.get(entrada.pessoa) ?? entrada.pessoa);
  }
  return emTexto(mapa);
}

/** Nomes por AUX, pelos retornos de ouvido do levantamento cuja saída da mesa é um AUX numerado. */
export function nomesDasSaidas(retornos = []) {
  const mapa = new Map([["principal", "master"]].map(([id, nome]) => [id, { equipamentos: new Set([nome]), pessoas: new Set() }]));
  for (const { medusa, via, saida, ativo } of retornos) {
    const numero = /aux\D*(\d+)/i.exec(saida ?? "")?.[1];
    if (numero && ativo !== false) somar(mapa, `aux-${Number(numero)}`, `${medusa}, via ${via}`);
  }
  return emTexto(mapa);
}

/** Como o alvo aparece: o número sempre, e o nome quando houver. */
export function rotuloDoAlvo(parametro, id, nomes) {
  const numero = LISTAS[parametro]?.opcoes?.find((opcao) => opcao.id === id)?.numero ?? id;
  const nome = nomes?.get(id);
  return nome ? `${numero} · ${nome}` : numero;
}
