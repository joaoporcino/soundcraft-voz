import { criarFabricaAcessoPersistido } from './acesso-local-persistido.js';
import { idEventoAtual } from './casos-de-uso/eventos/consultar-evento-atual.js';

/**
 * Compõe operador, mesa e ACL persistida para as operações de mesa da CLI. O operador vem de contexto
 * local confiável da composição (nunca dos argumentos); o contexto da ACL é o evento atual.
 */
export function criarComposicaoOperacoesMesa({ banco, mesa, operador, mapearPermissao = async (operacao) => operacao }) {
  if (typeof operador !== 'string' || operador.trim() === '') throw new TypeError('operador deve ser informado');
  const contextoConfiavel = Object.freeze({ origem: 'cli-local', operador });
  const fabricaAcesso = criarFabricaAcessoPersistido({
    banco,
    contextoConfiavel,
    resolverIdentidade: async (contexto) => {
      if (contexto !== contextoConfiavel) return null;
      const evento = idEventoAtual(banco);
      return evento ? { ator: operador, contexto: evento } : null;
    },
    mapearPermissao,
  });
  // Último ajuste desfazível de cada operador, somente durante a sessão deste processo.
  return Object.freeze({ operador, mesa, fabricaAcesso, historico: new Map() });
}
