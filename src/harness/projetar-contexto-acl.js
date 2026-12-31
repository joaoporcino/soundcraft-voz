/**
 * Política de contexto do loop de voz e texto: o provedor só recebe os pares (destino, canal) que a
 * ACL concede ao autor do pedido, com IDs opacos por pedido. Quem decide o que é concedido é o
 * `permite` injetado; aqui não há perfil, papel nem regra sobre a master.
 */
import { rotuloComparavel } from '../dominio/voz/rotulo-comparavel.js';

const texto = (valor) => typeof valor === 'string' && valor.trim() !== '';
const textos = (valor) => Array.isArray(valor) && valor.every(texto) && new Set(valor).size === valor.length;
const recusado = (erro) => ({ valido: false, erro });

function itens(valor) {
  if (!Array.isArray(valor)) return null;
  const copia = valor.map((item) => ({
    id: item?.id, rotulo: item?.rotulo, ...(Number.isInteger(item?.numero) ? { numero: item.numero } : {}),
  }));
  if (!copia.every(({ id, rotulo }) => texto(id) && texto(rotulo))) return null;
  return new Set(copia.map(({ id }) => id)).size === copia.length ? copia : null;
}

const repetido = (lista) => new Set(lista.map(({ rotulo }) => rotuloComparavel(rotulo))).size !== lista.length;

async function revisoes(lerRevisoes) {
  const lidas = await lerRevisoes();
  return texto(lidas?.fonte) && texto(lidas?.acl)
    ? { fonte: lidas.fonte, acl: lidas.acl, ...(lidas.origem_entrada === true && { origem_entrada: true }) } : null;
}

/** Numera só o que entrou: a posição do ID não revela o que foi negado. */
function opacos(lista, prefixo) {
  return new Map(lista.map((item, indice) => [item.id, `${prefixo}${indice + 1}`]));
}

/** Um grupo por destino e conjunto de operações: cada grupo lista apenas o que foi concedido. */
function agrupar(pares, idDestino, idCanal) {
  const grupos = new Map();
  for (const { destino, canal, operacoes } of pares) {
    const chave = JSON.stringify([destino.id, operacoes]);
    if (!grupos.has(chave)) grupos.set(chave, { destino: idDestino.get(destino.id), canais: [], operacoes: [...operacoes] });
    grupos.get(chave).canais.push(idCanal.get(canal.id));
  }
  return [...grupos.values()];
}

function agruparNaSaida(naSaida, idDestino) {
  const grupos = new Map();
  for (const { destino, operacoes } of naSaida) {
    const chave = JSON.stringify(operacoes);
    if (!grupos.has(chave)) grupos.set(chave, { destinos: [], operacoes: [...operacoes] });
    grupos.get(chave).destinos.push(idDestino.get(destino.id));
  }
  return [...grupos.values()];
}

function agruparNoCanal(noCanal, idCanal) {
  const grupos = new Map();
  for (const { canal, operacoes } of noCanal) {
    const chave = JSON.stringify(operacoes);
    if (!grupos.has(chave)) grupos.set(chave, { canais: [], operacoes: [...operacoes] });
    grupos.get(chave).canais.push(idCanal.get(canal.id));
  }
  return [...grupos.values()];
}

/**
 * `canais` são os candidatos que o chamador considera em uso (a definição geral é a PU-31): esta
 * função não filtra uso. `proprio` é o ID do retorno da pessoa conforme o cadastro e não concede acesso.
 * `permite({ operacao, destino, canal })` precisa devolver literalmente `true`.
 * `operacoesDeCanal` não têm destino: `permite` as recebe sem ele, e elas saem em `permitidosNoCanal`, com o
 * `numero` do canal. `operacoesDeDestino` não têm canal: `permite` as recebe sem ele, e elas saem em
 * `permitidosNaSaida`. `operacoesDeMesa` não têm destino nem canal e saem em `permitidosSemCanal`.
 * O `mapa` e as `revisoes` ficam locais; somente `projecao` pode sair.
 */
export async function projetarContextoPelaAcl(entrada = {}) {
  let pedido, destinos, canais, operacoes, deCanal, deMesa, deDestino, proprio, permite, lerRevisoes;
  try {
    ({ pedido, proprio, permite, lerRevisoes } = entrada);
    destinos = itens(entrada.destinos);
    canais = itens(entrada.canais);
    operacoes = textos(entrada.operacoes) ? [...entrada.operacoes] : null;
    const informadas = entrada.operacoesDeCanal ?? [];
    deCanal = textos(informadas) ? [...informadas] : null;
    const semCanal = entrada.operacoesDeMesa ?? [];
    deMesa = textos(semCanal) ? [...semCanal] : null;
    const naSaidaSemCanal = entrada.operacoesDeDestino ?? [];
    deDestino = textos(naSaidaSemCanal) ? [...naSaidaSemCanal] : null;
    if (!texto(pedido) || !destinos || !canais || !operacoes || !deCanal || !deMesa || !deDestino || (proprio !== undefined && !texto(proprio))
      || typeof permite !== 'function' || typeof lerRevisoes !== 'function') return recusado('entrada_invalida');
  } catch { return recusado('entrada_invalida'); }

  try {
    const antes = await revisoes(lerRevisoes);
    if (!antes) return recusado('indisponivel');
    const pares = [];
    for (const destino of destinos) {
      for (const canal of canais) {
        const concedidas = [];
        for (const operacao of operacoes) {
          if (await permite({ operacao, destino: destino.id, canal: canal.id }) === true) concedidas.push(operacao);
        }
        if (concedidas.length) pares.push({ destino, canal, operacoes: concedidas });
      }
    }
    const noCanal = [];
    for (const canal of canais) {
      const concedidas = [];
      for (const operacao of deCanal) {
        if (await permite({ operacao, canal: canal.id }) === true) concedidas.push(operacao);
      }
      if (concedidas.length) noCanal.push({ canal, operacoes: concedidas });
    }
    const naSaida = [];
    for (const destino of destinos) {
      const concedidas = [];
      for (const operacao of deDestino) {
        if (await permite({ operacao, destino: destino.id }) === true) concedidas.push(operacao);
      }
      if (concedidas.length) naSaida.push({ destino, operacoes: concedidas });
    }
    const naMesa = [];
    for (const operacao of deMesa) {
      if (await permite({ operacao }) === true) naMesa.push(operacao);
    }
    const depois = await revisoes(lerRevisoes);
    if (!depois) return recusado('indisponivel');
    if (antes.fonte !== depois.fonte || antes.acl !== depois.acl || antes.origem_entrada !== depois.origem_entrada) return recusado('conflito');
    if (!pares.length && !noCanal.length && !naMesa.length && !naSaida.length) return recusado('nada_concedido');

    const visiveis = destinos.filter((destino) => [...pares, ...naSaida].some((par) => par.destino === destino));
    const numerados = new Set(noCanal.map(({ canal }) => canal));
    const usados = canais.filter((canal) => numerados.has(canal) || pares.some((par) => par.canal === canal));
    if (repetido(visiveis) || repetido(usados)) return recusado('rotulo_ambiguo');
    const idDestino = opacos(visiveis, 'd');
    const idCanal = opacos(usados, 'c');
    const inverter = (mapa) => Object.fromEntries([...mapa].map(([local, opaco]) => [opaco, local]));
    return {
      valido: true,
      projecao: {
        pedido,
        destinos: visiveis.map(({ id, rotulo }) => ({
          id: idDestino.get(id), rotulo, ...(id === proprio ? { proprio: true } : {}),
        })),
        canais: usados.map((canal) => ({
          id: idCanal.get(canal.id), rotulo: canal.rotulo,
          ...(numerados.has(canal) && canal.numero !== undefined ? { numero: canal.numero } : {}),
        })),
        permitidos: agrupar(pares, idDestino, idCanal),
        ...(noCanal.length ? { permitidosNoCanal: agruparNoCanal(noCanal, idCanal) } : {}),
        ...(naSaida.length ? { permitidosNaSaida: agruparNaSaida(naSaida, idDestino) } : {}),
        ...(naMesa.length ? { permitidosSemCanal: naMesa } : {}),
        plano: [],
      },
      mapa: { destinos: inverter(idDestino), canais: inverter(idCanal) },
      operacoes: [...new Set([...operacoes, ...deCanal, ...deMesa, ...deDestino])]
        .filter((operacao) => naMesa.includes(operacao)
          || [...pares, ...noCanal, ...naSaida].some((par) => par.operacoes.includes(operacao))),
      revisoes: depois,
    };
  } catch {
    return recusado('indisponivel');
  }
}
