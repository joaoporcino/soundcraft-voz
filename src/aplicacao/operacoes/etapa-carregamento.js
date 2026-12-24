/**
 * Portas de carregamento de cue e snapshot para a troca de etapa, pelo mesmo executor de mesa dos comandos
 * `mesa shows`: mesma permissão, mesma porta e somente a mesa simulada em loopback.
 */
import { ehTerminalLocal } from '../casos-de-uso/acesso/index.js';
import { executarOperacaoMesa } from './executor-operacoes-mesa.js';

const operacaoDe = ({ tipo }) => (tipo === 'cue' ? 'carregar_cue_mesa' : 'carregar_snapshot_mesa');

/** Sem porta de mesa ou de acesso no contexto não há portas, e a etapa com configurações não é trocada. */
export function portasDeCarregamento({
  processamentos, fabricaAcesso, terminal, operador, historicoAjustes, sinalAbortar,
}) {
  if (!processamentos || typeof fabricaAcesso !== 'function') return {};
  const ator = ehTerminalLocal(terminal) ? terminal.ator : operador;
  const acesso = fabricaAcesso();
  return {
    podeCarregar: (item) => acesso.permite({ ator, operacao: operacaoDe(item), alvo: { mesa: item.mesa } }),
    carregar: (item) => executarOperacaoMesa({
      operacao: operacaoDe(item), ator, parametros: { mesa: item.mesa, show: item.show, [item.tipo]: item.nome },
      sinal: sinalAbortar, acesso, processamentos, historico: historicoAjustes,
    }),
  };
}
