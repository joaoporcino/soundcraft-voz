// Mapeamento puro de automix, nome do canal, dim, matriz e EQ gráfico. Não escreve: a emissão fica no adapter de escrita.
// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#porta-de-controles
import { BANDAS_EQ_GRAFICO } from "../../dominio/mesa/controle-mesa-saidas.js";
import {
  arredondar, campo, CHAVE, NIVEL, numeroDoAux, numeroDoCanal, numeroDoSubgrupo, PAN, recusa,
} from "./soundcraft-ui-controles-escalas.js";

const GRUPO_NA_MESA = Object.freeze({ nenhum: -1, a: 0, b: 1 });
const GRUPO_AUTOMIX = Object.freeze({
  limite: { tipo: "enum", opcoes: ["a", "b", "nenhum"] },
  ler: bruto => Object.keys(GRUPO_NA_MESA).find(grupo => GRUPO_NA_MESA[grupo] === bruto),
  bruto: valor => GRUPO_NA_MESA[valor],
});
const linear = (minimo, maximo, unidade, passo) => Object.freeze({
  limite: { tipo: "numero", unidade, minimo, maximo, passo },
  ler: bruto => bruto >= 0 && bruto <= 1 ? arredondar(bruto * (maximo - minimo) + minimo, 1) : undefined,
  bruto: valor => (valor - minimo) / (maximo - minimo),
});
const PESO_AUTOMIX = linear(-12, 12, "dB", 0.1);
const GANHO_DE_BANDA = linear(-15, 15, "dB", 0.1);

// Curva do fork para o tempo de resposta do automix (20 a 4000 ms), que ele não exporta.
const EXPOENTE = 3.0517;
const TEMPO_AUTOMIX = Object.freeze({
  limite: { tipo: "numero", unidade: "ms", minimo: 20, maximo: 4000, passo: 1 },
  ler: bruto => bruto >= 0 && bruto <= 1 ? Math.round(3980 * bruto ** EXPOENTE + 20) : undefined,
  bruto: valor => Math.floor(((valor - 20) / 3980) ** 0.32768620768751844 * 1e7) / 1e7,
});

/** Automix do canal: o fork escreve também no par estéreo. */
const automixDoCanal = (escala, parametro, tipo) => (alvo, leitura) => {
  const numero = numeroDoCanal(alvo.canal);
  if (!numero) return recusa("canal_nao_resolvido");
  const canais = leitura.vinculoCanal(numero);
  if (canais.vinculo === "desconhecido") return recusa("vinculo_desconhecido");
  return campo(escala, canais.numeros.map(lado => ({
    chave: `i.${lado - 1}.${parametro}`, alvo: { mesa: alvo.mesa, canal: `canal-${lado}` },
  })), { tipo, numero });
};

const daMesa = (escala, chave, emissor) => alvo => campo(escala, [{ chave, alvo: { mesa: alvo.mesa } }], emissor);

/** Curvas que o EQ gráfico escreve: o AUX e o seu par, ou a principal com os lados que a mesa tiver unidos. */
function curvasDe(alvo, leitura) {
  if (alvo.destino === "principal") {
    // O fork decide os lados pelo próprio estado; ele precisa coincidir com o observado.
    const unidas = leitura.numero("m.eq.linked");
    if (![0, 1].includes(unidas) || !leitura.coincide("m.eq.linked")) return recusa("vinculo_desconhecido");
    return {
      base: "m.eq", emissor: { principal: true, unidas: unidas === 1 },
      locais: parametro => ["l", "r"].map(lado => ({
        chave: `m.eq.peak.${lado}.${parametro}`, alvo: { mesa: alvo.mesa, destino: alvo.destino },
      })),
    };
  }
  const aux = numeroDoAux(alvo.destino);
  if (!aux) return recusa("saida_nao_resolvida");
  const par = leitura.vinculoAux(aux);
  if (par.vinculo === "desconhecido") return recusa("vinculo_desconhecido");
  return {
    emissor: { aux },
    bypass: par.numeros.map(lado => ({
      chave: `a.${lado - 1}.eq.bypass`, alvo: { mesa: alvo.mesa, destino: `aux-${lado}` },
    })),
    locais: parametro => par.numeros.map(lado => ({
      chave: `a.${lado - 1}.eq.peak.${parametro}`, alvo: { mesa: alvo.mesa, destino: `aux-${lado}` },
    })),
  };
}

function bypassDoEq(alvo, leitura) {
  const curvas = curvasDe(alvo, leitura);
  if (curvas.motivo) return curvas;
  const locais = curvas.bypass ?? [{ chave: "m.eq.bypass", alvo: { mesa: alvo.mesa, destino: alvo.destino } }];
  return campo(CHAVE, locais, { tipo: "eq_grafico_bypass", ...curvas.emissor });
}

const bandaDoEq = banda => (alvo, leitura) => {
  const curvas = curvasDe(alvo, leitura);
  if (curvas.motivo) return curvas;
  return campo(GANHO_DE_BANDA, curvas.locais(banda - 1), { tipo: "eq_grafico_banda", banda, ...curvas.emissor });
};

/** Nome como a mesa o guarda; o fork escreve somente no canal pedido. */
const NOME = Object.freeze({
  limite: { tipo: "texto", maximo: 20 }, origem: "texto", ler: valor => valor, bruto: valor => valor,
});
function nomeDoCanal(alvo) {
  const numero = numeroDoCanal(alvo.canal);
  if (!numero) return recusa("canal_nao_resolvido");
  return campo(NOME, [{ chave: `i.${numero - 1}.name`, alvo: { mesa: alvo.mesa, canal: alvo.canal } }],
    { tipo: "nome_canal", numero });
}

/** Modo de um AUX: o fork troca também o par. */
function modoDaMatriz(alvo, leitura) {
  const aux = numeroDoAux(alvo.saida);
  if (!aux) return recusa("saida_nao_resolvida");
  const par = leitura.vinculoAux(aux);
  if (par.vinculo === "desconhecido") return recusa("vinculo_desconhecido");
  return campo(CHAVE, par.numeros.map(lado => ({
    chave: `a.${lado - 1}.matrix`, alvo: { mesa: alvo.mesa, saida: `aux-${lado}` },
  })), { tipo: "modo_matriz", aux });
}

/** Prefixos das chaves da fonte: ela e, no AUX em par, o outro lado. */
function fonteDaMatriz(fonte, buses, leitura) {
  if (fonte === "principal") return { tipo: "master", prefixos: ["m"] };
  const sub = numeroDoSubgrupo(fonte);
  if (sub) return { tipo: "sub", numero: sub, prefixos: [`s.${sub - 1}`] };
  const aux = numeroDoAux(fonte);
  if (!aux || buses.includes(aux)) return recusa("fonte_invalida");
  const modo = leitura.numero(`a.${aux - 1}.matrix`);
  if (modo !== 0) return recusa(modo === 1 ? "fonte_em_modo_matriz" : "vinculo_desconhecido");
  const par = leitura.vinculoAux(aux);
  if (par.vinculo === "desconhecido") return recusa("vinculo_desconhecido");
  return { tipo: "aux", numero: aux, prefixos: par.numeros.map(lado => `a.${lado - 1}`) };
}

/** O pan alcança só o par do bus; o resto, também o par da fonte. */
const naMatriz = (escala, parametro, metodo) => (alvo, leitura) => {
  const aux = numeroDoAux(alvo.saida);
  if (!aux) return recusa("saida_nao_resolvida");
  const modo = leitura.numero(`a.${aux - 1}.matrix`);
  if (modo !== 1) return recusa(modo === 0 ? "aux_fora_do_modo_matriz" : "vinculo_desconhecido");
  const bus = leitura.vinculoAux(aux);
  if (bus.vinculo === "desconhecido") return recusa("vinculo_desconhecido");
  if (parametro === "pan" && bus.vinculo !== "vinculado") return recusa("aux_sem_par_estereo");
  const fonte = fonteDaMatriz(alvo.fonte, bus.numeros, leitura);
  if (fonte.motivo) return fonte;
  const prefixos = parametro === "pan" ? fonte.prefixos.slice(0, 1) : fonte.prefixos;
  return campo(escala, prefixos.flatMap(prefixo => bus.numeros.map(lado => ({
    chave: `${prefixo}.mtx.${lado - 1}.${parametro}`,
    alvo: { mesa: alvo.mesa, saida: `aux-${lado}`, fonte: alvo.fonte },
  }))), { tipo: "matriz", metodo, aux, fonte: fonte.tipo, numero: fonte.numero });
};

export const CAMPOS_SAIDAS = Object.freeze({
  nome_canal: { nome: nomeDoCanal },
  dim: { ligado: daMesa(CHAVE, "m.dim", { tipo: "dim" }) },
  modo_matriz: { matriz: modoDaMatriz },
  envio_matriz: {
    "nivel-db": naMatriz(NIVEL, "value", "setFaderLevel"),
    mute: naMatriz(CHAVE, "mute", "setMute"),
    "pos-processamento": naMatriz(CHAVE, "postproc", "setPostProc"),
  },
  pan_matriz: { posicao: naMatriz(PAN, "pan", "setPan") },
  automix_canal: {
    "grupo-automix": automixDoCanal(GRUPO_AUTOMIX, "amixgroup", "automix_grupo"),
    "peso-db": automixDoCanal(PESO_AUTOMIX, "amix", "automix_peso"),
  },
  automix_mesa: {
    "grupo-a-ligado": daMesa(CHAVE, "automix.a.on", { tipo: "automix_ligado", grupo: "a" }),
    "grupo-b-ligado": daMesa(CHAVE, "automix.b.on", { tipo: "automix_ligado", grupo: "b" }),
    "tempo-resposta-ms": daMesa(TEMPO_AUTOMIX, "automix.time", { tipo: "automix_tempo" }),
  },
  eq_grafico: {
    bypass: bypassDoEq,
    ...Object.fromEntries(Array.from({ length: BANDAS_EQ_GRAFICO }, (_, indice) =>
      [`banda${indice + 1}-ganho-db`, bandaDoEq(indice + 1)])),
  },
});
