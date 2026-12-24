// Mapeamento puro dos controles de canal, envio, efeito e grupo de mute: onde cada campo mora na mesa, quem a
// escrita alcança, a faixa, o passo e a conversão. Não escreve: a emissão fica no adapter de escrita.
// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#porta-de-controles
import { DBToFaderValue, faderValueToDB } from "soundcraft-ui-fork";
import { ALGORITMOS_FX, CONTROLES_MESA } from "../../dominio/mesa/controle-mesa.js";

const ENTRADAS = 24;
const AUXILIARES = 10;
// Entradas físicas com pré-amplificador da Ui24R (`hw.0` a `hw.19`).
const ENTRADAS_FISICAS = 20;

const indiceDe = (prefixo, maximo) => valor => {
  const numero = Number(new RegExp(`^${prefixo}-([1-9]\\d?)$`).exec(valor ?? "")?.[1]);
  return numero <= maximo ? numero : null;
};
const numeroDoCanal = indiceDe("canal", ENTRADAS);
const numeroDoAux = indiceDe("aux", AUXILIARES);
const numeroDoEfeito = indiceDe("fx", 4);

const arredondar = (valor, casas) => Number(valor.toFixed(casas)) + 0;
const tresCasas = valor => Math.round((valor + 2 ** -52) * 1000) / 1000;

// Cada escala diz como o valor físico vira o número enviado e como o número lido volta.
const CHAVE = Object.freeze({
  limite: { tipo: "booleano" },
  ler: bruto => bruto === 0 ? false : bruto === 1 ? true : undefined,
  bruto: Number,
});
const PAN = Object.freeze({
  limite: { tipo: "numero", unidade: "posição", minimo: -100, maximo: 100, passo: 0.2 },
  ler: bruto => bruto >= 0 && bruto <= 1 ? arredondar(tresCasas(bruto) * 200 - 100, 1) : undefined,
  // O fork arredonda o pan a três casas antes de enviar.
  bruto: valor => tresCasas((valor + 100) / 200),
});

const NIVEL = Object.freeze({
  limite: { tipo: "numero", unidade: "dB", minimo: -90, maximo: 10, passo: 0.1, silencio: true },
  ler: bruto => {
    if (!(bruto >= 0 && bruto <= 1)) return undefined;
    const db = faderValueToDB(bruto);
    return db === -Infinity ? "-infinito" : db;
  },
  bruto: valor => valor === "-infinito" ? 0 : DBToFaderValue(valor),
});
const PARAMETRO = Object.freeze({
  limite: { tipo: "numero", unidade: "linear", minimo: 0, maximo: 1, passo: 0.001 },
  ler: bruto => bruto >= 0 && bruto <= 1 ? arredondar(bruto, 3) : undefined,
  bruto: valor => valor,
});
const BPM = Object.freeze({
  limite: { tipo: "numero", unidade: "BPM", minimo: 20, maximo: 400, passo: 1 },
  ler: bruto => Number.isInteger(bruto) && bruto >= 20 && bruto <= 400 ? bruto : undefined,
  bruto: valor => Math.round(valor),
});

// Bit de cada grupo na máscara `mgmask`; 23 e 22 são MUTE ALL e MUTE FX.
const BIT_DO_GRUPO = Object.freeze({ 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, todos: 23, efeitos: 22 });
const grupoNaMascara = bit => ({
  limite: { tipo: "booleano" },
  ler: mascara => Number.isSafeInteger(mascara) && mascara >= 0 ? (mascara & 1 << bit) !== 0 : undefined,
  // Só o bit do grupo muda; os demais saem como foram lidos.
  bruto: (valor, mascara) => valor ? mascara | 1 << bit : mascara & ~(1 << bit),
});

const GANHO = Object.freeze({
  limite: { tipo: "numero", unidade: "dB", minimo: -6, maximo: 57, passo: 0.1 },
  ler: bruto => bruto >= 0 && bruto <= 1 ? arredondar(bruto * 63 - 6, 1) : undefined,
  bruto: valor => (valor + 6) / 63,
});
const ATRASO = Object.freeze({
  limite: { tipo: "numero", unidade: "ms", minimo: 0, maximo: 250, passo: 0.1 },
  ler: bruto => bruto >= 0 && bruto <= 0.25 ? arredondar(bruto * 1000, 1) : undefined,
  bruto: valor => valor / 1000,
});

const campo = (escala, locais, emissor, contexto) => ({
  ...escala, limite: { ...escala.limite }, locais, emissor, contexto,
});
const recusa = motivo => ({ motivo });

/** Envio AUX: exige aux fora do modo matriz e vínculo conhecido do aux; devolve os auxiliares do par. */
function auxiliaresDe(numero, leitura) {
  const matriz = leitura.numero(`a.${numero - 1}.matrix`);
  if (matriz === 1) return recusa("aux_em_modo_matriz");
  if (matriz !== 0) return recusa("vinculo_desconhecido");
  const { vinculo, numeros } = leitura.vinculoAux(numero);
  return vinculo === "desconhecido" ? recusa("vinculo_desconhecido") : { vinculo, numeros };
}

function canalEAux(alvo) {
  const canal = numeroDoCanal(alvo.canal);
  if (!canal) return recusa("canal_nao_resolvido");
  const aux = numeroDoAux(alvo.saida);
  return aux ? { canal, aux } : recusa("saida_nao_resolvida");
}

const chaveEnvio = (canal, aux, parametro) => `i.${canal - 1}.aux.${aux - 1}.${parametro}`;
const alvoDeEnvio = (alvo, canal, aux) => ({ mesa: alvo.mesa, canal: `canal-${canal}`, saida: `aux-${aux}` });

/** Envio do canal para um efeito: o fork escreve também no par do canal. */
const envioParaEfeito = (escala, parametro, tipo) => (alvo, leitura) => {
  const canal = numeroDoCanal(alvo.canal);
  if (!canal) return recusa("canal_nao_resolvido");
  const efeito = numeroDoEfeito(alvo.efeito);
  if (!efeito) return recusa("efeito_nao_resolvido");
  const canais = leitura.vinculoCanal(canal);
  if (canais.vinculo === "desconhecido") return recusa("vinculo_desconhecido");
  return campo(escala, canais.numeros.map(numero => ({
    chave: `i.${numero - 1}.fx.${efeito - 1}.${parametro}`,
    alvo: { mesa: alvo.mesa, canal: `canal-${numero}`, efeito: alvo.efeito },
  })), { tipo, numero: canal, efeito });
};

const localDoEfeito = (alvo, efeito, parametro) =>
  [{ chave: `f.${efeito - 1}.${parametro}`, alvo: { mesa: alvo.mesa, efeito: alvo.efeito } }];

/** Retorno e processador: valem para o efeito inteiro. `algoritmo` é o observado na mesa. */
function doEfeito(montar) {
  return (alvo, leitura) => {
    const efeito = numeroDoEfeito(alvo.efeito);
    return efeito ? montar(alvo, efeito, leitura) : recusa("efeito_nao_resolvido");
  };
}
const algoritmoDe = (efeito, leitura) => ALGORITMOS_FX[leitura.numero(`f.${efeito - 1}.fxtype`)];
const retorno = (escala, parametro, tipo) => doEfeito((alvo, efeito) =>
  campo(escala, localDoEfeito(alvo, efeito, parametro), { tipo, efeito }));

const PARAMETROS_DO_PROCESSADOR = Object.fromEntries([1, 2, 3, 4, 5, 6].map(posicao => [`parametro${posicao}`,
  doEfeito((alvo, efeito, leitura) => {
    const algoritmo = algoritmoDe(efeito, leitura);
    if (!algoritmo) return recusa("algoritmo_desconhecido");
    return campo(PARAMETRO, localDoEfeito(alvo, efeito, `par${posicao}`),
      { tipo: "parametro_fx", efeito, posicao }, { algoritmo });
  })]));

/** Parâmetro do próprio canal: o fork escreve somente no canal pedido, mesmo em par estéreo. */
const soNoCanal = (escala, parametro, tipo) => (alvo) => {
  const numero = numeroDoCanal(alvo.canal);
  if (!numero) return recusa("canal_nao_resolvido");
  return campo(escala, [{ chave: `i.${numero - 1}.${parametro}`, alvo: { mesa: alvo.mesa, canal: alvo.canal } }],
    { tipo, numero });
};

/**
 * Pré-amplificador: a escrita é na entrada física que o patch liga ao canal, e alcança todo canal ligado à
 * mesma entrada. O par estéreo não é escrito junto, a menos que use a mesma entrada.
 */
const naEntradaFisica = (escala, parametro, tipo) => (alvo, leitura) => {
  const numero = numeroDoCanal(alvo.canal);
  if (!numero) return recusa("canal_nao_resolvido");
  const origens = Array.from({ length: ENTRADAS }, (_, indice) => leitura.texto(`i.${indice}.src`));
  if (origens.includes(undefined)) return recusa("roteamento_desconhecido");
  const origem = origens[numero - 1];
  const entrada = Number(/^hw\.(\d\d?)$/.exec(origem)?.[1]);
  if (!(entrada < ENTRADAS_FISICAS)) return recusa("sem_entrada_fisica");
  const outros = origens.flatMap((outra, indice) => outra === origem && indice !== numero - 1 ? [indice + 1] : []);
  return campo(escala, [numero, ...outros].map(canal => ({
    chave: `hw.${entrada}.${parametro}`, alvo: { mesa: alvo.mesa, canal: `canal-${canal}` },
  })), { tipo, entrada: entrada + 1 });
};

const CAMPOS = Object.freeze({
  ganho_canal: { "ganho-db": naEntradaFisica(GANHO, "gain", "ganho") },
  phantom_canal: { ligado: naEntradaFisica(CHAVE, "phantom", "phantom") },
  delay_canal: { "atraso-ms": soNoCanal(ATRASO, "delay", "delay") },
  inversao_canal: { invertido: soNoCanal(CHAVE, "invert", "inversao") },
  solo_canal: {
    solo(alvo, leitura) {
      const numero = numeroDoCanal(alvo.canal);
      if (!numero) return recusa("canal_nao_resolvido");
      const canais = leitura.vinculoCanal(numero);
      if (canais.vinculo === "desconhecido") return recusa("vinculo_desconhecido");
      return campo(CHAVE, canais.numeros.map(lado => ({
        chave: `i.${lado - 1}.solo`, alvo: { mesa: alvo.mesa, canal: `canal-${lado}` },
      })), { tipo: "solo", numero });
    },
  },
  grupo_mute: {
    mute(alvo, leitura) {
      if (!Object.hasOwn(BIT_DO_GRUPO, alvo.grupo)) return recusa("grupo_nao_resolvido");
      // O fork calcula a máscara nova pelo próprio estado; ele precisa coincidir com o observado.
      if (!leitura.coincide("mgmask")) return recusa("estado_divergente");
      const grupo = { todos: "all", efeitos: "fx" }[alvo.grupo] ?? Number(alvo.grupo);
      return campo(grupoNaMascara(BIT_DO_GRUPO[alvo.grupo]),
        [{ chave: "mgmask", alvo: { mesa: alvo.mesa, grupo: alvo.grupo } }], { tipo: "grupo_mute", grupo });
    },
  },
  nivel_envio_fx: { "nivel-db": envioParaEfeito(NIVEL, "value", "nivel_envio_fx") },
  mute_envio_fx: { mute: envioParaEfeito(CHAVE, "mute", "mute_envio_fx") },
  prepos_envio_fx: { pos: envioParaEfeito(CHAVE, "post", "post_envio_fx") },
  nivel_retorno_fx: { "nivel-db": retorno(NIVEL, "mix", "nivel_retorno_fx") },
  mute_retorno_fx: { mute: retorno(CHAVE, "mute", "mute_retorno_fx") },
  parametros_fx: PARAMETROS_DO_PROCESSADOR,
  bpm_fx: {
    bpm: doEfeito((alvo, efeito, leitura) => {
      const algoritmo = algoritmoDe(efeito, leitura);
      if (!algoritmo) return recusa("algoritmo_desconhecido");
      // Só o delay tem BPM neste recorte: o fork avisa que os demais podem não usá-lo.
      if (algoritmo !== "delay") return recusa("algoritmo_sem_bpm");
      return campo(BPM, localDoEfeito(alvo, efeito, "bpm"), { tipo: "bpm_fx", efeito }, { algoritmo });
    }),
  },
  pan_canal: {
    posicao(alvo) {
      const numero = numeroDoCanal(alvo.canal);
      if (!numero) return recusa("canal_nao_resolvido");
      // O fork escreve o pan principal somente no canal pedido, mesmo em par estéreo.
      return campo(PAN, [{ chave: `i.${numero - 1}.pan`, alvo: { mesa: alvo.mesa, canal: alvo.canal } }],
        { tipo: "pan_canal", numero });
    },
  },
  pan_envio: {
    posicao(alvo, leitura) {
      const { canal, aux, motivo } = canalEAux(alvo);
      if (motivo) return recusa(motivo);
      const par = auxiliaresDe(aux, leitura);
      if (par.motivo) return recusa(par.motivo);
      // Em AUX mono o fork escreveria um pan sem efeito; o adapter recusa antes.
      if (par.vinculo !== "vinculado") return recusa("aux_sem_par_estereo");
      return campo(PAN, par.numeros.map(lado => ({
        chave: chaveEnvio(canal, lado, "pan"), alvo: alvoDeEnvio(alvo, canal, lado),
      })), { tipo: "pan_envio", numero: canal, aux });
    },
  },
  prepos_envio: {
    pos(alvo, leitura) {
      const { canal, aux, motivo } = canalEAux(alvo);
      if (motivo) return recusa(motivo);
      const par = auxiliaresDe(aux, leitura);
      if (par.motivo) return recusa(par.motivo);
      const canais = leitura.vinculoCanal(canal);
      if (canais.vinculo === "desconhecido") return recusa("vinculo_desconhecido");
      return campo(CHAVE, canais.numeros.flatMap(numero => par.numeros.map(lado => ({
        chave: chaveEnvio(numero, lado, "post"), alvo: alvoDeEnvio(alvo, numero, lado),
      }))), { tipo: "post_envio", numero: canal, aux });
    },
  },
});

/** Campos de um controle no alvo, ou o motivo que o torna indisponível. */
export function resolverControle({ controle, alvo }, leitura) {
  const campos = {};
  const contexto = {};
  for (const [nome, definicao] of Object.entries(CONTROLES_MESA[controle].campos)) {
    if (definicao.condicao) continue;
    const resolvido = CAMPOS[controle][nome](alvo, leitura);
    if (resolvido.motivo) return { motivo: resolvido.motivo };
    Object.assign(contexto, resolvido.contexto);
    campos[nome] = resolvido;
  }
  return { campos, contexto };
}
