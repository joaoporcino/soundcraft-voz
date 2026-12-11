import { criarAcessoPorContexto } from './acesso-concessoes.js';

export function papeisDoAtor(banco, ator, contexto) {
  const evento = banco.eventos.consultarEvento(contexto);
  if (!evento) return [];
  const papeis = evento.participantes.filter((participante) => participante.pessoa === ator)
    .flatMap((participante) => participante.papeis);
  return [...new Set(papeis)];
}

/**
 * Fábrica de acesso sobre o banco local: papéis vêm dos participantes do evento (contexto) e as
 * regras da ACL persistida. Cada acesso criado serve a UMA operação: a primeira consulta fixa a
 * revisão da ACL e as seguintes só valem se a revisão não mudou; revogação ou concessão no meio
 * da operação nega o efeito seguinte. Identidade e mapeamento de permissão são injetados.
 */
export function criarFabricaAcessoPersistido({ banco, contextoConfiavel, resolverIdentidade, mapearPermissao, papelObrigatorio }) {
  if (!banco?.acesso || !banco?.eventos) throw new TypeError('banco local com acesso e eventos deve ser fornecido');
  return function acessoDaOperacao() {
    const fixados = new Map();
    return criarAcessoPorContexto(contextoConfiavel, {
      resolverIdentidade,
      mapearPermissao,
      carregarPolitica: ({ ator, contexto }) => {
        const chave = JSON.stringify([ator, contexto]);
        let fixado = fixados.get(chave);
        if (!fixado) {
          const papeis = papeisDoAtor(banco, ator, contexto)
            .filter((papel) => papelObrigatorio === undefined || papel === papelObrigatorio);
          fixado = { papeis, ...banco.acesso.listarComRevisao({ papeis, contexto }) };
          fixados.set(chave, fixado);
        }
        if ((papelObrigatorio !== undefined && !papeisDoAtor(banco, ator, contexto).includes(papelObrigatorio))
          || !banco.acesso.estaAtualizada(fixado.revisao)) return { papeis: [], regras: [] };
        return { papeis: fixado.papeis, regras: fixado.regras };
      },
    });
  };
}
