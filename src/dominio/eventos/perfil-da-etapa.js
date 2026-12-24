/**
 * Perfil por etapa, de um papel ou de uma pessoa (etapa.md#perfil-por-etapa): a indicação, a ordem em que os
 * perfis valem e a explicação da recusa. O que cada perfil pode fica só na ACL.
 */
import { ATRIBUIR_PERFIL_ADMINISTRADOR, ID_PAPEL_ADMINISTRADOR } from "../acesso/perfis.js";

/** Um perfil indicado é de um papel ou de uma pessoa, nunca dos dois. */
export const copiaDoPerfil = ({ papel, pessoa, perfil }) => (pessoa === undefined ? { papel, perfil } : { pessoa, perfil });

/** Perfis de papéis, em ordem de papel, e depois os de pessoas, em ordem de pessoa. */
function perfisOrdenados(perfis) {
  const chave = ({ papel, pessoa }) => (pessoa === undefined ? `0${papel}` : `1${pessoa}`);
  return [...perfis].sort((a, b) => (chave(a) < chave(b) ? -1 : Number(chave(a) > chave(b))));
}

/** Motivo para não indicar o perfil, na ordem em que é conferido, ou `undefined`. */
function recusaDaIndicacao({ papel, pessoa, perfil }, { papeisExistem, pessoaExiste, naEscala }) {
  if (pessoa === undefined && papel === perfil) return "perfil_igual_ao_papel";
  if (pessoa !== undefined && !pessoaExiste) return "pessoa_nao_encontrada";
  if (pessoa !== undefined && !naEscala) return "pessoa_fora_da_escala";
  return papeisExistem ? undefined : "papel_nao_encontrado";
}

/**
 * Dar ou retirar o perfil de administrador por etapa, ou trocar o de quem o tem, exige a permissão própria
 * (gestao-acesso.md#perfil-de-administrador-e-última-proteção). Sem quem a confirme, ninguém a tem.
 */
function exigeAtribuirAdministrador({ papel, perfil }, existente, administradora) {
  return administradora === true || [papel, perfil, existente?.perfil].includes(ID_PAPEL_ADMINISTRADOR);
}

/** Perfis novos da etapa em `valor`, ou o motivo da recusa. */
export function perfisAlterados(acao, atuais, pedido, contexto) {
  const { papel, pessoa, perfil } = pedido;
  const existente = atuais.find((item) => (pessoa === undefined ? item.papel === papel : item.pessoa === pessoa));
  const remover = acao === "remover_perfil";
  const motivo = remover ? (existente ? undefined : "perfil_nao_encontrado") : recusaDaIndicacao(pedido, contexto);
  if (motivo) return { motivo };
  const protegido = exigeAtribuirAdministrador(remover ? { papel } : pedido, existente, contexto.pessoaAdministradora);
  if (protegido && contexto.podeAtribuirAdministrador?.() !== true) return { motivo: "acesso_negado", permissao: ATRIBUIR_PERFIL_ADMINISTRADOR };
  if (remover) return { valor: atuais.filter((item) => item !== existente) };
  if (existente?.perfil === perfil) return { valor: atuais };
  const novo = copiaDoPerfil({ papel, pessoa, perfil });
  return { valor: perfisOrdenados([...atuais.filter((item) => item !== existente), novo]) };
}

/**
 * Perfis que valem para a pessoa na etapa: o indicado para ela, no lugar de todos os papéis; sem ele, cada
 * papel da participação trocado pelo perfil indicado para ele.
 */
export function papeisEfetivos(papeis, etapa, pessoa) {
  const perfis = etapa.perfis ?? [];
  const daPessoa = pessoa === undefined ? undefined : perfis.find((item) => item.pessoa === pessoa);
  if (daPessoa) return [daPessoa.perfil];
  const trocas = new Map(perfis.filter((item) => item.pessoa === undefined).map(({ papel, perfil }) => [papel, perfil]));
  return [...new Set(papeis.map((papel) => trocas.get(papel) ?? papel))].sort();
}

/** `perfis` são os nomes dos que valeram para quem pediu. */
export function explicarRecusaDaEtapa({ nome }, perfis = []) {
  const vale = perfis.length > 1 ? `valem para você os perfis ${perfis.join(" e ")}, que não permitem isso`
    : perfis.length ? `vale para você o perfil ${perfis[0]}, que não permite isso`
      : "nenhum perfil que permita isso vale para você";
  return `Na etapa atual (${nome}), ${vale}. Nada foi alterado. Peça ao operador ou aguarde a troca de etapa.`;
}
