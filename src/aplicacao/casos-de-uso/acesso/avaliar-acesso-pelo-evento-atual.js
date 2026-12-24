/**
 * Acesso de um pedido conforme o evento atual, inclusive o evento padrão. Contrato:
 * docs/especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md. Nada é gravado.
 */
import { avaliarConcessao } from "../../../dominio/acesso/avaliar-concessao.js";
import { ID_PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";
import { explicarRecusaDaEtapa, papeisEfetivos } from "../../../dominio/eventos/perfil-da-etapa.js";

/**
 * Contexto reservado das concessões em memória e do histórico do cadastro por voz sem evento; nunca é o ID de
 * um evento persistido.
 */
export const CONTEXTO_EVENTO_PADRAO = "evento-padrao";

/**
 * `eventoAtual()` devolve o ID do evento atual, `undefined` somente no evento padrão lido com sucesso, e
 * lança em falha de leitura. `acessoDoEvento()` é a fábrica da ACL persistida e `concessoesPadrao(contexto)`
 * devolve as concessões do perfil de operador de mesa. `papeisNoEvento(evento, ator)` devolve os papéis da
 * participação; quem tem o de administrador recebe o mesmo perfil no evento. `etapaAtual(evento)` devolve a
 * etapa atual `{ nome, perfis }` e lança em falha. A etapa diz quais perfis valem nela; a ACL do acesso,
 * consultada com `vigentes` para traduzir os papéis da participação, continua sendo quem concede.
 * `nomeDoPerfil(id)` dá o nome usado na explicação da recusa.
 * `exigeEventoDefinido(operacao)` marca o que o evento padrão não concede. Devolve a
 * fábrica de um acesso por operação; `recusaPelaEtapa()` dela diz se a etapa negou algo que a ACL concedia.
 */
export function criarAcessoPeloEventoAtual({
  eventoAtual, acessoDoEvento, concessoesPadrao, papeisNoEvento, etapaAtual, exigeEventoDefinido = () => false,
  nomeDoPerfil = (id) => id,
}) {
  let restritiva;
  const operadorDeMesa = (contexto, { operacao, alvo }) => avaliarConcessao({
    papeis: [ID_PAPEL_ADMINISTRADOR], regras: concessoesPadrao(contexto), permissao: operacao, contexto, alvo,
  });
  async function noEvento(doEvento, evento, solicitacao) {
    // Lidos de novo a cada efeito: retirar o perfil ou mudar a etapa no meio do pedido vale no seguinte.
    const operador = () => papeisNoEvento?.(evento, solicitacao.ator)?.includes(ID_PAPEL_ADMINISTRADOR) === true;
    const etapa = etapaAtual(evento);
    if (operador() && operadorDeMesa(evento, solicitacao)) return true;
    let aplicados = [];
    const vigentes = (papeis) => (aplicados = papeisEfetivos(papeis, etapa, solicitacao.ator));
    if (await doEvento.permite(solicitacao, { vigentes }) === true) return true;
    // Só para explicar a recusa: fora da etapa, os papéis da participação teriam a concessão.
    if (await doEvento.permite(solicitacao) === true) restritiva = { etapa, perfis: aplicados };
    return false;
  }
  function acessoDaOperacao() {
    const doEvento = acessoDoEvento();
    return Object.freeze({
      async permite(solicitacao) {
        try {
          const evento = eventoAtual();
          if (evento !== undefined) return await noEvento(doEvento, evento, solicitacao);
          // No evento padrão a origem é o canal: todos têm o perfil, com ou sem pessoa vinculada.
          return !exigeEventoDefinido(solicitacao.operacao) && operadorDeMesa(CONTEXTO_EVENTO_PADRAO, solicitacao);
        } catch {
          return false;
        }
      },
    });
  }
  acessoDaOperacao.recusaPelaEtapa = () => (restritiva
    ? {
      motivo: "perfil_da_etapa",
      explicacao: explicarRecusaDaEtapa(restritiva.etapa, restritiva.perfis.map((id) => nomeDoPerfil(id))),
    } : undefined);
  return acessoDaOperacao;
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
