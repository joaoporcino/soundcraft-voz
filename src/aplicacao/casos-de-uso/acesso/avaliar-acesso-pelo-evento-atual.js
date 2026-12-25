import { avaliarConcessao, motivoVinculoAusente } from "../../../dominio/acesso/avaliar-concessao.js";
import { ID_EVENTO_PADRAO } from "../../../dominio/eventos/evento-padrao.js";
import { explicarRecusaDaEtapa, papeisEfetivos } from "../../../dominio/eventos/perfil-da-etapa.js";

export const CONTEXTO_EVENTO_PADRAO = ID_EVENTO_PADRAO;

const explicacoes = {
  retorno_nao_vinculado: "Vincule o equipamento de retorno que você usa neste evento a um auxiliar da mesa.",
  canal_nao_vinculado: "Vincule o equipamento que você usa neste evento a um canal da mesa.",
};

/** Um retrato para a projeção inteira. A porta de cada efeito lê o seu próprio retrato. */
export function criarAcessoPeloEventoAtual({
  eventoAtual, papeisDaPessoa, etapaAtual, regras, alvosDaPessoa, nomeDoPerfil = (id) => id,
  ler = (consultar) => consultar(), revisoes = () => ({}), participa = () => true,
}) {
  let recusa;

  function retratar(ator, projetarAlvos) {
    // A leitura devolve só dados: numa transação em curso o banco os copia, e função não se copia.
    const lido = ler((cadastro) => {
      const evento = eventoAtual();
      if (!evento) throw new Error("evento_nao_encontrado");
      const etapa = etapaAtual(evento);
      const papeis = participa(evento, ator) ? papeisDaPessoa(evento, ator) : [];
      const perfis = papeisEfetivos(papeis, etapa, ator);
      const politica = regras({ papeis: [...new Set([...papeis, ...perfis])], evento });
      const proprios = alvosDaPessoa(evento, ator);
      const nomes = perfis.map(nomeDoPerfil);
      const tokens = revisoesDoContexto({
        evento, fonte: revisoes(evento, etapa, cadastro), acl: "acl:" + politica.revisao,
      });
      return {
        evento, etapa, papeis, perfis, politica, proprios, nomes, tokens, alvos: projetarAlvos?.(evento, proprios),
      };
    });
    const { evento, etapa, papeis, perfis, politica, proprios, nomes, tokens, alvos } = lido;

    function permite({ ator: pessoa, operacao, alvo }) {
      if (pessoa !== ator || !ator || !perfis.length) return false;
      const pedido = { contexto: evento, papeis: perfis, regras: politica.regras, permissao: operacao, alvo, proprios };
      if (avaliarConcessao(pedido)) return true;
      if (avaliarConcessao({ ...pedido, papeis })) {
        recusa = { motivo: "perfil_da_etapa", explicacao: explicarRecusaDaEtapa(etapa, nomes) };
      } else {
        const motivo = motivoVinculoAusente(pedido);
        if (motivo) recusa ??= { motivo, explicacao: explicacoes[motivo] };
      }
      return false;
    }
    return { permite, revisoes: tokens, proprios, alvos };
  }

  function acessoDaOperacao(interpretadas) {
    return Object.freeze({
      permite(solicitacao) {
        recusa = undefined;
        try {
          const atual = retratar(solicitacao.ator);
          if (interpretadas && !contextoPermiteSeguir(interpretadas, atual.revisoes)) return false;
          return atual.permite(solicitacao);
        } catch {
          return false;
        }
      },
    });
  }
  acessoDaOperacao.retratar = (ator, projetarAlvos) => {
    recusa = undefined;
    return retratar(ator, projetarAlvos);
  };
  acessoDaOperacao.motivoDaRecusa = () => recusa;
  return acessoDaOperacao;
}

/** Tokens locais do contexto interpretado do evento, inclusive o padrão. */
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
