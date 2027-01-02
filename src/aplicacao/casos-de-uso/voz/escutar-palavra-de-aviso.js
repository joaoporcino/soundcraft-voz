/**
 * Residente de voz: escuta as entradas com vínculo de pessoa ativa e entrega ao laço só o pedido dito depois
 * da palavra de aviso. Com `aoTrecho`, é o teste do microfone: só mostra o que entendeu. Contrato: docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md.
 */
import {
  camposVinculoComputador, entradasAdministrativasValidas, mesmoDispositivo, situacaoEntradaComputador, taxaDeEscuta,
} from "../../../dominio/voz/vinculo-entrada-computador.js";
import {
  ESPERA_DA_CONTINUACAO_MS, ESPERA_DO_PEDIDO_MS, juntarPartes, pedidoDepoisDaPalavra, separarFimDoPedido,
  somenteAPalavra, temPalavras,
} from "../../../dominio/voz/palavra-de-aviso.js";
import { acrescentarFalas } from "./gravar-escuta.js";
import { diverge, resolverEntradaDaPessoa } from "./resolver-entrada-da-pessoa.js";
import { medirPedido, somarFalas } from "./apoio/medicao-do-pedido.js";
import { criarDuracaoDoPedido } from "./apoio/duracao-do-pedido.js";
import { ESPERA_DA_ESCOLHA_MS, criarPerguntaDeAlvo } from "./apoio/pergunta-de-alvo.js";
import { comPrazoDoRegistro } from "./apoio/prazo-do-registro.js";
import { iniciarCiclosDoPedido, registrarDesfechoPiloto } from "./registrar-desfecho-piloto.js";
import { prepararDivulgacaoConsulta } from "./executar-cadastro-voz.js";

/** Blocos de 100 ms na taxa em que o dispositivo abre. */
const formatoDe = (taxa) => ({ taxa, representacao: "int16", quadrosPorBloco: taxa / 10 });
/** Desfechos que renovam a seleção do evento: recusa e falha não contam como pedido. */
const ACEITOS = new Set(["aplicado_simulado", "concluido", "sem_alteracao", "resultado_desconhecido", "duvida", "consultado"]);
/** Quem disse a palavra espera resposta: o pedido que se perdeu é avisado todas as vezes. */
const AVISA_SEMPRE = new Set(["pedido_incompleto", "palavra_sem_pedido", "pedido_longo", "pedido_sem_fim"]);
const recusado = (motivo, dados) => ({ estado: "recusado", motivo, ...dados });
const assinaturaDe = (vinculo) => JSON.stringify(camposVinculoComputador(vinculo));
const entradaSelecionada = (politica, vinculo) => politica?.habilitada === true && typeof politica.revisao === "string"
  && politica.revisao.length > 0 && entradasAdministrativasValidas(politica.entradas)
  && politica.entradas.some((entrada) => entrada.via === vinculo.via && mesmoDispositivo(entrada, vinculo));
/** Tempo para responder ao desafio, no áudio da via, como na pergunta do canal. */
const ESPERA_DA_CONFIRMACAO_MS = ESPERA_DA_ESCOLHA_MS;
/** Som contínuo mais longo que isto não é a resposta e deixa de segurar o prazo. */
const FALA_DA_CONFIRMACAO_MS = 10_000;
/** A fala começou no prazo contado do fim da anterior, na posição do áudio da via. */
const noPrazo = (fimMs, prazoMs, inicioMs) => inicioMs - fimMs <= prazoMs;

export function escutarPalavraDeAviso(
  { autorizarLocal, autorizarJev, maximoNaFila, esperaMaximaMs, origem, encerramento = "automatico", prazoRegistroMs, guardarResultado = true,
    atrasoMaximoMs = Infinity, duracaoMaximaMs = Infinity, silencioMaximoMs = Infinity },
  {
    vinculos, descoberta, criarCapturador, criarDetector, declarado, palavra, eventoAtual, transcrever,
    interpretar, executar, conferirConexao, autorizarEntradaPadrao, abrirHistorico, marcarPedido, novoId, agora, antesDeAbrir, aoEvento,
    apresentarConfirmacao, perguntarAlvo, escuta = {},
    aoDescarte = () => {}, aoTrecho, aoPedido, aoEtapa, gravador, memoriaMb,
  },
) {
  const controle = new AbortController();
  const abrirRegistro = abrirHistorico && comPrazoDoRegistro(abrirHistorico, prazoRegistroMs);
  const explicito = encerramento === "explicito";
  const prazoDoPedido = explicito ? silencioMaximoMs : ESPERA_DO_PEDIDO_MS;
  const prazoDaContinuacao = explicito ? silencioMaximoMs : ESPERA_DA_CONTINUACAO_MS;
  const duracao = criarDuracaoDoPedido(explicito ? duracaoMaximaMs : Infinity);
  const fila = [];
  /** Trabalhos dos pedidos já fechados, à espera da vez no intérprete. */
  const prontos = [];
  /** Pedidos que perguntaram o canal e ainda não têm desfecho. */
  const perguntados = new Set();
  const capturas = [];
  const contadores = {
    sem_palavra: 0, palavra_sem_pedido: 0, sem_fala: 0, falha_transcricao: 0, pedido_incompleto: 0, pedido_longo: 0, pedido_sem_fim: 0, fila_cheia: 0, espera_excedida: 0,
    sem_pessoa: 0, invalidado: 0, trecho_longo: 0, trecho_curto: 0, falha: 0, pedidos: 0,
  };
  let consumo = Promise.resolve();
  let consumindo = false;
  let consumoConfirmacao = Promise.resolve();
  let consumindoConfirmacao = false;
  let confirmacao;
  let iniciado = false;
  let aberta;

  const anunciados = new Set();
  /** O descarte é avisado só pelo nome, sem nada do trecho, e uma vez por motivo, salvo o de um pedido. */
  const contar = (motivo) => {
    contadores[motivo] += 1;
    // No teste cada descarte aparece; o trecho sem a palavra já sai com o texto.
    if (aoTrecho && motivo !== "pedidos" && motivo !== "sem_palavra") observar({ motivo });
    if (motivo === "pedidos" || (anunciados.has(motivo) && !AVISA_SEMPRE.has(motivo))) return;
    anunciados.add(motivo);
    try { aoDescarte(motivo); } catch { /* só observação */ }
  };
  /** O observador não pode derrubar a captura nem a fila. */
  const avisar = (evento) => { try { aoEvento?.(evento); } catch { /* só observação */ } };

  const observar = (trecho) => { try { aoTrecho(trecho); } catch { /* só observação */ } };

  /** A pessoa lê o que foi entendido antes de o intérprete receber. */
  function mostrarPedido({ vinculo: { pessoa, via } }, texto) {
    try { aoPedido?.({ pessoa, via, texto }); } catch { /* só observação */ }
  }

  /** Teste do microfone: o que seguiria para o intérprete só é mostrado. */
  function mostrar(item, transcrito, { pedido, continuacao }) {
    const { pessoa, via } = item.vinculo;
    const depoisDaPalavra = Boolean(pedido) && pedidoDepoisDaPalavra(transcrito, item.palavra) === undefined;
    const reconhecida = pedido !== undefined || Boolean(continuacao);
    if (!reconhecida) contar("sem_palavra");
    observar({
      pessoa, via, transcrito, reconhecida, depoisDaPalavra, ...(continuacao && { continuacao }),
      ...(pedido && { pedido }), duracaoMs: item.duracaoMs, nivelDbfs: item.nivelDbfs,
      ...(item.ruidoDbfs !== undefined && { ruidoDbfs: item.ruidoDbfs }), ...(item.saturado && { saturado: true }),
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
      const politicaEntrada = via.administrativa ? autorizarEntradaPadrao?.() : undefined;
      const entradaPadrao = via.administrativa && entradaSelecionada(politicaEntrada, vinculo);
      if (via.administrativa && !entradaPadrao) return undefined;
      if (via.administrativa) {
        vinculo = { dispositivo: vinculo.dispositivo, api: vinculo.api, via: vinculo.via };
      } else if (via.microfone) {
        const origemAtual = atual.origens?.find(({ microfone }) => microfone === via.microfone);
        if (!origemAtual || origemAtual.via !== vinculo.via || !mesmoDispositivo(atual.entradaUsbMesa, vinculo)
          || atual.entradaUsbMesa.mesa !== vinculo.mesa) return undefined;
        if (origemAtual.situacao === "via_repetida") return { motivo: "via_repetida" };
        if (!origemAtual.pessoa && (origemAtual.situacao !== "sem_pessoa" || !entradaPadrao)) return { semPessoa: true };
        vinculo = { ...vinculo, pessoa: origemAtual.pessoa, canalMesa: origemAtual.canalMesa };
        const motivo = !entradaPadrao && vinculo.pessoa && motivoDoPiloto(vinculo);
        if (motivo) return { motivo };
      } else {
        const salvo = atual.vinculos.find(({ pessoa }) => pessoa === via.pessoa);
        if (!salvo?.pessoaAtiva || ["substituido_pelo_microfone", "via_repetida"].includes(salvo.situacao)
          || assinaturaDe(salvo) !== via.assinatura) return undefined;
      }
      if (entradaPadrao) {
        const dados = { tipo: "entrada", dispositivo: vinculo.dispositivo, api: vinculo.api, via: vinculo.via,
          ...(via.microfone && { microfone: via.microfone }), ...(vinculo.mesa && { mesa: vinculo.mesa }),
          ...(vinculo.pessoa && { pessoa: vinculo.pessoa }) };
        const ligacoes = via.administrativa ? [atual.revisoes,
          atual.vinculos.filter((item) => item.via === vinculo.via && mesmoDispositivo(item, vinculo)),
          (atual.origens ?? []).filter((item) => item.via === vinculo.via && mesmoDispositivo(atual.entradaUsbMesa, vinculo))] : undefined;
        const assinatura = JSON.stringify([dados, ligacoes]);
        if (via.assinaturaAtor !== assinatura) {
          via.assinaturaAtor = assinatura;
          via.atorEntrada = Object.freeze(dados);
        }
        vinculo = { ...vinculo, ator: via.atorEntrada };
      }
      const { palavraFim } = atual;
      const chave = JSON.stringify([evento, dita, palavraFim, vinculo, via.microfone && atual.revisoes,
        entradaPadrao && politicaEntrada.revisao]);
      return { chave, palavra: dita, palavraFim, vinculo };
    } catch {
      return undefined;
    }
  }

  const vigente = ({ via, chave }) => !controle.signal.aborted && !via.caida && retrato(via)?.chave === chave;

  /** Entrega o pedido à gravação e devolve o ID dela, quando alguma coisa vai ser guardada. */
  function gravar({ via, vinculo: { pessoa }, palavra: dita, palavraFim }, { partes, transcricao, texto = "" }, dados) {
    try {
      return gravador?.pedido({ chave: via, pessoa, partes, ...dados,
        frase: { transcricao, palavra: dita, palavra_fim: explicito ? palavraFim : undefined, texto } });
    } catch {
      return undefined;
    }
  }

  /** O pedido perdido depois da palavra também é guardado, com a parte que se perdeu, se foi a mesma pessoa. */
  function gravarPerdido(aberto, motivo, trechos = []) {
    if (motivo === "invalidado") return;
    gravar(aberto.item, { ...aberto, partes: acrescentarFalas(aberto.partes, trechos.filter(({ chave }) => chave === aberto.item.chave)) },
      { pedidoId: novoId(), desfecho: { estado: "descartado", motivo } });
  }

  function desistir(via, motivo, trechos) {
    const { espera } = via;
    via.espera = undefined;
    contar(motivo);
    gravarPerdido(espera, motivo, trechos);
  }

  const vencer = (via) => desistir(via, "palavra_sem_pedido");

  const conexaoCaiu = () => {
    try { return Boolean(conferirConexao) && !conferirConexao(); } catch { return true; }
  };

  function aprontar(trabalho) {
    prontos.push(trabalho);
    if (!consumindo) consumo = consumir();
  }

  /** A resposta entra na mesma fila dos pedidos: o laço nunca atende dois ao mesmo tempo. */
  const pergunta = criarPerguntaDeAlvo({
    apresentar: perguntarAlvo,
    valida: ({ item }) => vigente(item) && !conexaoCaiu(),
    aoConcluir(pedido, alvo) {
      // O atraso recomeça na resposta, e a fila depois dela conta.
      pedido.ditoEm = agora();
      aprontar(async () => {
        perguntados.delete(pedido);
        pedido.medicao.retomar({ refazer: Boolean(alvo) });
        pedido.historico.retomar();
        if (alvo) await seguir(pedido, alvo);
        else await finalizar(pedido, pedido.duvida);
      });
    },
  });

  /** Um desafio só vale para uma ação e para a via cujo vínculo originou o pedido. */
  function concluirConfirmacao(aceita) {
    const pendente = confirmacao;
    if (!pendente) return;
    confirmacao = undefined;
    pendente.resolver(aceita === true);
  }

  function confirmarNaVia(origemDoPedido, pedidoId, dados) {
    if (confirmacao || !vigente(origemDoPedido) || conexaoCaiu()) return Promise.resolve(false);
    const { via } = origemDoPedido;
    // Um “confirmo” atrasado para o desafio vencido não pode aprovar o pedido que já esperava atrás dele.
    if (origemDoPedido.inicioMs <= via.confirmacaoVencidaMs) return Promise.resolve(false);
    pergunta.cancelar();
    const parametros = structuredClone(dados.parametros);
    const { pessoa, via: numero } = retrato(via).vinculo;
    const { promise, resolve } = Promise.withResolvers();
    const pendente = { via, chave: origemDoPedido.chave, desdeMs: apresentarConfirmacao ? Infinity : via.posicaoMs,
      prazoDesdeMs: via.posicaoMs, resolver: resolve };
    confirmacao = pendente;
    const evento = { tipo: "confirmacao_solicitada", pessoa, via: numero, pedido_id: pedidoId,
      posicao: dados.posicao, operacao: dados.operacao, parametros };
    if (apresentarConfirmacao) {
      Promise.resolve().then(() => apresentarConfirmacao(evento, { sinal: controle.signal })).then((exibido) => {
        if (confirmacao !== pendente) return;
        if ((exibido !== true && (exibido?.exibido !== true || typeof exibido.vigente !== "function"))
          || !vigente(origemDoPedido) || conexaoCaiu()) return concluirConfirmacao(false);
        pendente.apresentacaoVigente = exibido === true ? () => true : exibido.vigente;
        pendente.desdeMs = via.posicaoMs;
        pendente.prazoDesdeMs = via.posicaoMs;
        iniciarConsumoConfirmacao();
      }, () => { if (confirmacao === pendente) concluirConfirmacao(false); });
      iniciarConsumoConfirmacao();
      return promise;
    }
    try {
      if (aoEvento?.(evento) !== true) concluirConfirmacao(false);
    } catch {
      concluirConfirmacao(false);
    }
    iniciarConsumoConfirmacao();
    return promise;
  }

  /** O prazo ainda não passou no áudio da via ou uma fala começada dentro dele pode chegar. */
  function podeChegar(via, fimMs, prazoMs) {
    return noPrazo(fimMs, prazoMs, via.posicaoMs)
      || (via.falando && noPrazo(fimMs, prazoMs, via.inicioFalaMs))
      || [...via.pendentes].some((item) => noPrazo(fimMs, prazoMs, item.inicioMs));
  }

  /** A resposta ao desafio começa depois dele; som que já vinha de antes ou que não termina não segura o prazo. */
  function respostaPodeChegar(via, { prazoDesdeMs }) {
    const ateMs = prazoDesdeMs + ESPERA_DA_CONFIRMACAO_MS;
    const vale = (inicioMs) => inicioMs >= prazoDesdeMs && inicioMs <= ateMs;
    return via.posicaoMs <= ateMs
      || (via.falando && vale(via.inicioFalaMs) && via.posicaoMs - via.inicioFalaMs <= FALA_DA_CONFIRMACAO_MS)
      || [...via.pendentes].some(({ inicioMs }) => vale(inicioMs));
  }

  /** A parte perdida: o pedido a que ela pertence não pode seguir incompleto. */
  function falhar(via, inicioMs, motivo = "pedido_incompleto", trechos = []) {
    via.falhas.push({ inicioMs, motivo, trechos });
  }

  const falhaNoPrazo = (via, fimMs, prazoMs, ateMs) => via.falhas.find(({ inicioMs }) =>
    inicioMs > fimMs && inicioMs < ateMs && noPrazo(fimMs, prazoMs, inicioMs));

  /** Uma parte ainda por transcrever veio antes da falha e decide primeiro. */
  const haParteAntes = (via, falha) => [...via.pendentes].some((item) => item.inicioMs < falha.inicioMs);

  function descartar(via, motivo, trechos) {
    const { montagem } = via;
    via.montagem = undefined;
    contar(motivo);
    gravarPerdido(montagem, motivo, trechos);
  }

  /** O pedido está completo: segue uma única vez para o intérprete ou, no teste, para a tela. */
  function fechar(via) {
    const { montagem } = via;
    const { item, texto, medida } = montagem;
    via.montagem = undefined;
    if (!aoTrecho) {
      aprontar(() => atender(item, texto, medida, montagem));
    } else if (!vigente(item)) {
      contar("invalidado");
    } else {
      contar("pedidos");
      observar({ completo: texto });
      gravar(item, montagem, { pedidoId: novoId(), desfecho: { estado: "teste" } });
    }
  }

  function conferir(via) {
    if (via.caida || controle.signal.aborted) return;
    if (confirmacao?.via === via && (!vigente({ via, chave: confirmacao.chave }) || conexaoCaiu())) {
      concluirConfirmacao(false);
    } else if (confirmacao?.via === via && !respostaPodeChegar(via, confirmacao)) {
      via.confirmacaoVencidaMs = via.posicaoMs;
      concluirConfirmacao(false);
    }
    pergunta.conferir(via);
    const { espera, montagem } = via;
    if (espera) {
      const falha = falhaNoPrazo(via, espera.fimMs, prazoDoPedido, Infinity);
      if (falha && !haParteAntes(via, falha)) desistir(via, falha.motivo, falha.trechos);
      else if (!falha && (duracao.passou(via, espera.desdeMs) || !podeChegar(via, espera.fimMs, prazoDoPedido))) vencer(via);
    }
    if (montagem) {
      const falha = falhaNoPrazo(via, montagem.fimMs, prazoDaContinuacao, Infinity);
      if (falha && !haParteAntes(via, falha)) descartar(via, falha.motivo, falha.trechos);
      else if (!falha && duracao.passou(via, montagem.desdeMs)) descartar(via, "pedido_longo");
      else if (!falha && !podeChegar(via, montagem.fimMs, prazoDaContinuacao)) {
        // Sem a palavra de fim ninguém disse que o pedido estava completo.
        if (explicito) descartar(via, "pedido_sem_fim");
        else fechar(via);
      }
    }
    if (!via.espera && !via.montagem && !via.pendentes.size) via.falhas.length = 0;
  }

  /** Só o que o pedido precisa depois da transcrição. */
  const guardado = ({ via, chave, vinculo, palavra: dita, palavraFim, inicioMs }) =>
    ({ via, chave, vinculo, palavra: dita, palavraFim, inicioMs });
  const trechosDe = (item) => item.blocos?.trechos ?? [item.trecho];

  /**
   * O que o trecho transcrito faz no pedido da via: continua o que está em montagem ou abre um, com o que veio
   * depois da palavra ou, na espera, com o trecho inteiro. `pedido` é `null` na palavra sozinha.
   */
  function receberParte(item, texto) {
    const { via } = item;
    const sozinha = Boolean(texto) && somenteAPalavra(texto, item.palavra);
    const depois = pedidoDepoisDaPalavra(texto, item.palavra);
    const comAviso = sozinha || depois !== undefined;
    const { montagem } = via;
    if (montagem) {
      const continua = noPrazo(montagem.fimMs, prazoDaContinuacao, item.inicioMs);
      const falha = falhaNoPrazo(via, montagem.fimMs, prazoDaContinuacao, item.inicioMs);
      if (falha) {
        descartar(via, falha.motivo, falha.trechos);
      } else if (continua && (montagem.item.chave !== item.chave || conexaoCaiu())) {
        descartar(via, "invalidado");
        if (!comAviso) return { descartado: true };
      } else if (!continua || comAviso) {
        if (explicito) descartar(via, continua ? "pedido_incompleto" : "pedido_sem_fim");
        else fechar(via);
      } else {
        if (texto) {
          montagem.texto = juntarPartes(montagem.texto, texto);
          montagem.transcricao = juntarPartes(montagem.transcricao, texto);
        }
        montagem.partes = acrescentarFalas(montagem.partes, trechosDe(item));
        montagem.medida = somarFalas(montagem.medida, item.medida);
        montagem.fimMs = item.fimMs;
        montagem.ditoEm = item.chegou;
        return { continuacao: true };
      }
    }
    if (via.espera) {
      const { fimMs, chave } = via.espera;
      // O começo do pedido se perdeu: esta fala seria só o fim dele.
      const falha = falhaNoPrazo(via, fimMs, prazoDoPedido, item.inicioMs);
      if (falha) desistir(via, falha.motivo, falha.trechos);
      else if (!noPrazo(fimMs, prazoDoPedido, item.inicioMs)) vencer(via);
      else if (chave !== item.chave || conexaoCaiu()) desistir(via, "invalidado");
    }
    if (sozinha) {
      pergunta.cancelar();
      via.espera = { item: guardado(item), fimMs: item.fimMs, desdeMs: item.inicioMs, chave: item.chave, transcricao: texto, partes: trechosDe(item) };
      const { pessoa, via: numero } = item.vinculo;
      avisar({ tipo: "palavra_ouvida", pessoa, via: numero, palavra: item.palavra });
      return { pedido: null };
    }
    const pedido = depois ?? (via.espera && texto ? texto.trim() : undefined);
    if (pedido !== undefined) {
      pergunta.cancelar();
      const daPalavra = depois === undefined ? via.espera : undefined;
      via.espera = undefined;
      via.montagem = { item: guardado(item), texto: pedido, fimMs: item.fimMs, medida: item.medida,
        desdeMs: daPalavra?.desdeMs ?? item.inicioMs, ditoEm: item.chegou,
        transcricao: daPalavra ? juntarPartes(daPalavra.transcricao, texto) : texto,
        partes: acrescentarFalas(daPalavra?.partes ?? [], trechosDe(item)) };
    }
    return { pedido };
  }

  function concluir({ item, pedidoId }, resultado) {
    const { pessoa, via } = item.vinculo;
    contar("pedidos");
    avisar({ tipo: "pedido", pessoa, via, pedido_id: pedidoId, ...resultado });
  }

  async function atender(item, texto, fala, montagem) {
    pergunta.cancelar();
    const pedidoId = novoId();
    const pedido = {
      item, texto, pedidoId, montagem, ditoEm: montagem.ditoEm, historico: iniciarCiclosDoPedido(pedidoId),
      medicao: medirPedido({ fala, escuta, agora, guardarConteudo: gravador?.guardaConteudo === true,
        aoEtapa: aoEtapa && ((etapa) => aoEtapa({ tipo: "etapa", pedido_id: pedidoId, ...etapa })) }),
      // O pedido pode mudar a própria origem: quem falou continua sendo o ator das ações seguintes.
      origemDoPedido: { via: item.via, chave: item.chave, inicioMs: item.inicioMs },
    };
    try {
      pedido.gravar = await abrirRegistro?.();
    } catch {
      return concluir(pedido, recusado("registro_indisponivel"));
    }
    if (!vigente(item)) return contar("invalidado");
    await seguir(pedido);
  }

  /** Outro pedido à espera ou já começado nesta via dispensa a pergunta. */
  const podePerguntar = ({ via }) => !controle.signal.aborted && !prontos.length && !via.espera && !via.montagem;

  /** O pedido de som que demorou demais depois da fala mudaria a mesa quando ninguém mais espera. */
  const atrasado = ({ ditoEm }) => agora() - ditoEm > atrasoMaximoMs;

  /** Interpreta e executa. Com `alvo`, a resposta à pergunta do canal, o pedido inteiro é conferido de novo. */
  async function seguir(pedido, alvo) {
    const { item, texto, pedidoId, historico, medicao, origemDoPedido } = pedido;
    const { pessoa } = item.vinculo;
    let resultado;
    try {
      if (!alvo) pedido.marca = marcarPedido?.();
      let escolha;
      if (!vigente(item)) {
        escolha = recusado("origem_alterada");
      } else if (conexaoCaiu()) {
        escolha = recusado("conexao_alterada");
      } else if (atrasado(pedido)) {
        escolha = recusado("pedido_atrasado");
      } else {
        if (!alvo) mostrarPedido(item, texto);
        escolha = await medicao.interpretar(() => interpretar({
          medicao, ...(alvo ? { alvoEscolhido: alvo } : pergunta.disponivel && { perguntarAlvo: true }),
          pessoa, vinculo: item.vinculo, texto, sinal: controle.signal, pedidoId,
          conferirOrigem: () => vigente(origemDoPedido),
          conferirEntrada: (ator) => {
            const atual = retrato(item.via);
            return vigente(origemDoPedido) && item.vinculo.ator === ator && atual?.vinculo?.ator === ator
              ? { situacao: pessoa ? "disponivel" : "sem_pessoa", revisao: origemDoPedido.chave } : undefined;
          },
          renovarOrigem() { origemDoPedido.chave = retrato(item.via)?.chave; },
        }));
      }
      historico.anotar("interpretacao", escolha);
      if (!vigente(item)) {
        resultado = recusado("origem_alterada");
      } else if (conexaoCaiu()) {
        resultado = recusado("conexao_alterada");
      } else if (!escolha.comando) {
        resultado = { estado: escolha.estado, ...(escolha.motivo && { motivo: escolha.motivo }),
          ...(escolha.explicacao && { explicacao: escolha.explicacao }) };
        if (!alvo && escolha.alvos && podePerguntar(item) && pergunta.abrir(pedido, escolha.alvos)) {
          pedido.duvida = resultado;
          perguntados.add(pedido);
          medicao.suspender();
          return;
        }
      } else if (escolha.perecivel && atrasado(pedido)) {
        resultado = recusado("pedido_atrasado");
      } else {
        resultado = await medicao.executar(() => executar(escolha.comando, controle.signal, pedidoId,
          (dados) => confirmarNaVia(origemDoPedido, pedidoId, dados)));
        historico.anotar("execucao", resultado);
      }
    } catch {
      resultado = { estado: "falha_execucao" };
    }
    await finalizar(pedido, resultado);
  }

  /** O desfecho único do pedido: marca, histórico, registro de comandos e evento. */
  async function finalizar(pedido, resultado) {
    const { item, texto, pedidoId, historico, medicao, marca, montagem, gravar: gravarLinha } = pedido;
    const { pessoa } = item.vinculo;
    if (ACEITOS.has(resultado.estado)) {
      try { marca?.confirmar(); } catch { /* a marca não nega o pedido */ }
    }
    // O cadastro grava o próprio desfecho: o histórico guarda um por pedido.
    const { desfechoGravado, ...publicado } = resultado;
    const final = desfechoGravado ? publicado : await registrarDesfechoPiloto({
      data: historico.data, ciclos: historico.ciclos, origem, pessoa, pedidoId, resultado: publicado,
    }, gravarLinha);
    const gravacaoId = gravar(item, { ...montagem, texto }, { pedidoId, conteudo: medicao.conteudo(), desfecho: publicado });
    let comRegistro = final;
    try {
      const linha = medicao.linha({ pedidoId, data: historico.data, vinculo: item.vinculo, resultado: publicado,
        divulgado: prepararDivulgacaoConsulta(publicado), gravacaoId });
      if (guardarResultado) await gravarLinha?.(linha);
    } catch {
      comRegistro = { ...final, registro: "falha_registro" };
    }
    concluir(pedido, prepararDivulgacaoConsulta(comRegistro));
  }

  /** O trecho que não chegou a ser entendido. */
  function perder(item, contador, motivo) {
    if (confirmacao?.via === item.via && item.inicioMs >= confirmacao.desdeMs) concluirConfirmacao(false);
    // Uma perda na fila pode ser conhecida antes de a transcrição do bloco anterior responder.
    if (item.blocos?.perdido) return;
    if (item.blocos) {
      item.blocos.perdido = true;
      item.blocos.texto = "";
    }
    falhar(item.via, item.inicioMs, motivo, trechosDe(item));
    contar(contador);
  }

  /** Só o último bloco da fala pode reconhecer a palavra ou completar uma parte do pedido. */
  function receberTranscricao(item, transcricao) {
    const { blocos, via } = item;
    if (blocos?.perdido) return;
    if (transcricao?.estado === "sem_fala" || (transcricao?.estado === "transcrito" && !temPalavras(transcricao.texto))) {
      return blocos ? perder(item, "sem_fala") : contar("sem_fala");
    }
    if (transcricao?.estado !== "transcrito") return perder(item, "falha_transcricao");
    let texto = transcricao.texto;
    if (blocos) {
      blocos.medida = somarFalas(blocos.medida, item.medida);
      item.medida = blocos.medida;
      if (blocos.texto && !item.somenteSilencio) texto = juntarPartes(blocos.texto, texto);
      blocos.texto = texto;
      blocos.duracaoMs += item.duracaoMs;
      if (item.parcial) return;
      item.duracaoMs = blocos.duracaoMs;
    }
    if (confirmacao?.via === via) {
      // Fala anterior ao desafio nunca pode ser usada como resposta nem como outro pedido.
      if (item.inicioMs < confirmacao.desdeMs) return;
      let visivel = true;
      try { if (apresentarConfirmacao) visivel = confirmacao.apresentacaoVigente?.() === true; } catch { visivel = false; }
      const autorizada = vigente({ via, chave: confirmacao.chave }) && !conexaoCaiu() && visivel
        && somenteAPalavra(texto, "confirmo");
      concluirConfirmacao(autorizada);
      return;
    }
    const parte = receberParte(item, texto);
    if (parte.descartado) return;
    if (via.montagem && duracao.excedeu(via.montagem, item)) return descartar(via, "pedido_longo");
    // A expressão pode atravessar pausas. Só vale no pedido desta via, depois da palavra de aviso.
    const fim = explicito && via.montagem ? separarFimDoPedido(via.montagem.texto, item.palavraFim) : undefined;
    if (fim !== undefined && parte.pedido !== undefined) parte.pedido = fim || null;
    if (aoTrecho) mostrar(item, texto, parte);
    else if (!parte.continuacao && parte.pedido === undefined) contar("sem_palavra");
    if (fim === undefined) return;
    if (!fim) return descartar(via, "pedido_incompleto");
    via.montagem.texto = fim;
    fechar(via);
  }

  async function tratar(item) {
    if (item.blocos?.perdido) return;
    if (esperaMaximaMs !== undefined && agora() - item.chegou > esperaMaximaMs) return perder(item, "espera_excedida");
    if (!vigente(item)) {
      if (confirmacao?.via === item.via) concluirConfirmacao(false);
      return perder(item, "invalidado", "invalidado");
    }
    const { pcm } = item;
    item.pcm = undefined;
    const comeco = agora();
    const transcricao = item.somenteSilencio ? { estado: "transcrito", texto: item.blocos.texto }
      : await transcrever({ pcm, taxa: item.via.taxa, sinal: controle.signal });
    const transcritoEm = agora();
    item.medida = { fala: item.duracaoMs, fila: comeco - item.chegou, transcricao: transcritoEm - comeco, transcritoEm,
      chegou: item.chegou, nivel_dbfs: item.nivelDbfs, ruido_dbfs: item.ruidoDbfs, saturado: Boolean(item.saturado) };
    if (!vigente(item)) {
      if (confirmacao?.via === item.via) concluirConfirmacao(false);
      return perder(item, "invalidado", "invalidado");
    }
    receberTranscricao(item, transcricao);
  }

  /** A execução espera a resposta, mas a transcrição da fila precisa continuar sem outro pedido executar. */
  function iniciarConsumoConfirmacao() {
    if (!confirmacao || consumindoConfirmacao || !fila.length) return;
    consumindoConfirmacao = true;
    consumoConfirmacao = (async () => {
      try {
        while (confirmacao && fila.length && !controle.signal.aborted) {
          const item = fila.shift();
          await tratar(item).catch(() => perder(item, "falha"));
          item.via.pendentes.delete(item);
          conferir(item.via);
        }
      } finally {
        consumindoConfirmacao = false;
        iniciarConsumoConfirmacao();
      }
    })();
  }

  /** Um trecho por vez: transcrição e laço nunca se sobrepõem entre as vias. */
  async function consumir() {
    consumindo = true;
    try {
      while ((prontos.length || fila.length) && !controle.signal.aborted) {
        if (prontos.length) {
          await prontos.shift()().catch(() => contar("falha"));
          await consumoConfirmacao;
          continue;
        }
        const item = fila.shift();
        await tratar(item).catch(() => perder(item, "falha"));
        item.via.pendentes.delete(item);
        conferir(item.via);
      }
    } finally {
      consumindo = false;
    }
  }

  function enfileirar(item) {
    if (fila.length >= maximoNaFila) return perder(item, "fila_cheia");
    fila.push(item);
    item.via.pendentes.add(item);
    if (confirmacao) iniciarConsumoConfirmacao();
    if (!consumindo) consumo = consumir();
  }

  function receber(via, dados) {
    if (via.caida || controle.signal.aborted) return;
    try { gravador?.bloco(via, dados, via.posicaoMs); } catch { /* a gravação não afeta a escuta */ }
    try {
      via.posicaoMs += (dados.length / 2 / via.taxa) * 1000;
      for (const evento of via.detector.receber(dados)) {
        via.falando = evento.tipo === "inicio" || evento.parcial === true;
        if (evento.tipo === "inicio") {
          const atual = retrato(via);
          if (confirmacao?.via === via && (atual?.chave !== confirmacao.chave || conexaoCaiu())) {
            concluirConfirmacao(false);
          }
          via.inicioFalaMs = evento.emMs;
          via.aberto = atual && { ...atual, inicioMs: evento.emMs };
        } else if (evento.tipo === "descartado") {
          contar(evento.motivo);
        } else if (via.aberto?.semPessoa) {
          falhar(via, via.inicioFalaMs, "invalidado");
          contar("sem_pessoa");
        } else if (via.aberto?.motivo) {
          falhar(via, via.inicioFalaMs, "invalidado");
          contar("invalidado");
          avisar({ tipo: "via_recusada", microfone: via.microfone, via: via.vinculo.via, motivo: via.aberto.motivo });
        } else if (via.aberto) {
          if (evento.parcial) via.aberto.blocos ??= { texto: "", duracaoMs: 0, trechos: [] };
          const trecho = { chave: via.aberto.chave, inicioMs: via.aberto.inicioMs, fimMs: evento.fimMs,
            ...(gravador?.guardaFala(via.aberto.vinculo.pessoa) && { pcm: evento.pcm }) };
          const { blocos } = via.aberto;
          if (blocos) blocos.trechos = acrescentarFalas(blocos.trechos, [trecho]);
          enfileirar({ via, ...via.aberto, trecho, parcial: evento.parcial, somenteSilencio: evento.somenteSilencio,
            fimMs: evento.fimMs, nivelDbfs: evento.nivelDbfs, ruidoDbfs: evento.ruidoDbfs, saturado: evento.saturado, duracaoMs: (evento.pcm.length / 2 / via.taxa) * 1000,
            pcm: evento.pcm, chegou: agora() });
        } else {
          falhar(via, via.inicioFalaMs, "invalidado");
          contar("invalidado");
        }
        if (!via.falando) via.aberto = undefined;
      }
      conferir(via);
    } catch {
      // Falha no tratamento de uma via não pode encerrar a captura das outras.
      contar("falha");
    }
  }

  function cair(vias, motivo) {
    if (controle.signal.aborted) return;
    for (const via of vias) {
      via.caida = true;
      gravador?.cair(via);
      if (confirmacao?.via === via) concluirConfirmacao(false);
      pergunta.conferir(via);
      via.aberto = undefined;
      via.espera = undefined;
      via.montagem = undefined;
      avisar({ tipo: "via_encerrada", pessoa: via.pessoa, via: via.vinculo.via, motivo,
        ...(via.microfone && { microfone: via.microfone }) });
    }
  }

  /** Vias disponíveis, agrupadas por dispositivo. As do USB podem estar sem pessoa. */
  async function resolverVias() {
    const grupos = new Map();
    const situacoes = [];
    const salvos = vinculos.consultar();
    const politicaEntrada = autorizarEntradaPadrao?.();
    let listagem;
    const descobertaUnica = { listar: () => (listagem ??= descoberta.listar({ sinal: controle.signal })) };
    function incluir(entrada, vinculo, microfone, administrativa = false) {
      const taxa = taxaDeEscuta(entrada.taxas);
      if (taxa === undefined) {
        const { pessoa, via: numero } = vinculo;
        situacoes.push({
          ...(microfone ? { microfone } : { pessoa }), via: numero, estado: "recusada", motivo: "taxa_nao_suportada",
        });
        return;
      }
      const via = {
        pessoa: vinculo.pessoa, vinculo, microfone, administrativa, assinatura: assinaturaDe(vinculo), taxa,
        detector: criarDetector({ taxa }), posicaoMs: 0, falando: false, pendentes: new Set(), falhas: [],
      };
      if (!grupos.has(entrada.identificador)) grupos.set(entrada.identificador, []);
      grupos.get(entrada.identificador).push(via);
    }
    if (politicaEntrada?.habilitada && entradasAdministrativasValidas(politicaEntrada.entradas)) {
      const resposta = await descobertaUnica.listar();
      const entradas = resposta.estado === "ok" ? resposta.entradas : null;
      for (const vinculo of politicaEntrada.entradas) {
        if (!entradaSelecionada(politicaEntrada, vinculo)) continue;
        const situacao = situacaoEntradaComputador(vinculo, entradas);
        if (situacao !== "disponivel") {
          situacoes.push({ via: vinculo.via, estado: "recusada", motivo: "entrada_computador_" + situacao });
          continue;
        }
        incluir(entradas.find((entrada) => mesmoDispositivo(vinculo, entrada)), vinculo, undefined, true);
      }
    }
    for (const salvo of salvos.vinculos) {
      if (entradaSelecionada(politicaEntrada, salvo)) continue;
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
        if (entradaSelecionada(politicaEntrada, vinculo)) continue;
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
    else for (const via of vias) gravador?.cair(via);
    for (const { pessoa, vinculo, microfone } of vias) {
      situacoes.push({
        pessoa, ...(microfone && { microfone }), via: vinculo.via, estado: escutando ? "escutando" : "recusada",
        ...(!escutando && { motivo: resposta.motivo ?? resposta.estado }),
      });
    }
  }

  /** Uma linha por escuta encerrada, só com contagens; a falha não impede o encerramento. */
  async function registrarSessao() {
    if (!aberta || aoTrecho || !abrirRegistro || !guardarResultado) return;
    const { iniciado_em, vias } = aberta;
    aberta = undefined;
    try {
      const linha = { tipo: "sessao_voz", pedido_id: novoId(), iniciado_em, encerrado_em: new Date().toISOString(),
        resultado: "encerrada", vias, escuta, contadores: { ...contadores }, ...(memoriaMb && { memoria_mb: memoriaMb() }) };
      await (await abrirRegistro())(linha);
    } catch { /* o encerramento continua */ }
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
      const abertas = disponiveis.flatMap(([, vias]) => [...vias.values()]);
      const pessoaDaVia = (via) => (via.caida ? undefined : retrato(via)?.vinculo?.pessoa);
      if (gravador && abertas.length && !controle.signal.aborted) {
        const gravacao = await gravador.iniciar(abertas.map((via) => (
          { chave: via, pessoa: pessoaDaVia(via), via: via.vinculo.via, taxa: via.taxa })), pessoaDaVia);
        if (gravacao.estado === "recusado") return gravacao;
      }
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
      if (!capturas.length) return recusado("nenhuma_via_escutada", { vias: situacoes });
      gravador?.comecar();
      aberta = { iniciado_em: new Date().toISOString(),
        vias: [...new Set(situacoes.filter(({ estado }) => estado === "escutando").map(({ via }) => via))] };
      return { estado: "escutando", vias: situacoes };
    },
    /** Resolve quando não há trecho nem pedido fechado à espera; o pedido em montagem só fecha com mais áudio. */
    async ocioso() {
      do { await consumo; } while (consumindo);
    },
    contadores: () => ({ ...contadores }),
    /** Cancela o que está em andamento, descarta a fila e fecha todas as capturas. */
    async encerrar() {
      controle.abort();
      concluirConfirmacao(false);
      pergunta.cancelar();
      fila.length = 0;
      prontos.length = 0;
      await Promise.allSettled(capturas.map(({ capturador, execucao }) => capturador.encerrarCaptura(execucao)));
      await consumo;
      // A pergunta interrompida ainda deve ao histórico o desfecho do pedido, sem efeito.
      for (const pedido of perguntados) {
        perguntados.delete(pedido);
        await finalizar(pedido, pedido.duvida);
      }
      await gravador?.encerrar();
      await registrarSessao();
      return { estado: "encerrado", contadores: { ...contadores } };
    },
  });
}
