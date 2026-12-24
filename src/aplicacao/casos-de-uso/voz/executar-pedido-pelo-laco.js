/**
 * Pedido de voz pelo laço do harness, em duas portas do teste de voz: interpretar a transcrição e executar
 * o plano. Contrato: docs/especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md.
 */
import { CONTROLES_MESA } from "../../../dominio/mesa/controle-mesa.js";
import { alvoRestauracaoPiloto } from "../../../dominio/mesa/restauracao-retorno.js";
import { montarLoteDoLaco } from "./apoio/lote-do-laco.js";

const APLICADO = "aplicado_simulado";
const SAIDA_CANAL = "principal";

/** Candidatos locais do piloto: as fontes como canais em uso, os AUX das pessoas e a principal. */
function candidatosDoPiloto({ mesa, pessoas, fontes }, vinculo, mesaId = mesa.endereco) {
  const aux = (numero) => alvoRestauracaoPiloto(mesa.endereco, { aux: numero }).saida;
  return {
    mesa: mesaId,
    proprio: aux(vinculo.aux_retorno),
    destinos: [
      ...[...new Set(pessoas.map(({ aux_retorno }) => aux_retorno))].map((numero) => ({
        id: aux(numero), rotulo: numero === vinculo.aux_retorno ? "meu retorno" : `retorno ${numero}`,
      })),
      { id: SAIDA_CANAL, rotulo: "master" },
    ],
    canais: fontes.map(({ canal, nomes }) => ({
      id: alvoRestauracaoPiloto(mesa.endereco, { canal }).canal, rotulo: nomes.join(" ou "), numero: canal,
    })),
  };
}

/** Envios e canais dos candidatos, na forma que os perfis iniciais recebem. */
function alvosDosPerfis({ mesa, destinos, canais }) {
  return {
    envios: destinos.filter(({ id }) => id !== SAIDA_CANAL)
      .flatMap(({ id: saida }) => canais.map(({ id: canal }) => ({ mesa, canal, saida }))),
    canais: canais.map(({ id: canal }) => ({ mesa, canal })),
  };
}

/** Alvos de mesa da configuração do piloto, para os perfis de um evento criado por voz. */
export const alvosDosPerfisDoPiloto = (config) => alvosDosPerfis(candidatosDoPiloto(config, config.pessoas[0]));

/**
 * O nome dito de playlist ou faixa é comparado com as listas que a mesa informa agora, só para quem tem a
 * permissão da operação. Sem permissão, leitura ou coincidência única, devolve `null`.
 */
async function comListasDaMesa(analise, { controle, catalogo, processamentos, mesa, resolverListas }) {
  if (!catalogo.some(({ id }) => id === CONTROLES_MESA[controle].operacao)) return null;
  const retrato = await processamentos.observarControles({ itens: [{ nome: controle, controle, alvo: { mesa } }] });
  const resolvida = resolverListas(analise, retrato.itens?.[controle]?.campos);
  return resolvida.incerto ? null : resolvida;
}

/** Os processamentos leem só o que não é oração de controle. */
const restoDosControles = (controle, texto) => (controle?.temControle ? controle.restante : texto);

/** Há, entre os controles ditos e os processamentos citados, operação que o evento padrão não aceita por voz. */
const pedeEvento = ({ controle, processamento }, exigemEvento, operacoesCitadas) => [
  ...(controle?.intencoes.map((intencao) => CONTROLES_MESA[intencao.controle].operacao) ?? []),
  ...(processamento ? operacoesCitadas(processamento) : []),
].some((operacao) => exigemEvento.has(operacao));

async function planejarPiloto(contexto, { candidatos, processamentos, dito, citado, planejar, harness }) {
  const {
    conferirPlanoControle, conferirPlanoProcessamento,
    ehAcaoDeControle, listaPendente, resolverListas, revelarNomes,
  } = harness;
  let controle = dito;
  const pendente = controle && listaPendente(controle);
  if (pendente) {
    controle = await comListasDaMesa(controle, {
      controle: pendente.controle, catalogo: contexto.catalogo, processamentos, mesa: candidatos.mesa, resolverListas,
    });
    if (!controle) return { estado: "duvida" };
  }
  const ditos = {
    ...(citado?.ditos.length ? { valoresDitos: citado.ditos } : {}),
    ...(controle?.ditos.length ? { controlesDitos: controle.ditos } : {}),
  };
  const comValores = { ...contexto, projecao: { ...contexto.projecao, ...ditos } };
  const plano = await planejar(comValores);
  if (!citado || plano.estado !== "proposta") return plano;
  // Canais pelos mesmos IDs opacos do plano, inclusive os que a pessoa não alcança nos processamentos.
  const locais = new Map(candidatos.canais.map((canal) => [canal.id, canal]));
  const canais = Object.entries(contexto.mapa.canais).map(([id, local]) => ({ ...locais.get(local), id }));
  if (controle && !conferirPlanoControle({ analise: controle, acoes: plano.acoes, mapa: contexto.mapa })) {
    return { estado: "duvida" };
  }
  const acoes = plano.acoes.filter((acao) => !ehAcaoDeControle(acao));
  if (!conferirPlanoProcessamento({ analise: citado, acoes, canais })) return { estado: "duvida" };
  return controle ? { ...plano, acoes: revelarNomes(controle, plano.acoes) } : plano;
}

export async function interpretarPedidoPiloto({ config, pessoa, texto, sinal, pedidoId, mesaId, autorizarJev }, {
  eventoAtual, exigemEvento, processamentos, harness, concessoesIniciais, montarContexto,
  listarPessoas, papeisDaPessoaNoEvento,
}) {
  const vinculo = config.pessoas.find(({ id }) => id === pessoa);
  const candidatos = candidatosDoPiloto(config, vinculo, mesaId);
  const controles = typeof processamentos?.observarControles === "function";
  const dito = controles ? harness.analisarPedidoControle(texto,
    { canais: candidatos.canais, proprio: vinculo.aux_retorno }) : undefined;
  const citado = processamentos && harness.analisarPedidoProcessamento(restoDosControles(dito, texto));
  if (pedeEvento({ controle: dito, processamento: citado }, exigemEvento, harness.operacoesCitadas)
    && eventoAtual() === undefined) {
    return { estado: "recusado", motivo: "evento_nao_definido" };
  }

  const consentimentoId = `autorizar-jev:${pedidoId}`;
  const { projetar, planejar, pelaEtapa, operacoesMesa, acl } = montarContexto({
    operador: vinculo.id, controles, consentimentoId,
    autorizarEnvio: (envio) => autorizarJev === true && envio.pedidoId === pedidoId,
    papeisNoEvento: (evento, ator) => (listarPessoas().some(({ id }) => id === ator)
      ? papeisDaPessoaNoEvento(evento, ator) : []),
    concessoesPadrao: (contexto) => concessoesIniciais({ contexto, ...alvosDosPerfis(candidatos) }),
  });
  const escolha = await interpretarPedidoNoLaco({ texto, sinal }, {
    projetar: (pedido) => projetar({ pedido, ...candidatos }),
    planejar: (contexto) => planejarPiloto(contexto, {
      candidatos, processamentos, dito, citado, planejar, harness,
    }),
  });
  if (!escolha.comando) {
    return escolha.motivo === "nada_concedido" ? { ...escolha, ...pelaEtapa() } : escolha;
  }
  return { ...escolha, comando: {
    ...escolha.comando, pedidoId, consentimentoId, via: `usb-${vinculo.canal_usb}`, operacoesMesa, acl, pelaEtapa,
  } };
}

/** `projetar` devolve o contexto pela ACL e `planejar` devolve o desfecho do laço. */
export async function interpretarPedidoNoLaco({ texto, sinal }, { projetar, planejar }) {
  if (typeof texto !== "string" || !texto.trim()) return { estado: "frase_vazia" };
  if (sinal?.aborted) return { estado: "cancelado" };
  const contexto = await projetar(texto);
  if (!contexto.valido) {
    return contexto.erro === "rotulo_ambiguo"
      ? { estado: "duvida", motivo: contexto.erro } : { estado: "recusado", motivo: contexto.erro };
  }
  if (sinal?.aborted) return { estado: "cancelado" };
  const plano = await planejar(contexto);
  if (sinal?.aborted) return { estado: "cancelado" };
  return plano.estado === "proposta"
    ? { estado: "comando", comando: { texto, contexto, acoes: plano.acoes } } : { estado: plano.estado };
}

/** O estado do pedido é o da primeira ação que não concluiu; nenhuma ação é repetida. */
function desfecho(fila, acoes) {
  if (fila.estado === "concluido") {
    return { estado: acoes.every(({ estado }) => estado === "sem_alteracao") ? "sem_alteracao" : APLICADO };
  }
  const parada = fila.parou_em;
  const falha = acoes.find((acao) => acao.posicao === parada?.posicao && acao.estado !== APLICADO);
  if (falha) return { estado: falha.estado, ...(falha.motivo && { motivo: falha.motivo }) };
  if (fila.estado === "cancelado") return { estado: "cancelado" };
  if (fila.estado === "invalido") return { estado: "invalido", motivo: fila.erro };
  if (parada?.etapa === "autorizacao") return { estado: "contexto_obsoleto" };
  return { estado: parada?.erro ?? "falha" };
}

/** `validar` é o preflight do lote e `despachar` é a fila com o executor autorizado. */
export async function executarPlanoDoLaco({ sinal, pelaEtapa, ...pedido }, { validar, despachar }) {
  if (sinal?.aborted) return { estado: "cancelado" };
  const lote = montarLoteDoLaco(pedido);
  const preflight = lote && validar(lote);
  if (preflight?.valido !== true) return { estado: "invalido", motivo: "lote_nao_validado" };
  const fila = await despachar(preflight, sinal);
  const acoes = fila.execucoes.map(({ posicao, operacao_id, resultado }) => ({
    posicao, operacao_id, estado: resultado.estado, ...(resultado.motivo && { motivo: resultado.motivo }),
  }));
  const resultado = { ...desfecho(fila, acoes), acoes };
  return resultado.estado === "negado" ? { ...resultado, ...pelaEtapa?.() } : resultado;
}
