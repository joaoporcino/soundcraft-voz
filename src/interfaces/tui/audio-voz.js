import { createElement as h, useEffect, useRef, useState } from "react";
import { Box, Text, useInput } from "ink";
import { DetalheAcoes, ListaCadastro, Quadro, Tela, useLayout } from "./componentes.js";
import { FormularioOperacao } from "./formulario.js";
import { useConsulta, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";
import { TELAS_DADOS_VOZ } from "./dados-voz.js";
import { TELAS_PEDIDOS_VOZ } from "./pedidos-voz.js";

const PROCURANDO = "procurando dispositivos…";
const VIAS_MAXIMAS = 64;
const LIMIAR_AUTOMATICO = "automatico";
export const LIMIARES_SESSAO = Object.freeze([undefined, LIMIAR_AUTOMATICO, -45, -50, -55, -60, -65, -70]);
export const PERFIS_SESSAO = Object.freeze([undefined, "original", "ganho", "ganho-compressao", "adaptativo"]);
export const FILTROS_DETECTOR_SESSAO = Object.freeze([undefined, "nenhum", "passa-altas"]);
/** Áudio do próximo início; nunca é guardado como preferência. */
export const AUDIOS_SESSAO = Object.freeze([undefined, "pedidos", "sessao"]);
const MINUTOS_DO_PAINEL = 20;
const ROTULOS_AUDIO = { pedidos: "só os pedidos de quem concordou", sessao: `sessão de ${MINUTOS_DO_PAINEL} min; capta quem estiver perto do microfone` };
const proximaOpcao = (opcoes, atual) => opcoes[(opcoes.indexOf(atual) + 1) % opcoes.length];
export const proximoLimiarSessao = (atual) => proximaOpcao(LIMIARES_SESSAO, atual);
export const proximoPerfilSessao = (atual) => proximaOpcao(PERFIS_SESSAO, atual);
export const proximoFiltroDetectorSessao = (atual) => proximaOpcao(FILTROS_DETECTOR_SESSAO, atual);
const rotuloLimiar = (valor) => valor === undefined ? "ambiente/padrão" : valor === LIMIAR_AUTOMATICO ? "automático, acompanha o ruído" : `${valor} dBFS`;
const rotuloPerfil = (valor) => valor ?? "ambiente/padrão";
const SITUACOES = {
  disponivel: "disponível",
  substituido_pelo_microfone: "substituído pelo microfone",
  entrada_fisica_nao_definida: "entrada física não definida",
  sem_pessoa: "sem pessoa",
  via_repetida: "via repetida",
  pessoa_ambigua: "pessoa ambígua",
  ausente: "dispositivo ausente",
  ambiguo: "nome repetido",
  via_indisponivel: "via indisponível",
  nao_verificado: "não verificado",
};
const RECUSAS = {
  dispositivo_da_mesa: "neste dispositivo a voz segue o microfone do evento.",
  pessoa_nao_encontrada_ou_inativa: "a pessoa não existe ou está inativa.",
  alteracao_invalida: "dispositivo, via ou canal da mesa inválido.",
  repositorio_ocupado: "o cadastro está ocupado por outra gravação. Tente de novo.",
  falha_gravacao: "não foi possível gravar o cadastro.",
};

const canalDaMesa = ({ canalMesa }) => (canalMesa === undefined ? "não passa pela mesa" : `canal ${canalMesa}`);
const situacaoDe = ({ situacao }) => SITUACOES[situacao] ?? situacao;
const vinculosLidos = (resposta) => (resposta && classificar(resposta).tipo !== "falha" ? resposta.vinculos : undefined);

/** Motivo e orientação que a operação devolve, uma linha por comando. */
function Orientacao({ falha }) {
  if (!falha?.motivo) return null;
  return h(Box, { flexDirection: "column" },
    h(Text, null, `Motivo: ${limpar(falha.motivo)}`),
    String(falha.orientacao ?? "").split("\n").map((linha, i) => h(Text, { key: i }, limpar(linha))));
}

/** De qual entrada vem a voz de cada pessoa. As pessoas aparecem antes de a descoberta responder. */
function Lista(props) {
  const { largura } = useLayout();
  const { resposta, recarregar } = useConsulta("entrada_computador_consultar", {});
  const vinculos = vinculosLidos(resposta);
  const porPessoa = new Map((vinculos ?? []).map((vinculo) => [vinculo.pessoa, vinculo]));
  const falhou = resposta && !vinculos;

  function entrada(pessoa) {
    if (!resposta) return [PROCURANDO];
    if (falhou) return ["não consultado"];
    const vinculo = porPessoa.get(pessoa.id);
    if (!vinculo) return ["sem vínculo"];
    const { dispositivo, api, via } = vinculo;
    return largura < 70 ? [situacaoDe(vinculo)]
      : [`${dispositivo} (${api}) via ${via}`, situacaoDe(vinculo), canalDaMesa(vinculo)];
  }

  return h(ListaCadastro, {
    ...props, titulo: "ÁUDIO E VOZ", consulta: "pessoa_listar", parametros: { inativas: true }, colecao: "pessoas",
    vazio: "Nenhuma pessoa cadastrada.", aoRecarregar: recarregar,
    rodape: [{ chave: "pedidos", rotulo: "Pedidos de voz já feitos", tela: "pedidos" },
      { chave: "palavra", rotulo: "Palavra de aviso", tela: "palavra-aviso" },
      { chave: "usb", tela: "voz-usb", rotulo: resposta?.entradaUsbMesa
        ? "USB da mesa · " + resposta.entradaUsbMesa.dispositivo : "USB da mesa" },
      { chave: "servico", rotulo: "Serviço de voz", tela: "servico-voz" },
      { chave: "escuta", rotulo: "Painel de escuta", tela: "servico-voz-escuta" },
      { chave: "dados", rotulo: "Dados da voz: guardar e limpar", tela: "dados-voz" }],
    atalhos: { p: () => props.abrir("pedidos") }, legenda: "p: pedidos de voz · ",
    item: (pessoa) => (pessoa.ativa === false && !porPessoa.has(pessoa.id) ? null : {
      chave: `p:${pessoa.id}`, tela: "voz-pessoa", params: { pessoa },
      colunas: [pessoa.nome, ...entrada(pessoa)], marca: pessoa.ativa === false ? "[inativa]" : undefined,
    }),
    complemento: falhou
      ? h(Text, null, `AVISO: não foi possível consultar os vínculos. ${classificar(resposta).mensagem}`)
      : resposta?.descoberta ? h(Box, { flexDirection: "column" },
        h(Text, null, "AVISO: entradas não verificadas."), h(Orientacao, { falha: resposta.descoberta })) : null,
  });
}

/** Entrada de uma pessoa: consulta de novo a cada visita, para agir sobre a revisão atual. */
function Pessoa(props) {
  const { pessoa } = props.params;
  const inativa = pessoa.ativa === false;
  return h(DetalheAcoes, {
    ...props, titulo: "ENTRADA DE ÁUDIO", consulta: "entrada_computador_consultar", carregando: PROCURANDO,
    montar: ({ revisao, vinculos, descoberta }) => {
      const vinculo = vinculos.find((item) => item.pessoa === pessoa.id);
      return {
        dados: [["Pessoa", `${pessoa.nome} (${pessoa.id})${inativa ? " [inativa]" : ""}`],
          ...(vinculo ? [["Dispositivo", vinculo.dispositivo], ["API de áudio", vinculo.api], ["Via", String(vinculo.via)],
            ["Canal da mesa", canalDaMesa(vinculo)], ["Situação", situacaoDe(vinculo)]] : [["Entrada", "sem vínculo"]]),
          ...(descoberta ? [`Motivo: ${descoberta.motivo}`, ...String(descoberta.orientacao ?? "").split("\n")] : [])],
        itens: [
          ...(inativa ? [] : [{
            chave: "definir", operacao: "entrada_computador_definir", tela: "voz-definir",
            rotulo: vinculo ? "Trocar entrada" : "Definir entrada", params: { pessoa, vinculo, revisao },
          }]),
          ...(vinculo ? [{
            chave: "remover", operacao: "entrada_computador_remover", rotulo: "Remover vínculo",
            parametros: { pessoa: pessoa.id, revisao }, aviso: "Vínculo removido.",
          }] : []),
        ],
      };
    },
  });
}

/** Dispositivo observado como item escolhível; nome repetido e entrada sem vias só aparecem. */
function dispositivo(entrada, indice) {
  const { nome, api, canais, ambigua, padrao, indisponivel } = entrada;
  const marcas = [padrao && "[padrão do Windows]", ambigua && "[nome repetido]",
    indisponivel && "[indisponível: taxa não aceita]"].filter(Boolean);
  const motivo = indisponivel
    ? "Indisponível: o dispositivo recusou 16000, 48000 e 44100 Hz, e a escuta não consegue abri-lo." : ambigua ? "Nome repetido: há mais de um dispositivo com este nome e API, e nenhum pode ser escolhido."
    : canais === 0 ? "Este dispositivo não tem vias de entrada." : undefined;
  return {
    chave: `d:${indice}`, params: { entrada }, motivo,
    colunas: [nome, api, canais === null ? "vias ?" : `${canais} ${canais === 1 ? "via" : "vias"}`],
    marca: marcas.join(" ") || undefined,
  };
}

/** Passo 1: dispositivo da descoberta. Passo 2: via e canal da mesa. */
function Definir(props) {
  const { ativo, params: { pessoa, vinculo, revisao }, voltar } = props;
  const [entrada, setEntrada] = useState();
  const pessoas = useConsulta("pessoa_listar", { inativas: true }).resposta?.pessoas;

  if (!entrada) {
    return h(ListaCadastro, {
      ...props, titulo: "ESCOLHER DISPOSITIVO", consulta: "entrada_computador_listar", colecao: "entradas",
      item: dispositivo, carregando: PROCURANDO, vazio: "Nenhum dispositivo de entrada encontrado.",
      abrir: (_tela, escolha) => setEntrada(escolha.entrada),
      explicarFalha: (falha) => h(Orientacao, { falha }),
    });
  }

  const vias = entrada.canais === null ? undefined
    : Array.from({ length: Math.min(entrada.canais, VIAS_MAXIMAS) }, (_, i) => String(i + 1));
  // Parte do que já está declarado: a via, só no mesmo dispositivo; o canal, sempre.
  const mesmo = vinculo?.dispositivo === entrada.nome && vinculo.api === entrada.api;
  const via = mesmo ? String(vinculo.via) : "";

  function explicar({ motivo, pessoa: ocupante }) {
    if (motivo === "via_ocupada") {
      const nome = pessoas?.find(({ id }) => id === ocupante)?.nome ?? ocupante;
      return `Recusado: via ocupada por ${limpar(nome)}. Nada foi deslocado; escolha outra via.`;
    }
    return Object.hasOwn(RECUSAS, motivo ?? "") ? `Recusado: ${RECUSAS[motivo]}` : undefined;
  }

  return h(FormularioOperacao, {
    titulo: "VIA E CANAL", id: "entrada_computador_definir", ativo, explicar,
    // A revisão é a da consulta: se os vínculos mudarem nesse intervalo, a aplicação responde conflito.
    fixos: { pessoa: pessoa.id, dispositivo: entrada.nome, api: entrada.api, revisao },
    rotulos: { pessoa: "Pessoa" },
    iniciais: { via: vias ? (vias.includes(via) ? via : vias.length === 1 ? "1" : "") : via,
      "canal-mesa": String(vinculo?.canalMesa ?? "") },
    opcoes: vias ? { via: vias } : {},
    orientacao: vias ? `Vias deste dispositivo: 1 a ${vias.length}.` : `Informe a via, de 1 a ${VIAS_MAXIMAS}.`,
    concluir: ({ estado }) => voltar({ aviso: estado === "inalterado" ? "Nada mudou no vínculo." : "Vínculo salvo." }),
    cancelar: () => setEntrada(undefined),
  });
}

const UsbMesa = (props) => h(DetalheAcoes, {
  ...props, titulo: "USB DA MESA", consulta: "entrada_usb_mesa_consultar", carregando: PROCURANDO,
  montar: ({ revisao, entradaUsbMesa, situacao, origens }) => ({
    dados: [
      ["USB da mesa", entradaUsbMesa
        ? `${entradaUsbMesa.mesa} · ${entradaUsbMesa.dispositivo} (${entradaUsbMesa.api}) · ${situacaoDe({ situacao })}`
        : "sem vínculo"],
      ...origens.map((item) => [item.microfone, [
        item.via ? `via ${item.via}` : "sem via", item.pessoa ?? "—", situacaoDe(item),
        item.situacaoDispositivo && item.situacaoDispositivo !== "disponivel"
          ? situacaoDe({ situacao: item.situacaoDispositivo }) : undefined,
      ].filter(Boolean).join(" · ")]),
    ],
    itens: [
      { chave: "definir", rotulo: "Definir USB da mesa", operacao: "entrada_usb_mesa_definir",
        tela: "voz-usb-definir", params: { revisao, entradaUsbMesa } },
      ...(entradaUsbMesa ? [{ chave: "remover", rotulo: "Remover USB da mesa", operacao: "entrada_usb_mesa_remover",
        parametros: { mesa: entradaUsbMesa.mesa, revisao }, aviso: "USB da mesa removido." }] : []),
    ],
  }),
});

function DefinirUsbMesa({ ativo, voltar, params: { revisao, entradaUsbMesa } }) {
  return h(FormularioOperacao, {
    titulo: "DEFINIR USB DA MESA", id: "entrada_usb_mesa_definir", ativo,
    fixos: { revisao }, iniciais: entradaUsbMesa ?? {},
    rotulos: { mesa: "Mesa", dispositivo: "Dispositivo", api: "API de áudio" },
    concluir: () => voltar({ aviso: "USB da mesa salvo." }), cancelar: () => voltar(),
  });
}

const PalavraAviso = (props) => h(DetalheAcoes, {
  ...props, titulo: "PALAVRA DE AVISO", consulta: "instalacao_palavra_aviso_consultar",
  montar: ({ aviso: { palavra, revisao, origem, fim } }) => ({
    dados: [["Palavra", palavra], ["Origem", origem === "padrao" ? "padrão" : "configurada"],
      ["Fim no modo explícito", fim ?? "fim do pedido"]],
    itens: [{ chave: "alterar", rotulo: "Alterar palavra", operacao: "instalacao_palavra_aviso_definir",
      tela: "palavra-aviso-alteracao", params: { palavra, revisao, fim } }],
  }),
});

function AlteracaoPalavra({ ativo, voltar, params: { palavra, revisao, fim } }) {
  return h(FormularioOperacao, {
    titulo: "ALTERAR PALAVRA", id: "instalacao_palavra_aviso_definir", ativo,
    fixos: { revisao }, iniciais: { palavra: limpar(palavra), fim: limpar(fim ?? "") },
    rotulos: { palavra: "Palavra de aviso", fim: "Fim (padrão: fim do pedido)" },
    orientacao: "De uma a cinco palavras; curta ou comum dispara mais em conversa.",
    explicar: ({ motivo }) => (motivo === "palavra_invalida" ? "Recusado: informe de uma a cinco palavras." : undefined),
    concluir: ({ estado }) => voltar({ aviso: estado === "inalterado" ? "Nada mudou." : "Palavra salva." }),
    cancelar: () => voltar(),
  });
}

export const ROTULOS_SERVICO = {
  python: "Python", modelo: "Modelo", "confianca-minima": "Confiança mínima",
  "limiar-sim": "Limiar de sim", "limiar-nao": "Limiar de não", passo: "Passo (pontos)",
};

export function valoresServico({ transcricao, interpretacao }) {
  return {
    python: transcricao.python, modelo: transcricao.modelo, "confianca-minima": interpretacao.confiancaMinima,
    "limiar-sim": interpretacao.limiarSim,
    "limiar-nao": interpretacao.limiarNao, passo: interpretacao.passo,
  };
}

export const dadosServico = (servico) => Object.entries(valoresServico(servico.efetiva ?? servico))
  .map(([nome, valor]) => [ROTULOS_SERVICO[nome], limpar(valor ?? "ausente")]);

const faltantes = (campos) => campos.map((nome) => {
  if (nome === "credencialJev") return "Credencial Jev";
  return ROTULOS_SERVICO[nome.replace(/[A-Z]/g, (letra) => "-" + letra.toLowerCase())];
}).join(", ") || "nenhum";

export function situacaoCredencialJev({ credencialJev, origemCredencialJev }) {
  if (credencialJev === "indisponivel") return "Cofre indisponível. Confira o acesso ao cofre do Windows.";
  if (origemCredencialJev === "cofre") return "presente · cofre do Windows";
  if (origemCredencialJev === "ambiente") return "presente · variável de ambiente";
  return credencialJev;
}

const ServicoVoz = (props) => h(DetalheAcoes, {
  ...props, titulo: "SERVIÇO DE VOZ", consulta: "instalacao_servico_voz_consultar",
  montar: ({ servico }) => ({
    dados: [
      ...dadosServico(servico),
      ["Credencial Jev", situacaoCredencialJev(servico)], ["Faltam para escutar", faltantes(servico.faltam.escutar)],
      ["Faltam para cadastrar", faltantes(servico.faltam.cadastrar)],
      ...(servico.invalidos?.length ? [["Inválidos", faltantes(servico.invalidos)]] : []),
      ["Escuta", "Inicie e acompanhe pelo painel de escuta"],
    ],
    itens: [{ chave: "alterar", rotulo: "Alterar serviço", operacao: "instalacao_servico_voz_definir",
      tela: "servico-voz-alteracao", params: { servico } },
    { chave: "escuta", rotulo: "Painel de escuta", operacao: "voz_escutar", tela: "servico-voz-escuta" }],
  }),
});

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

/** Os eventos ficam em memória somente durante a sessão da TUI. */
export function PainelEscuta({ ativo, voltar, abrir }) {
  const { porta } = useOperacoes();
  const { escolhas, alternar, aviso } = useAcompanhamento(porta);
  const [audio, setAudio] = useState();
  const anterior = useRef("parado");
  const { linhas, largura, compacto } = useLayout();
  const [retrato, setRetrato] = useState({ estado: "parado", linhas: [] });
  const [desafio, setDesafio] = useState();
  const { evento: pergunta, responder } = usePerguntaDoCanal(porta, ativo);
  const [limiarDbfs, setLimiarDbfs] = useState();
  const [perfilAudio, setPerfilAudio] = useState();
  const [filtroDetector, setFiltroDetector] = useState();
  const pendente = useRef();
  const atual = useRef();
  atual.current = { ativo, linhas, largura, compacto, desafio };
  useEffect(() => porta.observarVoz(setRetrato), [porta]);
  // A escolha do áudio vale para uma escuta só.
  useEffect(() => {
    if (anterior.current !== retrato.estado && ["parado", "encerrado"].includes(retrato.estado)) setAudio(undefined);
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
        const item = { partes, sinal, resolver: (resultado) => {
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
  const ajustes = { ...(limiarDbfs === LIMIAR_AUTOMATICO ? { "limiar-automatico": true } : limiarDbfs !== undefined && { "limiar-dbfs": limiarDbfs }),
    ...(perfilAudio !== undefined && { "perfil-audio": perfilAudio }),
    ...(filtroDetector !== undefined && { "filtro-detector": filtroDetector }),
    ...(audio && { gravar: audio }), ...(audio === "sessao" && { "gravar-minutos": MINUTOS_DO_PAINEL }) };
  const parada = ["parado", "encerrado"].includes(retrato.estado);
  const iniciar = (opcoes) => porta.iniciarVoz({ ...opcoes, ...ajustes });
  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (pergunta && /^\d$/.test(entrada)) return responder(Number(entrada));
    if (entrada === "s") iniciar({ cadastro: false });
    if (entrada === "c") iniciar({ cadastro: true });
    if (entrada === "d") iniciar({ cadastro: false, encerramento: "explicito" });
    if (entrada === "e") iniciar({ cadastro: true, encerramento: "explicito" });
    if (entrada === "l") setLimiarDbfs((atual) => proximoLimiarSessao(atual));
    if (entrada === "f") setPerfilAudio((atual) => proximoPerfilSessao(atual));
    if (entrada === "g") setFiltroDetector((atual) => proximoFiltroDetectorSessao(atual));
    if (entrada === "p") void porta.pararVoz();
    if (entrada === "a") void alternar();
    if (entrada === "u" && parada) setAudio((atual) => proximaOpcao(AUDIOS_SESSAO, atual));
    if (entrada === "k" && retrato.gravacao) void porta.despachar("gravacao_voz_parar", {});
    if (entrada === "o" && parada) abrir?.("dados-voz");
  }, { isActive: ativo });
  const emFoco = Boolean(desafio || pergunta);
  const visiveis = emFoco ? [] : retrato.linhas.slice(-Math.max(1, linhas - 19));
  return h(Tela, { teclas: "s/c: som/som e cadastros · d/e: idem com fim explícito · l: limiar · f: perfil · g: filtro · u: áudio · a: etapas · o: dados da voz · k: parar áudio · p: parar · Esc: voltar",
    mensagens: [aviso && { tipo: "aviso", texto: aviso }] },
    h(Quadro, { titulo: "PAINEL DE ESCUTA" },
      ...(retrato.gravacao ? [h(Text, { key: "gravando", bold: true, wrap: "truncate-end" }, retrato.gravacao)] : []),
      h(Text, null, `Estado: ${retrato.estado}`),
      h(Text, null, "Iniciar autoriza captura local e envio do pedido ao intérprete."),
      ...(emFoco ? [] : [
        h(Text, { key: "audio" }, `Áudio na próxima escuta: ${ROTULOS_AUDIO[audio] ?? "não grava"} · etapas: ${escolhas?.acompanhar === false ? "não mostra" : "mostra"}.`),
        h(Text, { key: "limiar" }, `Limiar na próxima escuta: ${rotuloLimiar(limiarDbfs)} · limiar menor capta mais ruído.`),
        h(Text, { key: "perfil" }, `Perfil na próxima escuta: ${rotuloPerfil(perfilAudio)} · não altera o sinal da mesa.`),
        h(Text, { key: "filtro" }, `Filtro do detector na próxima escuta: ${filtroDetector ?? "ambiente/padrão"} · experimental; atua só na detecção e pode alterar a sensibilidade da fala.`),
      ]),
      ...(pergunta ? [
        h(Text, { key: "pergunta", wrap: "truncate-end" }, limpar(`Qual ${pergunta.dito}? Pedido de ${pergunta.pessoa ?? "entrada"}, via ${pergunta.via}.`)),
        ...pergunta.opcoes.map(({ numero, rotulo }) => h(Text, { key: `opcao-${numero}`, wrap: "truncate-end" }, limpar(`${numero} ${rotulo}`))),
        h(Text, { key: "responder" }, "Tecle o número. Outro número desiste, sem efeito."),
      ] : desafio ? [h(Text, { key: "confirmar" }, "Confirme pela mesma entrada: diga confirmo ou cancelo."),
        ...desafio.partes.map((parte, i) => h(Text, { key: `desafio-${i}`, wrap: "truncate-end" }, parte))] : []),
      ...visiveis.map((linha, i) => h(Text, { key: i, wrap: "truncate-end" }, limpar(linha)))));
}

export function valorInicial(valor) {
  if (typeof valor !== "number") return limpar(valor ?? "");
  return String(valor).replace(/^(\d)(?:\.(\d+))?e-(\d+)$/, (_, inteiro, fracao = "", expoente) =>
    "0." + "0".repeat(Number(expoente) - 1) + inteiro + fracao);
}

function AlteracaoServico({ ativo, voltar, params: { servico } }) {
  const valores = valoresServico(servico);
  const iniciais = Object.fromEntries(Object.entries(valores).map(([nome, valor]) => [nome, valorInicial(valor)]));
  return h(FormularioOperacao, {
    titulo: "ALTERAR SERVIÇO DE VOZ", id: "instalacao_servico_voz_definir", ativo, iniciais,
    fixos: { revisao: servico.revisao }, somente: Object.keys(valores), rotulos: ROTULOS_SERVICO,
    orientacao: "Apague um valor para limpá-lo. Use ponto nas frações.",
    executar: (despachar, parametros) => {
      const limpar = Object.keys(valores).filter((nome) => valores[nome] !== undefined && !Object.hasOwn(parametros, nome));
      return despachar("instalacao_servico_voz_definir", { ...parametros, ...(limpar.length && { limpar }) });
    },
    explicar: ({ motivo }) => motivo === "configuracao_voz_invalida" ? "Confira os caminhos e os limites. Sim deve superar não." : undefined,
    concluir: ({ estado }) => voltar({ aviso: estado === "inalterado" ? "Nada mudou." : "Serviço de voz salvo." }),
    cancelar: () => voltar(),
  });
}

/** TUI-07: vínculo de cada pessoa com a entrada de áudio do computador. */
export const TELAS_AUDIO_VOZ = Object.freeze({
  "voz-usb": UsbMesa, "voz-usb-definir": DefinirUsbMesa,
  voz: Lista, "voz-pessoa": Pessoa, "voz-definir": Definir, ...TELAS_PEDIDOS_VOZ, ...TELAS_DADOS_VOZ,
  "servico-voz": ServicoVoz, "servico-voz-alteracao": AlteracaoServico,
  "servico-voz-escuta": PainelEscuta,
  "palavra-aviso": PalavraAviso, "palavra-aviso-alteracao": AlteracaoPalavra,
});
