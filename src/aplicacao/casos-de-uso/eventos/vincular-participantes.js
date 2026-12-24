/**
 * Pessoa e evento, nos dois sentidos; o dono é `evento.participantes`. Contrato:
 * docs/especificacoes/aplicacao/casos/eventos/vincular-participantes.md.
 * Porta: `emLote(executar)`, que entrega `{pessoas, eventos}` numa única transação.
 */
import { exigirPermissaoDoPerfil } from "../../../dominio/acesso/perfis.js";
import { aplicarLote, emLote, exigirAtivo, existente, paraId, respostaDoLote } from "../../../dominio/instalacao/lote-vinculos.js";

const participacoes = (eventos, evento, pessoa) =>
  existente(eventos.consultarEvento(evento), "evento", evento).participantes.filter((item) => item.pessoa === pessoa);

/** Só o único papel habitual entra. */
function papeisDeEntrada(pessoas, pessoa, papelHabitual) {
  if (!papelHabitual) return [];
  const { papeis } = pessoas.consultarPessoa(pessoa);
  return papeis.length === 1 ? [...papeis] : [];
}

function regra({ pessoas, eventos }, papelHabitual, podeAtribuirAdministrador) {
  const atribuidos = new Map();
  return {
    atribuidos,
    ativos: (evento, pessoa) => {
      existente(eventos.consultarEvento(evento), "evento", evento);
      existente(pessoas.consultarPessoa(pessoa), "pessoa", pessoa);
      exigirAtivo(pessoas.estaAtiva(pessoa), "pessoa", pessoa);
    },
    ligado: (evento, pessoa) => {
      existente(pessoas.consultarPessoa(pessoa), "pessoa", pessoa);
      return participacoes(eventos, evento, pessoa).length > 0;
    },
    vincular: (evento, pessoa) => {
      // A porta recusa pessoa inativa; o papel habitual só é lido de quem existe.
      const papeis = papeisDeEntrada(pessoas, pessoa, papelHabitual);
      exigirPermissaoDoPerfil(papeis[0], podeAtribuirAdministrador);
      eventos.adicionarParticipante(evento, { id: `${evento}-${pessoa}`, pessoa, papeis });
      atribuidos.set(`${evento}\0${pessoa}`, papeis);
    },
    desvincular: (evento, pessoa) => {
      for (const { id } of participacoes(eventos, evento, pessoa)) {
        eventos.removerParticipante(evento, id, { podeAtribuirAdministrador });
      }
    },
  };
}

export function vincularPessoasAoEvento(portas, { id, adicionar, remover, papelHabitual = false }) {
  return emLote(portas.emLote, (transacao) => {
    paraId(id, () => existente(transacao.eventos.consultarEvento(id), "evento", id));
    const { ativos, ligado, vincular, desvincular, atribuidos } = regra(transacao, papelHabitual, portas.podeAtribuirAdministrador);
    const alteracao = aplicarLote({ adicionar, remover }, {
      conferirAdicao: (pessoa) => ativos(id, pessoa),
      ligado: (pessoa) => ligado(id, pessoa),
      vincular: (pessoa) => vincular(id, pessoa),
      desvincular: (pessoa) => desvincular(id, pessoa),
    });
    return respostaDoLote(alteracao, {
      papeis: alteracao.adicionados.map((pessoa) => ({ id: pessoa, papeis: atribuidos.get(`${id}\0${pessoa}`) })),
      evento: transacao.eventos.consultarEvento(id),
    });
  });
}

export function vincularEventosAPessoa(portas, { id, adicionar, remover, papelHabitual = false }) {
  return emLote(portas.emLote, (transacao) => {
    paraId(id, () => existente(transacao.pessoas.consultarPessoa(id), "pessoa", id));
    const { ativos, ligado, vincular, desvincular, atribuidos } = regra(transacao, papelHabitual, portas.podeAtribuirAdministrador);
    const alteracao = aplicarLote({ adicionar, remover }, {
      conferirAdicao: (evento) => ativos(evento, id),
      ligado: (evento) => ligado(evento, id),
      vincular: (evento) => vincular(evento, id),
      desvincular: (evento) => desvincular(evento, id),
    });
    return respostaDoLote(alteracao, {
      papeis: alteracao.adicionados.map((evento) => ({ id: evento, papeis: atribuidos.get(`${evento}\0${id}`) })),
      pessoa: transacao.pessoas.consultarPessoa(id),
    });
  });
}
