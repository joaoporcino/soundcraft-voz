/**
 * Resolução única do evento atual para ACL, voz, registro e interfaces (calendario.md). Somente leitura:
 * não grava seleção nem ocorrência e não recebe a mesa.
 */
import { eventoPadraoVazio, ID_EVENTO_PADRAO } from '../../../dominio/eventos/evento-padrao.js';
import { expiracaoSelecao, resolverEventoAtual } from '../../../dominio/eventos/resolver-evento-atual.js';

function resolver(banco) {
  // O SQLite experimental não tem calendário e não é composto pela aplicação: vale a seleção registrada.
  if (!banco.calendario) {
    const evento = banco.eventos.consultarUltimoEvento();
    return { atual: evento === undefined ? { origem: 'padrao' } : { origem: 'manual', evento } };
  }
  const { agora, fuso, ...dados } = banco.calendario.ler();
  return { atual: resolverEventoAtual(dados, agora, fuso), dados, fuso };
}

/** Contexto da ACL: o ID do evento atual, ou `undefined` no padrão. Falha de leitura lança e nega. */
export function idEventoAtual(banco) {
  return resolver(banco).atual.evento;
}

export function eventoEmUso(banco) {
  const resultado = consultarEventoAtual(banco);
  if (resultado.estado !== 'recuperado') throw new Error(resultado.motivo ?? resultado.estado);
  return resultado.evento.id;
}

export function consultarEventoAtual(banco, { pedidoEm } = {}) {
  try {
    const { atual: { origem, evento: id, ocorrencia, selecao }, dados, fuso } = resolver(banco);
    if (origem === 'padrao' && !banco.calendario) {
      return { estado: 'recuperado', origem, evento: eventoPadraoVazio() };
    }
    const evento = banco.eventos.consultarEvento(id ?? ID_EVENTO_PADRAO);
    if (evento === undefined) return { estado: 'selecao_necessaria', motivo: 'referencia_invalida' };
    const resposta = { estado: 'recuperado', origem, evento };
    if (ocorrencia) resposta.ocorrencia = { id: ocorrencia.id, inicio: ocorrencia.inicio, fim: ocorrencia.fim };
    if (selecao) {
      resposta.selecionadoEm = selecao.selecionadoEm;
      resposta.expiraEm = expiracaoSelecao(dados, fuso, pedidoEm);
    }
    return resposta;
  } catch {
    // Erros do adapter podem trazer caminho ou conteúdo do banco; não são publicados.
    return { estado: 'falha_leitura' };
  }
}
