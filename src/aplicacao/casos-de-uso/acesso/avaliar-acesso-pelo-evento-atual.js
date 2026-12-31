import { avaliarConcessao, motivoVinculoAusente } from "../../../dominio/acesso/avaliar-concessao.js";
import { identidadeEntrada } from "../../../dominio/acesso/ator.js";
import { ID_EVENTO_PADRAO } from "../../../dominio/eventos/evento-padrao.js";
import { explicarRecusaDaEtapa, papeisEfetivos } from "../../../dominio/eventos/perfil-da-etapa.js";
import { entradasAdministrativasValidas, mesmoDispositivo } from "../../../dominio/voz/vinculo-entrada-computador.js";

export const CONTEXTO_EVENTO_PADRAO = ID_EVENTO_PADRAO;

const explicacoes = {
  retorno_nao_vinculado: "Vincule o equipamento de retorno que você usa neste evento a um auxiliar da mesa.",
  canal_nao_vinculado: "Vincule o equipamento que você usa neste evento a um canal da mesa.",
};

const texto = (valor) => typeof valor === "string" && valor.trim() !== "" && valor === valor.trim();
const revisaoValida = (valor) => texto(valor) || (Number.isSafeInteger(valor) && valor >= 0);
/** Um retrato para a projeção inteira. A porta de cada efeito lê o seu próprio retrato. */
export function criarAcessoPeloEventoAtual({
  eventoAtual, papeisDaPessoa, etapaAtual, regras, alvosDaPessoa, nomeDoPerfil = (id) => id,
  ler = (consultar) => consultar(), revisoes = () => ({}), participa = () => true,
  origemEventoAtual, conferirEntrada, politicaEntradaPadrao, papelCadastrado,
}) {
  let recusa;

  function retratar(ator, projetarAlvos) {
    const entrada = ator !== null && typeof ator === "object";
    const identidade = entrada ? identidadeEntrada(ator) : undefined;
    if (entrada && identidade === undefined) throw new Error("entrada_invalida");
    // A leitura devolve só dados: numa transação em curso o banco os copia, e função não se copia.
    const lido = ler((cadastro) => {
      const evento = eventoAtual();
      if (!evento) throw new Error("evento_nao_encontrado");
      let origemEntrada;
      let configuracao;
      let revisaoEvento;
      if (entrada) {
        const origemEvento = origemEventoAtual?.();
        origemEntrada = conferirEntrada?.(ator);
        configuracao = politicaEntradaPadrao?.();
        if (origemEvento?.estado !== "recuperado" || origemEvento.evento?.id !== evento
          || !["padrao", "manual", "ocorrencia"].includes(origemEvento.origem)
          || (origemEvento.origem === "padrao") !== (evento === CONTEXTO_EVENTO_PADRAO)
          || !revisaoValida(origemEvento.revisao)
          || !["sem_pessoa", "disponivel"].includes(origemEntrada?.situacao)
          || (origemEntrada.situacao === "sem_pessoa" && ator.pessoa !== undefined)
          || (origemEntrada.situacao === "disponivel" && !texto(ator.pessoa))
          || !revisaoValida(origemEntrada.revisao) || !texto(configuracao?.papel)
          || !entradasAdministrativasValidas(configuracao?.entradas)
          || !configuracao.entradas.some((item) => item.via === ator.via && mesmoDispositivo(item, ator))
          || !revisaoValida(configuracao.revisao) || papelCadastrado?.(configuracao.papel) !== true
          || identidadeEntrada(ator) !== identidade) throw new Error("entrada_nao_autorizavel");
        revisaoEvento = origemEvento.revisao;
      }
      const etapa = etapaAtual(evento);
      const papeis = entrada ? [configuracao.papel] : (participa(evento, ator) ? papeisDaPessoa(evento, ator) : []);
      const perfis = entrada ? papeis : papeisEfetivos(papeis, etapa, ator);
      const politica = regras({ papeis: [...new Set([...papeis, ...perfis])], evento });
      const proprios = entrada ? { canais: [], saidas: [] } : alvosDaPessoa(evento, ator);
      const nomes = perfis.map(nomeDoPerfil);
      const fonte = revisoes(evento, etapa, cadastro);
      if (entrada && (fonte === undefined || fonte === null || !revisaoValida(politica?.revisao))) {
        throw new Error("revisao_indisponivel");
      }
      const tokens = revisoesDoContexto({
        evento, fonte: entrada ? [fonte, identidade, revisaoEvento, origemEntrada.revisao, configuracao.papel, configuracao.revisao] : fonte,
        acl: "acl:" + politica.revisao,
      });
      if (entrada) tokens.origem_entrada = true;
      return {
        evento, etapa, papeis, perfis, politica, proprios, nomes, tokens, alvos: projetarAlvos?.(evento, proprios),
      };
    });
    const { evento, etapa, papeis, perfis, politica, proprios, nomes, tokens, alvos } = lido;

    function permite({ ator: pessoa, operacao, alvo }) {
      if (pessoa !== ator || !ator || !perfis.length || (entrada && identidadeEntrada(ator) !== identidade)) return false;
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
    if (interpretadas.origem_entrada === true || atuais.origem_entrada === true) {
      return interpretadas.origem_entrada === true && atuais.origem_entrada === true
        && interpretadas.fonte === atuais.fonte && interpretadas.acl === atuais.acl;
    }
    return contexto(interpretadas) !== contexto(atuais)
      || (interpretadas.fonte === atuais.fonte && interpretadas.acl === atuais.acl);
  } catch {
    return false;
  }
}
