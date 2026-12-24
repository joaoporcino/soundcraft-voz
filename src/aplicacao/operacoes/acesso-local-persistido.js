import { ID_EVENTO_PADRAO } from '../../dominio/eventos/evento-padrao.js';
import { criarAcessoPorContexto } from './acesso-concessoes.js';

function papeisDaParticipacao(banco, ator, contexto) {
  const evento = banco.eventos.consultarEvento(contexto);
  if (!evento) return [];
  const papeis = evento.participantes.filter((participante) => participante.pessoa === ator)
    .flatMap((participante) => participante.papeis);
  return [...new Set(papeis)];
}

export function papeisDoAtor(banco, ator, contexto) {
  return banco.pessoas.estaAtiva(ator) ? papeisDaParticipacao(banco, ator, contexto) : [];
}

export function papeisDaPessoa(banco, { evento, pessoa }) {
  if (!banco.pessoas.estaAtiva(pessoa)) return [];
  const papeis = papeisDaParticipacao(banco, pessoa, evento);
  if (evento !== ID_EVENTO_PADRAO) return papeis;
  return [...new Set([...papeis, ...banco.pessoas.consultarPessoa(pessoa).papeis])];
}

/** O perfil da etapa só vale para quem está ativo e na escala; no evento padrão basta estar ativo. */
function podeTerPerfilNaEtapa(banco, ator, contexto) {
  if (!banco.pessoas.estaAtiva(ator)) return false;
  return contexto === ID_EVENTO_PADRAO
    || banco.eventos.consultarEvento(contexto)?.participantes.some(({ pessoa }) => pessoa === ator) === true;
}

/**
 * Fábrica de acesso sobre o banco local: papéis vêm dos participantes do evento (contexto) e as
 * regras da ACL persistida. Cada acesso criado serve a UMA operação: a primeira consulta fixa a
 * revisão da ACL e as seguintes só valem se a revisão não mudou; revogação ou concessão no meio
 * da operação nega o efeito seguinte. Identidade e mapeamento de permissão são injetados.
 * `permite(solicitacao, { vigentes })` troca os papéis da participação pelos que valem na etapa, sob a mesma
 * revisão fixada.
 */
export function criarFabricaAcessoPersistido({ banco, contextoConfiavel, resolverIdentidade, mapearPermissao, papelObrigatorio }) {
  if (!banco?.acesso || !banco?.eventos) throw new TypeError('banco local com acesso e eventos deve ser fornecido');
  return function acessoDaOperacao() {
    const fixados = new Map();
    function politica({ ator, contexto }, vigentes) {
      const chave = JSON.stringify([ator, contexto]);
      let fixado = fixados.get(chave);
      if (fixado && !banco.pessoas.estaAtiva(ator)) return { papeis: [], regras: [] };
      if (!fixado) {
        const papeis = papeisDoAtor(banco, ator, contexto)
          .filter((papel) => papelObrigatorio === undefined || papel === papelObrigatorio);
        fixado = { papeis, ...banco.acesso.listarComRevisao({ papeis, contexto }) };
        fixados.set(chave, fixado);
      }
      if ((papelObrigatorio !== undefined && !papeisDoAtor(banco, ator, contexto).includes(papelObrigatorio))
        || !banco.acesso.estaAtualizada(fixado.revisao)) return { papeis: [], regras: [] };
      if (!vigentes) return { papeis: fixado.papeis, regras: fixado.regras };
      if (!podeTerPerfilNaEtapa(banco, ator, contexto)) return { papeis: [], regras: [] };
      const papeis = vigentes(fixado.papeis);
      if (!papeis.length) return { papeis, regras: [] };
      const atual = banco.acesso.listarComRevisao({ papeis, contexto });
      return atual.revisao === fixado.revisao ? { papeis, regras: atual.regras } : { papeis: [], regras: [] };
    }
    const porContexto = (vigentes) => criarAcessoPorContexto(contextoConfiavel, {
      resolverIdentidade, mapearPermissao, carregarPolitica: (pedido) => politica(pedido, vigentes),
    });
    return Object.freeze({
      permite: (solicitacao, { vigentes } = {}) => porContexto(vigentes).permite(solicitacao),
    });
  };
}
