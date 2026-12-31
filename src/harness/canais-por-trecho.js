/**
 * De qual canal é cada trecho de um pedido de processamento: o dito nele, o anterior ou, se não houver, o
 * seguinte. `null` é dúvida, inclusive quando ao lado do canal há palavra sem sentido conhecido.
 * Contrato: docs/especificacoes/harness-interpretacao.md#canal-de-cada-processamento
 */
const CANAIS = /@c\d+/g;
const LIGACAO = "@c\\d+|,|e|o|a|os|as|um|uma|n[oa]s?|d[oae]s?|em|para|pra|pro|com|tambem|microfones?|mic|canal|canais";
const COISAS = "gate|porta|ruido|compressor|compressao|de-?ess?er|deess?er|esser|equalizador|equalizacao|eq|passa-altas|passa-baixas|filtro|"
  + "bandas?|bypass|joelho|suave|macio|duro|limiar|threshold|atenuacao|profundidade|depth|ganho|compensacao|makeup|inclinacao|slope|"
  + "ataque|attack|retencao|hold|liberacao|release|soltura|razao|frequencia|q|-?\\d+(?:\\.\\d+)?|menos(?= -?\\d)|mais|por|oitava|db|decibel|decibeis|hz|hertz|"
  + "khz|k|quilohertz|kilohertz|quilo|ms|milissegundos?|s|segundos?|(?:des)?(?:lig|ativ)ad[oa]s?|agora|ai|favor|obrigad[oa]|"
  + "regiao|faixa|valor|tempo|mesa|som|entrada|momento|geral|novo|valeu|primeiro|vez|so|beleza|ok|certo|gente|pessoal|taxa|torno|imediatamente|gentileza|mim|mesmo|igreja|culto|palco|instrumento|fonte|rapido|nel[ea]s?|del[ea]s?";
const VERBOS = "cort(?:a|e|ar)|refor(?:ca|ce|car)|real(?:ca|ce|car)|(?:des)?lig(?:a|ue|ar)|(?:des)?ativ(?:a|e|ar)|abr(?:e|a|ir)|fech(?:a|e|ar)|"
  + "ajust(?:a|e|ar)|colo(?:ca|que|car)|poe|ponha|bot(?:a|e|ar)|deix(?:a|e|ar)|mud(?:a|e|ar)|defin(?:e|a|ir)|(?:re)?tir(?:a|e|ar)|remov(?:e|a|er)|"
  + "sai|saia|us(?:a|e|ar)|aument(?:a|e|ar)|abaix(?:a|e|ar)|diminu(?:i|a|ir)|sob(?:e|a)|baix(?:a|e|ar)|entao|depois|por|sem|"
  + "eu|voce|me|vamos|quero|queria|preciso|pode|poderia|podia|consegue";
const soCom = (palavras) => new RegExp(`^(?:(?:${palavras})(?: |$))*$`);
const SO_CANAIS = soCom(`${LIGACAO}|favor|por|so|agora|entao|gente|pessoal|oi|ola`);
const COM_VERBO = soCom(`${LIGACAO}|${COISAS}|${VERBOS}`);
const SEM_VERBO = soCom(`${LIGACAO}|${COISAS}`);
/** "Do violão e da voz guia", "do violão e também o da voz guia": todos os canais numa lista só. */
const LISTA_DE_CANAIS = /^[^@]*@c\d+(?:(?:(?: ,| e| tambem)+| mais(?= o d)) (?:(?:o|a|os|as) )?(?:(?:n[oa]s?|d[oae]) )?@c\d+)*[^@]*$/;
/** "...e na voz guia" no fim: outro canal do mesmo pedido, ou o do pedido seguinte. */
const CANAL_NO_FIM = /(?: ,| e)+ (?:\S+ )?@c\d+[ ,]*$/;
const NOME_NOVO = `(?:meus? |minhas? )?(?!(?:${LIGACAO}|${COISAS}|meus?|minhas?|retornos?|fones?|aux|auxiliar)(?: |$))\\S`;
/** "Do gate da guitarra", "do violão e guitarra": nome que não é canal cadastrado nem palavra conhecida. */
const DESCONHECIDO = new RegExp(`(?<!\\S)(?:d[oae]s?|n[oa]s?|para|pra|pro) (?:[oa]s? )?${NOME_NOVO}`
  + `|@c\\d+(?: ,| e| ou| mais| tambem)+ (?:(?:[oa]s?|d[oae]s?|n[oa]s?) )*(?!(?:${VERBOS})(?: |$))${NOME_NOVO}`);
/** "O violão está bom" só descreve; "voz guia também", "errei, era a voz guia" e "voz guia sem som" pedem algo. */
const DESCRICAO = /\b(?:esta|estao|ta|tao|estava|ficou|ficaram|continua|continuam|parece|parecem)\b/;
/** "O violão está alto demais" e só isso: o canal da queixa serve ao pedido seguinte. */
const QUEIXA = /^(?:[oa] )?@c\d+ (?:esta|ta|ficou|continua|parece) (?:(?:muito|meio|bem|tao) )?[^\s,@]+(?: demais)?(?: ,)?$/;
const PEDE_OU_CORRIGE = /\b(?:tambem|mesm[oa]|idem|igual|como|errei|alias|dizer|era|faz|faca|se|quando|enquanto|menos|exceto|salvo|fora|tirando|antes|que)\b/;
const comenta = (trecho) => DESCRICAO.test(trecho) && !PEDE_OU_CORRIGE.test(trecho);
/** Fecho de conversa ("valeu, Bia") não cita canal. */
const FECHO = /^(?:(?:e|,) )*(?:muito )?(?:obrigad[oa]|valeu|beleza|ok|certo|ta bom)(?: ,)?(?: (?!tambem$)[^\s@]+)?$/;
/** "Deixa quieto" desfaz o pedido anterior. */
const DESISTE = /^(?:(?:e|,) )*(?:deix(?:a|e)|mantem|mantenha)\b(?!.*\d)/;
/** Podem descrever o canal dito ("da entrada do violão") ou ser outro alvo ("do violão e da entrada"). */
const OBJETO = "(?:entrada|fonte|instrumento|palco|mesa|som|microfones?|mic)";
const CITA_OBJETO = new RegExp(`\\b${OBJETO}\\b`);
const OBJETO_NA_LISTA = new RegExp(`@c\\d+(?: ,| e| tambem| mais)+ (?:(?:[oa]s?|d[oae]s?|n[oa]s?) )*${OBJETO}(?! (?:d[oae] )?@c)|\\b${OBJETO}(?: ,| e)+ `);
const PRONOME = /\b[nd]el[ea]s?\b/;

export const citaDesconhecido = (trecho) => DESCONHECIDO.test(trecho);

/** Os canais do trecho quando ele é claro; `null` quando não são uma lista ou há palavra de outro assunto. */
function canaisDitos(trecho) {
  const inicio = trecho.indexOf("@c");
  // "O compressor que está no violão" é "o compressor do violão".
  const antes = trecho.slice(0, inicio).replace(/\bque esta (?=n[oa] $)/, "");
  // "No canal 3 desliga o gate" traz o verbo depois; com o verbo antes, outro depois é outro assunto.
  const depois = SEM_VERBO.test(antes) ? COM_VERBO : SEM_VERBO;
  return LISTA_DE_CANAIS.test(trecho) && COM_VERBO.test(antes) && depois.test(trecho.slice(inicio)) ? trecho.match(CANAIS) : null;
}

/**
 * `trechos` têm cada canal dito trocado por `@cN`; `comValor` são os índices dos que pedem processamento e
 * `comecaPedido` reconhece os de nível ou mute. Trecho que não é pedido, contexto nem comentário reconhecido
 * deixa todos em dúvida: ele pode ser outro canal, ou a correção do que foi dito.
 */
export function canaisPorTrecho(trechos, { comValor, comecaPedido }) {
  const duvida = trechos.map(() => null);
  const umCanal = trechos.join(" ").match(CANAIS)?.length === 1;
  let outroNome = false;
  const cita = (indice) => trechos[indice]?.includes("@c") ?? false;
  const seguinteHerda = (indice) => comValor.has(indice + 1) && !cita(indice + 1);
  const saida = trechos.map(() => null);
  let atual = [];
  /** Índice do trecho que só disse o canal e ainda não serviu a um pedido. */
  let contexto;
  let semCanal = [];
  for (const [indice, trecho] of trechos.entries()) {
    if (!comValor.has(indice)) {
      const pedido = comecaPedido(trecho);
      if (!cita(indice)) {
        if (DESISTE.test(trecho)) return duvida;
        if (FECHO.test(trecho) || (COM_VERBO.test(trecho) && !CITA_OBJETO.test(trecho))) continue;
        // "Bia, desliga o compressor do violão" chama alguém; "guitarra, desliga" e "...e o da guitarra", não.
        const segue = comValor.has(indice + 1) || (trechos[indice + 1] !== undefined && comecaPedido(trechos[indice + 1]));
        const chama = segue && cita(indice + 1) && ((indice === 0 && /^[^\s@]+(?: ,)?(?: por favor)?(?: ,)?$/.test(trecho)) || CITA_OBJETO.test(trecho));
        if (!pedido && !comenta(trecho) && !chama) return duvida;
        outroNome = true;
        atual = null;
        contexto = undefined;
        continue;
      }
      if (!pedido && !SO_CANAIS.test(trecho) && !comenta(trecho)) return duvida;
      if (pedido || !SO_CANAIS.test(trecho)) {
        // O canal de um comentário não serve ao pedido vizinho.
        // Sem outro nome na fala, "o violão está alto, desliga o compressor" é do violão.
        const serve = pedido ? LISTA_DE_CANAIS.test(trecho) : umCanal && !outroNome && QUEIXA.test(trecho);
        atual = serve ? trecho.match(CANAIS) : null;
        contexto = undefined;
        if (!pedido) semCanal = [];
        continue;
      }
      const ditos = trecho.match(CANAIS);
      if (contexto === indice - 1) atual = [...atual, ...ditos];
      // "...no canal 3 e no canal 5, desliga": o segundo canal pode ser da lista ou abrir outro pedido.
      else atual = seguinteHerda(indice) && comValor.has(indice - 1) && cita(indice - 1) ? null : ditos;
      contexto = atual ? indice : undefined;
      continue;
    }
    let proximo;
    if (cita(indice)) {
      const ditos = PRONOME.test(trecho) || OBJETO_NA_LISTA.test(trecho) ? null : canaisDitos(trecho);
      if (CANAL_NO_FIM.test(trecho) && seguinteHerda(indice)) {
        // "No violão, desliga o gate, e no bumbo, liga": este já tem canal, e o do fim é do seguinte.
        proximo = contexto === indice - 1 && ditos?.length === 1 ? ditos : null;
        if (!proximo) atual = null;
      } else atual = ditos;
    } else if (!COM_VERBO.test(trecho) || CITA_OBJETO.test(trecho) || (PRONOME.test(trecho) && !atual?.length)) atual = null;
    if (atual?.length === 0) semCanal.push(indice);
    else {
      saida[indice] = atual;
      for (const anterior of semCanal.splice(0)) saida[anterior] = atual;
    }
    if (proximo) atual = proximo;
    contexto = undefined;
  }
  if (contexto !== undefined) {
    for (const anterior of semCanal) saida[anterior] = atual;
    // "...no canal 3 e no canal 5", no fim, soma o canal ao último pedido.
    const ultimo = trechos.findLastIndex((_, indice) => comValor.has(indice));
    if (!semCanal.length && saida[ultimo]) saida[ultimo] = [...saida[ultimo], ...atual];
  }
  return saida;
}
