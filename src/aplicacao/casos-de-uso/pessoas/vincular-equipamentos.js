/**
 * Pessoa e equipamento que ela pode usar, nos dois sentidos; o dono é `pessoa.equipamentos`. Contrato:
 * docs/especificacoes/aplicacao/casos/pessoas/vincular-equipamentos.md.
 * Porta: `emLote(executar)`, que entrega `{pessoas, equipamentos}` numa única transação.
 */
import { aplicarLote, emLote, existente, paraId, respostaDoLote } from "../../../dominio/instalacao/lote-vinculos.js";

function regra({ pessoas, equipamentos }) {
  const equipamento = (id) => existente(equipamentos.consultarEquipamento(id), "equipamento", id);
  const pessoa = (id) => existente(pessoas.consultarPessoa(id), "pessoa", id);
  return {
    equipamento, pessoa,
    ligado: (idPessoa, idEquipamento) => pessoa(idPessoa).equipamentos.includes(idEquipamento),
    // A porta recusa pessoa ou equipamento inativo.
    vincular: (idPessoa, idEquipamento) => pessoas.associarOpcaoEquipamento(idPessoa, idEquipamento),
    desvincular: (idPessoa, idEquipamento) => pessoas.removerOpcaoEquipamento(idPessoa, idEquipamento),
  };
}

export function vincularEquipamentosAPessoa(portas, { id, adicionar, remover }) {
  return emLote(portas.emLote, (transacao) => {
    const r = regra(transacao);
    paraId(id, () => r.pessoa(id));
    const alteracao = aplicarLote({ adicionar, remover }, {
      ligado: (outro) => { r.equipamento(outro); return r.ligado(id, outro); },
      vincular: (outro) => r.vincular(id, outro),
      desvincular: (outro) => r.desvincular(id, outro),
    });
    return respostaDoLote(alteracao, { pessoa: transacao.pessoas.consultarPessoa(id) });
  });
}

export function vincularPessoasAoEquipamento(portas, { id, adicionar, remover }) {
  return emLote(portas.emLote, (transacao) => {
    const r = regra(transacao);
    paraId(id, () => r.equipamento(id));
    const alteracao = aplicarLote({ adicionar, remover }, {
      ligado: (outro) => r.ligado(outro, id),
      vincular: (outro) => r.vincular(outro, id),
      desvincular: (outro) => r.desvincular(outro, id),
    });
    return respostaDoLote(alteracao, { equipamento: transacao.equipamentos.consultarEquipamento(id) });
  });
}
