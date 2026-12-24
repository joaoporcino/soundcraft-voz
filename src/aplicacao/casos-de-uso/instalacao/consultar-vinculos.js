/**
 * Ficha de um cadastro com os vínculos nos dois sentidos, com nomes. Contrato:
 * docs/especificacoes/aplicacao/casos/instalacao/consultar-vinculos.md.
 * Portas: `retrato.ler(consultar)`, `eventoAtual()` e, só para a ficha do evento, `etapas(evento)`.
 */
import { ID_PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";
import { ID_ETAPA_PASSAGEM } from "../../../dominio/eventos/etapa.js";
import {
  EMBUTIDAS, linkDoCadastro, registroDoCadastro, rotuloDoCanal, vinculosDaEtapa, vinculosDoRegistro,
} from "../../../dominio/instalacao/relacoes-cadastro.js";

const preenchido = (valor) => valor !== undefined && valor !== "" && !(Array.isArray(valor) && !valor.length);
const semVazios = (dados) => Object.fromEntries(Object.entries(dados).filter(([, valor]) => preenchido(valor)));

/** Uma célula por coluna preenchida, com o texto pronto e, nas colunas de referência, os links. */
function celulas(retrato, colunas, linha) {
  return colunas.filter(({ chave }) => preenchido(linha[chave])).map(({ chave, rotulo, referencia }) => {
    const valores = [linha[chave]].flat();
    if (referencia) {
      const links = valores.map((id) => linkDoCadastro(retrato, referencia, id));
      return { chave, rotulo, valor: links.map((link) => link.rotulo).join(", "), links };
    }
    const textos = chave === "canal" || chave === "canais" ? valores.map((numero) => rotuloDoCanal(retrato, numero))
      : valores.map((valor) => (typeof valor === "boolean" ? (valor ? "sim" : "não") : String(valor)));
    return { chave, rotulo, valor: textos.join(", ") };
  });
}

function montar(retrato, atual, tipo, id, lidas) {
  const link = (outro, chave) => linkDoCadastro(retrato, outro, chave);
  const links = (outro, ids = []) => ids.map((chave) => link(outro, chave));
  const item = (outro, colunas, { id: destino, uso, ...vinculo }) => {
    const { tipo: especie } = registroDoCadastro(retrato, outro, destino) ?? {};
    return { ...link(outro, destino), ...(especie === undefined ? {} : { tipo: especie }),
      ...(outro === "evento" ? { atual: destino === atual } : {}), ...(uso === undefined ? {} : { linha: uso }),
      atributos: celulas(retrato, colunas, vinculo) };
  };
  const secoes = vinculosDoRegistro(retrato, tipo, id);
  const secao = (chave) => secoes.find(({ lado }) => lado.chave === chave)?.vinculos ?? [];
  const relacionadas = secoes.map(({ relacao, tipo: especie, colunas, lado, outro, vinculos }) => ({
    relacao, chave: lado.chave, rotulo: lado.rotulo, registro: outro, tipo: especie, multipla: lado.multipla,
    dono: lado.dono, edicao: lado.edicao, ...(lado.operacao ? { operacao: lado.operacao } : {}), colunas,
    itens: vinculos.map((vinculo) => item(outro, colunas, vinculo)),
  }));
  const embutidas = EMBUTIDAS.filter(({ pai }) => pai === tipo).flatMap(({ linhas, id: relacao, pai: _pai, tipo: especie,
    colunas, ...definicao }) => {
    const gravadas = linhas(retrato, id);
    return gravadas === undefined ? [] : [{ relacao, ...definicao, tipo: especie, dono: true, colunas,
      itens: gravadas.map((linha) => ({ id: linha.id, rotulo: linha.rotulo, ativo: true, atributos: celulas(retrato,
        colunas, relacao === "evento-etapa" ? { ...linha, atual: linha.id === lidas.etapaAtual } : linha) })) }];
  });
  return { link, links, secao, publicas: [...relacionadas, ...embutidas] };
}

/** Um evento aparece uma vez, com todos os usos do registro nele. */
function porEvento(vinculos, evento, detalhe) {
  return [...new Set(vinculos.map(({ id }) => id))].map((id) => ({
    ...evento(id), ...detalhe(vinculos.filter((vinculo) => vinculo.id === id)),
  }));
}

/** Papéis exercidos num evento: o administrador não é retirado pela lista de papéis, e o link o diz. */
const daEscala = (links) => links.map((item) => (item.id === ID_PAPEL_ADMINISTRADOR
  ? { ...item, protegido: true } : item));

const FICHAS = {
  pessoa({ retrato, link, links, secao, evento }) {
    return {
      papeis: links("papel", secao("papeis").map(({ id }) => id)),
      equipamentos: secao("equipamentos").map(({ id }) => ({
        ...link("equipamento", id), tipo: registroDoCadastro(retrato, "equipamento", id).tipo,
      })),
      equipes: secao("equipes").map(({ id, papeis }) => ({ ...link("equipe", id), papeis: links("papel", papeis) })),
      eventos: secao("eventos").map(({ id, papeis }) => ({ ...evento(id), papeis: daEscala(links("papel", papeis)) })),
      perfisProprios: secao("perfisProprios").map(({ id, etapa, perfil }) => ({
        evento: link("evento", id), etapa, perfil: link("papel", perfil),
      })),
    };
  },
  equipamento({ links, link, secao, evento }) {
    return {
      pessoas: links("pessoa", secao("pessoas").map(({ id }) => id)),
      configuracoesPorEtapa: secao("configuracoesPorEtapa").map(({ id, ...dados }) => ({
        evento: link("evento", id), ...dados,
      })),
      eventos: porEvento(secao("eventos"), evento, (usos) => ({ usos: usos.map(({ uso, pessoa, canal }) => semVazios({
        uso, pessoa: pessoa === undefined ? undefined : link("pessoa", pessoa), canal,
      })) })),
    };
  },
  evento({ retrato, link, links, secao, id, atual, lidas }) {
    const usos = secao("usos");
    return {
      atual: id === atual,
      revisao: lidas.revisao,
      participantes: secao("participantes").map(({ id: pessoa, papeis, retornoDigital }) => ({
        pessoa: link("pessoa", pessoa), papeis: daEscala(links("papel", papeis)),
        ...(retornoDigital === undefined ? {} : { retornoDigital }),
        equipamentos: usos.filter((uso) => uso.pessoa === pessoa)
          .map(({ id: equipamento, canal }) => semVazios({ ...link("equipamento", equipamento), canal })),
      })),
      usos: usos.map(({ id: equipamento, uso, pessoa, canal }) => semVazios({
        uso, equipamento: link("equipamento", equipamento),
        pessoa: pessoa === undefined ? undefined : link("pessoa", pessoa), canal,
      })),
      etapas: lidas.etapas.map((etapa) => ({ id: etapa.id, rotulo: etapa.nome, ativo: true, nome: etapa.nome,
        atual: etapa.id === lidas.etapaAtual, padrao: etapa.id === ID_ETAPA_PASSAGEM,
        ...vinculosDaEtapa(retrato, etapa) })),
    };
  },
  papel({ link, links, secao, evento }) {
    return {
      pessoas: links("pessoa", secao("pessoas").map(({ id }) => id)),
      perfisPorEtapa: secao("perfisPorEtapa").map(({ id, etapa, perfil }) => ({
        evento: link("evento", id), etapa, perfil: link("papel", perfil),
      })),
      papeisPorEtapa: secao("papeisPorEtapa").map(({ id, etapa, papel, pessoa }) => ({
        evento: link("evento", id), etapa,
        ...(pessoa === undefined ? { papel: link("papel", papel) } : { pessoa: link("pessoa", pessoa) }),
      })),
      eventos: porEvento(secao("eventos"), evento, (vinculos) => ({
        pessoas: vinculos.map(({ pessoa }) => link("pessoa", pessoa)),
      })),
    };
  },
  equipe({ link, links, secao }) {
    return { pessoas: secao("pessoas").map(({ id, papeis }) => ({ ...link("pessoa", id), papeis: links("papel", papeis) })) };
  },
};

/** `undefined` quando o registro não existe. */
export function consultarVinculos({ retrato: porta, eventoAtual, etapas }, { tipo, id }) {
  // Tudo é lido dentro do retrato: uma gravação no meio não mistura seções antigas com revisão nova.
  return porta.ler((retrato) => ficha(retrato, { eventoAtual, etapas }, { tipo, id }));
}

function ficha(retrato, { eventoAtual, etapas }, { tipo, id }) {
  const registro = registroDoCadastro(retrato, tipo, id);
  if (!registro) return undefined;
  const atual = eventoAtual();
  const lidas = tipo === "evento" ? etapas(id) : undefined;
  const { link, links, secao, publicas } = montar(retrato, atual, tipo, id, lidas);
  const evento = (chave) => ({ ...link("evento", chave), atual: chave === atual });
  return { estado: "lido", ...registro, ...FICHAS[tipo]({ retrato, link, links, secao, evento, id, atual, lidas }),
    secoes: publicas };
}
