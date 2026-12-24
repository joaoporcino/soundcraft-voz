/**
 * Onde o perfil efetivo inclui o de administrador (gestao-acesso.md#perfil-de-administrador-e-última-proteção).
 * Vale o resultado, qualquer que seja o caminho da escrita. A pessoa inativa conta: inativar não retira o perfil.
 */
import { ID_PAPEL_ADMINISTRADOR } from "../acesso/perfis.js";
import { ID_ETAPA_PASSAGEM } from "./etapa.js";
import { ID_EVENTO_PADRAO } from "./evento-padrao.js";
import { papeisEfetivos } from "./perfil-da-etapa.js";

/** Papéis de quem está na escala; no evento padrão todo cadastrado está, e os papéis habituais se somam. */
function papeisNaEscala({ pessoas }, evento) {
  const papeis = new Map();
  const somar = (pessoa, novos) => papeis.set(pessoa, [...(papeis.get(pessoa) ?? []), ...novos]);
  for (const participante of evento.participantes) somar(participante.pessoa, participante.papeis);
  if (evento.id === ID_EVENTO_PADRAO) for (const pessoa of pessoas) somar(pessoa.id, pessoa.papeis);
  return papeis;
}

/**
 * Conjunto `evento | etapa | pessoa` de quem é administrador. `outros` acrescenta as etapas que só existem
 * do outro lado da comparação; a etapa que o evento não tem vale como etapa sem perfis.
 */
export function administradoresEfetivos(cadastros, outros = cadastros) {
  const conjunto = new Set();
  for (const evento of cadastros.eventos) {
    const doOutro = outros.eventos.find(({ id }) => id === evento.id)?.etapas ?? [];
    const etapas = new Set([ID_ETAPA_PASSAGEM, ...[...evento.etapas, ...doOutro].map(({ id }) => id)]);
    const escala = papeisNaEscala(cadastros, evento);
    for (const id of etapas) {
      const etapa = evento.etapas.find((item) => item.id === id) ?? {};
      for (const [pessoa, papeis] of escala) {
        if (papeisEfetivos(papeis, etapa, pessoa).includes(ID_PAPEL_ADMINISTRADOR)) {
          conjunto.add(JSON.stringify([evento.id, id, pessoa]));
        }
      }
    }
  }
  return conjunto;
}

/** Se a escrita deu ou retirou o perfil. Evento que deixou de existir é ignorado; o novo compara com vazio. */
export function mudaramOsAdministradores(antes, depois) {
  const existentes = new Set(depois.eventos.map(({ id }) => id));
  const eram = [...administradoresEfetivos(antes, depois)].filter((chave) => existentes.has(JSON.parse(chave)[0]));
  const sao = administradoresEfetivos(depois, antes);
  return eram.length !== sao.size || eram.some((chave) => !sao.has(chave));
}
