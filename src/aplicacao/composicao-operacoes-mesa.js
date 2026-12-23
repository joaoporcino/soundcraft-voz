import { acessoDoTerminal } from './casos-de-uso/acesso/index.js';
import { criarFabricaAcessoPersistido } from './acesso-local-persistido.js';
import { idEventoAtual } from './casos-de-uso/eventos/consultar-evento-atual.js';

/**
 * Compõe ator, mesa e acesso para as operações de mesa. Com `operador` (a pessoa que fala) vale a ACL
 * persistida no evento atual; com `terminal` vale a identidade do terminal local. Nada vem dos argumentos.
 */
export function criarComposicaoOperacoesMesa({ banco, mesa, operador, terminal, mapearPermissao = async (operacao) => operacao }) {
  // O terminal não tem pessoa: a composição dele não expõe `operador`, que é o ator da voz e do harness.
  if (terminal !== undefined) {
    const acesso = acessoDoTerminal(terminal);
    return Object.freeze({ terminal, mesa, fabricaAcesso: () => acesso, historico: new Map() });
  }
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
