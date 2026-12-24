/**
 * Acesso de um pedido conforme o evento atual, inclusive o evento padrão. Contrato:
 * docs/especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md. Nada é gravado.
 */
import { avaliarConcessao } from "../../../dominio/acesso/avaliar-concessao.js";
import { ID_PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";

/**
 * Contexto reservado das concessões em memória e do histórico do cadastro por voz sem evento; nunca é o ID de
 * um evento persistido.
 */
export const CONTEXTO_EVENTO_PADRAO = "evento-padrao";

/**
 * `eventoAtual()` devolve o ID do evento atual, `undefined` somente no evento padrão lido com sucesso, e
 * lança em falha de leitura. `acessoDoEvento()` é a fábrica da ACL persistida e `concessoesPadrao(contexto)`
 * devolve as concessões do perfil de operador de mesa. Devolve a fábrica de um acesso por operação.
 */
export function criarAcessoPeloEventoAtual({ eventoAtual, acessoDoEvento, concessoesPadrao }) {
  return function acessoDaOperacao() {
    const doEvento = acessoDoEvento();
    return Object.freeze({
      async permite(solicitacao) {
        try {
          if (eventoAtual() !== undefined) return await doEvento.permite(solicitacao) === true;
          // No evento padrão a origem é o canal: todos têm o perfil, com ou sem pessoa vinculada.
          return avaliarConcessao({
            papeis: [ID_PAPEL_ADMINISTRADOR],
            regras: concessoesPadrao(CONTEXTO_EVENTO_PADRAO),
            permissao: solicitacao.operacao,
            contexto: CONTEXTO_EVENTO_PADRAO,
            alvo: solicitacao.alvo,
          });
        } catch {
          return false;
        }
      },
    });
  };
}

/** Tokens locais do contexto interpretado; `evento` indefinido é o evento padrão. */
export function revisoesDoContexto({ evento, fonte, acl }) {
  return { fonte: JSON.stringify([evento ?? null, fonte ?? null]), acl: acl ?? CONTEXTO_EVENTO_PADRAO };
}

/**
 * Antes de cada efeito: no mesmo contexto, as revisões precisam ser as interpretadas; se o evento mudou,
 * a ação segue para o executor, que a avalia somente pela ACL do contexto novo.
 */
export function contextoPermiteSeguir(interpretadas, atuais) {
  const contexto = ({ fonte }) => JSON.parse(fonte)[0];
  try {
    return contexto(interpretadas) !== contexto(atuais)
      || (interpretadas.fonte === atuais.fonte && interpretadas.acl === atuais.acl);
  } catch {
    return false;
  }
}
