import {
  CONTROLES_MESA, ALVOS_CONTROLE, motivoControleInvalido, motivoForaDoControle,
} from '../../../dominio/mesa/controle-mesa.js';
import { executarAjusteConfirmado, textoNaoVazio } from './apoio/ajuste-confirmado.js';

/** Motivos do adapter que dizem que o alvo existe, mas a escrita dele não pode ser delimitada. */
const DE_ESCOPO = Object.freeze([
  'vinculo_desconhecido', 'roteamento_desconhecido', 'aux_sem_par_estereo', 'aux_em_modo_matriz',
  'aux_fora_do_modo_matriz', 'fonte_em_modo_matriz',
]);

/** Só há desfazer quando os locais alcançados tinham o mesmo valor e ele pode ser pedido de volta. */
function valoresAnteriores(campos, nomes, definicoes) {
  const anteriores = {};
  for (const nome of nomes) {
    const { lidos } = campos[nome];
    if (lidos.some((lido) => lido !== lidos[0]) || motivoForaDoControle(lidos[0], campos[nome].limite)
      || (definicoes[nome].canonico && definicoes[nome].canonico(lidos[0]) !== lidos[0])) return undefined;
    anteriores[nome] = lidos[0];
  }
  return anteriores;
}

/** Alvos distintos que a escrita alcança, na ordem em que o adapter os devolve. */
function alvosAfetados(campos, nomes) {
  const alvos = new Map();
  for (const nome of nomes) for (const alvo of campos[nome].alvos) alvos.set(JSON.stringify(alvo), alvo);
  return [...alvos.values()];
}

/**
 * Ajusta um controle de canal, envio, efeito ou grupo de mute: lê, confere o limite do adapter, autoriza
 * tudo o que a escrita alcança e só então aplica pela porta, que confirma pela leitura. Com
 * `revisaoEsperada`, os valores são os anteriores de um desfazer.
 */
export async function ajustarControle(
  { alvo, controle, valores, revisaoEsperada, sinal } = {},
  { permite, mesa },
) {
  if (!Object.hasOwn(CONTROLES_MESA, controle)) return { estado: 'invalido', motivo: 'controle_desconhecido' };
  const chaves = ALVOS_CONTROLE[CONTROLES_MESA[controle].alvo];
  if (!chaves.every((chave) => textoNaoVazio(alvo?.[chave]))) return { estado: 'invalido' };
  const destino = Object.fromEntries(chaves.map((chave) => [chave, alvo[chave]]));
  const desfazendo = revisaoEsperada !== undefined;
  const malformado = desfazendo ? null : motivoControleInvalido(controle, valores);
  if (malformado) return { estado: 'invalido', motivo: malformado };
  // As condições do pedido são conferidas contra o que foi lido, e não são escritas.
  const { campos: definicoes, semDesfazer } = CONTROLES_MESA[controle];
  const condicoes = Object.entries(valores).filter(([nome]) => definicoes[nome]?.condicao);
  const pedido = Object.fromEntries(Object.entries(valores).filter(([nome]) => !definicoes[nome]?.condicao)
    .map(([nome, valor]) => [nome, !desfazendo && definicoes[nome]?.canonico?.(valor) || valor]));
  const nomes = Object.keys(pedido);
  const item = { nome: controle, controle, alvo: destino };
  const recusar = (resultado) => ({ resultado });

  function planejar(retrato) {
    const lido = retrato.itens?.[controle];
    if (!lido?.campos) {
      const motivo = lido?.motivo ?? 'leitura_falhou';
      return recusar({ estado: DE_ESCOPO.includes(motivo) ? 'escopo_negado' : 'indisponivel', motivo });
    }
    for (const [nome, esperado] of condicoes) {
      if (lido.contexto?.[nome] !== esperado) {
        return recusar({ estado: 'invalido', motivo: `${nome}_divergente`, campo: nome });
      }
    }
    for (const nome of nomes) {
      const campo = lido.campos[nome];
      if (!campo?.limite) return recusar({ estado: 'invalido', motivo: 'campo_sem_mapeamento', campo: nome });
      const motivo = motivoForaDoControle(pedido[nome], campo.limite, pedido);
      if (motivo) return recusar({ estado: 'invalido', motivo, campo: nome });
      if (!campo.lidos.length || campo.lidos.includes(undefined)) {
        return recusar({ estado: 'indisponivel', motivo: 'valor_atual_desconhecido' });
      }
    }
    const alvos = alvosAfetados(lido.campos, nomes);
    return {
      alvos,
      revisao: retrato.revisao,
      pedido: { item, valores: { ...pedido }, revisao: retrato.revisao },
      anteriores: semDesfazer ? undefined : valoresAnteriores(lido.campos, nomes, definicoes),
      extras: alvos.length > 1 ? { afetados: alvos } : {},
    };
  }

  const resultado = await executarAjusteConfirmado({
    alvoInicial: destino, observar: () => mesa.observarControles({ itens: [item] }), planejar,
    aplicar: (efeito) => mesa.aplicarControle(efeito), permite, sinal, revisaoEsperada,
  });
  // Só quando algo foi ou pode ter sido emitido a resposta avisa que não há volta.
  return semDesfazer && ['aplicado_simulado', 'resultado_desconhecido'].includes(resultado.estado)
    ? { ...resultado, sem_desfazer: true } : resultado;
}
