import { AJUSTES_PROCESSAMENTO } from '../dominio/mesa/processamento-canal.js';
import { tokenRevisaoEvento } from '../dominio/eventos/revisao-evento.js';
import { projetarContextoPelaAcl } from '../harness/projetar-contexto-acl.js';
import { projetarOperacoesHarness } from '../harness/projetar-catalogo.js';
import { criarCatalogoOperacoesMesa } from './catalogo-operacoes-mesa.js';
import { contextoPermiteSeguir, revisoesDoContexto } from './casos-de-uso/acesso/index.js';
import { idEventoAtual } from './casos-de-uso/eventos/consultar-evento-atual.js';
import { concessoesDaOperacaoGenerica, DESFAZER_AJUSTE, OPERACOES_GENERICAS } from './executor-operacoes-mesa.js';

/**
 * Liga a projeção do contexto ao autor, à ACL persistida e ao catálogo comum da composição de mesa,
 * os mesmos usados pelo executor. O autor é o operador confiável da composição: o pedido não o informa.
 */
export function criarComposicaoContextoAcl({ banco, operacoesMesa, eventoPadrao = false, processamentos = false } = {}) {
  if (!banco?.acesso || !banco?.eventos) throw new TypeError('banco local com acesso e eventos deve ser fornecido');
  if (typeof operacoesMesa?.fabricaAcesso !== 'function') throw new TypeError('composição de mesa deve ser fornecida');
  // Os processamentos só entram quando a composição também leva a porta deles à fila.
  const ajustes = processamentos ? AJUSTES_PROCESSAMENTO : [];
  const registros = criarCatalogoOperacoesMesa()
    .filter(({ id, exposicao }) => exposicao.harness && (OPERACOES_GENERICAS.includes(id) || ajustes.includes(id)));
  const catalogo = projetarOperacoesHarness(registros);

  function lerRevisoes() {
    const evento = idEventoAtual(banco);
    if (!evento) return eventoPadrao ? revisoesDoContexto({}) : null;
    return revisoesDoContexto({
      evento,
      fonte: tokenRevisaoEvento(banco.eventos.consultarEventoComRevisao(evento)?.revisao),
      acl: `acl:${banco.acesso.revisaoAtual()}`,
    });
  }

  /**
   * `destinos` (AUX e `principal`) e `canais` em uso são os candidatos locais da `mesa`, com rótulos
   * compartilháveis. Devolve também o catálogo reduzido às operações com ao menos um par concedido.
   */
  async function projetar({ pedido, mesa, destinos, canais, proprio } = {}) {
    if (typeof mesa !== 'string' || mesa.trim() === '') return { valido: false, erro: 'entrada_invalida' };
    const acesso = operacoesMesa.fabricaAcesso();
    const resultado = await projetarContextoPelaAcl({
      pedido, destinos, canais, proprio, lerRevisoes,
      operacoes: catalogo.map(({ id }) => id).filter((id) => !ajustes.includes(id)),
      operacoesDeCanal: ajustes.length ? [...ajustes, DESFAZER_AJUSTE] : [],
      async permite({ operacao, destino, canal }) {
        // Sem destino é operação de canal: a permissão é a própria, e o desfazer acompanha qualquer uma.
        const concessoes = destino === undefined
          ? (operacao === DESFAZER_AJUSTE ? ajustes : [operacao])
            .map((permissao) => ({ operacao: permissao, alvo: { mesa, canal } }))
          : concessoesDaOperacaoGenerica(operacao, { mesa, canal, saida: destino });
        for (const concessao of concessoes) {
          if (await acesso.permite({ ator: operacoesMesa.operador, ...concessao }) === true) return true;
        }
        return false;
      },
    });
    if (!resultado.valido) return resultado;
    const { operacoes, mapa, ...resto } = resultado;
    return {
      ...resto,
      mapa: { mesa, ...mapa },
      catalogo: structuredClone(catalogo.filter(({ id }) => operacoes.includes(id))),
    };
  }

  /** Confere se o evento e a ACL ainda são os da projeção. */
  function revalidar(revisoes) {
    const atuais = lerRevisoes();
    return atuais !== null && atuais.fonte === revisoes?.fonte && atuais.acl === revisoes?.acl;
  }

  /** Antes de um efeito: se o evento mudou desde a projeção, quem decide é o executor no evento novo. */
  function revalidarEfeito(revisoes) {
    const atuais = lerRevisoes();
    return atuais !== null && contextoPermiteSeguir(revisoes, atuais);
  }

  return Object.freeze({ projetar, revalidar, revalidarEfeito, lerRevisoes });
}
