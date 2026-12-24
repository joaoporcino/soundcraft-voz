/**
 * Pessoa e papel habitual, nos dois sentidos; o dono é `pessoa.papeis`. O administrador não entra em lote.
 * Contrato: docs/especificacoes/aplicacao/casos/pessoas/vincular-papeis.md.
 * Porta: `emLote(executar)`, que entrega `{pessoas}` numa única transação.
 */
import { ID_PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";
import { aplicarLote, emLote, exigirAtivo, existente, paraId, respostaDoLote } from "../../../dominio/instalacao/lote-vinculos.js";

function regra({ pessoas }) {
  const papel = (id) => {
    if (id === ID_PAPEL_ADMINISTRADOR) throw new RangeError("privilegio_protegido");
    return existente(pessoas.consultarPapel(id), "papel", id);
  };
  const pessoa = (id) => existente(pessoas.consultarPessoa(id), "pessoa", id);
  return {
    papel, pessoa,
    ativa: (idPessoa) => {
      pessoa(idPessoa);
      exigirAtivo(pessoas.estaAtiva(idPessoa), "pessoa", idPessoa);
    },
    ligado: (idPessoa, idPapel) => pessoa(idPessoa).papeis.includes(idPapel),
    // A porta recusa pessoa inativa.
    vincular: (idPessoa, idPapel) => pessoas.associarOpcaoPapel(idPessoa, idPapel),
    desvincular: (idPessoa, idPapel) => pessoas.removerOpcaoPapel(idPessoa, idPapel),
  };
}

export function vincularPapeisAPessoa(portas, { id, adicionar, remover }) {
  return emLote(portas.emLote, (transacao) => {
    const r = regra(transacao);
    paraId(id, () => r.pessoa(id));
    const alteracao = aplicarLote({ adicionar, remover }, {
      conferirAdicao: (outro) => { r.papel(outro); r.ativa(id); },
      ligado: (outro) => { r.papel(outro); return r.ligado(id, outro); },
      vincular: (outro) => r.vincular(id, outro),
      desvincular: (outro) => r.desvincular(id, outro),
    });
    return respostaDoLote(alteracao, { pessoa: transacao.pessoas.consultarPessoa(id) });
  });
}

export function vincularPessoasAoPapel(portas, { id, adicionar, remover }) {
  return emLote(portas.emLote, (transacao) => {
    const r = regra(transacao);
    paraId(id, () => r.papel(id));
    const alteracao = aplicarLote({ adicionar, remover }, {
      conferirAdicao: (outro) => r.ativa(outro),
      ligado: (outro) => r.ligado(outro, id),
      vincular: (outro) => r.vincular(outro, id),
      desvincular: (outro) => r.desvincular(outro, id),
    });
    return respostaDoLote(alteracao, { papel: transacao.pessoas.consultarPapel(id) });
  });
}
