import { createElement as h, useEffect, useState } from "react";
import { Box, Text, useInput } from "ink";
import { ListaCadastro, Mensagem, mover, passoDeFoco, Quadro, ROTULOS, Tela, useLayout } from "./componentes.js";
import { useConsulta, useMutacao, useOperacoes } from "./contexto.js";
import { limpar } from "./desfechos.js";
import { LISTAS, mesasDe, nomesDasSaidas, nomesDosCanais, rotuloDoAlvo } from "./mesa-alvos.js";
import { ASSUNTOS, assuntoDaMesa, caminhoDaMesa, nomeDaMesa } from "./mesa-nomes.js";
import { faixaDe, linhasDaLeitura, motivoLegivel, resultadoDaMesa, valorLido } from "./mesa-desfechos.js";
import { useTema } from "./tema.js";

const NOMES = {
  ...ROTULOS, destino: "Destino", saidas: "Mixagens", mute: "Mute", nivel: "Nível", unidade: "Unidade",
  variacao: "Variação (pontos)", valor: "Valor (pontos)", efeito: "Efeito", grupo: "Grupo", fonte: "Fonte", show: "Show", snapshot: "Snapshot", cue: "Cue",
  graves: "Graves", medios: "Médios", agudos: "Agudos",
  estado: "Estado", playlist: "Playlist", faixa: "Faixa",
};
const LEMBRADOS = ["mesa", "canal", "destino", "saida", "efeito"];
const CARREGANDO = "lendo o valor atual…";

/** Operações que o catálogo declara para esta tela. */
export const operacoesDaMesa = (porta) => porta.listar().filter(({ exposicao }) => exposicao.tui?.mesa);

const declaracao = (operacao) => operacao.exposicao.tui.mesa;

/** Envio da operação sem parâmetros que tem tecla própria, como desfazer: um por vez, sem reenvio. */
function useAtalhos(operacoes) {
  const { enviando, emVoo, enviar } = useMutacao();
  const [resultado, setResultado] = useState();
  const comAtalho = operacoes.filter((operacao) => declaracao(operacao).atalho);
  return {
    enviando, emVoo, resultado, limparResultado: () => setResultado(undefined),
    teclas: comAtalho.map((operacao) => `${declaracao(operacao).atalho}: ${caminhoDaMesa(operacao)} · `).join(""),
    atalhos: Object.fromEntries(comAtalho.map((operacao) => [declaracao(operacao).atalho, async () => {
      if (emVoo.current) return undefined;
      setResultado(undefined);
      const resposta = await enviar(operacao.id, {});
      setResultado(resultadoDaMesa(resposta));
      return resposta;
    }])),
  };
}

function Resultado({ resultado }) {
  if (!resultado) return null;
  return h(Box, { flexDirection: "column" },
    h(Mensagem, resultado),
    (resultado.linhas ?? []).map((linha, i) => h(Text, { key: i }, `  ${linha}`)));
}

/** TUI-06: os assuntos da mesa ou, com `assunto`, as operações dele. A busca nos assuntos procura em todas as operações. */
function Operacoes(props) {
  const { porta } = useOperacoes();
  const { ativo, params, abrir, visao } = props;
  const { assunto } = params;
  const operacoes = operacoesDaMesa(porta);
  const atalhos = useAtalhos(operacoes);
  const assuntos = ASSUNTOS.map(([, titulo]) => [titulo, operacoes.filter((operacao) => assuntoDaMesa(operacao) === titulo)])
    .filter(([titulo, lista]) => lista.length && (!assunto || assunto === titulo));
  const registros = assunto || visao.busca !== undefined ? assuntos.flatMap(([titulo, lista]) => lista.map((operacao) => ({
    chave: operacao.id, ...(!assunto && { grupo: titulo }), colunas: [nomeDaMesa(operacao)], descricao: operacao.descricao,
    procura: caminhoDaMesa(operacao),
    tela: "mesa-operacao", params: { id: operacao.id, titulo: nomeDaMesa(operacao), alvo: params.alvo },
  }))) : assuntos.map(([titulo, lista]) => ({
    chave: titulo, colunas: [titulo, `${lista.length} ${lista.length === 1 ? "operação" : "operações"}`],
    descricao: lista.map(nomeDaMesa).slice(0, 3).join(", ") + (lista.length > 3 ? "…" : ""),
    tela: "mesa-assunto", params: { assunto: titulo, alvo: params.alvo },
  }));
  return h(ListaCadastro, {
    ...props, titulo: assunto ? `MESA: ${assunto}` : "MESA", registros,
    voltar: () => props.voltar({ params: { alvo: params.alvo } }), vazio: "Nenhuma operação de mesa disponível.",
    ativo: ativo && !atalhos.enviando, atalhos: atalhos.atalhos, legenda: atalhos.teclas,
    abrir: (tela, escolhida) => { atalhos.limparResultado(); abrir(tela, escolhida); },
    complemento: h(Box, { flexDirection: "column" },
      h(Text, null, "Só a mesa simulada: a mesa física não é aberta."),
      atalhos.enviando ? h(Text, null, "Enviando…") : null,
      h(Resultado, { resultado: atalhos.resultado })),
  });
}

/** Nomes dos alvos, das consultas que o catálogo expõe; a que faltar só deixa o número sem nome. */
function useNomes(mesa, comEntradas) {
  const { operacao } = useOperacoes();
  const id = (nome, quando = true) => (quando && operacao(nome) ? nome : undefined);
  const equipamentos = useConsulta(id("equipamento_listar"), {}).resposta?.equipamentos;
  const pessoas = useConsulta(id("pessoa_listar"), {}).resposta?.pessoas;
  const vinculos = useConsulta(id("vinculo_entrada_consultar", Boolean(mesa)), { mesa }).resposta?.vinculos;
  const evento = useConsulta(id("evento_atual"), {}).resposta?.evento;
  const retornos = useConsulta(id("instalacao_topologia_consultar"), {}).resposta?.retornos;
  // Consultar os dispositivos do computador leva segundos: só com a lista de canais aberta.
  const entradas = useConsulta(id("entrada_computador_consultar", comEntradas), {}).resposta?.vinculos;
  const canais = nomesDosCanais({ equipamentos, pessoas, vinculos, evento, entradas });
  const saidas = nomesDasSaidas(retornos);
  const mesas = equipamentos && mesasDe(equipamentos);
  return {
    mesas,
    de: {
      mesa: new Map((mesas ?? []).map(({ id: chave, nome }) => [chave, nome])),
      canal: canais, destino: saidas, saida: saidas, saidas,
    },
  };
}

/** Lista de um alvo, com busca. Em `saidas`, Enter marca e desmarca, e a ordem marcada é a do envio. */
function Escolha({ parametro, opcoes, nomes, atual, ativo, escolher, cancelar }) {
  const { titulo, varias } = LISTAS[parametro];
  const [visao, setVisao] = useState({ selecionado: varias ? undefined : atual });
  const [marcadas, setMarcadas] = useState(varias ? atual ?? [] : []);
  const registros = opcoes.map(({ id, numero, nome }) => {
    const vinculado = nomes?.get(id) ?? nome ?? "";
    const posicao = marcadas.indexOf(id);
    return {
      chave: id, colunas: varias ? [posicao >= 0 ? `[${posicao + 1}]` : "[ ]", numero, vinculado] : [numero, vinculado],
      tela: id,
    };
  });
  if (varias) registros.unshift({ chave: "+", colunas: ["", `[Concluir] ${marcadas.length} marcada(s)`], tela: "+" });
  return h(ListaCadastro, {
    titulo, registros, vazio: "Nada para escolher.", ativo, visao,
    lembrar: (mudanca) => setVisao((antes) => ({ ...antes, ...(typeof mudanca === "function" ? mudanca(antes) : mudanca) })),
    voltar: cancelar,
    abrir: (id) => {
      if (!varias) return escolher(id);
      if (id === "+") return escolher(marcadas);
      // A busca termina a cada marcação, para o [Concluir] voltar à lista.
      setVisao({ selecionado: id });
      setMarcadas((antes) => (antes.includes(id) ? antes.filter((item) => item !== id) : [...antes, id]));
    },
  });
}

const NUMERO = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
const INTEIRO = /^-?\d+$/;

/** Texto digitado no tipo do catálogo; o que não converte segue como texto, para a fachada apontar o campo. */
function converter(valor, tipo) {
  if (tipo === "booleano") return valor === "sim";
  if (tipo === "inteiro") return INTEIRO.test(valor.trim()) ? Number(valor) : valor;
  if (tipo !== "numero") return valor;
  const comPonto = valor.trim().replace(",", ".");
  return NUMERO.test(comPonto) ? Number(comPonto) : valor;
}

const preenchido = (valor) => valor !== undefined && valor.length > 0;

/** Leitura da mesa: os valores em janela rolável. */
function Leitura({ titulo, linhas: conteudo, ativo, voltar }) {
  const { linhas, moldura } = useLayout();
  const [topo, setTopo] = useState(0);
  const janela = Math.max(3, linhas - (moldura ? 9 : 7));
  const ultimo = Math.max(0, conteudo.length - janela);
  useInput((_entrada, tecla) => {
    if (tecla.escape) return voltar();
    const passo = passoDeFoco(tecla);
    if (passo) setTopo((atual) => Math.max(0, Math.min(ultimo, atual + passo)));
  }, { isActive: ativo });
  return h(Tela, { teclas: "Setas: rolar · Esc: voltar ao pedido" },
    h(Quadro, { titulo }, conteudo.slice(topo, topo + janela).map((linha, i) => h(Text, { key: i }, linha))),
    conteudo.length > janela
      ? h(Text, null, `linhas ${topo + 1}-${Math.min(conteudo.length, topo + janela)} de ${conteudo.length}`) : null);
}

/**
 * Formulário de uma operação, montado só com a declaração do catálogo: alvos em lista, o resto digitado ou
 * escolhido pelo tipo, o valor atual quando há consulta e o resultado na própria tela.
 */
function Operacao({ ativo, params, voltar }) {
  const { porta, operacao } = useOperacoes();
  const tema = useTema();
  const { linhas, compacto, moldura, largura } = useLayout();
  const registro = operacao(params.id);
  const { ajuda, consulta, listados } = declaracao(registro);
  const campos = registro.parametros;
  const [valores, setValores] = useState(() => Object.fromEntries(campos
    .filter(({ nome }) => LEMBRADOS.includes(nome) && params.alvo?.[nome])
    .map(({ nome }) => [nome, params.alvo[nome]])));
  const [foco, setFoco] = useState(() => {
    const vazio = campos.findIndex(({ nome, obrigatorio }) => obrigatorio && !params.alvo?.[nome]);
    return vazio < 0 ? 0 : vazio;
  });
  const [escolhendo, setEscolhendo] = useState();
  const [resultado, setResultado] = useState();
  const [leitura, setLeitura] = useState();
  const { enviando, emVoo, enviar } = useMutacao();
  const atalhos = useAtalhos(operacoesDaMesa(porta));
  const nomes = useNomes(valores.mesa, escolhendo === "canal");

  // A consulta declarada diz o seu alvo; só é feita com o alvo inteiro escolhido.
  const alvoDaConsulta = consulta && operacao(consulta.operacao)?.parametros.map(({ nome }) => nome);
  const temAtual = Boolean(alvoDaConsulta?.every((nome) => valores[nome]));
  const atual = useConsulta(temAtual ? consulta.operacao : undefined,
    Object.fromEntries((alvoDaConsulta ?? []).map((nome) => [nome, valores[nome]])));
  const lido = atual.resposta?.estado === "consultado" ? atual.resposta : undefined;
  const secao = consulta && (consulta.secao ?? valores[consulta.secaoDe]);
  const valoresAtuais = lido?.[consulta.em ?? "processamentos"]?.[secao];
  const limites = lido?.limites?.[secao];
  const semValor = lido?.indisponiveis?.[secao];

  // A única mesa cadastrada vem preenchida, e o foco passa ao próximo alvo.
  const unica = nomes.mesas?.length === 1 ? nomes.mesas[0].id : undefined;
  useEffect(() => {
    if (!unica || campos[0]?.nome !== "mesa") return;
    setValores((antes) => (antes.mesa ? antes : { ...antes, mesa: unica }));
    setFoco((antes) => (antes === 0 ? 1 : antes));
  }, [unica]);

  const opcoesDe = (nome) => {
    if (nome === "mesa") return nomes.mesas?.length ? nomes.mesas : undefined;
    return LISTAS[nome]?.opcoes;
  };
  // Campo listado nunca é digitado: as opções são as que a consulta trouxe da mesa.
  const daMesa = (nome) => {
    const limite = limites?.[nome];
    return (limite?.opcoesPor ? limite.opcoes?.[valores[limite.opcoesPor]] : limite?.opcoes) ?? [];
  };
  const escolhas = ({ nome, tipo, valores: doCatalogo, obrigatorio }) => {
    const lista = listados?.includes(nome) ? daMesa(nome)
      : tipo === "enum" ? doCatalogo : tipo === "booleano" ? ["sim", "não"] : undefined;
    return lista && (obrigatorio ? lista : ["", ...lista]);
  };
  const enviarPosicao = campos.length;
  const noCampo = campos[foco];
  const digitavel = Boolean(noCampo) && !opcoesDe(noCampo.nome) && !escolhas(noCampo);

  async function salvar() {
    setResultado(undefined);
    atalhos.limparResultado();
    const pedido = Object.fromEntries(campos.filter(({ nome }) => preenchido(valores[nome]))
      .map(({ nome, tipo }) => [nome, converter(valores[nome], tipo)]));
    const resposta = await enviar(params.id, pedido);
    const recebido = resultadoDaMesa(resposta);
    setResultado(recebido);
    if (resposta?.estado === "consultado") setLeitura(linhasDaLeitura(resposta));
    const comErro = campos.findIndex(({ nome }) => recebido.campos?.[nome]);
    if (comErro >= 0) setFoco(comErro);
    atual.recarregar();
  }

  useInput((entrada, tecla) => {
    if (emVoo.current || atalhos.emVoo.current) return;
    if (tecla.escape) {
      return voltar({ params: { alvo: { ...params.alvo,
        ...Object.fromEntries(LEMBRADOS.filter((nome) => valores[nome]).map((nome) => [nome, valores[nome]])) } } });
    }
    const passo = passoDeFoco(tecla);
    if (passo) return setFoco((antes) => mover(antes, passo, campos.length + 1));
    if (!digitavel && atalhos.atalhos[entrada]) {
      setResultado(undefined);
      return atalhos.atalhos[entrada]().then(() => atual.recarregar());
    }
    if (tecla.return) {
      if (foco === enviarPosicao) return salvar();
      return opcoesDe(noCampo.nome) ? setEscolhendo(noCampo.nome) : setFoco(foco + 1);
    }
    if (!noCampo || tecla.ctrl || tecla.meta) return;
    const { nome } = noCampo;
    if (opcoesDe(nome)) {
      if (tecla.rightArrow || entrada === " ") setEscolhendo(nome);
      return;
    }
    const lista = escolhas(noCampo);
    if (lista) {
      const giro = tecla.leftArrow ? -1 : tecla.rightArrow || entrada === " " ? 1 : 0;
      if (!giro) return;
      return setValores((antes) => {
        const indice = lista.indexOf(antes[nome] ?? "");
        const proximo = indice < 0 ? (giro > 0 ? 0 : lista.length - 1) : mover(indice, giro, lista.length);
        const dependentes = campos.filter((campo) => limites?.[campo.nome]?.opcoesPor === nome)
          .map((campo) => [campo.nome, undefined]);
        return { ...antes, ...Object.fromEntries(dependentes), [nome]: lista[proximo] };
      });
    }
    if (tecla.backspace || tecla.delete) {
      return setValores((antes) => ({ ...antes, [nome]: [...(antes[nome] ?? "")].slice(0, -1).join("") }));
    }
    const texto = limpar(entrada);
    if (texto) setValores((antes) => ({ ...antes, [nome]: (antes[nome] ?? "") + texto }));
  }, { isActive: ativo && !escolhendo && !leitura });

  if (leitura) {
    return h(Leitura, { titulo: params.titulo.toUpperCase(), linhas: leitura, ativo, voltar: () => setLeitura(undefined) });
  }
  if (escolhendo) {
    return h(Escolha, {
      parametro: escolhendo, opcoes: opcoesDe(escolhendo), nomes: nomes.de[escolhendo], atual: valores[escolhendo], ativo,
      escolher: (valor) => {
        setValores((antes) => ({ ...antes, [escolhendo]: valor }));
        setEscolhendo(undefined);
        setFoco((antes) => antes + 1);
      },
      cancelar: () => setEscolhendo(undefined),
    });
  }

  const rotuloDe = ({ nome, obrigatorio }) => `${NOMES[nome] ?? nome}${obrigatorio ? " *" : ""}`;
  const coluna = Math.min(Math.floor(largura * 0.5), Math.max(10, ...campos.map((campo) => rotuloDe(campo).length + 4)));
  const emPalavras = (texto) => texto.replace(/\btrue\b/g, "sim").replace(/\bfalse\b/g, "não");

  function exibido(campo, focado) {
    const { nome, tipo } = campo;
    const valor = valores[nome];
    if (opcoesDe(nome)) {
      if (!preenchido(valor)) return "< Enter: escolher >";
      return [valor].flat().map((id) => rotuloDoAlvo(nome, id, nomes.de[nome])).join(", ");
    }
    if (escolhas(campo)) return `< ${valor || (tipo === "booleano" || !campo.obrigatorio ? "manter" : "escolha")} >`;
    return `${valor ?? ""}${focado ? "_" : ""}`;
  }

  const valorAtual = (nome) => {
    const valor = valoresAtuais?.[nome] ?? (consulta?.contexto?.includes(nome) ? lido?.[nome] : undefined);
    return valor === undefined ? undefined : valorLido(valor, limites?.[nome]);
  };
  const janela = Math.max(3, linhas - (moldura ? 16 : 13));
  const inicio = Math.max(0, Math.min(foco - Math.floor(janela / 2), campos.length - janela));
  const visiveis = campos.slice(inicio, inicio + janela);
  const largo = Math.max(14, ...visiveis.map((campo) => exibido(campo, true).length + 2));
  const falhaNoAtual = temAtual && atual.resposta && !lido ? resultadoDaMesa(atual.resposta) : undefined;
  const salvando = foco === enviarPosicao;

  const linha = (campo, indice) => {
    const focado = indice === foco;
    const rotulo = rotuloDe(campo);
    const antes = valorAtual(campo.nome);
    const faixa = faixaDe(limites?.[campo.nome]);
    const erro = resultado?.campos?.[campo.nome];
    return h(Box, { key: campo.nome, flexDirection: "column" },
      h(Box, null,
        h(Box, { width: coluna, flexShrink: 0, paddingRight: 1 },
          h(Text, { bold: focado, color: focado ? tema.foco : undefined, wrap: "truncate-end",
            "aria-label": focado ? `selecionado: ${rotulo}` : undefined }, `${focado ? ">" : " "} ${rotulo}`)),
        h(Box, { width: antes === undefined ? undefined : Math.min(largo, largura - coluna - 16), flexShrink: 0 },
          h(Text, { bold: focado, wrap: "truncate-end" }, exibido(campo, focado))),
        antes === undefined ? null : h(Text, { wrap: "truncate-end" }, `atual: ${antes}`)),
      erro ? h(Box, { paddingLeft: 2 }, h(Mensagem, { tipo: "erro", texto: erro })) : null,
      focado && !compacto && !tema.linear
        ? h(Box, { paddingLeft: 2 }, h(Text, null, `${emPalavras(campo.descricao)}${faixa ? ` (${faixa})` : ""}`)) : null);
  };

  const escolhe = campos.some((campo) => escolhas(campo)) ? "←/→: escolher · " : "";
  return h(Tela, {
    teclas: `Setas/Tab: campo · ${escolhe}Enter: abrir lista, avançar ou enviar · `
      + `${digitavel ? "" : atalhos.teclas}Esc: voltar`,
    mensagens: [(enviando || atalhos.enviando) && { tipo: "info", texto: "Enviando…" }],
  },
  h(Quadro, { titulo: params.titulo.toUpperCase() },
    compacto ? null : h(Text, null, registro.descricao),
    ajuda ? h(Text, null, ajuda) : null,
    temAtual && !atual.resposta ? h(Text, null, CARREGANDO) : null,
    falhaNoAtual ? h(Mensagem, {
      tipo: "aviso", texto: `Valor atual indisponível. ${falhaNoAtual.texto.replace(" Nada foi escrito.", "")}`,
    }) : null,
    semValor ? h(Mensagem, { tipo: "aviso", texto: `Valor atual indisponível: ${motivoLegivel(semValor)}` }) : null,
    lido?.canais?.length > 1
      ? h(Text, null, `Par estéreo: o ajuste vale para ${lido.canais.map(limpar).join(" e ")}.`) : null,
    inicio > 0 ? h(Text, null, `  … ${inicio} acima`) : null,
    visiveis.map((campo, i) => linha(campo, inicio + i)),
    inicio + janela < campos.length ? h(Text, null, `  … ${campos.length - inicio - janela} abaixo`) : null,
    h(Text, { bold: salvando, color: salvando ? tema.foco : undefined,
      "aria-label": salvando ? "selecionado: Enviar" : undefined }, `${salvando ? ">" : " "} [Enviar]`)),
  h(Resultado, { resultado: atalhos.resultado ?? resultado }),
  !compacto && campos.some(({ obrigatorio }) => obrigatorio) ? h(Text, null, "* obrigatório") : null);
}

/** TUI-06: Mesa. */
export const TELAS_MESA = Object.freeze({ mesa: Operacoes, "mesa-assunto": Operacoes, "mesa-operacao": Operacao });
