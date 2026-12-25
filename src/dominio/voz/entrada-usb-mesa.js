import { ehEquipamentoMesa } from "../instalacao/conexao-mesa.js";
import { entradaFisicaValida, rotasDeEntrada } from "../instalacao/vinculo-entrada.js";

export function entradaUsbMesaValida(item) {
  return item !== null && typeof item === "object" && Object.keys(item).length === 3
    && ["mesa", "dispositivo", "api"].every((campo) => typeof item[campo] === "string" && item[campo].trim());
}

export function viaUsbMesa(modelo, entrada) {
  if (typeof modelo === "string" && modelo.trim().toLowerCase() === "ui24r" && entradaFisicaValida(entrada)) return entrada + 10;
}

function entradaDoMicrofone(fontes, rotas) {
  const entradas = new Set();
  for (const { entradaFisica, canaisMesaInformados } of fontes) {
    if (entradaFisica !== undefined) {
      entradas.add(entradaFisica);
      continue;
    }
    if (canaisMesaInformados?.length !== 1) return undefined;
    const candidatas = rotas.filter(({ destino }) => destino === canaisMesaInformados[0]);
    if (candidatas.length !== 1 || !entradaFisicaValida(candidatas[0].origem)) return undefined;
    entradas.add(candidatas[0].origem);
  }
  if (entradas.size === 1) return entradas.values().next().value;
}

function usuarioDoMicrofone(microfone, evento, inativas) {
  const pessoas = new Set();
  for (const uso of evento.usosEquipamento) {
    if (uso.equipamento !== microfone || uso.participante === undefined) continue;
    const pessoa = evento.participantes.find(({ id }) => id === uso.participante)?.pessoa;
    if (pessoa && !inativas.includes(pessoa)) pessoas.add(pessoa);
  }
  if (pessoas.size > 1) return { situacao: "pessoa_ambigua" };
  if (!pessoas.size) return { situacao: "sem_pessoa" };
  return { pessoa: pessoas.values().next().value, situacao: "disponivel" };
}

function canalDoMicrofone(fontes, rotas, entradaFisica) {
  const informados = new Set(fontes.flatMap(({ canaisMesaInformados }) => canaisMesaInformados ?? []));
  const canais = rotas.filter(({ origem }) => origem === entradaFisica).map(({ destino }) => destino);
  if (!rotas.length && informados.size === 1) return informados.values().next().value;
  if (canais.length === 1 && (!informados.size || informados.has(canais[0]))) return canais[0];
}

export function origensDoMomento({ mesa: mesaDaInstalacao, equipamentos, fontesNoMixer, cadastros }, evento, patch, aoIdentificar) {
  const { entradaUsbMesa, equipamentosInativos, pessoasInativas } = cadastros;
  if (entradaUsbMesa?.mesa !== mesaDaInstalacao) return [];
  const mesa = equipamentos.find(({ id }) => id === entradaUsbMesa?.mesa);
  if (!ehEquipamentoMesa(mesa) || equipamentosInativos.includes(mesa.id)) return [];
  const rotas = patch?.revisao > 0 ? rotasDeEntrada(patch.rotas) : [];
  const origens = equipamentos.filter(({ id, tipo }) => tipo.startsWith("microfone") && !equipamentosInativos.includes(id))
    .map(({ id: microfone }) => {
      const fontes = fontesNoMixer.filter(({ equipamento }) => equipamento === microfone);
      const entradaFisica = entradaDoMicrofone(fontes, rotas);
      const via = viaUsbMesa(mesa.modelo, entradaFisica);
      if (via === undefined) return { microfone, situacao: "entrada_fisica_nao_definida" };
      const canalMesa = canalDoMicrofone(fontes, rotas, entradaFisica);
      const usuario = usuarioDoMicrofone(microfone, evento, pessoasInativas);
      if (usuario.pessoa) aoIdentificar?.(microfone, usuario.pessoa);
      return { microfone, entradaFisica, via, ...(canalMesa !== undefined && { canalMesa }), ...usuario };
    });
  for (const origem of origens) {
    if (origem.via !== undefined && origens.some((outra) => outra !== origem && outra.via === origem.via)) {
      origem.situacao = "via_repetida";
      delete origem.pessoa;
    }
  }
  return origens;
}
