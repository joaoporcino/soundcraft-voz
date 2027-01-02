import { createElement as h, useState } from "react";
import { Box, Text } from "ink";
import { DetalheAcoes, ListaCadastro, useLayout } from "./componentes.js";
import { FormularioOperacao } from "./formulario.js";
import { useConsulta } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";
import { TELAS_DADOS_VOZ } from "./dados-voz.js";
import { nomeDoCampo, ROTULOS_SERVICO } from "./escuta-texto.js";
import { PainelEscuta } from "./painel-escuta.js";
import { TELAS_PEDIDOS_VOZ } from "./pedidos-voz.js";

const PROCURANDO = "procurando dispositivos…";
const VIAS_MAXIMAS = 64;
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
    topo: [{ chave: "escuta", rotulo: "Painel de escuta", tela: "servico-voz-escuta" },
      { chave: "pedidos", rotulo: "Pedidos de voz já feitos", tela: "pedidos" },
      { chave: "dados", rotulo: "Dados da voz: guardar e limpar", tela: "dados-voz" },
      { chave: "palavra", rotulo: "Palavra de aviso", tela: "palavra-aviso" },
      { chave: "usb", tela: "voz-usb", rotulo: resposta?.entradaUsbMesa
        ? "USB da mesa · " + resposta.entradaUsbMesa.dispositivo : "USB da mesa" },
      { chave: "servico", rotulo: "Serviço de voz", tela: "servico-voz" }].map((item) => ({ ...item, grupo: "VOZ" })),
    atalhos: { p: () => props.abrir("pedidos") }, legenda: "p: pedidos de voz · ",
    item: (pessoa) => (pessoa.ativa === false && !porPessoa.has(pessoa.id) ? null : {
      chave: `p:${pessoa.id}`, grupo: "MICROFONE DE CADA PESSOA", tela: "voz-pessoa", params: { pessoa },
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

export function valoresServico({ transcricao, interpretacao }) {
  return {
    python: transcricao.python, modelo: transcricao.modelo, "confianca-minima": interpretacao.confiancaMinima,
    "limiar-sim": interpretacao.limiarSim,
    "limiar-nao": interpretacao.limiarNao, passo: interpretacao.passo,
  };
}

/** Máximos de nível e de tempo dos pedidos, separados do que faz a voz funcionar. */
export function valoresLimites({ limites = {} }) {
  return {
    "nivel-master": limites.nivelMaster, "passo-master": limites.passoMaster,
    "nivel-auxiliares": limites.nivelAuxiliares, "passo-auxiliares": limites.passoAuxiliares,
    "excecoes-auxiliares": limites.excecoesAuxiliares, "atraso-maximo-s": limites.atrasoMaximoS,
    "duracao-maxima-s": limites.duracaoMaximaS, "silencio-maximo-s": limites.silencioMaximoS,
  };
}

/** Sem nenhum limite gravado, o formulário parte das sugestões; depois, só do que foi gravado. */
export const iniciaisLimites = (servico) => Object.fromEntries(Object.entries(
  valoresLimites(servico.limites ? servico : { limites: servico.limitesSugeridos }),
).map(([nome, valor]) => [nome, valorInicial(valor)]));
export const ORIENTACAO_LIMITES = "Níveis de 1 a 100. Próprio: auxiliar=nível/mudança, como 3=80/15, 5=60.";

const TEMPOS = new Set(["atraso-maximo-s", "duracao-maxima-s", "silencio-maximo-s"]);
export function dadosLimites(servico) {
  const sugeridos = valoresLimites({ limites: servico.limitesSugeridos });
  return Object.entries(valoresLimites(servico)).map(([nome, valor]) => [ROTULOS_SERVICO[nome], limpar(valor
    ?? (TEMPOS.has(nome) && sugeridos[nome] !== undefined ? `${sugeridos[nome]} (padrão)` : nome === "excecoes-auxiliares" ? "nenhum" : "não definido"))]);
}

export const dadosServico = (servico) => Object.entries(valoresServico(servico.efetiva ?? servico))
  .map(([nome, valor]) => [ROTULOS_SERVICO[nome], limpar(valor ?? "ausente")]);

export function situacaoCredencialJev({ credencialJev, origemCredencialJev }) {
  if (credencialJev === "indisponivel") return "Cofre indisponível. Confira o acesso ao cofre do Windows.";
  if (origemCredencialJev === "cofre") return "presente · cofre do Windows";
  if (origemCredencialJev === "ambiente") return "presente · variável de ambiente";
  return credencialJev;
}

/** Uma linha por campo que falta, com o que ele impede. */
export function linhasDoQueFalta({ escutar, cadastrar }) {
  return [...new Set([...escutar, ...cadastrar])].map((campo) => {
    const impede = !cadastrar.includes(campo) ? "só escutar" : escutar.includes(campo) ? "escutar e cadastrar" : "só cadastrar";
    return ["Falta preencher", `${nomeDoCampo(campo)} (${impede})`];
  });
}

const ServicoVoz = (props) => h(DetalheAcoes, {
  ...props, titulo: "SERVIÇO DE VOZ", consulta: "instalacao_servico_voz_consultar",
  montar: ({ servico }) => ({
    dados: [
      ...dadosServico(servico),
      ["Chave do Jev", situacaoCredencialJev(servico)], ...linhasDoQueFalta(servico.faltam),
      ...(servico.invalidos ?? []).map((campo) => ["Valor inválido", nomeDoCampo(campo)]),
      ...dadosLimites(servico),
      ["Escuta", "Inicie e acompanhe pelo painel de escuta"],
    ],
    itens: [{ chave: "alterar", rotulo: "Alterar serviço", operacao: "instalacao_servico_voz_definir",
      tela: "servico-voz-alteracao", params: { servico } },
    { chave: "limites", rotulo: "Alterar limites da voz", operacao: "instalacao_servico_voz_definir",
      tela: "servico-voz-limites", params: { servico } },
    { chave: "escuta", rotulo: "Painel de escuta", operacao: "voz_escutar", tela: "servico-voz-escuta" }],
  }),
});

export function valorInicial(valor) {
  if (typeof valor !== "number") return limpar(valor ?? "");
  return String(valor).replace(/^(\d)(?:\.(\d+))?e-(\d+)$/, (_, inteiro, fracao = "", expoente) =>
    "0." + "0".repeat(Number(expoente) - 1) + inteiro + fracao);
}

const AlteracaoServico = (props) => {
  const valores = valoresServico(props.params.servico);
  return h(AlterarCampos, { ...props, valores, titulo: "ALTERAR SERVIÇO DE VOZ", salvo: "Serviço de voz salvo.",
    iniciais: Object.fromEntries(Object.entries(valores).map(([nome, valor]) => [nome, valorInicial(valor)])),
    orientacao: "Apague um valor para limpá-lo. Use ponto nas frações.",
    invalido: "Confira os caminhos e os limites. Sim deve superar não." });
};

const AlteracaoLimites = (props) => h(AlterarCampos, { ...props, titulo: "LIMITES DA VOZ", salvo: "Limites da voz salvos. Valem na próxima escuta.",
  valores: valoresLimites(props.params.servico), iniciais: iniciaisLimites(props.params.servico),
  orientacao: `${props.params.servico.limites ? "" : "Sugestões: confira com quem opera o som. "}${ORIENTACAO_LIMITES}`,
  invalido: "Confira os níveis, os tempos e os auxiliares com limite próprio." });

function AlterarCampos({ ativo, voltar, params: { servico }, valores, iniciais, titulo, orientacao, invalido, salvo }) {
  return h(FormularioOperacao, {
    titulo, id: "instalacao_servico_voz_definir", ativo, iniciais,
    fixos: { revisao: servico.revisao }, somente: Object.keys(valores), rotulos: ROTULOS_SERVICO,
    orientacao,
    executar: (despachar, parametros) => {
      const limpar = Object.keys(valores).filter((nome) => valores[nome] !== undefined && !Object.hasOwn(parametros, nome));
      return despachar("instalacao_servico_voz_definir", { ...parametros, ...(limpar.length && { limpar }) });
    },
    explicar: ({ motivo }) => motivo === "configuracao_voz_invalida" ? invalido : undefined,
    concluir: ({ estado }) => voltar({ aviso: estado === "inalterado" ? "Nada mudou." : salvo }),
    cancelar: () => voltar(),
  });
}

/** TUI-07: vínculo de cada pessoa com a entrada de áudio do computador. */
export const TELAS_AUDIO_VOZ = Object.freeze({
  "voz-usb": UsbMesa, "voz-usb-definir": DefinirUsbMesa,
  voz: Lista, "voz-pessoa": Pessoa, "voz-definir": Definir, ...TELAS_PEDIDOS_VOZ, ...TELAS_DADOS_VOZ,
  "servico-voz": ServicoVoz, "servico-voz-alteracao": AlteracaoServico, "servico-voz-limites": AlteracaoLimites,
  "servico-voz-escuta": PainelEscuta,
  "palavra-aviso": PalavraAviso, "palavra-aviso-alteracao": AlteracaoPalavra,
});
