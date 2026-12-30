import { acessoDoTerminal, alvosDaPessoa, criarAcessoPeloEventoAtual } from '../casos-de-uso/acesso/index.js';
import { consultarEventoAtual, eventoEmUso } from '../casos-de-uso/eventos/index.js';
import { ID_EVENTO_PADRAO } from '../../dominio/eventos/evento-padrao.js';
import { tokenRevisaoEvento } from '../../dominio/eventos/revisao-evento.js';
import { papeisDaPessoa } from './acesso-local-persistido.js';

/**
 * A etapa não entra: trocar de etapa no meio do pedido não invalida o que foi interpretado, e o efeito é
 * avaliado com os perfis da etapa nova. Mudar os perfis de uma etapa avança a revisão do evento.
 */
function revisoesDoCadastro(banco, evento, retrato) {
  const fonte = tokenRevisaoEvento(banco.eventos.consultarEventoComRevisao(evento)?.revisao);
  if (!retrato) return [fonte];
  const { pessoas, pessoasInativas, papeis, equipamentosInativos } = retrato.cadastros;
  return [fonte, retrato.revisaoVinculos, pessoas, pessoasInativas, papeis, equipamentosInativos,
    retrato.fontesNoMixer, banco.entradasComputador.consultar().revisao];
}

/** A identidade vem da composição. O SQLite experimental não tem vínculos de instalação. */
export function criarComposicaoOperacoesMesa({ banco, mesa, operador, terminal, conferirOrigem, conferirEntrada, historico = new Map() }) {
  if (terminal !== undefined) {
    const acesso = acessoDoTerminal(terminal);
    return Object.freeze({ terminal, mesa, fabricaAcesso: () => acesso, historico });
  }
  const entrada = operador !== null && typeof operador === 'object' && operador.tipo === 'entrada';
  if ((!entrada && (typeof operador !== 'string' || operador.trim() === ''))
    || (entrada && typeof conferirEntrada !== 'function')) throw new TypeError('operador deve ser informado');
  const fabricaAcesso = criarAcessoPeloEventoAtual({
    ler: conferirOrigem ? (consultar) => banco.relacoesCadastro.ler((retrato) => {
      // A origem e a ACL precisam ler o mesmo documento, inclusive entre ações do lote.
      if (!conferirOrigem()) throw new Error('origem_alterada');
      return consultar(retrato);
    }) : banco.relacoesCadastro?.ler,
    eventoAtual: () => eventoEmUso(banco),
    etapaAtual: (evento) => banco.etapas.atual(evento),
    papeisDaPessoa: (evento, pessoa) => papeisDaPessoa(banco, { evento, pessoa }),
    participa: (evento, pessoa) => pessoa === operador && banco.pessoas.estaAtiva(pessoa)
      && (evento === ID_EVENTO_PADRAO || banco.eventos.consultarEvento(evento).participantes.some(p => p.pessoa === pessoa)),
    regras: ({ papeis, evento }) => banco.acesso.listarComRevisao({ papeis, contexto: evento }),
    alvosDaPessoa: (evento, pessoa) => banco.relacoesCadastro ? alvosDaPessoa(banco, { evento, pessoa })
      : { canais: [], saidas: [] },
    nomeDoPerfil: (id) => banco.pessoas.consultarPapel(id)?.nome ?? id,
    revisoes: (evento, etapa, retrato) => revisoesDoCadastro(banco, evento, retrato),
    origemEventoAtual: entrada ? () => ({ ...consultarEventoAtual(banco), revisao: banco.calendario?.revisaoOrigem() }) : undefined,
    conferirEntrada: entrada ? conferirEntrada : undefined,
    politicaEntradaPadrao: entrada ? () => banco.acesso.consultarPoliticaEntradaPadrao() : undefined,
    papelCadastrado: entrada ? (id) => Boolean(banco.pessoas.consultarPapel(id)) : undefined,
  });
  return Object.freeze({ operador, mesa, fabricaAcesso, historico });
}
