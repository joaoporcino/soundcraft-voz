import { createContext, createElement as h, useContext, useState } from "react";
import { Box, Text, useInput } from "ink";
import { useConsulta, useMutacao, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";
import { useTema } from "./tema.js";

export const ROTULOS = {
  id: "Identificador", nome: "Nome", tipo: "Tipo", porta: "Código da porta", "funcao-audio": "Função de áudio",
  mesa: "Mesa", endereco: "Endereço", adapter: "Adapter", revisao: "Revisão", codigo: "Código",
  evento: "Evento", encarnacao: "Encarnação", pessoa: "Pessoa (identificador)", papel: "Papel (identificador)",
  equipamento: "Equipamento (identificador)", canal: "Canal", "retorno-digital": "Retorno digital",
  permissao: "Permissão", saida: "Saída", cor: "Cor", conexao: "Conexão", modelo: "Modelo",
  fabricante: "Fabricante", entrada: "Entrada na mesa", via: "Via do dispositivo", "canal-mesa": "Canal da mesa",
  dispositivo: "Dispositivo", api: "API de áudio", sentido: "Sentido do sinal",
  "equipamento-a": "Equipamento A", "porta-a": "Porta A", "equipamento-b": "Equipamento B", "porta-b": "Porta B",
};

const INDISPONIVEIS = "AINDA NÃO DISPONÍVEL";

/** Ação prevista sem operação no catálogo comum: aparece, explica o motivo e não faz pedido. */
export const indisponivel = (chave, rotulo) => ({
  chave, rotulo: `${rotulo} (indisponível)`, motivo: `${rotulo}: não há operação no catálogo comum.`,
  grupo: INDISPONIVEIS,
});

export const mover = (indice, passo, total) => (indice + passo + total) % total;

/** Passo de foco pedido pela tecla: setas e Tab. */
export function passoDeFoco(tecla) {
  if (tecla.upArrow || (tecla.tab && tecla.shift)) return -1;
  return tecla.downArrow || tecla.tab ? 1 : 0;
}

/** Caminho e tamanho do terminal, publicados pelo aplicativo. */
export const ContextoTela = createContext({ caminho: ["Início"], colunas: 100, linhas: 40 });

/** Terminal estreito ou baixo, ou leitor de tela, ficam sem molduras nem descrições. */
export function useLayout() {
  const { caminho, colunas, linhas } = useContext(ContextoTela);
  const { linear } = useTema();
  const compacto = colunas < 60 || linhas < 18;
  const moldura = !compacto && !linear;
  return { caminho, colunas, linhas, compacto, moldura, largura: colunas - (moldura ? 4 : 0) };
}

const PREFIXOS = { ok: "OK: ", erro: "ERRO: ", aviso: "AVISO: ", info: "" };

/** Aviso vindo de outra tela: texto é sucesso; `{tipo, texto}` diz a função. */
export const comoMensagem = (valor) => (typeof valor === "string" ? { tipo: "ok", texto: valor } : valor);

const DE_AVISO = new Set(["conflito", "efeito_desconhecido", "ausente"]);
export const mensagemDoDesfecho = ({ tipo, mensagem }) => ({ tipo: DE_AVISO.has(tipo) ? "aviso" : "erro", texto: mensagem });

export function Mensagem({ tipo, texto }) {
  const tema = useTema();
  const cor = { ok: tema.sucesso, erro: tema.erro, aviso: tema.aviso }[tipo];
  return h(Text, { color: cor, bold: tipo === "erro" }, `${PREFIXOS[tipo]}${texto}`);
}

export const Titulo = ({ children }) => h(Text, { bold: true, color: useTema().titulo, wrap: "truncate-end" }, children);

/** A moldura única do corpo, com o título da tela. */
export function Quadro({ titulo, children }) {
  const tema = useTema();
  const { moldura } = useLayout();
  return h(Box, {
    flexDirection: "column", ...(moldura ? { borderStyle: "single", borderColor: tema.titulo, paddingX: 1 } : {}),
  }, titulo ? h(Titulo, null, titulo) : null, children);
}

function Caminho() {
  const { caminho, colunas } = useLayout();
  const partes = colunas < 60 && caminho.length > 2 ? ["..", caminho.at(-1)] : caminho;
  return h(Text, { wrap: "truncate-start" }, partes.join(" > "));
}

/** Três faixas: cabeçalho com o caminho, corpo e rodapé com as mensagens e as teclas. */
export function Tela({ cabecalho, mensagens = [], teclas, children }) {
  return h(Box, { flexDirection: "column" },
    cabecalho ?? h(Caminho),
    children,
    mensagens.filter(Boolean).map((mensagem, i) => h(Mensagem, { key: i, ...comoMensagem(mensagem) })),
    h(Text, null, teclas));
}

const comprimento = (texto) => [...texto.normalize("NFC")].length;

/** Largura fixa de cada coluna da lista; o que não couber é truncado a partir da coluna mais larga. */
function larguras(itens, disponivel) {
  const comColunas = itens.filter(({ colunas }) => colunas);
  const total = Math.max(0, ...comColunas.map(({ colunas }) => colunas.length));
  const marca = Math.max(0, ...comColunas.map((item) => comprimento(item.marca ?? "")));
  const colunas = Array.from({ length: total }, (_, i) =>
    Math.max(...comColunas.map((item) => comprimento(limpar(item.colunas[i] ?? "")) + 2)));
  const teto = disponivel - 2 - marca;
  while (colunas.reduce((soma, largura) => soma + largura, 0) > teto && Math.max(...colunas) > 4) {
    colunas[colunas.indexOf(Math.max(...colunas))] -= 1;
  }
  return { colunas, marca };
}

/** Primeiro item da janela que mantém o foco visível. */
const inicioDaJanela = (cursor, total, linhas) => Math.max(0, Math.min(cursor - Math.floor(linhas / 2), total - linhas));

/** Lista com cursor textual; mostra uma janela quando há mais itens que linhas. */
export function Menu({ itens, cursor, linhas = itens.length, numerado = false }) {
  const tema = useTema();
  const { compacto, largura } = useLayout();
  const inicio = inicioDaJanela(cursor, itens.length, linhas);
  const medidas = larguras(itens, largura);
  const descricao = compacto || tema.linear ? undefined : itens[cursor]?.descricao;

  function linha(item, indice) {
    const focado = indice === cursor;
    const estilo = { bold: focado, color: focado ? tema.foco : undefined, dimColor: !focado && Boolean(item.motivo) };
    const marcador = focado ? ">" : " ";
    if (item.colunas) {
      return h(Box, { key: item.chave },
        h(Box, { width: 2, flexShrink: 0 },
          h(Text, { ...estilo, "aria-label": focado ? "selecionado:" : undefined }, marcador)),
        medidas.colunas.map((coluna, i) => h(Box, { key: i, width: coluna, flexShrink: 0, paddingRight: 1 },
          h(Text, { ...estilo, wrap: "truncate-end" }, limpar(item.colunas[i] ?? "")))),
        item.marca ? h(Box, { width: medidas.marca, flexShrink: 0 }, h(Text, { ...estilo, dimColor: !focado }, item.marca)) : null);
    }
    const numero = !numerado ? "" : item.numero ? `${item.numero}. ` : "   ";
    const rotulo = `${numero}${limpar(item.rotulo)}`;
    return h(Text, { key: item.chave, ...estilo, "aria-label": focado ? `selecionado: ${rotulo}` : undefined },
      `${marcador} ${rotulo}`);
  }

  return h(Box, { flexDirection: "column" },
    inicio > 0 ? h(Text, null, `  … ${inicio} acima`) : null,
    itens.slice(inicio, inicio + linhas).flatMap((item, i) => {
      const indice = inicio + i;
      const abreGrupo = !compacto && item.grupo && item.grupo !== itens[indice - 1]?.grupo;
      return [abreGrupo ? h(Text, { key: `grupo:${item.grupo}`, bold: true }, item.grupo) : null, linha(item, indice)];
    }),
    inicio + linhas < itens.length ? h(Text, null, `  … ${itens.length - inicio - linhas} abaixo`) : null,
    descricao ? h(Text, null, `  ${descricao}`) : null);
}

/** Pares `[rótulo, valor]` alinhados em coluna; texto solto é uma observação. */
export function Dados({ linhas }) {
  const coluna = Math.max(0, ...linhas.filter(Array.isArray).map(([rotulo]) => comprimento(rotulo))) + 2;
  return h(Box, { flexDirection: "column" }, linhas.map((linha, i) => (Array.isArray(linha)
    ? h(Box, { key: i },
      h(Box, { width: coluna, flexShrink: 0 }, h(Text, null, limpar(linha[0]))),
      h(Text, null, limpar(linha[1])))
    : h(Text, { key: i }, limpar(linha)))));
}

/** O dígito digitado como posição de um item numerado, ou -1. */
export const posicaoDigitada = (entrada, total) => (/^[1-9]$/.test(entrada) && Number(entrada) <= total
  ? Number(entrada) - 1 : -1);

/** Menu fixo de uma área; item com `motivo` explica por que está indisponível, sem navegar. */
export function TelaMenu({ titulo, itens, orientacao, ativo, aviso, abrir, voltar }) {
  const { linhas } = useLayout();
  const [cursor, setCursor] = useState(0);
  const [mensagem, setMensagem] = useState("");
  const numerados = itens.map((item, i) => ({ ...item, numero: i + 1 }));

  function acionar({ chave, motivo }) {
    if (motivo) return setMensagem(motivo);
    abrir(chave);
  }

  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    const passo = passoDeFoco(tecla);
    if (passo) {
      setMensagem("");
      return setCursor((atual) => mover(atual, passo, itens.length));
    }
    const posicao = posicaoDigitada(entrada, itens.length);
    if (posicao >= 0) {
      setMensagem("");
      setCursor(posicao);
      return acionar(itens[posicao]);
    }
    if (tecla.return) acionar(itens[cursor]);
  }, { isActive: ativo });

  return h(Tela, {
    teclas: "Setas/Tab: mover · Enter ou número: abrir · Esc: voltar",
    mensagens: [aviso, mensagem && { tipo: "aviso", texto: mensagem }],
  }, h(Quadro, { titulo },
    orientacao ? h(Text, null, orientacao) : null,
    h(Menu, { itens: numerados, cursor, numerado: true, linhas: Math.max(3, linhas - 10) })));
}

/** Texto para a busca: sem acentos e sem diferença entre maiúsculas e minúsculas. */
const comparavel = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Lista de um cadastro: consulta ao entrar, filtro de inativos quando houver, busca com `/`, recarga e item de criação.
 * Com `registros`, os itens vêm prontos, sem consulta nem recarga.
 * Só mostra itens quando a consulta respondeu com sucesso, para que falha não pareça lista vazia.
 */
export function ListaCadastro({
  titulo, consulta, parametros = {}, colecao, filtro, rotuloFiltro, vazio, criacao, item, teclaFiltro = "i",
  ativo, visao, aviso, lembrar, abrir, voltar, rodape = [], carregando = "Carregando…", explicarFalha, aoRecarregar,
  complemento, registros: locais, atalhos = {}, legenda = "",
}) {
  const { operacao } = useOperacoes();
  const { linhas, moldura } = useLayout();
  const comInativos = visao.inativos === true;
  const { resposta, recarregar } = useConsulta(locais ? undefined : consulta,
    { ...parametros, ...(comInativos ? { [filtro]: true } : {}) });
  const desfecho = resposta && classificar(resposta);
  const lida = Boolean(locais) || desfecho?.tipo === "dados" || desfecho?.tipo === "vazio";
  const [erro, setErro] = useState("");

  const buscando = visao.busca !== undefined;
  const procurado = comparavel(visao.busca ?? "");
  // `item` devolve null para o registro que não entra na lista.
  const todos = locais
    ?? (lida ? resposta[colecao].map((registro, indice) => item(registro, indice, resposta)).filter(Boolean) : []);
  const registros = procurado
    ? todos.filter(({ colunas }) => comparavel(colunas.map(limpar).join(" ")).includes(procurado)) : todos;
  const criar = lida && criacao && operacao(criacao.operacao)
    ? [{ chave: "+", rotulo: criacao.rotulo, tela: criacao.tela, params: criacao.params?.(resposta) }] : [];
  const itens = !lida ? [] : procurado ? registros : [...criar, ...registros, ...rodape];
  const cursor = Math.max(0, itens.findIndex(({ chave }) => chave === visao.selecionado));

  useInput((entrada, tecla) => {
    if (tecla.escape) return buscando ? lembrar({ busca: undefined }) : voltar();
    const passo = passoDeFoco(tecla);
    if (passo) {
      if (!itens.length) return;
      setErro("");
      return lembrar({ selecionado: itens[mover(cursor, passo, itens.length)].chave });
    }
    if (tecla.return) {
      if (!itens.length) return;
      const { tela, params, motivo } = itens[cursor];
      return motivo ? setErro(motivo) : abrir(tela, params);
    }
    if (buscando) {
      // Durante a busca, as letras de atalho são texto.
      const apagar = tecla.backspace || tecla.delete;
      const texto = tecla.ctrl || tecla.meta ? "" : limpar(entrada);
      if (!apagar && !texto) return;
      setErro("");
      return lembrar((atual) => ({
        busca: apagar ? [...atual.busca].slice(0, -1).join("") : atual.busca + texto, selecionado: undefined,
      }));
    }
    if (atalhos[entrada]) return atalhos[entrada]();
    if (entrada === "r" && !locais) {
      aoRecarregar?.();
      return recarregar();
    }
    if (filtro && entrada === teclaFiltro) return lembrar({ inativos: !comInativos, selecionado: undefined });
    if (entrada === "/" && lida) return lembrar({ busca: "" });
  }, { isActive: ativo });

  const atalhoFiltro = filtro ? `${teclaFiltro}: ${rotuloFiltro.tecla} · ` : "";
  const teclas = buscando ? "Digite para buscar · Setas/Tab: mover · Enter: abrir · Esc: limpar a busca"
    : desfecho && !lida ? "r: tentar de novo · Esc: voltar"
      : `Setas/Tab: mover · Enter: abrir · /: buscar · ${atalhoFiltro}${legenda}${locais ? "" : "r: recarregar · "}Esc: voltar`;
  const janela = Math.max(3, linhas - (moldura ? 11 : 9));
  const inicio = inicioDaJanela(cursor, itens.length, janela);
  const naJanela = itens.slice(inicio, inicio + janela).filter((visivel) => registros.includes(visivel));
  const primeiro = naJanela.length ? registros.indexOf(naJanela[0]) + 1 : 0;

  return h(Tela, { teclas, mensagens: [aviso, erro && { tipo: "aviso", texto: erro }] },
    filtro || buscando ? h(Box, { columnGap: 3 },
      filtro ? h(Text, null,
        `${comInativos ? rotuloFiltro.todos : rotuloFiltro.ativos}${lida ? ` (${todos.length})` : ""}`) : null,
      buscando ? h(Text, { bold: true }, `Buscar: ${visao.busca}_`) : null) : null,
    h(Quadro, { titulo },
      !desfecho && !locais ? h(Text, null, carregando) : null,
      desfecho && !lida ? h(Mensagem, { tipo: "erro", texto: `Não foi possível listar. ${desfecho.mensagem}` }) : null,
      desfecho && !lida ? explicarFalha?.(resposta) : null,
      lida && !todos.length && !procurado
        ? h(Text, null, `${vazio}${criar.length ? ` Enter em “${criacao.rotulo}” começa o cadastro.` : ""}`) : null,
      procurado && lida && !registros.length
        ? h(Text, null, `Nada encontrado para "${visao.busca}". Esc limpa a busca.`) : null,
      itens.length ? h(Menu, { itens, cursor, linhas: janela }) : null),
    complemento,
    primeiro ? h(Text, null, `itens ${primeiro}-${primeiro + naJanela.length - 1} de ${registros.length}`) : null);
}

/**
 * Detalhe de um registro: consulta ao entrar, mostra os dados e as ações montadas a partir da resposta.
 * Ação com `operacao` envia um pedido e, se persistido, volta com o aviso (ou, com `permanece`, o mostra aqui);
 * `tela` navega; `motivo` só explica.
 */
export function DetalheAcoes({
  titulo, consulta, parametros = {}, montar, ativo, aviso, abrir, voltar, carregando = "Carregando…",
}) {
  const { operacao } = useOperacoes();
  const { linhas, moldura, compacto } = useLayout();
  const { resposta, recarregar } = useConsulta(consulta, parametros);
  const [cursor, setCursor] = useState(0);
  const [mensagem, setMensagem] = useState();
  const { enviando, emVoo, enviar } = useMutacao();

  const desfecho = resposta && classificar(resposta);
  const montado = desfecho && (desfecho.tipo === "dados" || desfecho.tipo === "vazio") ? montar(resposta) : undefined;
  const itens = (montado?.itens ?? []).filter((item) => !item.operacao || operacao(item.operacao));
  const atual = Math.min(cursor, itens.length - 1);

  async function executar(item) {
    const resposta = await enviar(item.operacao, item.parametros);
    const recebido = classificar(resposta, { mutacao: true });
    // O aviso pode depender da resposta, como em `inalterada`.
    if (recebido.tipo !== "persistido") return setMensagem(mensagemDoDesfecho(recebido));
    const feito = typeof item.aviso === "function" ? item.aviso(resposta) : item.aviso;
    if (item.permanece) return setMensagem(comoMensagem(feito));
    voltar({ aviso: feito });
  }

  useInput((entrada, tecla) => {
    if (emVoo.current) return;
    if (tecla.escape) return voltar();
    if (entrada === "r") {
      setMensagem(undefined);
      return recarregar();
    }
    if (!itens.length) return;
    const passo = passoDeFoco(tecla);
    if (passo) {
      setMensagem(undefined);
      return setCursor(mover(atual, passo, itens.length));
    }
    if (!tecla.return) return;
    const item = itens[atual];
    setMensagem(undefined);
    if (item.motivo) return setMensagem({ tipo: "aviso", texto: item.motivo });
    if (item.tela) return abrir(item.tela, item.params);
    executar(item);
  }, { isActive: ativo });

  const falhou = desfecho && !montado && desfecho.tipo !== "ausente";
  const dados = montado?.dados ?? [];
  return h(Tela, {
    teclas: falhou ? "r: tentar de novo · Esc: voltar"
      : "Setas/Tab: mover · Enter: executar · r: recarregar · Esc: voltar",
    mensagens: [aviso, enviando && { tipo: "info", texto: "Enviando…" }, mensagem],
  },
  h(Quadro, { titulo },
    !desfecho ? h(Text, null, carregando) : null,
    falhou ? h(Mensagem, { tipo: "erro", texto: `Não foi possível consultar. ${desfecho.mensagem}` }) : null,
    desfecho?.tipo === "ausente" ? h(Mensagem, { tipo: "aviso", texto: desfecho.mensagem }) : null,
    h(Dados, { linhas: dados })),
  itens.length ? h(Box, { flexDirection: "column" },
    compacto ? null : h(Text, { bold: true }, "AÇÕES"),
    h(Menu, { itens, cursor: atual, linhas: Math.max(3, linhas - (moldura ? 10 : 7) - dados.length) })) : null);
}

/**
 * Formulário derivado dos parâmetros da operação no catálogo. Enter avança e, em Salvar, envia.
 * A validação é da fachada; os erros por campo exibidos são os que ela devolve.
 */
export function FormularioOperacao({
  titulo, id, fixos = {}, iniciais = {}, rotulos = {}, orientacao, ativo, concluir, cancelar, opcoes = {}, explicar,
}) {
  const nomes = { ...ROTULOS, ...rotulos };
  const { operacao } = useOperacoes();
  const tema = useTema();
  const { compacto, moldura, largura } = useLayout();
  const campos = operacao(id).parametros.filter(({ nome }) => !Object.hasOwn(fixos, nome));
  const [valores, setValores] = useState(() => Object.fromEntries(campos.map(({ nome }) => [nome, iniciais[nome] ?? ""])));
  const [foco, setFoco] = useState(0);
  const [desfecho, setDesfecho] = useState();
  const { enviando, emVoo, enviar } = useMutacao();
  const errosDeCampo = desfecho?.campos ?? {};

  async function salvar() {
    setDesfecho(undefined);
    // Inteiro segue como número; outro texto segue como foi digitado, para a fachada apontar o campo.
    const digitados = campos.filter(({ nome }) => valores[nome] !== "").map(({ nome, tipo }) => [nome,
      tipo === "inteiro" && /^\d+$/.test(valores[nome]) ? Number(valores[nome]) : valores[nome]]);
    const resposta = await enviar(id, { ...fixos, ...Object.fromEntries(digitados) });
    const recebido = classificar(resposta, { mutacao: true });
    if (recebido.tipo === "persistido") return concluir(resposta);
    // A tela pode explicar uma recusa própria; o tipo do desfecho não muda.
    const explicada = explicar?.(resposta);
    setDesfecho(explicada ? { ...recebido, mensagem: explicada } : recebido);
    const comErro = campos.findIndex(({ nome }) => recebido.campos?.[nome]);
    if (comErro >= 0) setFoco(comErro);
  }

  useInput((entrada, tecla) => {
    if (emVoo.current) return;
    if (tecla.escape) return cancelar();
    const passo = passoDeFoco(tecla);
    if (passo) return setFoco((atual) => mover(atual, passo, campos.length + 1));
    if (tecla.return) return foco === campos.length ? salvar() : setFoco(foco + 1);
    if (foco === campos.length || tecla.ctrl || tecla.meta) return;
    const { nome, tipo, valores: doCatalogo } = campos[foco];
    const lista = opcoes[nome] ?? (tipo === "enum" ? doCatalogo : undefined);
    if (lista) {
      const passoDeOpcao = tecla.leftArrow ? -1 : tecla.rightArrow || entrada === " " ? 1 : 0;
      if (!passoDeOpcao) return;
      return setValores((atual) => {
        const indice = lista.indexOf(atual[nome]);
        const proximo = indice < 0 ? (passoDeOpcao > 0 ? 0 : lista.length - 1) : mover(indice, passoDeOpcao, lista.length);
        return { ...atual, [nome]: lista[proximo] };
      });
    }
    if (tecla.backspace || tecla.delete) {
      return setValores((atual) => ({ ...atual, [nome]: [...atual[nome]].slice(0, -1).join("") }));
    }
    const texto = limpar(entrada);
    if (texto) setValores((atual) => ({ ...atual, [nome]: atual[nome] + texto }));
  }, { isActive: ativo });

  const rotuloDe = (nome, obrigatorio) => `${nomes[nome] ?? nome}${obrigatorio ? " *" : ""}`;
  const coluna = Math.min(Math.floor(largura * 0.6), Math.max(
    ...campos.map(({ nome, obrigatorio }) => comprimento(rotuloDe(nome, obrigatorio))),
    ...Object.keys(fixos).map((nome) => comprimento(nomes[nome] ?? nome))) + 4);
  const linha = (chave, rotulo, valor, focado) => h(Box, { key: chave },
    h(Box, { width: coluna, flexShrink: 0, paddingRight: 1 },
      h(Text, { bold: focado, color: focado ? tema.foco : undefined,
        "aria-label": focado ? `selecionado: ${rotulo}` : undefined }, `${focado ? ">" : " "} ${rotulo}`)),
    h(Text, { bold: focado }, valor));

  const deEscolha = ({ nome, tipo }) => tipo === "enum" || Object.hasOwn(opcoes, nome);
  const escolhe = campos.some(deEscolha) ? " · ←/→: escolher" : "";
  const salvando = foco === campos.length;
  return h(Tela, {
    teclas: `Setas/Tab: campo${escolhe} · Enter: avançar ou salvar · Esc: descartar`,
    mensagens: [enviando && { tipo: "info", texto: "Salvando…" }],
  }, h(Quadro, { titulo },
    orientacao ? h(Text, null, orientacao) : null,
    Object.entries(fixos).map(([nome, valor]) => linha(nome, nomes[nome] ?? nome, limpar(valor), false)),
    campos.map(({ nome, tipo, obrigatorio, descricao }, i) => h(Box, { key: nome, flexDirection: "column" },
      linha(nome, rotuloDe(nome, obrigatorio),
        deEscolha({ nome, tipo }) ? `< ${valores[nome] || "escolha"} >` : `${valores[nome]}${foco === i ? "_" : ""}`, foco === i),
      errosDeCampo[nome] ? h(Box, { paddingLeft: 2 }, h(Mensagem, { tipo: "erro", texto: errosDeCampo[nome] })) : null,
      foco === i && !compacto && !tema.linear && descricao ? h(Box, { paddingLeft: 2 }, h(Text, null, descricao)) : null)),
    desfecho ? h(Box, moldura ? {
      borderStyle: "single", borderColor: mensagemDoDesfecho(desfecho).tipo === "erro" ? tema.erro : tema.aviso, paddingX: 1,
    } : {}, h(Mensagem, mensagemDoDesfecho(desfecho))) : null,
    h(Text, { bold: salvando, color: salvando ? tema.foco : undefined,
      "aria-label": salvando ? "selecionado: Salvar" : undefined }, `${salvando ? ">" : " "} [Salvar]`)),
  !compacto && campos.some(({ obrigatorio }) => obrigatorio) ? h(Text, null, "* obrigatório") : null);
}
