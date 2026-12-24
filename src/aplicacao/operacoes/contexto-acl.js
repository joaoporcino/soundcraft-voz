import { CONTROLES_MESA, GRUPOS_MUTE } from '../../dominio/mesa/controle-mesa.js';
import { FONTES_MATRIZ } from '../../dominio/mesa/controle-mesa-saidas.js';
import { AJUSTES_PROCESSAMENTO } from '../../dominio/mesa/processamento-canal.js';
import { projetarContextoPelaAcl } from '../../harness/projetar-contexto-acl.js';
import { projetarOperacoesHarness } from '../../harness/projetar-catalogo.js';
import { criarCatalogoOperacoesMesa } from './catalogo-operacoes-mesa.js';
import { contextoPermiteSeguir } from '../casos-de-uso/acesso/index.js';
import {
  concessoesDaOperacaoGenerica, DESFAZER_AJUSTE, OPERACOES_GENERICAS, SAIDA_CANAL,
} from './executor-operacoes-mesa.js';

const EFEITOS = Object.freeze(['fx-1', 'fx-2', 'fx-3', 'fx-4']);
const AUXES = Object.freeze(Array.from({ length: 10 }, (_, indice) => `aux-${indice + 1}`));
const DA_MATRIZ = Object.freeze(['saida_matriz', 'envio_matriz']);
const controlesDe = (...tipos) => Object.values(CONTROLES_MESA)
  .filter(({ alvo }) => tipos.includes(alvo)).map(({ operacao }) => operacao);
const tipoDoControle = (id) => Object.values(CONTROLES_MESA).find(({ operacao }) => operacao === id)?.alvo;

/**
 * Liga a projeção do contexto ao autor, à ACL persistida e ao catálogo comum da composição de mesa,
 * os mesmos usados pelo executor. O autor é o operador confiável da composição: o pedido não o informa.
 */
export function criarComposicaoContextoAcl({ banco, operacoesMesa, processamentos = false, controles = false } = {}) {
  if (!banco?.acesso || !banco?.eventos) throw new TypeError('banco local com acesso e eventos deve ser fornecido');
  if (typeof operacoesMesa?.fabricaAcesso !== 'function') throw new TypeError('composição de mesa deve ser fornecida');
  // Os processamentos só entram quando a composição também leva a porta deles à fila.
  const ajustes = processamentos ? AJUSTES_PROCESSAMENTO : [];
  const deControle = controles
    ? controlesDe('canal', 'envio', 'envio_fx', 'efeito', 'grupo', 'mixagem', 'mesa', ...DA_MATRIZ) : [];
  const deCanal = controles ? [...ajustes, ...controlesDe('canal', 'envio_fx')] : ajustes;
  const deMesa = controles ? controlesDe('efeito', 'grupo', 'mesa', ...DA_MATRIZ) : [];
  const deDestino = controles ? controlesDe('mixagem') : [];
  const registros = criarCatalogoOperacoesMesa().filter(({ id, exposicao }) => exposicao.harness
    && (OPERACOES_GENERICAS.includes(id) || ajustes.includes(id) || deControle.includes(id)));
  const catalogo = projetarOperacoesHarness(registros);

  const { fabricaAcesso, operador } = operacoesMesa;
  function lerRevisoes() {
    try {
      return fabricaAcesso.retratar(operador).revisoes;
    } catch {
      return null;
    }
  }

  /**
   * As concessões que bastam para oferecer a operação no alvo perguntado; o executor confere de novo o alvo
   * exato e tudo o que a escrita alcança.
   */
  function concessoesExigidas({ operacao, destino, canal }, mesa) {
    const com = (alvo) => [{ operacao, alvo }];
    const tipo = tipoDoControle(operacao);
    if (tipo === 'envio') {
      return destino === undefined || destino === SAIDA_CANAL ? [] : com({ mesa, canal, saida: destino });
    }
    if (tipo === 'envio_fx') return EFEITOS.flatMap((efeito) => com({ mesa, canal, efeito }));
    if (tipo === 'efeito') return EFEITOS.flatMap((efeito) => com({ mesa, efeito }));
    if (tipo === 'grupo') return GRUPOS_MUTE.flatMap((grupo) => com({ mesa, grupo }));
    if (tipo === 'mesa') return com({ mesa });
    if (tipo === 'mixagem') return destino === undefined ? [] : com({ mesa, destino });
    if (tipo === 'saida_matriz') return AUXES.flatMap((saida) => com({ mesa, saida }));
    if (tipo === 'envio_matriz') {
      return AUXES.flatMap((saida) => FONTES_MATRIZ.flatMap((fonte) => com({ mesa, saida, fonte })));
    }
    if (destino !== undefined) return concessoesDaOperacaoGenerica(operacao, { mesa, canal, saida: destino });
    // Sem destino é operação de canal: a permissão é a própria, e o desfazer acompanha qualquer uma.
    return (operacao === DESFAZER_AJUSTE ? deCanal.filter((id) => tipoDoControle(id) !== 'envio_fx') : [operacao])
      .map((permissao) => ({ operacao: permissao, alvo: { mesa, canal } }));
  }

  /**
   * `destinos` (AUX e `principal`) e `canais` em uso são os candidatos locais da `mesa`, com rótulos
   * compartilháveis. Devolve também o catálogo reduzido às operações com ao menos um par concedido.
   */
  async function projetar({ pedido, mesa, destinos, canais, proprio, projetarAlvos } = {}) {
    if (typeof mesa !== 'string' || mesa.trim() === '') return { valido: false, erro: 'entrada_invalida' };
    let acesso;
    try {
      acesso = fabricaAcesso.retratar?.(operador, projetarAlvos) ?? fabricaAcesso();
    } catch {
      return { valido: false, erro: 'indisponivel' };
    }
    if (projetarAlvos) {
      ({ destinos, canais, proprio } = acesso.alvos);
    } else if (acesso.proprios?.saidas.length && banco.relacoesCadastro) {
      proprio = acesso.proprios.saidas.find((item) => item.mesa === mesa)?.saida;
    }

    // A matriz tem muitos alvos para conferir na ACL: só entra quando o pedido fala nela.
    const daMesa = /matriz/i.test(String(pedido)) ? deMesa
      : deMesa.filter((id) => !DA_MATRIZ.includes(tipoDoControle(id)));
    const resultado = await projetarContextoPelaAcl({
      pedido, destinos, canais, proprio,
      lerRevisoes: () => acesso.revisoes ?? { fonte: 'terminal', acl: 'terminal' },
      operacoes: catalogo.map(({ id }) => id)
        .filter((id) => !deCanal.includes(id) && !deMesa.includes(id) && !deDestino.includes(id)),
      operacoesDeCanal: deCanal.length ? [...deCanal, DESFAZER_AJUSTE] : [],
      operacoesDeDestino: deDestino,
      operacoesDeMesa: daMesa,
      async permite({ operacao, destino, canal }) {
        const concessoes = concessoesExigidas({ operacao, destino, canal }, mesa);
        for (const concessao of concessoes) {
          if (await acesso.permite({ ator: operador, ...concessao }) === true) return true;
        }
        return false;
      },
    });
    if (!resultado.valido) return resultado;
    if (acesso.revisoes && !revalidar(acesso.revisoes)) return { valido: false, erro: 'conflito' };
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
