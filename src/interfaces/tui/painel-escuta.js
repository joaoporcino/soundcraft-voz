/** Painel da escuta: início, opções da próxima escuta e eventos da sessão. Contrato: especificação da TUI, "Painel da escuta". */
import { createElement as h, useEffect, useMemo, useRef, useState } from "react";
import { Text, useInput } from "ink";
import { Menu, mover, passoDeFoco, Quadro, Tela, useLayout } from "./componentes.js";
import { useConferencia } from "./conferencia-escuta.js";
import { useOperacoes } from "./contexto.js";
import { limpar } from "./desfechos.js";
import { quebrar } from "./escuta-texto.js";

const LIMIAR_AUTOMATICO = "automatico";
export const LIMIARES_SESSAO = Object.freeze([undefined, LIMIAR_AUTOMATICO, -45, -50, -55, -60, -65, -70]);
export const PERFIS_SESSAO = Object.freeze([undefined, "original", "ganho", "ganho-compressao", "adaptativo"]);
export const FILTROS_DETECTOR_SESSAO = Object.freeze([undefined, "nenhum", "passa-altas"]);
/** Áudio do próximo início; nunca é guardado como preferência. */
export const AUDIOS_SESSAO = Object.freeze([undefined, "pedidos", "sessao"]);
const MINUTOS_DO_PAINEL = 20;
const MINIMO_DE_EVENTOS = 4;
const ROTULOS_AUDIO = { pedidos: "só os pedidos", sessao: `sessão, ${MINUTOS_DO_PAINEL} min` };
const DESCRICOES_AUDIO = {
  pedidos: "Só de quem concordou. Vale para a próxima escuta.",
  sessao: "Capta também quem estiver perto. Vale para a próxima escuta.",
};
const proximaOpcao = (opcoes, atual, passo = 1) => opcoes[mover(opcoes.indexOf(atual), passo, opcoes.length)];
export const proximoLimiarSessao = (atual, passo) => proximaOpcao(LIMIARES_SESSAO, atual, passo);
export const proximoPerfilSessao = (atual, passo) => proximaOpcao(PERFIS_SESSAO, atual, passo);
export const proximoFiltroDetectorSessao = (atual, passo) => proximaOpcao(FILTROS_DETECTOR_SESSAO, atual, passo);
const rotuloLimiar = (valor) => valor === undefined ? "padrão" : valor === LIMIAR_AUTOMATICO ? "automático, acompanha o ruído" : `${valor} dBFS`;
const AUTORIZA = "Ouve este microfone e envia o pedido ao intérprete.";
const AUTORIZA_ENSAIO = "Ouve o microfone, envia o pedido ao intérprete e muda só a mesa simulada.";

const LINHAS_FORA_DA_PERGUNTA = 12;
/** Número e espaço ao lado do rótulo, com folga; `largura` já desconta a moldura. */
const MARGEM_DA_OPCAO = 4;

/** Pergunta do canal que faltou no pedido, respondida por um dígito enquanto o painel estiver visível. */
function usePerguntaDoCanal(porta, ativo) {
  const { linhas, largura, compacto } = useLayout();
  const [pergunta, setPergunta] = useState();
  const pendente = useRef();
  const cabe = useRef();
  // O que distingue nomes repetidos fica no fim do rótulo: cortado, ele não serve de opção.
  cabe.current = (opcoes) => ativo && !compacto && opcoes.length + 2 <= linhas - LINHAS_FORA_DA_PERGUNTA
    && opcoes.every(({ rotulo }) => rotulo.length + MARGEM_DA_OPCAO <= largura);
  const responder = (numero) => {
    const atual = pendente.current;
    pendente.current = undefined;
    setPergunta(undefined);
    atual?.resolver(numero);
  };
  const responderAtual = useRef();
  responderAtual.current = responder;
  useEffect(() => {
    if (!ativo) return undefined;
    const remover = porta.apresentarPerguntaVoz?.((evento, { sinal }) => {
      if (pendente.current || sinal.aborted || !cabe.current(evento.opcoes)) return Promise.resolve();
      return new Promise((resolver) => {
        const item = { evento, resolver };
        pendente.current = item;
        sinal.addEventListener("abort", () => { if (pendente.current === item) responderAtual.current(); }, { once: true });
        setPergunta(item);
      });
    });
    return () => { remover?.(); responderAtual.current(); };
  }, [porta, ativo]);
  // Terminal reduzido esconde as opções: ninguém responde ao que não vê.
  useEffect(() => { if (pergunta && !cabe.current(pergunta.evento.opcoes)) responderAtual.current(); }, [pergunta, linhas, largura, compacto]);
  return { evento: pergunta?.evento, responder };
}

/** A escolha salva de mostrar as etapas; sem ela, valem as etapas à vista. */
function useAcompanhamento(porta) {
  const [escolhas, setEscolhas] = useState();
  const [aviso, setAviso] = useState();
  useEffect(() => {
    let fechada = false;
    void porta.despachar?.("registro_voz_consultar", {}, { carregamentoDeTela: true }).then((resposta) => {
      if (fechada || resposta?.estado !== "lido") return;
      setEscolhas(resposta.escolhas);
      porta.acompanharVoz?.(resposta.escolhas.acompanhar);
    });
    return () => { fechada = true; };
  }, [porta]);
  async function alternar() {
    if (!escolhas) return;
    const resposta = await porta.despachar("registro_voz_definir", { revisao: escolhas.revisao, acompanhar: !escolhas.acompanhar });
    if (!resposta.escolhas) return setAviso("escolha não salva; abra de novo.");
    setAviso(undefined);
    setEscolhas(resposta.escolhas);
    porta.acompanharVoz?.(resposta.escolhas.acompanhar);
  }
  return { escolhas, alternar, aviso, esquecerAviso: () => setAviso(undefined) };
}

/** Nomes das pessoas para os eventos, que só trazem o identificador. */
function useNomesDasPessoas(porta) {
  const [nomes, setNomes] = useState(new Map());
  useEffect(() => {
    let fechada = false;
    void porta.despachar?.("pessoa_listar", { inativas: true }, { carregamentoDeTela: true }).then((resposta) => {
      if (fechada || !Array.isArray(resposta?.pessoas)) return;
      setNomes(new Map(resposta.pessoas.map(({ id, nome }) => [id, nome])));
      porta.nomearPessoasVoz?.(resposta.pessoas);
    });
    return () => { fechada = true; };
  }, [porta]);
  return nomes;
}

/**
 * A parte dos eventos que cabe, contada em linhas da tela. `ancora` é a última linha lida: a do evento, contada desde
 * o início da escuta, e a parte dela depois da quebra. Sem âncora, valem as mais recentes.
 */
export function janelaDeEventos({ linhas, descartadas = 0 }, ancora, { largura, cabem }) {
  const tela = linhas.flatMap((linha, i) => quebrar(limpar(linha), largura).map((texto, parte) => ({ texto, linha: descartadas + i, parte })));
  const ultima = tela.length - 1;
  const minima = Math.min(ultima, cabem - 1);
  const lida = ancora && tela.findLastIndex(({ linha, parte }) => linha < ancora.linha || (linha === ancora.linha && parte <= ancora.parte));
  const fim = ancora ? Math.max(minima, lida) : ultima;
  const inicio = Math.max(0, fim - cabem + 1);
  function mover(passo) {
    const alvo = Math.max(minima, fim + passo);
    return alvo >= ultima ? undefined : { linha: tela[alvo].linha, parte: tela[alvo].parte };
  }
  return { visiveis: tela.slice(inicio, fim + 1).map(({ texto }) => texto), acima: inicio, abaixo: ultima - fim, mover, pagina: Math.max(1, cabem - 1) };
}

/** Os eventos ficam em memória somente durante a sessão da TUI. */
export function PainelEscuta({ ativo, voltar, abrir }) {
  const { porta } = useOperacoes();
  const { escolhas, alternar, aviso, esquecerAviso } = useAcompanhamento(porta);
  const nomes = useNomesDasPessoas(porta);
  const [audio, setAudio] = useState();
  const [ancora, setAncora] = useState();
  const anterior = useRef("parado");
  const { linhas, colunas, largura, compacto, moldura } = useLayout();
  const [retrato, setRetrato] = useState({ estado: "parado", linhas: [] });
  const [desafio, setDesafio] = useState();
  const { evento: pergunta, responder } = usePerguntaDoCanal(porta, ativo);
  const [limiarDbfs, setLimiarDbfs] = useState();
  const [perfilAudio, setPerfilAudio] = useState();
  const [filtroDetector, setFiltroDetector] = useState();
  const [cadastro, setCadastro] = useState(false);
  const [falado, setFalado] = useState(false);
  const [emAjustes, setEmAjustes] = useState(false);
  // Na ref também, para seta e Enter que chegam juntos valerem pelo foco novo, e não pelo último desenho.
  const [foco, setFoco] = useState("iniciar");
  const focoAtual = useRef("iniciar");
  const focar = (chave) => {
    focoAtual.current = chave;
    setFoco(chave);
  };
  const pendente = useRef();
  const atual = useRef();
  atual.current = { ativo, linhas, largura, compacto, desafio };
  // Fora do estado: o desafio pode chegar antes de o último desfecho ser desenhado.
  const ultimoDesfecho = useRef();
  useEffect(() => porta.observarVoz((novo) => {
    ultimoDesfecho.current = novo.desfecho;
    setRetrato(novo);
  }), [porta]);
  // As escolhas do painel valem para uma escuta só.
  useEffect(() => {
    // Escuta já aberta ao entrar: o fim dela não pode deixar o início em foco.
    if (!["parado", "encerrado"].includes(retrato.estado) && focoAtual.current === "iniciar") focar(undefined);
    if (anterior.current !== retrato.estado && ["parado", "encerrado"].includes(retrato.estado)) {
      for (const voltar of [setAudio, setLimiarDbfs, setPerfilAudio, setFiltroDetector]) voltar(undefined);
      for (const voltar of [setCadastro, setFalado]) voltar(false);
    }
    anterior.current = retrato.estado;
  }, [retrato.estado]);
  useEffect(() => {
    if (!ativo) return undefined;
    const cancelar = () => {
      const anterior = pendente.current;
      pendente.current = undefined;
      anterior?.resolver(false);
    };
    const remover = porta.apresentarConfirmacaoVoz?.((evento, { sinal }) => {
      if (pendente.current || sinal?.aborted) return Promise.resolve(false);
      let texto;
      try {
        texto = `Via ${evento.via} · ação ${evento.posicao} · ${evento.operacao} · parâmetros ${JSON.stringify(evento.parametros)}`
          .replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, " ");
      } catch { return Promise.resolve(false); }
      if (!Number.isSafeInteger(evento.via) || !Number.isSafeInteger(evento.posicao)
        || typeof evento.operacao !== "string" || !evento.operacao || !evento.parametros
        || typeof evento.parametros !== "object") return Promise.resolve(false);
      const dimensoes = atual.current;
      const porLinha = Math.floor((dimensoes.largura - 2) / 2);
      if (!dimensoes.ativo || dimensoes.compacto || porLinha < 1) return Promise.resolve(false);
      const caracteres = Array.from(texto);
      const partes = [];
      while (caracteres.length) partes.push(caracteres.splice(0, porLinha).join(""));
      if (partes.length > dimensoes.linhas - 12) return Promise.resolve(false);
      return new Promise((resolver) => {
        const aoAbortar = () => { if (pendente.current === item) cancelar(); };
        const item = { partes, sinal, via: evento.via, anterior: ultimoDesfecho.current, resolver: (resultado) => {
          sinal?.removeEventListener("abort", aoAbortar);
          resolver(resultado);
        } };
        pendente.current = item;
        sinal?.addEventListener("abort", aoAbortar, { once: true });
        if (sinal?.aborted) return cancelar();
        setDesafio(item);
      });
    }) ?? (() => {});
    return () => { atual.current = { ...atual.current, ativo: false }; remover(); cancelar(); };
  }, [porta, ativo]);
  useEffect(() => {
    if (!desafio || pendente.current !== desafio) return;
    void porta.aguardarRenderVoz().then((exibido) => {
      if (pendente.current !== desafio) return;
      const dimensoes = atual.current;
      const cabe = dimensoes.ativo && !dimensoes.compacto && !desafio.sinal?.aborted
        && desafio.partes.length <= dimensoes.linhas - 12
        && desafio.partes.every((parte) => Array.from(parte).length * 2 <= dimensoes.largura - 2);
      pendente.current = undefined;
      const visivel = () => {
        const agora = atual.current;
        return agora.ativo && agora.desafio === desafio && !agora.compacto && !desafio.sinal?.aborted
          && desafio.partes.length <= agora.linhas - 12
          && desafio.partes.every((parte) => Array.from(parte).length * 2 <= agora.largura - 2);
      };
      desafio.resolver(exibido === true && cabe ? { exibido: true, vigente: visivel } : false);
    }, () => { if (pendente.current === desafio) { pendente.current = undefined; desafio.resolver(false); } });
  }, [desafio, porta]);
  const parada = ["parado", "encerrado"].includes(retrato.estado);
  const conferencia = useConferencia({ parada, cadastro, nomes });
  // Decidido o pedido que pediu a confirmação, os eventos voltam. Tirar o desafio antes disso só pode negar.
  useEffect(() => {
    const decidido = retrato.desfecho && retrato.desfecho !== desafio?.anterior && retrato.desfecho.via === desafio?.via;
    if (desafio && (parada || decidido)) setDesafio(undefined);
  }, [desafio, retrato.desfecho, parada]);
  const ajustes = { ...(limiarDbfs === LIMIAR_AUTOMATICO ? { "limiar-automatico": true } : limiarDbfs !== undefined && { "limiar-dbfs": limiarDbfs }),
    ...(perfilAudio !== undefined && { "perfil-audio": perfilAudio }),
    ...(filtroDetector !== undefined && { "filtro-detector": filtroDetector }),
    ...(audio && { gravar: audio }), ...(audio === "sessao" && { "gravar-minutos": MINUTOS_DO_PAINEL }) };
  const corrigir = parada && (Boolean(retrato.recusa?.preencherEm) || conferencia.nasConfiguracoes) && Boolean(abrir);
  const ajustado = [limiarDbfs, perfilAudio, filtroDetector].some((valor) => valor !== undefined);
  function iniciar() {
    setAncora(undefined);
    focar(undefined);
    porta.iniciarVoz({ cadastro: cadastro && !conferencia.ensaio, ...(conferencia.ensaio && { ensaio: true }), ...(falado && { encerramento: "explicito" }), ...ajustes });
  }
  /** Item que troca um valor na própria linha; `trocar` recebe o sentido. */
  const opcao = (chave, rotulo, valor, descricao, trocar) => ({ chave, colunas: [rotulo, valor], descricao, trocar, acionar: () => trocar(1) });
  const etapas = opcao("etapas", "Mostrar etapas", escolhas?.acompanhar === false ? "não" : "sim",
    "Cada passo do pedido, com o tempo. A escolha fica salva.", () => void alternar());
  const parar = { chave: "parar", rotulo: "Parar escuta", descricao: "Fecha o microfone. O pedido em curso é interrompido.", acionar: () => {
    focar(undefined);
    void porta.pararVoz();
  } };
  function itensDoMenu() {
    if (desafio) return [parar];
    if (!parada) {
      return [etapas, ...(retrato.gravacao ? [{ chave: "parar-audio", rotulo: "Parar gravação", descricao: "Encerra só o áudio; a escuta continua.",
        acionar: () => void porta.despachar("gravacao_voz_parar", {}) }] : []), parar];
    }
    if (emAjustes) {
      return [
        opcao("limiar", "Limiar", rotuloLimiar(limiarDbfs), "Menor capta fala mais baixa e também mais ruído.", (passo) => setLimiarDbfs((atual) => proximoLimiarSessao(atual, passo))),
        opcao("perfil", "Tratamento do áudio", perfilAudio ?? "padrão", "Como o som é preparado antes da transcrição.", (passo) => setPerfilAudio((atual) => proximoPerfilSessao(atual, passo))),
        opcao("filtro", "Filtro do detector", filtroDetector ?? "padrão", "Experimental; pode atenuar a fala.", (passo) => setFiltroDetector((atual) => proximoFiltroDetectorSessao(atual, passo))),
        { chave: "concluir", rotulo: "Voltar ao painel", acionar: fecharAjustes },
      ];
    }
    return [
      { chave: "iniciar", rotulo: conferencia.ensaio ? "Iniciar ensaio" : "Iniciar escuta", descricao: conferencia.ensaio ? AUTORIZA_ENSAIO : AUTORIZA, acionar: iniciar },
      ...(corrigir ? [{ chave: "corrigir", rotulo: "Abrir as configurações", descricao: conferencia.ensaio ? "Onde se troca o endereço da mesa." : "Onde se corrige o que impede a escuta.", acionar: () => abrir("configuracao") }] : []),
      ...(conferencia.nosMicrofones && abrir ? [{ chave: "microfone", rotulo: "Escolher o microfone", descricao: "Abre Áudio e voz, onde cada pessoa tem o seu.", acionar: () => abrir("voz") }] : []),
      ...(conferencia.ensaio ? [] : [opcao("ouvir", "O que ouvir", cadastro ? "som e cadastros" : "pedidos de som",
        cadastro ? "A voz também altera cadastros. Vale para a próxima escuta." : "Níveis, mutes e perguntas à mesa.", () => setCadastro((atual) => !atual))]),
      opcao("fim", "Fim do pedido", falado ? "falado" : "automático",
        falado ? "O pedido só fecha com a expressão de fim. Vale para a próxima escuta." : "O pedido fecha quando a pessoa para de falar.", () => setFalado((atual) => !atual)),
      opcao("audio", "Gravar áudio", ROTULOS_AUDIO[audio] ?? "não", DESCRICOES_AUDIO[audio] ?? "O som do microfone não é guardado.",
        (passo) => setAudio((atual) => proximaOpcao(AUDIOS_SESSAO, atual, passo))),
      etapas,
      { chave: "ajustes", colunas: ["Ajustes de captação", ajustado ? "alterados" : "padrão"], descricao: "Limiar, tratamento e filtro. Nada altera o sinal da mesa.",
        acionar: () => { setEmAjustes(true); focar("limiar"); } },
      ...(abrir ? [{ chave: "dados", rotulo: "Dados da voz", descricao: "O que fica guardado, consentimentos, gravações e limpeza.", acionar: () => abrir("dados-voz") }] : []),
    ];
  }
  function fecharAjustes() {
    setEmAjustes(false);
    focar("ajustes");
  }
  const itens = pergunta ? [] : itensDoMenu();
  // O item em foco sai da tela quando a escuta muda de estado. Nada herda o foco, senão o Enter de parar poderia iniciar.
  const posicao = (chaveEmFoco) => itens.findIndex(({ chave }) => chave === chaveEmFoco);
  const cursor = posicao(foco);
  const teclas = compacto ? "Setas/Enter: escolher · Esc: voltar"
    : [pergunta ? "Número: responder" : `Setas: mover · Enter: escolher${emAjustes && parada ? " · ←/→: trocar" : ""}`, parada ? "Esc: voltar" : "Esc: voltar sem parar"].join(" · ");
  const situacao = parada && retrato.recusa?.semAbrir ? "não começou" : retrato.estado;
  const cabecalho = quebrar(`Estado: ${situacao}${retrato.ensaio && !parada ? " · ENSAIO, mesa simulada" : ""}`, largura);
  // Sem moldura o menu não mostra as frases, e elas trazem avisos: o painel as escreve. No terminal pequeno, o aviso de falha toma o lugar até a próxima seta.
  const semFrases = compacto && Boolean(aviso);
  const fraseDe = (item) => (item?.descricao && !semFrases ? quebrar(`  ${item.descricao}`, largura) : []);
  const frases = Math.max(0, ...itens.map((item) => fraseDe(item).length));
  // Caminho, título, aviso da rolagem e uma linha livre, além da moldura e do que está escrito acima e abaixo dos eventos.
  const livres = linhas - 4 - (moldura ? 2 : 0) - (retrato.gravacao ? 1 : 0) - cabecalho.length - frases
    - quebrar(teclas, colunas).length - (aviso ? quebrar(`AVISO: ${aviso}`, colunas).length : 0);
  // Depois dos eventos, para o que falta ficar à vista; com tudo pronto, só quando não há eventos.
  const daConferencia = conferencia.impede || !retrato.linhas.length ? conferencia.linhas.join("\n") : "";
  const lido = useMemo(() => (daConferencia ? { ...retrato, linhas: [...retrato.linhas, ...daConferencia.split("\n")] } : retrato), [retrato, daConferencia]);
  const total = useMemo(() => janelaDeEventos(lido, undefined, { largura, cabem: MINIMO_DE_EVENTOS }).visiveis.length, [lido, largura]);
  const paraMenu = Math.max(3, livres - Math.min(MINIMO_DE_EVENTOS, total));
  // O menu que não cabe mostra uma janela e gasta duas linhas dizendo quantos itens ficaram de fora.
  const linhasDoMenu = itens.length <= paraMenu ? itens.length : paraMenu - 2;
  const cabem = Math.max(1, livres - Math.min(itens.length, paraMenu));
  const janela = useMemo(() => janelaDeEventos(lido, ancora, { largura, cabem }), [lido, ancora, largura, cabem]);
  useInput((entrada, tecla) => {
    if (tecla.escape) return emAjustes && parada ? fecharAjustes() : voltar();
    if (pergunta) {
      if (!/^\d$/.test(entrada)) return undefined;
      focar(undefined);
      return responder(Number(entrada));
    }
    if (tecla.pageUp) return setAncora(janela.mover(-janela.pagina));
    if (tecla.pageDown) return setAncora(janela.mover(janela.pagina));
    if (tecla.end) return setAncora(undefined);
    const passo = passoDeFoco(tecla);
    const atual = posicao(focoAtual.current);
    if (passo) {
      esquecerAviso();
      return focar(itens[atual < 0 ? (passo > 0 ? 0 : itens.length - 1) : mover(atual, passo, itens.length)].chave);
    }
    if (emAjustes && parada && (tecla.leftArrow || tecla.rightArrow)) return itens[atual]?.trocar?.(tecla.leftArrow ? -1 : 1);
    return tecla.return ? itens[atual]?.acionar() : undefined;
  }, { isActive: ativo });
  const texto = (chave, conteudo, extras) => h(Text, { key: chave, wrap: "truncate-end", ...extras }, conteudo);
  return h(Tela, { teclas, mensagens: [aviso && { tipo: "aviso", texto: aviso }] },
    h(Quadro, { titulo: emAjustes && parada ? "AJUSTES DE CAPTAÇÃO" : "PAINEL DE ESCUTA" },
      ...(retrato.gravacao ? [texto("gravando", retrato.gravacao, { bold: true })] : []),
      ...cabecalho.map((linha, i) => texto(`cabecalho-${i}`, linha)),
      ...(itens.length ? [h(Menu, { key: "menu", itens, cursor, linhas: linhasDoMenu })] : []),
      ...(moldura ? [] : fraseDe(itens[cursor]).map((linha, i) => texto(`frase-${i}`, linha))),
      ...(pergunta ? [
        texto("pergunta", limpar(`Qual ${pergunta.dito}? Pedido de ${nomes.get(pergunta.pessoa) ?? pergunta.pessoa ?? "entrada"}, via ${pergunta.via}.`)),
        ...pergunta.opcoes.map(({ numero, rotulo }) => texto(`opcao-${numero}`, limpar(`${numero} ${rotulo}`))),
        texto("responder", "Tecle o número. Outro número desiste, sem efeito."),
      ] : desafio ? [texto("confirmar", "Confirme pela mesma entrada: diga confirmo ou cancelo."),
        ...desafio.partes.map((parte, i) => texto(`desafio-${i}`, parte))]
        : [...janela.visiveis.map((linha, i) => texto(`evento-${i}`, linha)),
          ...(janela.acima || janela.abaixo ? [texto("rolagem",
            `… ${janela.acima} acima · ${janela.abaixo} abaixo · PgUp/PgDn: rolar · End: mais recentes`, { dimColor: true })] : [])])));
}
