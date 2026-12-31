/** Painel da escuta: início, opções da próxima escuta e eventos da sessão. Contrato: especificação da TUI, "Painel da escuta". */
import { createElement as h, useEffect, useMemo, useRef, useState } from "react";
import { Text, useInput } from "ink";
import { Quadro, Tela, useLayout } from "./componentes.js";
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
const ROTULOS_AUDIO = { pedidos: "só os pedidos de quem concordou", sessao: `sessão de ${MINUTOS_DO_PAINEL} min; capta quem estiver perto` };
const proximaOpcao = (opcoes, atual) => opcoes[(opcoes.indexOf(atual) + 1) % opcoes.length];
export const proximoLimiarSessao = (atual) => proximaOpcao(LIMIARES_SESSAO, atual);
export const proximoPerfilSessao = (atual) => proximaOpcao(PERFIS_SESSAO, atual);
export const proximoFiltroDetectorSessao = (atual) => proximaOpcao(FILTROS_DETECTOR_SESSAO, atual);
const rotuloLimiar = (valor) => valor === undefined ? "padrão" : valor === LIMIAR_AUTOMATICO ? "automático, acompanha o ruído" : `${valor} dBFS`;
const rotuloPerfil = (valor) => valor ?? "padrão";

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
    if (!resposta.escolhas) return setAviso("Não foi possível salvar a escolha. Abra o painel de novo.");
    setAviso(undefined);
    setEscolhas(resposta.escolhas);
    porta.acompanharVoz?.(resposta.escolhas.acompanhar);
  }
  return { escolhas, alternar, aviso };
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
  const { escolhas, alternar, aviso } = useAcompanhamento(porta);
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
    if (anterior.current !== retrato.estado && ["parado", "encerrado"].includes(retrato.estado)) {
      for (const voltar of [setAudio, setLimiarDbfs, setPerfilAudio, setFiltroDetector]) voltar(undefined);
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
  // Decidido o pedido que pediu a confirmação, os eventos voltam. Tirar o desafio antes disso só pode negar.
  useEffect(() => {
    const decidido = retrato.desfecho && retrato.desfecho !== desafio?.anterior && retrato.desfecho.via === desafio?.via;
    if (desafio && (parada || decidido)) setDesafio(undefined);
  }, [desafio, retrato.desfecho, parada]);
  const ajustes = { ...(limiarDbfs === LIMIAR_AUTOMATICO ? { "limiar-automatico": true } : limiarDbfs !== undefined && { "limiar-dbfs": limiarDbfs }),
    ...(perfilAudio !== undefined && { "perfil-audio": perfilAudio }),
    ...(filtroDetector !== undefined && { "filtro-detector": filtroDetector }),
    ...(audio && { gravar: audio }), ...(audio === "sessao" && { "gravar-minutos": MINUTOS_DO_PAINEL }) };
  const iniciar = (opcoes) => {
    setAncora(undefined);
    porta.iniciarVoz({ ...opcoes, ...ajustes });
  };
  const emFoco = Boolean(desafio || pergunta);
  const corrigir = parada && Boolean(retrato.recusa?.preencherEm) && Boolean(abrir);
  const etapas = escolhas?.acompanhar === false ? "não mostra" : "mostra";
  const autoriza = "Iniciar autoriza captura local e envio do pedido ao intérprete.";
  // Do mais completo ao mais curto: vale o primeiro que ainda deixa ler os eventos.
  const cabecalhos = (!parada || emFoco ? [[]] : [[
    autoriza,
    "Na próxima escuta (nada altera o sinal da mesa):",
    `  l  Limiar: ${rotuloLimiar(limiarDbfs)} · menor capta mais ruído`,
    `  f  Perfil do áudio: ${rotuloPerfil(perfilAudio)}`,
    `  g  Filtro do detector: ${filtroDetector ?? "padrão"} · experimental; pode atenuar a fala`,
    `  u  Áudio: ${ROTULOS_AUDIO[audio] ?? "não grava"}`,
    `  a  Etapas do pedido: ${etapas}`,
  ], [autoriza, `Próxima: l limiar ${rotuloLimiar(limiarDbfs)} · f perfil ${rotuloPerfil(perfilAudio)} · g filtro ${filtroDetector ?? "padrão"}`
    + ` · u áudio ${ROTULOS_AUDIO[audio] ?? "não grava"} · a etapas ${etapas}`], [autoriza]])
    .map((extras) => [`Estado: ${retrato.estado}`, ...extras].flatMap((linha) => quebrar(linha, largura)));
  const teclas = [
    ...(parada ? [...(compacto ? ["s/c: som/e cadastros", "d/e: fim falado"] : ["s: escutar som", "c: som e cadastros", "d/e: idem, com fim falado"]), ...(corrigir ? ["i: configurar"] : []), "o: dados da voz"]
      : ["p: parar", `a: ${escolhas?.acompanhar === false ? "mostrar" : "esconder"} etapas`, ...(retrato.gravacao ? ["k: parar áudio"] : [])]),
    parada ? "Esc: voltar" : "Esc: voltar sem parar",
  ].join(" · ");
  // Caminho, título, aviso da rolagem e uma linha livre, além da moldura e do que está escrito acima e abaixo dos eventos.
  const livres = linhas - 4 - (moldura ? 2 : 0) - (retrato.gravacao ? 1 : 0)
    - quebrar(teclas, colunas).length - (aviso ? quebrar(`AVISO: ${aviso}`, colunas).length : 0);
  const cabecalho = cabecalhos.find((opcao) => livres - opcao.length >= MINIMO_DE_EVENTOS) ?? cabecalhos.at(-1);
  const cabem = Math.max(1, livres - cabecalho.length);
  const janela = useMemo(() => janelaDeEventos(retrato, ancora, { largura, cabem }), [retrato, ancora, largura, cabem]);
  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (pergunta && /^\d$/.test(entrada)) return responder(Number(entrada));
    if (tecla.upArrow) return setAncora(janela.mover(-1));
    if (tecla.downArrow) return setAncora(janela.mover(1));
    if (tecla.pageUp) return setAncora(janela.mover(-janela.pagina));
    if (tecla.pageDown) return setAncora(janela.mover(janela.pagina));
    if (tecla.end) return setAncora(undefined);
    if (entrada === "a") return void alternar();
    if (!parada) {
      if (entrada === "p") void porta.pararVoz();
      if (entrada === "k" && retrato.gravacao) void porta.despachar("gravacao_voz_parar", {});
      return undefined;
    }
    if (entrada === "s") iniciar({ cadastro: false });
    if (entrada === "c") iniciar({ cadastro: true });
    if (entrada === "d") iniciar({ cadastro: false, encerramento: "explicito" });
    if (entrada === "e") iniciar({ cadastro: true, encerramento: "explicito" });
    if (entrada === "l") setLimiarDbfs((atual) => proximoLimiarSessao(atual));
    if (entrada === "f") setPerfilAudio((atual) => proximoPerfilSessao(atual));
    if (entrada === "g") setFiltroDetector((atual) => proximoFiltroDetectorSessao(atual));
    if (entrada === "u") setAudio((atual) => proximaOpcao(AUDIOS_SESSAO, atual));
    if (entrada === "o") abrir?.("dados-voz");
    if (entrada === "i" && corrigir) abrir("configuracao");
  }, { isActive: ativo });
  const texto = (chave, conteudo, extras) => h(Text, { key: chave, wrap: "truncate-end", ...extras }, conteudo);
  return h(Tela, { teclas, mensagens: [aviso && { tipo: "aviso", texto: aviso }] },
    h(Quadro, { titulo: "PAINEL DE ESCUTA" },
      ...(retrato.gravacao ? [texto("gravando", retrato.gravacao, { bold: true })] : []),
      ...cabecalho.map((linha, i) => texto(`cabecalho-${i}`, linha)),
      ...(pergunta ? [
        texto("pergunta", limpar(`Qual ${pergunta.dito}? Pedido de ${nomes.get(pergunta.pessoa) ?? pergunta.pessoa ?? "entrada"}, via ${pergunta.via}.`)),
        ...pergunta.opcoes.map(({ numero, rotulo }) => texto(`opcao-${numero}`, limpar(`${numero} ${rotulo}`))),
        texto("responder", "Tecle o número. Outro número desiste, sem efeito."),
      ] : desafio ? [texto("confirmar", "Confirme pela mesma entrada: diga confirmo ou cancelo."),
        ...desafio.partes.map((parte, i) => texto(`desafio-${i}`, parte))]
        : [...janela.visiveis.map((linha, i) => texto(`evento-${i}`, linha)),
          ...(janela.acima || janela.abaixo ? [texto("rolagem",
            `… ${janela.acima} acima · ${janela.abaixo} abaixo · Setas: rolar · End: mais recentes`, { dimColor: true })] : [])])));
}
