/**
 * Pedido de voz pelo laço do harness, em duas portas do teste de voz: interpretar a transcrição e executar
 * o plano. Contrato: docs/especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md.
 */
import { CONTROLES_MESA } from "../../../dominio/mesa/controle-mesa.js";
import { alvoRestauracaoPiloto } from "../../../dominio/mesa/restauracao-retorno.js";
import { comMotivoDeDuvida, duvida } from "../../../dominio/voz/motivo-de-duvida.js";
import { rotuloComparavel } from "../../../dominio/voz/rotulo-comparavel.js";
import { canaisDoVinculo } from "../acesso/index.js";
import { montarLoteDoLaco } from "./apoio/lote-do-laco.js";
import { acoesPropostas } from "./apoio/medicao-do-pedido.js";

const APLICADO = "aplicado_simulado";
const SAIDA_CANAL = "principal";

/** Candidatos locais do piloto: as fontes como canais em uso, os AUX das pessoas e a principal. */
export function candidatosDoPiloto({ mesa, pessoas, fontes }, vinculo, mesaId = mesa.endereco) {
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

/** Rótulo repetido ganha o número do alvo em cada nome: o intérprete os distingue sem que ninguém escolha. */
function numerarRepetidos(lista, tipo) {
  const chave = ({ nomes }) => rotuloComparavel(nomes.join(" ou "));
  return lista.map((item) => {
    const repetido = !item.fixo && lista.some((outro) => outro !== item && chave(outro) === chave(item));
    const nomes = repetido ? item.nomes.map((nome) => `${nome} (${tipo} ${item.numero})`) : item.nomes;
    return { ...item, rotulo: nomes.join(" ou ") };
  });
}

/** Um alvo por canal ou AUX, mesmo quando o equipamento ou a saída é compartilhado. */
export function candidatosDoCadastro(banco, mesa, evento, proprios) {
  const { participantes, usosEquipamento } = banco.eventos.consultarEvento(evento);
  const pessoas = new Map(banco.pessoas.listarPessoas().map(({ id, nome }) => [id, nome]));
  const nomes = new Map(participantes.map(({ id, pessoa }) => [id, pessoas.get(pessoa)]));
  const equipamentos = new Map(banco.equipamentos.listarEquipamentos().map(({ id, nome }) => [id, nome]));
  const usuarios = (id) => usosEquipamento.filter(({ equipamento }) => equipamento === id)
    .map(({ participante }) => nomes.get(participante));
  const canais = new Map();
  const destinos = new Map();
  const propriosDaMesa = new Set(proprios.saidas.filter((item) => item.mesa === mesa).map(({ saida }) => saida));

  function incluir(lista, id, partes, numero) {
    if (!lista.has(id)) lista.set(id, { nomes: new Set(), numero });
    const { nomes: rotulos } = lista.get(id);
    for (const parte of partes) if (parte) rotulos.add(parte);
  }
  for (const item of banco.vinculosEntrada.consultar(mesa).vinculos ?? []) {
    const nome = equipamentos.get(item.equipamento);
    if (!nome) continue;
    const partes = [nome, ...usuarios(item.equipamento)];
    for (const numero of canaisDoVinculo(item)) incluir(canais, `canal-${numero}`, partes, numero);
  }
  for (const { equipamento, auxiliares } of banco.vinculosRetorno.consultar(mesa).vinculos ?? []) {
    const nome = equipamentos.get(equipamento);
    if (!nome) continue;
    const partes = [...usuarios(equipamento), nome];
    for (const aux of auxiliares) incluir(destinos, `aux-${aux}`, partes, aux);
  }
  const listar = (mapa) => [...mapa].map(([id, { nomes: rotulos, numero }]) => ({ id, numero, nomes: [...rotulos] }));
  const retornos = listar(destinos).map((item) => (propriosDaMesa.has(item.id)
    ? { ...item, nomes: ["meu retorno"], fixo: true } : item));
  return {
    mesa,
    proprio: propriosDaMesa.values().next().value,
    canais: numerarRepetidos(listar(canais), "canal").map(({ id, numero, rotulo }) => ({ id, numero, rotulo })),
    destinos: [
      ...numerarRepetidos(retornos, "auxiliar").map(({ id, rotulo }) => ({ id, rotulo })),
      { id: SAIDA_CANAL, rotulo: "master" },
    ],
  };
}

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

async function planejarPiloto(contexto, {
  candidatos, processamentos, texto, passo, dito, citado, planejar, harness, medicao, alvoEscolhido,
}) {
  const {
    conferirPlanoControle, conferirPlanoNivel, conferirPlanoProcessamento,
    ehAcaoDeControle, listaPendente, resolverListas, revelarNomes,
  } = harness;
  let controle = dito;
  const pendente = controle && listaPendente(controle);
  if (pendente) {
    controle = await comListasDaMesa(controle, {
      controle: pendente.controle, catalogo: contexto.catalogo, processamentos, mesa: candidatos.mesa, resolverListas,
    });
    if (!controle) return duvida("alvo_indefinido");
  }
  const ditos = {
    ...(citado?.ditos.length ? { valoresDitos: citado.ditos } : {}),
    ...(controle?.ditos.length ? { controlesDitos: controle.ditos } : {}),
  };
  const comValores = { ...contexto, projecao: { ...contexto.projecao, ...ditos } };
  medicao?.entrar("interpretacao");
  const plano = await planejar(comValores);
  if (plano.estado !== "proposta") return plano;
  medicao?.propor(acoesPropostas(plano.acoes, contexto.mapa));
  medicao?.entrar("conferencia");
  // Pelos IDs opacos do plano. O canal sem concessão entra com ID que nenhuma ação usa: dito, ele não pode sumir.
  const opacos = new Map(Object.entries(contexto.mapa.canais).map(([id, local]) => [local, id]));
  const canais = candidatos.canais.map((canal) => ({ ...canal, id: opacos.get(canal.id) ?? `sem-concessao:${canal.id}` }));
  if (controle && !conferirPlanoControle({ analise: controle, acoes: plano.acoes, mapa: contexto.mapa })) {
    return duvida("pedido_ambiguo");
  }
  const acoes = plano.acoes.filter((acao) => !ehAcaoDeControle(acao));
  const divergencia = conferirPlanoNivel({
    texto: restoDosControles(controle, texto), acoes, mapa: contexto.mapa, passo,
    canais: alvoEscolhido ? harness.comApelido(candidatos.canais, alvoEscolhido) : candidatos.canais,
    destinos: candidatos.destinos, proprio: candidatos.proprio,
  });
  if (divergencia) return duvida(divergencia);
  if (!citado) return plano;
  if (!conferirPlanoProcessamento({ analise: citado, acoes, canais })) return duvida("pedido_ambiguo");
  return controle ? { ...plano, acoes: revelarNomes(controle, plano.acoes) } : plano;
}

export async function interpretarPedidoPiloto({ config, pessoa, vinculo: entrada, texto, sinal, pedidoId, mesaId, autorizarJev, medicao,
  perguntarAlvo, alvoEscolhido }, {
  banco, processamentos, harness, montarContexto, passo,
}) {
  const vinculo = config ? config.pessoas.find(({ id }) => id === pessoa) : undefined;
  const atorEntrada = entrada?.ator?.tipo === "entrada" ? entrada.ator : undefined;
  const viaConferida = atorEntrada || entrada?.pessoa === pessoa ? entrada?.via : undefined;
  const via = config && !vinculo && !atorEntrada ? undefined : vinculo?.canal_usb ?? viaConferida;
  if (!via) return { estado: "recusado", motivo: "vinculo_microfone_usb_ausente" };
  const controles = typeof processamentos?.observarControles === "function";
  const consentimentoId = `autorizar-jev:${pedidoId}`;
  const { projetar, planejar, pelaEtapa, operacoesMesa, acl } = montarContexto({
    operador: atorEntrada ?? pessoa, controles, consentimentoId,
    autorizarEnvio: (envio) => autorizarJev === true && envio.pedidoId === pedidoId,
  });
  let candidatos;
  let alvos;
  /** Sem o canal escolhido entre os concedidos, a escolha não vale mais. */
  const conferirEscolhido = (contexto) => (contexto.valido && alvoEscolhido
    && !Object.values(contexto.mapa.canais).includes(alvoEscolhido.id) ? { valido: false, erro: "nada_concedido" } : contexto);
  // A resposta à pergunta do canal só restringe: o provedor recebe esse canal, e a ACL o projeta de novo.
  const oferecidos = () => (alvoEscolhido
    ? { ...candidatos, canais: candidatos.canais.filter(({ id }) => id === alvoEscolhido.id) } : candidatos);
  const escolha = await interpretarPedidoNoLaco({ texto, sinal }, {
    async projetar(pedido) {
      medicao?.entrar("autorizacao");
      if (config && vinculo) {
        candidatos = candidatosDoPiloto(config, vinculo, mesaId);
        return conferirEscolhido(await projetar({ pedido, ...oferecidos() }));
      }
      const contexto = await projetar({
        pedido, mesa: mesaId,
        projetarAlvos(evento, proprios) {
          candidatos = candidatosDoCadastro(banco, mesaId, evento, proprios);
          return oferecidos();
        },
      });
      if (contexto.valido && !candidatos.proprio && /\bmeu\s+retorno\b/i.test(pedido)) {
        return { valido: false, erro: "retorno_nao_vinculado" };
      }
      return conferirEscolhido(contexto);
    },
    async planejar(contexto) {
      medicao?.entrar("analise_local");
      const proprio = config && vinculo ? vinculo.aux_retorno : candidatos.proprio && Number(candidatos.proprio.slice(4));
      const dito = controles ? harness.analisarPedidoControle(texto, { canais: candidatos.canais, proprio }) : undefined;
      const citado = processamentos && harness.analisarPedidoProcessamento(restoDosControles(dito, texto));
      const plano = await planejarPiloto(contexto, {
        candidatos, processamentos, texto, passo, dito, citado, planejar, harness, medicao, alvoEscolhido,
      });
      if (perguntarAlvo && !alvoEscolhido && plano.estado === "duvida" && !dito?.temControle) {
        alvos = harness.alvosAmbiguos({ texto, motivo: plano.motivo, contexto, passo,
          canais: candidatos.canais, destinos: candidatos.destinos, proprio: candidatos.proprio });
      }
      return plano;
    },
  });
  if (escolha.motivo === "retorno_nao_vinculado") {
    return {
      estado: "recusado", motivo: "retorno_nao_vinculado",
      explicacao: "Vincule o equipamento de retorno que você usa neste evento a um auxiliar da mesa.",
    };
  }
  if (!escolha.comando) {
    if (escolha.motivo === "nada_concedido") return { ...escolha, ...pelaEtapa() };
    return alvos && escolha.estado === "duvida" ? { ...escolha, alvos } : escolha;
  }
  return { ...escolha, comando: {
    ...escolha.comando, pedidoId, consentimentoId, via: `usb-${via}`, operacoesMesa, acl, pelaEtapa,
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
  if (plano.estado === "duvida") return { ...comMotivoDeDuvida(plano) };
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
  if (fila.estado === "cancelado") return { estado: "cancelado", ...(parada?.erro && { motivo: parada.erro }) };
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
  const resultado = { ...desfecho(fila, acoes), acoes, ...(fila.pendentes?.length && { pendentes: fila.pendentes }) };
  return resultado.estado === "negado" ? { ...resultado, ...pelaEtapa?.() } : resultado;
}
