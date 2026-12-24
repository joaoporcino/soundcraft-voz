/**
 * Pessoa e equipe, nos dois sentidos; o dono é `equipe.integrantes`. Contrato:
 * docs/especificacoes/aplicacao/casos/pessoas/vincular-equipes.md.
 * Porta: `emLote(executar)`, que entrega `{pessoas, equipes}` numa única transação.
 */
import { aplicarLote, emLote, exigirAtivo, existente, paraId, respostaDoLote } from "../../../dominio/instalacao/lote-vinculos.js";

function regra({ pessoas, equipes }) {
  const equipe = (id) => existente(equipes.consultarEquipe(id), "equipe", id);
  const pessoa = (id) => existente(pessoas.consultarPessoa(id), "pessoa", id);
  return {
    equipe, pessoa,
    ativa: (idPessoa) => {
      pessoa(idPessoa);
      exigirAtivo(pessoas.estaAtiva(idPessoa), "pessoa", idPessoa);
    },
    ligado: (idEquipe, idPessoa) => equipe(idEquipe).integrantes.some((item) => item.pessoa === idPessoa),
    // A porta recusa pessoa inativa; o integrante entra sem papel habitual na equipe.
    vincular: (idEquipe, idPessoa) => equipes.adicionarIntegrante(idEquipe, idPessoa, []),
    desvincular: (idEquipe, idPessoa) => equipes.removerIntegrante(idEquipe, idPessoa),
  };
}

export function vincularPessoasAEquipe(portas, { id, adicionar, remover }) {
  return emLote(portas.emLote, (transacao) => {
    const r = regra(transacao);
    paraId(id, () => r.equipe(id));
    const alteracao = aplicarLote({ adicionar, remover }, {
      conferirAdicao: (outro) => { r.equipe(id); r.ativa(outro); },
      ligado: (outro) => { r.pessoa(outro); return r.ligado(id, outro); },
      vincular: (outro) => r.vincular(id, outro),
      desvincular: (outro) => r.desvincular(id, outro),
    });
    return respostaDoLote(alteracao, { equipe: transacao.equipes.consultarEquipe(id) });
  });
}

export function vincularEquipesAPessoa(portas, { id, adicionar, remover }) {
  return emLote(portas.emLote, (transacao) => {
    const r = regra(transacao);
    paraId(id, () => r.pessoa(id));
    const alteracao = aplicarLote({ adicionar, remover }, {
      conferirAdicao: (outro) => { r.equipe(outro); r.ativa(id); },
      ligado: (outro) => r.ligado(outro, id),
      vincular: (outro) => r.vincular(outro, id),
      desvincular: (outro) => r.desvincular(outro, id),
    });
    return respostaDoLote(alteracao, { pessoa: transacao.pessoas.consultarPessoa(id) });
  });
}
