import { acessoDoTerminal, alvosDaPessoa, criarAcessoPeloEventoAtual } from '../casos-de-uso/acesso/index.js';
import { eventoEmUso } from '../casos-de-uso/eventos/index.js';
import { ID_EVENTO_PADRAO } from '../../dominio/eventos/evento-padrao.js';
import { tokenRevisaoEvento } from '../../dominio/eventos/revisao-evento.js';
import { papeisDaPessoa } from './acesso-local-persistido.js';

function revisoesDoCadastro(banco, evento, etapa, retrato) {
  const fonte = tokenRevisaoEvento(banco.eventos.consultarEventoComRevisao(evento)?.revisao);
  if (!retrato) return [fonte, etapa.id];
  const { pessoas, pessoasInativas, papeis, equipamentosInativos } = retrato.cadastros;
  return [fonte, etapa.id, retrato.revisaoVinculos, pessoas, pessoasInativas, papeis, equipamentosInativos,
    retrato.fontesNoMixer, banco.entradasComputador.consultar().revisao];
}

/** A identidade vem da composição. O SQLite experimental não tem vínculos de instalação. */
export function criarComposicaoOperacoesMesa({ banco, mesa, operador, terminal, historico = new Map() }) {
  if (terminal !== undefined) {
    const acesso = acessoDoTerminal(terminal);
    return Object.freeze({ terminal, mesa, fabricaAcesso: () => acesso, historico });
  }
  if (typeof operador !== 'string' || operador.trim() === '') throw new TypeError('operador deve ser informado');
  const fabricaAcesso = criarAcessoPeloEventoAtual({
    ler: banco.relacoesCadastro?.ler,
    eventoAtual: () => eventoEmUso(banco),
    etapaAtual: (evento) => banco.etapas.atual(evento),
    papeisDaPessoa: (evento, pessoa) => papeisDaPessoa(banco, { evento, pessoa }),
    participa: (evento, pessoa) => pessoa === operador && banco.pessoas.estaAtiva(pessoa)
      && (evento === ID_EVENTO_PADRAO || banco.eventos.consultarEvento(evento).participantes.some(p => p.pessoa === pessoa)),
    regras: ({ papeis, evento }) => banco.acesso.listarComRevisao({ papeis, contexto: evento }),
    alvosDaPessoa: (evento, pessoa) => banco.relacoesCadastro ? alvosDaPessoa(banco, { evento, pessoa })
      : { canais: [], saidas: [] },
    nomeDoPerfil: (id) => banco.pessoas.consultarPapel(id)?.nome ?? id,
    revisoes: (evento, etapa, retrato) => revisoesDoCadastro(banco, evento, etapa, retrato),
  });
  return Object.freeze({ operador, mesa, fabricaAcesso, historico });
}
