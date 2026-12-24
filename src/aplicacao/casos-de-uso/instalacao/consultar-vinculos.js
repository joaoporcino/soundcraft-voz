/**
 * Ficha de um cadastro com os vínculos nos dois sentidos, com nomes. Contrato:
 * docs/especificacoes/aplicacao/casos/instalacao/consultar-vinculos.md.
 * Portas: `retrato.ler()`, `eventoAtual()` e, só para a ficha do evento, `etapas(evento)`.
 */
import { ID_ETAPA_PASSAGEM } from "../../../dominio/eventos/etapa.js";
import { registroDoCadastro, vinculosDoRegistro } from "../../../dominio/instalacao/relacoes-cadastro.js";

const comValor = (pares) => pares.filter(([, valor]) => valor !== undefined && valor !== "")
  .map(([rotulo, valor]) => ({ rotulo, valor: Array.isArray(valor) ? valor.join(", ") : String(valor) }));

function montar(retrato, atual, tipo, id) {
  const nome = (outro, chave) => registroDoCadastro(retrato, outro, chave)?.nome ?? chave;
  const nomeados = (outro, ids = []) => ids.map((chave) => ({ id: chave, nome: nome(outro, chave) }));
  const item = (outro, vinculo) => {
    const registro = registroDoCadastro(retrato, outro, vinculo.id) ?? { id: vinculo.id, nome: vinculo.id };
    return { ...registro, ...(outro === "evento" ? { atual: vinculo.id === atual } : {}), atributos: comValor([
      ["Papéis", vinculo.papeis?.length ? nomeados("papel", vinculo.papeis).map((papel) => papel.nome) : undefined],
      ["Pessoa", vinculo.pessoa === undefined ? undefined : nome("pessoa", vinculo.pessoa)],
      ["Porta", vinculo.porta], ["Porta de destino", vinculo.portaDestino], ["Entrada física", vinculo.entrada],
      ["Canal", vinculo.canal ?? (vinculo.canais?.length ? vinculo.canais : undefined)],
      ["API", vinculo.api], ["Via", vinculo.via], ["Retorno digital", vinculo.retornoDigital],
    ]) };
  };
  const secoes = vinculosDoRegistro(retrato, tipo, id);
  const secao = (chave) => secoes.find(({ lado }) => lado.chave === chave)?.vinculos ?? [];
  return { nome, nomeados, secao, publicas: secoes.map(({ relacao, lado, outro, vinculos }) => ({
    relacao, chave: lado.chave, rotulo: lado.rotulo, registro: outro, edicao: lado.edicao,
    ...(lado.operacao ? { operacao: lado.operacao } : {}), itens: vinculos.map((vinculo) => item(outro, vinculo)),
  })) };
}

/** Um evento aparece uma vez, com todos os usos do registro nele. */
function porEvento(vinculos, evento, detalhe) {
  return [...new Set(vinculos.map(({ id }) => id))].map((id) => ({
    ...evento(id), ...detalhe(vinculos.filter((vinculo) => vinculo.id === id)),
  }));
}

const FICHAS = {
  pessoa({ retrato, nome, nomeados, secao, evento }) {
    const equipamento = (chave) => registroDoCadastro(retrato, "equipamento", chave);
    return {
      papeis: nomeados("papel", secao("papeis").map(({ id }) => id)),
      equipamentos: secao("equipamentos").map(({ id }) => equipamento(id)),
      equipes: secao("equipes").map(({ id, papeis }) => ({ id, nome: nome("equipe", id), papeis: nomeados("papel", papeis) })),
      eventos: secao("eventos").map(({ id, papeis }) => ({ ...evento(id), papeis: nomeados("papel", papeis) })),
    };
  },
  equipamento({ retrato, nome, secao, evento }) {
    return {
      pessoas: secao("pessoas").map(({ id }) => ({
        id, nome: nome("pessoa", id), ativa: registroDoCadastro(retrato, "pessoa", id).ativo,
      })),
      eventos: porEvento(secao("eventos"), evento, (usos) => ({ usos: usos.map(({ uso, pessoa, canal }) => ({
        uso, ...(pessoa === undefined ? {} : { pessoa, nome: nome("pessoa", pessoa) }),
        ...(canal === undefined ? {} : { canal }),
      })) })),
    };
  },
  evento({ retrato, nome, nomeados, secao, id, atual, etapas }) {
    const usos = secao("usos");
    const lidas = etapas(id);
    return {
      atual: id === atual,
      revisao: lidas.revisao,
      participantes: secao("participantes").map(({ id: pessoa, papeis, retornoDigital }) => ({
        pessoa, nome: nome("pessoa", pessoa), ativa: registroDoCadastro(retrato, "pessoa", pessoa).ativo,
        papeis: nomeados("papel", papeis), ...(retornoDigital === undefined ? {} : { retornoDigital }),
        equipamentos: usos.filter((uso) => uso.pessoa === pessoa).map(({ id: equipamento, canal }) => ({
          id: equipamento, nome: nome("equipamento", equipamento), ...(canal === undefined ? {} : { canal }),
        })),
      })),
      usos: usos.map(({ id: equipamento, uso, pessoa, canal }) => ({
        uso, equipamento, nome: nome("equipamento", equipamento),
        ...(pessoa === undefined ? {} : { pessoa, nomePessoa: nome("pessoa", pessoa) }),
        ...(canal === undefined ? {} : { canal }),
      })),
      etapas: lidas.etapas.map((etapa) => ({ id: etapa.id, nome: etapa.nome, acesso: etapa.acesso,
        atual: etapa.id === lidas.etapaAtual, padrao: etapa.id === ID_ETAPA_PASSAGEM })),
    };
  },
  papel({ retrato, nome, secao, evento }) {
    return {
      pessoas: secao("pessoas").map(({ id }) => ({
        id, nome: nome("pessoa", id), ativa: registroDoCadastro(retrato, "pessoa", id).ativo,
      })),
      eventos: porEvento(secao("eventos"), evento, (vinculos) => ({
        pessoas: vinculos.map(({ pessoa }) => ({ id: pessoa, nome: nome("pessoa", pessoa) })),
      })),
    };
  },
  equipe({ retrato, nome, nomeados, secao }) {
    return { pessoas: secao("pessoas").map(({ id, papeis }) => ({
      id, nome: nome("pessoa", id), ativa: registroDoCadastro(retrato, "pessoa", id).ativo,
      papeis: nomeados("papel", papeis),
    })) };
  },
};

/** `undefined` quando o registro não existe. */
export function consultarVinculos({ retrato: porta, eventoAtual, etapas }, { tipo, id }) {
  const retrato = porta.ler();
  const registro = registroDoCadastro(retrato, tipo, id);
  if (!registro) return undefined;
  const atual = eventoAtual();
  const { nome, nomeados, secao, publicas } = montar(retrato, atual, tipo, id);
  const evento = (chave) => ({ id: chave, nome: nome("evento", chave), atual: chave === atual });
  return { estado: "lido", ...registro, ...FICHAS[tipo]({ retrato, nome, nomeados, secao, evento, id, atual, etapas }),
    secoes: publicas };
}
