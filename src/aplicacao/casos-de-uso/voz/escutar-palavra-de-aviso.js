/**
 * Residente de voz: escuta as entradas com vínculo de pessoa ativa e entrega ao laço só o pedido dito depois
 * da palavra de aviso. Com `aoTrecho`, é o teste do microfone: só mostra o que entendeu. Contrato: docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md.
 */
import {
  camposVinculoComputador, mesmoDispositivo, situacaoEntradaComputador, taxaDeEscuta,
} from "../../../dominio/voz/vinculo-entrada-computador.js";
import {
  ESPERA_DO_PEDIDO_MS, pedidoDepoisDaPalavra, somenteAPalavra, temPalavras,
} from "../../../dominio/voz/palavra-de-aviso.js";
import { diverge, resolverEntradaDaPessoa } from "./resolver-entrada-da-pessoa.js";
import { iniciarCiclosDoPedido, registrarDesfechoPiloto } from "./registrar-desfecho-piloto.js";

/** Blocos de 100 ms na taxa em que o dispositivo abre. */
const formatoDe = (taxa) => ({ taxa, representacao: "int16", quadrosPorBloco: taxa / 10 });
/** Desfechos que renovam a seleção do evento: recusa e falha não contam como pedido. */
const ACEITOS = new Set(["aplicado_simulado", "concluido", "sem_alteracao", "resultado_desconhecido", "duvida"]);
const recusado = (motivo, dados) => ({ estado: "recusado", motivo, ...dados });
const assinaturaDe = (vinculo) => JSON.stringify(camposVinculoComputador(vinculo));

export function escutarPalavraDeAviso(
  { autorizarLocal, autorizarJev, maximoNaFila, esperaMaximaMs, origem },
  {
    vinculos, descoberta, criarCapturador, criarDetector, declarado, palavra, eventoAtual, transcrever,
    interpretar, executar, conferirConexao, abrirHistorico, marcarPedido, novoId, agora, antesDeAbrir, aoEvento = () => {},
    aoDescarte = () => {}, aoTrecho,
  },
) {
  const controle = new AbortController();
  const fila = [];
  const capturas = [];
  const contadores = {
    sem_palavra: 0, palavra_sem_pedido: 0, sem_fala: 0, falha_transcricao: 0, fila_cheia: 0, espera_excedida: 0,
    sem_pessoa: 0, invalidado: 0, trecho_longo: 0, trecho_curto: 0, falha: 0, pedidos: 0,
  };
  let consumo = Promise.resolve();
  let consumindo = false;
  let iniciado = false;

  const anunciados = new Set();
  /** O primeiro descarte de cada motivo é avisado só pelo nome, sem nada do trecho. */
  const contar = (motivo) => {
    contadores[motivo] += 1;
    // No teste cada descarte aparece; o trecho sem a palavra já sai com o texto.
    if (aoTrecho && motivo !== "pedidos" && motivo !== "sem_palavra") observar({ motivo });
    if (motivo === "pedidos" || anunciados.has(motivo)) return;
    anunciados.add(motivo);
    try { aoDescarte(motivo); } catch { /* só observação */ }
  };
  /** O observador não pode derrubar a captura nem a fila. */
  const avisar = (evento) => { try { aoEvento(evento); } catch { /* só observação */ } };

  const observar = (trecho) => { try { aoTrecho(trecho); } catch { /* só observação */ } };

  /** Teste do microfone: o que seguiria para o intérprete só é mostrado. */
  function mostrar(item, transcrito, pedido) {
    const { pessoa, via } = item.vinculo;
    const depoisDaPalavra = pedido !== undefined && pedido !== null
      && pedidoDepoisDaPalavra(transcrito, item.palavra) === undefined;
    if (pedido) contar("pedidos");
    else if (pedido === undefined) contar("sem_palavra");
    observar({
      pessoa, via, transcrito, reconhecida: pedido !== undefined, depoisDaPalavra,
      ...(pedido && { pedido }), duracaoMs: item.duracaoMs, nivelDbfs: item.nivelDbfs,
    });
  }

  function motivoDoPiloto(vinculo) {
    const informado = declarado(vinculo.pessoa);
    if (informado === null) return "pessoa_fora_do_piloto";
    if (informado && diverge(vinculo, informado)) return "entrada_computador_divergente_do_piloto";
  }

  /** Vínculo, pessoa, evento e palavra vigentes para a via; `undefined` quando ela não vale mais. */
  function retrato(via) {
    try {
      const atual = vinculos.consultar();
      const dita = atual.palavra ?? palavra();
      const evento = atual.evento ?? eventoAtual();
      let vinculo = via.vinculo;
      if (via.microfone) {
        const origemAtual = atual.origens?.find(({ microfone }) => microfone === via.microfone);
        if (!origemAtual || origemAtual.via !== vinculo.via || !mesmoDispositivo(atual.entradaUsbMesa, vinculo)
          || atual.entradaUsbMesa.mesa !== vinculo.mesa) return undefined;
        if (origemAtual.situacao === "via_repetida") return { motivo: "via_repetida" };
        if (!origemAtual.pessoa) return { semPessoa: true };
        vinculo = { ...vinculo, pessoa: origemAtual.pessoa, canalMesa: origemAtual.canalMesa };
        const motivo = motivoDoPiloto(vinculo);
        if (motivo) return { motivo };
      } else {
        const salvo = atual.vinculos.find(({ pessoa }) => pessoa === via.pessoa);
        if (!salvo?.pessoaAtiva || ["substituido_pelo_microfone", "via_repetida"].includes(salvo.situacao)
          || assinaturaDe(salvo) !== via.assinatura) return undefined;
      }
      const chave = JSON.stringify([evento, dita, vinculo, via.microfone && atual.revisoes]);
      return { chave, palavra: dita, vinculo };
    } catch {
      return undefined;
    }
  }

  const vigente = ({ via, chave }) => !controle.signal.aborted && !via.caida && retrato(via)?.chave === chave;

  const noPrazo = (espera, inicioMs) => inicioMs - espera.fimMs <= ESPERA_DO_PEDIDO_MS;

  function vencer(via) {
    via.espera = undefined;
    contar("palavra_sem_pedido");
  }

  /** O prazo passou no áudio da via e nenhuma fala começada dentro dele ainda pode chegar. */
  function conferirEspera(via) {
    const { espera } = via;
    if (!espera || via.caida || noPrazo(espera, via.posicaoMs)) return;
    if (via.falando && noPrazo(espera, via.aberto?.inicioMs)) return;
    if ([...via.pendentes].some((item) => noPrazo(espera, item.inicioMs))) return;
    vencer(via);
  }

  /** O pedido do trecho: o que veio depois da palavra ou, na espera da via, o trecho inteiro. */
  function pedidoDe(item, texto) {
    const { via } = item;
    let { espera } = via;
    if (espera && !noPrazo(espera, item.inicioMs)) {
      vencer(via);
      espera = undefined;
    } else if (espera && (espera.chave !== item.chave || (conferirConexao && !conferirConexao()))) {
      via.espera = espera = undefined;
      contar("invalidado");
    }
    if (somenteAPalavra(texto, item.palavra)) {
      via.espera = { fimMs: item.fimMs, chave: item.chave };
      const { pessoa, via: numero } = item.vinculo;
      avisar({ tipo: "palavra_ouvida", pessoa, via: numero, palavra: item.palavra });
      return null;
    }
    const depois = pedidoDepoisDaPalavra(texto, item.palavra);
    const pedido = depois ?? (espera ? texto.trim() : undefined);
    if (pedido !== undefined) via.espera = undefined;
    return pedido;
  }

  async function atender(item, pedido) {
    const { pessoa, via } = item.vinculo;
    const pedidoId = novoId();
    const historico = iniciarCiclosDoPedido(pedidoId);
    const concluir = (resultado) => {
      contar("pedidos");
      avisar({ tipo: "pedido", pessoa, via, pedido_id: pedidoId, ...resultado });
    };
    // O pedido pode mudar a própria origem: quem falou continua sendo o ator das ações seguintes.
    const origemDoPedido = { via: item.via, chave: item.chave };
    let gravar;
    let marca;
    try {
      gravar = await abrirHistorico?.();
    } catch {
      return concluir(recusado("registro_indisponivel"));
    }
    let resultado;
    try {
      if (!vigente(item)) return contar("invalidado");
      marca = marcarPedido?.();
      const escolha = conferirConexao && !conferirConexao() ? recusado("conexao_alterada") : await interpretar({
        pessoa, vinculo: item.vinculo, texto: pedido, sinal: controle.signal, pedidoId,
        conferirOrigem: () => vigente(origemDoPedido),
        renovarOrigem() { origemDoPedido.chave = retrato(item.via)?.chave; },
      });
      historico.anotar("interpretacao", escolha);
      if (!vigente(item)) {
        resultado = recusado("origem_alterada");
      } else if (conferirConexao && !conferirConexao()) {
        resultado = recusado("conexao_alterada");
      } else if (!escolha.comando) {
        resultado = { estado: escolha.estado, ...(escolha.motivo && { motivo: escolha.motivo }),
          ...(escolha.explicacao && { explicacao: escolha.explicacao }) };
      } else {
        resultado = await executar(escolha.comando, controle.signal, pedidoId);
        historico.anotar("execucao", resultado);
      }
    } catch {
      resultado = { estado: "falha_execucao" };
    }
    if (ACEITOS.has(resultado.estado)) {
      try { marca?.confirmar(); } catch { /* a marca não nega o pedido */ }
    }
    // O cadastro grava o próprio desfecho: o histórico guarda um por pedido.
    const { desfechoGravado, ...publicado } = resultado;
    concluir(desfechoGravado ? publicado : await registrarDesfechoPiloto({
      data: historico.data, ciclos: historico.ciclos, origem, pessoa, pedidoId, resultado: publicado,
    }, gravar));
  }

  async function tratar(item) {
    if (agora() - item.chegou > esperaMaximaMs) return contar("espera_excedida");
    if (!vigente(item)) return contar("invalidado");
    const { pcm } = item;
    item.pcm = undefined;
    const transcricao = await transcrever({ pcm, taxa: item.via.taxa, sinal: controle.signal });
    if (transcricao?.estado !== "transcrito") {
      return contar(transcricao?.estado === "sem_fala" ? "sem_fala" : "falha_transcricao");
    }
    if (!vigente(item)) return contar("invalidado");
    if (!temPalavras(transcricao.texto)) return contar("sem_fala");
    const pedido = pedidoDe(item, transcricao.texto);
    if (aoTrecho) return mostrar(item, transcricao.texto, pedido);
    if (pedido === null) return;
    if (pedido === undefined) return contar("sem_palavra");
    await atender(item, pedido);
  }

  /** Um trecho por vez: transcrição e laço nunca se sobrepõem entre as vias. */
  async function consumir() {
    consumindo = true;
    try {
      while (fila.length && !controle.signal.aborted) {
        const item = fila.shift();
        await tratar(item).catch(() => contar("falha"));
        item.via.pendentes.delete(item);
        conferirEspera(item.via);
      }
    } finally {
      consumindo = false;
    }
  }

  function enfileirar(item) {
    if (fila.length >= maximoNaFila) return contar("fila_cheia");
    fila.push(item);
    item.via.pendentes.add(item);
    if (!consumindo) consumo = consumir();
  }

  function receber(via, dados) {
    if (via.caida || controle.signal.aborted) return;
    try {
      via.posicaoMs += (dados.length / 2 / via.taxa) * 1000;
      for (const evento of via.detector.receber(dados)) {
        via.falando = evento.tipo === "inicio";
        if (via.falando) {
          const atual = retrato(via);
          via.aberto = atual && { ...atual, inicioMs: evento.emMs };
        } else if (evento.tipo === "descartado") contar(evento.motivo);
        else if (via.aberto?.semPessoa) contar("sem_pessoa");
        else if (via.aberto?.motivo) {
          contar("invalidado");
          avisar({ tipo: "via_recusada", microfone: via.microfone, via: via.vinculo.via, motivo: via.aberto.motivo });
        } else if (via.aberto) enfileirar({ via, ...via.aberto, fimMs: evento.fimMs, nivelDbfs: evento.nivelDbfs,
          duracaoMs: (evento.pcm.length / 2 / via.taxa) * 1000, pcm: evento.pcm, chegou: agora() });
        else contar("invalidado");
      }
      conferirEspera(via);
    } catch {
      // Falha no tratamento de uma via não pode encerrar a captura das outras.
      contar("falha");
    }
  }

  function cair(vias, motivo) {
    if (controle.signal.aborted) return;
    for (const via of vias) {
      via.caida = true;
      via.espera = undefined;
      avisar({ tipo: "via_encerrada", pessoa: via.pessoa, via: via.vinculo.via, motivo,
        ...(via.microfone && { microfone: via.microfone }) });
    }
  }

  /** Vias disponíveis, agrupadas por dispositivo. As do USB podem estar sem pessoa. */
  async function resolverVias() {
    const grupos = new Map();
    const situacoes = [];
    const salvos = vinculos.consultar();
    let listagem;
    const descobertaUnica = { listar: () => (listagem ??= descoberta.listar({ sinal: controle.signal })) };
    function incluir(entrada, vinculo, microfone) {
      const taxa = taxaDeEscuta(entrada.taxas);
      if (taxa === undefined) {
        const { pessoa, via: numero } = vinculo;
        situacoes.push({
          ...(microfone ? { microfone } : { pessoa }), via: numero, estado: "recusada", motivo: "taxa_nao_suportada",
        });
        return;
      }
      const via = {
        pessoa: vinculo.pessoa, vinculo, microfone, assinatura: assinaturaDe(vinculo), taxa,
        detector: criarDetector({ taxa }), posicaoMs: 0, falando: false, pendentes: new Set(),
      };
      if (!grupos.has(entrada.identificador)) grupos.set(entrada.identificador, []);
      grupos.get(entrada.identificador).push(via);
    }
    for (const salvo of salvos.vinculos) {
      if (!salvo.pessoaAtiva || salvo.situacao === "substituido_pelo_microfone") continue;
      const { pessoa, via: numero } = salvo;
      if (salvo.situacao === "via_repetida") {
        situacoes.push({ pessoa, via: numero, estado: "recusada", motivo: "via_repetida" });
        continue;
      }
      const informado = declarado(pessoa);
      const resolvida = informado === null ? recusado("pessoa_fora_do_piloto")
        : await resolverEntradaDaPessoa({ pessoa, declarado: informado }, {
          vinculos: { consultar: () => salvos }, descoberta: descobertaUnica,
        });
      if (resolvida.estado !== "disponivel") {
        situacoes.push({ pessoa, via: numero, estado: "recusada", motivo: resolvida.motivo });
        continue;
      }
      incluir(resolvida.entrada, resolvida.vinculo);
    }
    const origens = (salvos.origens ?? []).filter(({ via }) => via !== undefined);
    if (origens.length) {
      const resposta = await descobertaUnica.listar();
      const entradas = resposta.estado === "ok" ? resposta.entradas : null;
      for (const { microfone, via, pessoa, canalMesa, situacao: estado } of origens) {
        const vinculo = { ...salvos.entradaUsbMesa, via, pessoa, canalMesa };
        const motivo = estado === "via_repetida" ? estado : pessoa && motivoDoPiloto(vinculo);
        if (motivo) {
          situacoes.push({ microfone, via, estado: "recusada", motivo });
          continue;
        }
        const situacao = situacaoEntradaComputador(vinculo, entradas);
        if (situacao !== "disponivel") {
          situacoes.push({ microfone, via, estado: "recusada", motivo: "entrada_computador_" + situacao });
          continue;
        }
        incluir(entradas.find((entrada) => mesmoDispositivo(vinculo, entrada)), vinculo, microfone);
      }
    }
    return { grupos, situacoes, palavra: salvos.palavra };
  }

  function separarVias(vias, situacoes) {
    const porNumero = new Map();
    for (const via of vias) {
      const numero = via.vinculo.via;
      if (vias.some(outra => outra !== via && outra.vinculo.via === numero)) {
        const { microfone, pessoa } = via;
        situacoes.push({ ...(microfone ? { microfone } : { pessoa }), via: numero, estado: "recusada", motivo: "via_repetida" });
      } else {
        porNumero.set(numero, via);
      }
    }
    return porNumero;
  }

  async function abrir(entrada, porNumero, situacoes) {
    const vias = [...porNumero.values()];
    const capturador = criarCapturador();
    const resposta = await capturador.iniciarCaptura({
      entrada, canais: [...porNumero.keys()], formato: formatoDe(vias[0].taxa),
    }, {
      sinal: controle.signal,
      aoBloco: ({ canal, dados }) => receber(porNumero.get(canal), dados),
      aoEncerrar: ({ motivo }) => cair(vias, motivo),
    });
    const escutando = resposta.estado === "capturando";
    if (escutando) capturas.push({ capturador, execucao: resposta.execucao });
    for (const { pessoa, vinculo, microfone } of vias) {
      situacoes.push({
        pessoa, ...(microfone && { microfone }), via: vinculo.via, estado: escutando ? "escutando" : "recusada",
        ...(!escutando && { motivo: resposta.motivo ?? resposta.estado }),
      });
    }
  }

  return Object.freeze({
    async iniciar() {
      if (autorizarLocal !== true) return recusado("consentimento_local_obrigatorio");
      if (!aoTrecho && autorizarJev !== true) return recusado("provedor_nao_autorizado");
      if (iniciado || controle.signal.aborted) return recusado("residente_ja_iniciado");
      iniciado = true;
      let resolvidas;
      try {
        resolvidas = await resolverVias();
      } catch {
        return recusado("cadastros_indisponiveis");
      }
      const { grupos, situacoes, palavra: aviso } = resolvidas;
      const disponiveis = [...grupos].map(([entrada, vias]) => [entrada, separarVias(vias, situacoes)])
        .filter(([, vias]) => vias.size);
      if (disponiveis.length && !controle.signal.aborted) {
        antesDeAbrir?.({
          palavra: aviso,
          vias: disponiveis.flatMap(([, vias]) => [...vias.values()].map(({ vinculo, microfone }) => ({
            dispositivo: vinculo.dispositivo, api: vinculo.api, via: vinculo.via, pessoa: vinculo.pessoa ?? null,
            ...(microfone && { microfone }),
          }))),
        });
      }
      for (const [entrada, vias] of disponiveis) {
        if (controle.signal.aborted) break;
        await abrir(entrada, vias, situacoes);
      }
      return capturas.length ? { estado: "escutando", vias: situacoes }
        : recusado("nenhuma_via_escutada", { vias: situacoes });
    },
    /** Resolve quando não há trecho na fila nem em tratamento. */
    async ocioso() {
      do { await consumo; } while (consumindo);
    },
    contadores: () => ({ ...contadores }),
    /** Cancela o que está em andamento, descarta a fila e fecha todas as capturas. */
    async encerrar() {
      controle.abort();
      fila.length = 0;
      await Promise.allSettled(capturas.map(({ capturador, execucao }) => capturador.encerrarCaptura(execucao)));
      await consumo;
      return { estado: "encerrado", contadores: { ...contadores } };
    },
  });
}
