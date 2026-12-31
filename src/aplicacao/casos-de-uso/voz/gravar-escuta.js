/**
 * Guarda frase, contexto e áudio de quem concordou, enquanto a escuta roda. Nada aqui lança para a escuta nem a faz
 * esperar o disco. Contrato: docs/especificacoes/aplicacao/casos/voz/gravar-escuta.md.
 */
import { codigo } from "../../../dominio/analise/campos-registro.js";
import { VERSAO_GRAVACAO } from "../../../dominio/analise/gravacao-voz.js";
import { ESPERA_DA_CONTINUACAO_MS } from "../../../dominio/voz/palavra-de-aviso.js";

const INTERVALO_MS = 1000;
const AVISO_MS = 60_000;
const PRAZO_ENCERRAR_MS = 5000;
/** Áudio à espera do disco, somado: além disso a gravação para em vez de ocupar a memória. */
const MAXIMO_PENDENTE = 32 * 1024 * 1024;
const MAXIMO_DO_PEDIDO_MS = 5 * 60_000;

const duracaoMs = (bytes, taxa) => (bytes / 2 / taxa) * 1000;

/** As falas do pedido em um só áudio, com a pausa entre elas em silêncio, até o limite da continuação. */
export function juntarFalas(partes, taxa) {
  const blocos = [];
  partes.forEach((parte, indice) => {
    if (indice) {
      const pausa = Math.min(Math.max(parte.inicioMs - partes[indice - 1].fimMs, 0), ESPERA_DA_CONTINUACAO_MS);
      blocos.push(new Uint8Array(Math.round((pausa * taxa) / 1000) * 2));
    }
    blocos.push(parte.pcm);
  });
  const pcm = new Uint8Array(blocos.reduce((total, bloco) => total + bloco.length, 0));
  let posicao = 0;
  for (const bloco of blocos) {
    pcm.set(bloco, posicao);
    posicao += bloco.length;
  }
  return pcm;
}

const pcmDe = (partes) => partes.reduce((total, { pcm, inicioMs, fimMs }) => total + (pcm ? fimMs - inicioMs : 0), 0);

/** Junta falas ao pedido; passado o limite, solta o áudio de todas e deixa a marca de que ele existia. */
export function acrescentarFalas(partes, novas) {
  const juntas = [...partes, ...novas];
  if (!juntas.some(({ cortada }) => cortada) && pcmDe(juntas) <= MAXIMO_DO_PEDIDO_MS) return juntas;
  return juntas.map(({ pcm: _solto, ...parte }) => ({ ...parte, cortada: true }));
}

/**
 * `situacao(pessoa, modo)` devolve `permitido`, `suspenso` ou `revogado`; falha é suspensão. `pessoaDaVia(via)` diz
 * quem está na via agora. As vias são os objetos da escuta, usados só como chave.
 */
export function criarGravadorDaEscuta({ escolhas, audio, minutos, intervaloMs = INTERVALO_MS }, {
  armazem, situacao, novoId, agora = Date.now, aoEvento,
}) {
  const guardaTexto = escolhas.frase || escolhas.contexto;
  const vias = new Map();
  /** Gravações desta execução por pessoa, para a revogação alcançá-las. */
  const feitas = new Map();
  let ativo = false;
  /** Falha do disco ou falta de espaço encerra tudo, não só o áudio. */
  let guardando = true;
  let audioAtivo = audio !== undefined;
  let iniciadoEm;
  let terminaEm;
  let avisadoEm;
  let pendente = 0;
  let temporizador;
  let pessoaDaVia = () => undefined;
  let cadeia = Promise.resolve();
  let conferindo = false;

  const avisar = (evento) => { try { aoEvento?.(evento); } catch { /* só observação */ } };
  const consultar = (pessoa, modo) => {
    if (pessoa === undefined) return "suspenso";
    try { return situacao(pessoa, modo); } catch { return "suspenso"; }
  };
  const permitido = (pessoa, modo) => consultar(pessoa, modo) === "permitido";
  const enfileirar = (trabalho) => {
    const passo = cadeia.then(trabalho);
    cadeia = passo.catch(() => {});
    return passo;
  };

  function mostrarGravando() {
    avisadoEm = agora();
    const gravadas = [...vias.values()].filter(({ caida, sessao }) => !caida && (audio !== "sessao" || sessao));
    avisar({ tipo: "gravacao", modo: audio, vias: gravadas.filter(({ pessoa }) => permitido(pessoa, audio)).map(({ numero }) => numero),
      ...(terminaEm !== undefined && { termina_em: new Date(terminaEm).toISOString() }) });
  }

  function anotarFeita(pessoa, id) {
    if (!feitas.has(pessoa)) feitas.set(pessoa, new Set());
    feitas.get(pessoa).add(id);
  }

  /** Quem revogou no meio não deixa nada do que esta execução guardou. */
  async function esquecer(pessoa) {
    // Fecha antes de apagar: salvar uma gravação já apagada encerraria também a das outras vias.
    for (const via of vias.values()) {
      if (via.pessoa === pessoa) await fecharSessao(via, "completa", "consentimento_ausente").catch(() => {});
    }
    for (const id of feitas.get(pessoa) ?? []) {
      if (await armazem.apagar(id)) feitas.get(pessoa).delete(id);
    }
  }

  async function fecharSessao(via, situacaoFinal, motivo) {
    const { sessao } = via;
    if (!sessao) return;
    via.sessao = undefined;
    via.blocos = [];
    pendente -= via.pendente;
    via.pendente = 0;
    let duracao = {};
    let final = situacaoFinal;
    try { duracao = { duracao_ms: (await sessao.audio.encerrar()).duracao_ms }; } catch { final = "incompleta"; }
    sessao.dados = { ...sessao.dados, ...duracao, situacao: final, encerrado_em: new Date(agora()).toISOString(),
      ...(motivo && { motivo }) };
    await armazem.salvar(sessao.dados);
  }

  async function encerrarAudio(motivo, situacaoFinal = "completa") {
    if (!audioAtivo) return;
    audioAtivo = false;
    for (const via of vias.values()) await fecharSessao(via, situacaoFinal, motivo).catch(() => {});
    avisar({ tipo: "gravacao_encerrada", motivo });
  }

  /** O que falhou não continua por trás do aviso de que acabou. */
  function parar(motivo) {
    if (!guardando) return;
    guardando = false;
    audioAtivo = false;
    enfileirar(async () => {
      for (const via of vias.values()) await fecharSessao(via, "incompleta", motivo).catch(() => {});
    }).catch(() => {});
    avisar({ tipo: "gravacao_encerrada", motivo });
  }

  async function abrirSessao(via) {
    const id = novoId();
    const dados = { versao: VERSAO_GRAVACAO, gravacao_id: id, modo: "sessao", situacao: "em_curso",
      iniciado_em: new Date(agora()).toISOString(), pessoa_id: via.pessoa, via: via.numero, taxa: via.taxa, pedidos: [] };
    await armazem.criar(dados);
    anotarFeita(via.pessoa, id);
    via.sessao = { dados, audio: await armazem.abrirAudio(id, { taxa: via.taxa }), inicioMs: undefined };
  }

  /** O bloco só vai ao disco depois de conferido que a via ainda é da mesma pessoa e que ela concorda. */
  async function conferirVia(chave, via) {
    const atual = pessoaDaVia(chave);
    const consentimento = consultar(via.pessoa, "sessao");
    if (atual !== via.pessoa || consentimento !== "permitido") {
      const anterior = via.pessoa;
      const mudou = atual !== via.pessoa || via.sessao !== undefined;
      await fecharSessao(via, "completa", atual !== via.pessoa ? "pessoa_trocada" : "consentimento_ausente").catch(() => {});
      pendente -= via.pendente;
      via.blocos = [];
      via.pendente = 0;
      if (consentimento === "revogado") await esquecer(anterior);
      via.pessoa = atual;
      if (audioAtivo && mudou) mostrarGravando();
      return;
    }
    const { blocos } = via;
    const tamanho = via.pendente;
    if (!blocos.length) return;
    via.blocos = [];
    via.pendente = 0;
    pendente -= tamanho;
    const novo = !via.sessao;
    if (novo) await abrirSessao(via);
    via.sessao.inicioMs ??= blocos[0].inicioMs;
    for (const { dados } of blocos) await via.sessao.audio.escrever(dados);
    if (novo) mostrarGravando();
  }

  async function conferirTudo() {
    for (const pessoa of feitas.keys()) if (consultar(pessoa, "texto") === "revogado") await esquecer(pessoa);
    if (!audioAtivo) return;
    const parada = await armazem.paradaPedidaEm();
    if (parada !== undefined && parada >= iniciadoEm) return encerrarAudio("parada_pedida");
    const semEspaco = await armazem.motivoDoEspaco(pendente);
    if (semEspaco) return parar(semEspaco);
    if (audio === "sessao") for (const [chave, via] of vias) if (!via.caida) await conferirVia(chave, via);
    if (terminaEm !== undefined && agora() >= terminaEm) return encerrarAudio("tempo");
    if (agora() - avisadoEm >= AVISO_MS) mostrarGravando();
  }

  function bater() {
    if (conferindo) return;
    conferindo = true;
    enfileirar(conferirTudo).catch(() => parar("falha_gravacao")).finally(() => { conferindo = false; });
  }

  /** Só os tipos escolhidos; o áudio leva junto o que é preciso para avaliá-lo. */
  function montarPedido({ pedidoId, frase, conteudo, desfecho }, comAudio) {
    const { envios, ...contexto } = conteudo ?? {};
    const guardaContexto = conteudo && (comAudio || escolhas.contexto);
    const { estado, motivo } = desfecho;
    return {
      pedido_id: pedidoId, desfecho: { estado, ...(codigo(motivo) && { motivo }) },
      ...((comAudio || escolhas.frase) && { frase: Object.fromEntries(Object.entries(frase).filter(([, valor]) => valor !== undefined)) }),
      ...(guardaContexto && { contexto: { ...contexto, ...(escolhas.contexto && { envios }) } }),
    };
  }

  async function gravarPedido({ id, pessoa, via, taxa, pcm, pedido, modo, incompleto }) {
    if (!permitido(pessoa, modo)) return;
    const dados = { versao: VERSAO_GRAVACAO, gravacao_id: id, modo, situacao: "em_curso", iniciado_em: new Date(agora()).toISOString(),
      pessoa_id: pessoa, via, pedidos: [pedido] };
    const semEspaco = await armazem.motivoDoEspaco(pcm?.length ?? 0);
    if (semEspaco) return parar(semEspaco);
    await armazem.criar(dados);
    anotarFeita(pessoa, id);
    try {
      await completarPedido({ dados, taxa, pcm, pedido, incompleto });
    } catch (erro) {
      await armazem.salvar({ ...dados, situacao: "incompleta", motivo: "falha_gravacao",
        encerrado_em: new Date(agora()).toISOString() }).catch(() => {});
      throw erro;
    }
    // A revogação pode ter chegado entre a conferência e a escrita.
    if (consultar(pessoa, modo) === "revogado") await esquecer(pessoa);
  }

  async function completarPedido({ dados, taxa, pcm, pedido, incompleto }) {
    let medidas = {};
    if (pcm) {
      const audioDoPedido = await armazem.abrirAudio(dados.gravacao_id, { taxa });
      try { await audioDoPedido.escrever(pcm); } finally { medidas = { taxa, duracao_ms: (await audioDoPedido.encerrar()).duracao_ms }; }
      pedido.inicio_ms = 0;
      pedido.fim_ms = medidas.duracao_ms;
    }
    await armazem.salvar({ ...dados, ...medidas, situacao: incompleto ? "incompleta" : "completa",
      ...(incompleto && { motivo: "pedido_longo" }), encerrado_em: new Date(agora()).toISOString(), pedidos: [pedido] });
  }

  return Object.freeze({
    guardaConteudo: guardaTexto || audio !== undefined,
    /** Só o áudio pode recusar o início: frase e contexto indisponíveis deixam a escuta seguir. */
    async iniciar(abertas, consultarPessoa) {
      pessoaDaVia = consultarPessoa;
      const gravaveis = audio === undefined ? [] : abertas.filter(({ pessoa }) => permitido(pessoa, audio));
      if (audio !== undefined && !gravaveis.length) return { estado: "recusado", motivo: "nenhuma_via_gravavel" };
      if (audio === undefined && !guardaTexto) return { estado: "pronto" };
      let abertura;
      let prazo;
      const vencida = new Promise((resolver) => {
        prazo = setTimeout(resolver, PRAZO_ENCERRAR_MS, { estado: "recusado", motivo: "disco_lento" });
      });
      try { abertura = await Promise.race([armazem.abrir(), vencida]); } catch { abertura = { estado: "recusado", motivo: "falha_gravacao" }; }
      clearTimeout(prazo);
      if (abertura.estado !== "pronto") {
        if (audio !== undefined) return abertura;
        avisar({ tipo: "gravacao_encerrada", motivo: abertura.motivo });
        return { estado: "pronto" };
      }
      ativo = true;
      for (const { chave, pessoa, via: numero, taxa } of abertas) vias.set(chave, { pessoa, numero, taxa, blocos: [], pendente: 0 });
      return { estado: "pronto" };
    },
    /** A captura abriu: o tempo da sessão começa a contar. */
    comecar() {
      if (!ativo) return;
      iniciadoEm = agora();
      if (audio === "sessao") terminaEm = iniciadoEm + minutos * 60_000;
      if (audioAtivo) mostrarGravando();
      temporizador = setInterval(bater, intervaloMs);
      temporizador.unref?.();
    },
    bloco(chave, dados, inicioMs) {
      const via = vias.get(chave);
      if (!ativo || !audioAtivo || audio !== "sessao" || !via || via.caida || via.pessoa === undefined) return;
      if (pendente + dados.length > MAXIMO_PENDENTE) {
        return parar("disco_lento");
      }
      // A captura reaproveita a memória do bloco.
      via.blocos.push({ dados: Uint8Array.from(dados), inicioMs });
      via.pendente += dados.length;
      pendente += dados.length;
    },
    /** Se a fala precisa ser mantida até o fim do pedido. */
    guardaFala: (pessoa) => ativo && audioAtivo && audio === "pedidos" && permitido(pessoa, "pedidos"),
    /** Devolve o ID que a linha do resultado cita; a escrita segue depois, na fila própria. */
    pedido({ chave, pessoa, partes, ...pedido }) {
      const via = vias.get(chave);
      if (!ativo || !guardando || !via || pessoa === undefined) return undefined;
      const { sessao } = via;
      if (sessao && sessao.inicioMs !== undefined && via.pessoa === pessoa && permitido(pessoa, "sessao")) {
        const montado = montarPedido(pedido, true);
        const no = (ms) => Math.max(0, ms - sessao.inicioMs);
        if (partes.length) Object.assign(montado, { inicio_ms: no(partes[0].inicioMs), fim_ms: no(partes.at(-1).fimMs) });
        enfileirar(async () => {
          sessao.dados = { ...sessao.dados, pedidos: [...sessao.dados.pedidos, montado] };
          await armazem.salvar(sessao.dados);
        }).catch(() => parar("falha_gravacao"));
        return sessao.dados.gravacao_id;
      }
      const comPcm = partes.filter(({ pcm }) => pcm);
      const longo = partes.some(({ cortada }) => cortada)
        || comPcm.reduce((total, { pcm }) => total + duracaoMs(pcm.length, via.taxa), 0) > MAXIMO_DO_PEDIDO_MS;
      const comAudio = audioAtivo && audio === "pedidos" && (longo || comPcm.length > 0) && permitido(pessoa, "pedidos");
      const modo = comAudio ? "pedidos" : "texto";
      if (!comAudio && (!guardaTexto || !permitido(pessoa, "texto"))) return undefined;
      const id = novoId();
      const pcm = comAudio && !longo ? juntarFalas(comPcm, via.taxa) : undefined;
      const tamanho = pcm?.length ?? 0;
      if (pendente + tamanho > MAXIMO_PENDENTE) {
        parar("disco_lento");
        return undefined;
      }
      pendente += tamanho;
      enfileirar(() => gravarPedido({ id, pessoa, via: via.numero, taxa: via.taxa, pcm, modo, incompleto: comAudio && longo,
        pedido: montarPedido(pedido, comAudio) }))
        .catch(() => parar("falha_gravacao")).finally(() => { pendente -= tamanho; });
      return id;
    },
    cair(chave) {
      const via = vias.get(chave);
      if (!ativo || !via) return;
      via.caida = true;
      enfileirar(() => fecharSessao(via, "incompleta", "via_encerrada")).catch(() => {});
    },
    /** Espera o que falta gravar, com prazo: o disco preso não segura o encerramento da escuta. */
    async encerrar() {
      if (!ativo) return;
      clearInterval(temporizador);
      const fim = enfileirar(async () => {
        await conferirTudo();
        await encerrarAudio("escuta_encerrada");
      }).catch(() => {}).then(() => cadeia);
      let prazo;
      const vencido = new Promise((resolver) => { prazo = setTimeout(resolver, PRAZO_ENCERRAR_MS); });
      try { await Promise.race([fim, vencido]); } finally { clearTimeout(prazo); ativo = false; }
    },
  });
}
