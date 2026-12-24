import { limpar } from "./desfechos.js";

/**
 * Apresentação dos vínculos das fichas. As seções saem da resposta da consulta: cada lista dela vira uma
 * seção. Esta tabela só dá o rótulo e, quando a relação é editável por seletor, a operação em lote. Uma lista
 * sem entrada aqui aparece assim mesmo, somente para leitura, com o nome que veio da consulta.
 */
const lote = (operacao, fonte, extras) => ({ operacao, fonte, ...extras });
const SECOES = {
  pessoa: {
    papeis: { rotulo: "PAPÉIS HABITUAIS", vazio: "Nenhum papel.", editar: lote("pessoa_vincular_papeis", "papel") },
    equipamentos: { rotulo: "EQUIPAMENTOS QUE PODE USAR", vazio: "Nenhum equipamento.",
      editar: lote("pessoa_vincular_equipamentos", "equipamento") },
    eventos: { rotulo: "EVENTOS DE QUE PARTICIPA", vazio: "Nenhum evento.", papeisNoEvento: true,
      editar: lote("pessoa_vincular_eventos", "evento", { habitual: true }) },
    equipes: { rotulo: "EQUIPES", vazio: "Nenhuma equipe.", editar: lote("pessoa_vincular_equipes", "equipe") },
  },
  equipamento: {
    pessoas: { rotulo: "PESSOAS QUE PODEM USAR", vazio: "Nenhuma pessoa.",
      editar: lote("equipamento_vincular_pessoas", "pessoa") },
    eventos: { rotulo: "EVENTOS EM QUE É USADO", vazio: "Nenhum evento." },
  },
  papel: {
    pessoas: { rotulo: "PESSOAS COM O PAPEL", vazio: "Nenhuma pessoa.",
      editar: lote("papel_vincular_pessoas", "pessoa") },
    eventos: { rotulo: "EVENTOS EM QUE É EXERCIDO", vazio: "Nenhum evento." },
  },
  equipe: {
    pessoas: { rotulo: "INTEGRANTES", vazio: "Nenhuma pessoa.", editar: lote("equipe_vincular_pessoas", "pessoa") },
    integrantes: { rotulo: "INTEGRANTES", vazio: "Nenhuma pessoa.",
      editar: lote("equipe_vincular_pessoas", "pessoa") },
  },
  evento: {
    participantes: { rotulo: "PESSOAS", vazio: "Nenhuma pessoa.", destino: "pessoa", papeisNoEvento: true,
      editar: lote("evento_vincular_pessoas", "pessoa", { habitual: true }) },
  },
};

/** Que ficha abre o item de cada lista. */
const DESTINOS = { pessoas: "pessoa", participantes: "pessoa", integrantes: "pessoa", equipamentos: "equipamento",
  usos: "equipamento", eventos: "evento", papeis: "papel", equipes: "equipe" };

export const idDoItem = (item) => item.id ?? item.pessoa ?? item.equipamento;
const nomesDe = (lista) => lista.map((valor) => (typeof valor === "string" ? valor : valor.nome ?? valor.id)).join(", ");
const comCanal = (texto, canal) => (canal === undefined || canal === null ? texto : `${texto}, canal ${canal}`);

export function descreverUso({ uso, pessoa, nome, nomePessoa, canal }) {
  const quem = pessoa === undefined ? "uso coletivo" : nomePessoa ?? nome ?? pessoa;
  return comCanal(quem ?? uso, canal);
}

/** Colunas de um item a partir do que veio nele, sem saber de que relação se trata. */
function colunas(item, nome) {
  return [nome,
    ...(item.tipo === undefined ? [] : [item.tipo]),
    ...(item.papeis === undefined ? [] : [nomesDe(item.papeis) || "sem papel"]),
    ...(item.equipamentos === undefined ? []
      : [item.equipamentos.map((uso) => comCanal(uso.nome ?? uso.id, uso.canal)).join("; ") || "-"]),
    ...(item.usos === undefined ? [] : [item.usos.map(descreverUso).join("; ") || "-"]),
    ...(item.canal === undefined ? [] : [`canal ${item.canal}`]),
    ...(item.retornoDigital === undefined ? [] : [`retorno ${item.retornoDigital}`]),
    ...(item.atual ? ["atual"] : [])];
}

const inativoMarcado = (item) => {
  if (item.ativa === false) return "[inativa]";
  return item.ativo === false ? "[inativo]" : undefined;
};

/** A ficha que abre o registro, com o que já se sabe dele. */
export function abrirFicha(destino, item) {
  const id = idDoItem(item);
  if (destino === "pessoa") return { tela: "pessoa", params: { pessoa: { id, nome: item.nome ?? id, ativa: item.ativa } } };
  if (destino === "equipamento") {
    return { tela: "equipamento",
      params: { equipamento: { id, nome: item.nome ?? id, tipo: item.tipo, ativo: item.ativo } } };
  }
  return { tela: destino, params: { id, nome: item.nome } };
}

/** Itens de uma lista, com o ID só quando há nomes repetidos. */
export function itensDe(lista, destino, extras = () => ({})) {
  const vezes = new Map();
  for (const item of lista) vezes.set(item.nome, (vezes.get(item.nome) ?? 0) + 1);
  return lista.map((item) => {
    const id = idDoItem(item);
    const nome = item.nome === undefined ? id : vezes.get(item.nome) > 1 ? `${item.nome} (${id})` : item.nome;
    return { chave: id, colunas: colunas(item, limpar(nome)), marca: inativoMarcado(item),
      acao: destino && abrirFicha(destino, item), ...extras(item) };
  });
}

const vinculado = (fonte) => (item) => ({
  id: idDoItem(item), nome: item.nome, ativo: fonte === "pessoa" ? item.ativa : item.ativo,
});

/** Seletor dos papéis de uma pessoa num evento. */
const papeisDoParticipante = (evento, pessoa, nome, papeis) => ({
  tela: "seletor", requer: "evento_definir_papeis", legenda: "papéis",
  params: { titulo: `PAPÉIS DE ${limpar(nome).toUpperCase()} NO EVENTO`, operacao: "evento_definir_papeis",
    fonte: "papel", fixos: { evento, pessoa }, conjunto: "papeis",
    vinculados: (papeis ?? []).map((papel) => ({ id: papel.id ?? papel, nome: papel.nome })) },
});

/** Seção de uma lista da resposta, com o seletor quando a relação é editável. */
export function secaoDeVinculo(ficha, chave, lista, registro) {
  const secao = SECOES[ficha]?.[chave] ?? { rotulo: chave.toUpperCase(), vazio: "Nenhum registro." };
  const destino = secao.destino ?? DESTINOS[chave];
  const { editar } = secao;
  const acao = editar && {
    tela: "seletor", requer: editar.operacao,
    params: { titulo: `${secao.rotulo}: ${limpar(registro.nome ?? registro.id)}`, operacao: editar.operacao,
      fonte: editar.fonte, fixos: { id: registro.id }, habitual: editar.habitual,
      vinculados: lista.map(vinculado(editar.fonte)) },
  };
  return {
    chave, rotulo: secao.rotulo, total: lista.length, vazio: secao.vazio, acao,
    nota: "Enter: alterar lista",
    convite: editar && "Enter para escolher.",
    itens: itensDe(lista, destino, (item) => {
      if (!secao.papeisNoEvento) return {};
      const [evento, pessoa, nome] = ficha === "evento"
        ? [registro.id, idDoItem(item), item.nome ?? idDoItem(item)] : [idDoItem(item), registro.id, registro.nome];
      return { teclas: { p: papeisDoParticipante(evento, pessoa, nome, item.papeis) } };
    }),
  };
}

/**
 * Uma seção por lista da resposta, na ordem em que vieram. `proprias` substitui a apresentação das listas que
 * não são vínculo simples.
 */
export function secoesDaResposta(ficha, resposta, registro, proprias = {}) {
  return Object.entries(resposta).filter(([, valor]) => Array.isArray(valor))
    .map(([chave, lista]) => (proprias[chave] ? proprias[chave](lista) : secaoDeVinculo(ficha, chave, lista, registro)))
    .filter(Boolean);
}
