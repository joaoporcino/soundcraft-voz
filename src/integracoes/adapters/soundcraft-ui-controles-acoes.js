// Mapeamento puro dos comandos de ação: mensagem que sai, o que a confirma e as listas da mesa. Não escreve.
// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#porta-de-controles
import { campo, recusa } from "./soundcraft-ui-controles-escalas.js";

/** Texto que a mesa informa e que pode ainda não existir, como o snapshot atual. */
const ATUAL = Object.freeze({ limite: { tipo: "nome" }, origem: "texto", padrao: "", ler: valor => valor });

const listaDaMesa = (chave, opcoes, extras) => ({
  ...campo(ATUAL, [{ chave, alvo: extras.alvo }]), limite: { tipo: "nome", ...opcoes },
});

/** Show e item: as opções são as listas que a mesa informou nesta leitura. */
function doShow(item, listaDeItens, chaveAtual) {
  let lido;
  const resolver = (alvo, leitura) => {
    const shows = leitura.lista("SHOWLIST");
    if (!shows) return recusa("lista_desconhecida");
    const porShow = Object.fromEntries(shows.map(show => [show, leitura.lista(`${listaDeItens}^${show}`)]));
    if (Object.values(porShow).some(lista => !lista)) return recusa("lista_desconhecida");
    return { shows, porShow, alvo: { mesa: alvo.mesa } };
  };
  return {
    show(alvo, leitura) {
      lido = resolver(alvo, leitura);
      return lido.motivo ? lido : listaDaMesa("var.currentShow", { opcoes: lido.shows }, lido);
    },
    [item](alvo, leitura) {
      lido = resolver(alvo, leitura);
      return lido.motivo ? lido : listaDaMesa(chaveAtual, { opcoesPor: "show", opcoes: lido.porShow }, lido);
    },
  };
}

export const CAMPOS_ACOES = Object.freeze({
  carregar_snapshot: doShow("snapshot", "SNAPSHOTLIST", "var.currentSnapshot"),
  carregar_cue: doShow("cue", "CUELIST", "var.currentCue"),
});

/** Carregar de novo o atual repõe o que mudou depois: a mensagem sempre sai. */
const carregamento = (mensagem, item, chave) => Object.freeze({
  sempre: true,
  preparar: ({ show, [item]: nome }) => ({
    emissor: { tipo: mensagem, show, nome },
    quadros: [`3:::${mensagem}^${show}^${nome}`],
    // O show pode já ser o atual; o item precisa chegar de novo depois do envio.
    esperados: [{ chave: "var.currentShow", valor: show, novo: false }, { chave, valor: nome, novo: true }],
  }),
});

/** Controles emitidos por uma única mensagem, com todos os campos do pedido. */
export const ACOES = Object.freeze({
  carregar_snapshot: carregamento("LOADSNAPSHOT", "snapshot", "var.currentSnapshot"),
  carregar_cue: carregamento("LOADCUE", "cue", "var.currentCue"),
});
