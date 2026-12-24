/**
 * Substitui os papéis de um participante. Contrato:
 * docs/especificacoes/aplicacao/casos/eventos/definir-papeis.md.
 * Porta: `emLote(executar)`, que entrega `{pessoas, eventos}` numa única transação.
 */
import { ID_PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";
import { emLote, exigirAtivo, existente, paraId, respostaDoLote } from "../../../dominio/instalacao/lote-vinculos.js";

export function definirPapeisNoEvento(portas, { evento, pessoa, papeis = [] }) {
  return emLote(portas.emLote, ({ pessoas, eventos }) => {
    const lido = paraId(evento, () => existente(eventos.consultarEvento(evento), "evento", evento));
    const participacoes = lido.participantes.filter((item) => item.pessoa === pessoa);
    if (participacoes.length !== 1) {
      throw new RangeError(participacoes.length ? "participacao_ambigua" : "pessoa_fora_do_evento");
    }
    const [{ id, papeis: atuais }] = participacoes;
    // O administrador já atribuído fica como está; por aqui ele não é dado nem retirado.
    const adicionados = papeis.filter((papel) => !atuais.includes(papel));
    const removidos = atuais.filter((papel) => !papeis.includes(papel) && papel !== ID_PAPEL_ADMINISTRADOR);
    if (adicionados.length) paraId(pessoa, () => exigirAtivo(pessoas.estaAtiva(pessoa), "pessoa", pessoa));
    for (const papel of adicionados) {
      paraId(papel, () => {
        if (papel === ID_PAPEL_ADMINISTRADOR) throw new RangeError("privilegio_protegido");
        existente(pessoas.consultarPapel(papel), "papel", papel);
        eventos.adicionarPapelParticipante(evento, id, papel);
      });
    }
    for (const papel of removidos) paraId(papel, () => eventos.removerPapelParticipante(evento, id, papel));
    return respostaDoLote({ adicionados, removidos }, { evento: eventos.consultarEvento(evento) });
  });
}
