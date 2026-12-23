import { createElement as h, useState } from "react";
import { Box, Text, useInput } from "ink";
import { useConsulta, useMutacao, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";

export const ROTULOS = {
  id: "Identificador", nome: "Nome", tipo: "Tipo", porta: "Código da porta", "funcao-audio": "Função de áudio",
  mesa: "Mesa", endereco: "Endereço", adapter: "Adapter", revisao: "Revisão", codigo: "Código",
  evento: "Evento", encarnacao: "Encarnação", pessoa: "Pessoa (identificador)", papel: "Papel (identificador)",
  equipamento: "Equipamento (identificador)", canal: "Canal", "retorno-digital": "Retorno digital",
  permissao: "Permissão", saida: "Saída", cor: "Cor", conexao: "Conexão", modelo: "Modelo",
  fabricante: "Fabricante",
};

/** Ação prevista sem operação no catálogo comum: aparece, explica o motivo e não faz pedido. */
export const indisponivel = (chave, rotulo) => ({
  chave, rotulo: `${rotulo} (indisponível)`, motivo: `${rotulo}: não há operação no catálogo comum.`,
});

export const mover = (indice, passo, total) => (indice + passo + total) % total;

/** Passo de foco pedido pela tecla: setas e Tab. */
export function passoDeFoco(tecla) {
  if (tecla.upArrow || (tecla.tab && tecla.shift)) return -1;
  return tecla.downArrow || tecla.tab ? 1 : 0;
}

/** Lista com cursor textual; mostra uma janela quando há mais itens que linhas. */
export function Menu({ itens, cursor, linhas = itens.length }) {
  const inicio = Math.max(0, Math.min(cursor - Math.floor(linhas / 2), itens.length - linhas));
  return h(Box, { flexDirection: "column" },
    inicio > 0 ? h(Text, null, `  … ${inicio} acima`) : null,
    itens.slice(inicio, inicio + linhas).map((item, i) => {
      const focado = inicio + i === cursor;
      return h(Text, { key: item.chave, bold: focado }, `${focado ? ">" : " "} ${limpar(item.rotulo)}`);
    }),
    inicio + linhas < itens.length ? h(Text, null, `  … ${itens.length - inicio - linhas} abaixo`) : null);
}

export function Tela({ titulo, ajuda, children }) {
  return h(Box, { flexDirection: "column" },
    h(Text, { bold: true }, titulo),
    children,
    h(Text, { dimColor: true }, ajuda));
}

/** Menu fixo de uma área; item com `motivo` explica por que está indisponível, sem navegar. */
export function TelaMenu({ titulo, itens, orientacao, ativo, aviso, abrir, voltar }) {
  const [cursor, setCursor] = useState(0);
  const [mensagem, setMensagem] = useState("");
  useInput((_entrada, tecla) => {
    if (tecla.escape) return voltar();
    const passo = passoDeFoco(tecla);
    if (passo) {
      setMensagem("");
      return setCursor((atual) => mover(atual, passo, itens.length));
    }
    if (!tecla.return) return;
    const { chave, motivo } = itens[cursor];
    if (motivo) return setMensagem(motivo);
    abrir(chave);
  }, { isActive: ativo });
  return h(Tela, { titulo, ajuda: "Setas/Tab: mover · Enter: abrir · Esc: voltar" },
    orientacao ? h(Text, null, orientacao) : null,
    aviso ? h(Text, null, aviso) : null,
    mensagem ? h(Text, null, mensagem) : null,
    h(Menu, { itens, cursor }));
}

/**
 * Lista de um cadastro: consulta ao entrar, filtro de inativos quando houver, recarga e item de criação.
 * Só mostra itens quando a consulta respondeu com sucesso, para que falha não pareça lista vazia.
 */
export function ListaCadastro({
  titulo, consulta, parametros = {}, colecao, filtro, rotuloFiltro, vazio, criacao, item, teclaFiltro = "i",
  ativo, linhas, visao, aviso, lembrar, abrir, voltar, rodape = [],
}) {
  const { operacao } = useOperacoes();
  const comInativos = visao.inativos === true;
  const { resposta, recarregar } = useConsulta(consulta, { ...parametros, ...(comInativos ? { [filtro]: true } : {}) });
  const desfecho = resposta && classificar(resposta);
  const lida = desfecho?.tipo === "dados" || desfecho?.tipo === "vazio";
  const [erro, setErro] = useState("");
  const itens = lida ? [
    ...(criacao && operacao(criacao.operacao)
      ? [{ chave: "+", rotulo: criacao.rotulo, tela: criacao.tela, params: criacao.params?.(resposta) }] : []),
    ...resposta[colecao].map(item),
    ...rodape,
  ] : [];
  const cursor = Math.max(0, itens.findIndex(({ chave }) => chave === visao.selecionado));

  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (entrada === "r") return recarregar();
    if (filtro && entrada === teclaFiltro) return lembrar({ inativos: !comInativos, selecionado: undefined });
    if (!itens.length) return;
    const passo = passoDeFoco(tecla);
    if (passo) {
      setErro("");
      return lembrar({ selecionado: itens[mover(cursor, passo, itens.length)].chave });
    }
    if (!tecla.return) return;
    const { tela, params, motivo } = itens[cursor];
    if (motivo) return setErro(motivo);
    abrir(tela, params);
  }, { isActive: ativo });

  const atalhoFiltro = filtro ? `${teclaFiltro}: ${rotuloFiltro.tecla} · ` : "";
  return h(Tela, { titulo, ajuda: `Setas/Tab: mover · Enter: abrir · ${atalhoFiltro}r: recarregar · Esc: voltar` },
    filtro ? h(Text, null, comInativos ? rotuloFiltro.todos : rotuloFiltro.ativos) : null,
    aviso ? h(Text, null, aviso) : null,
    !desfecho ? h(Text, null, "Carregando…") : null,
    desfecho && !lida ? h(Text, null, `Não foi possível listar. ${desfecho.mensagem}`) : null,
    desfecho?.tipo === "vazio" ? h(Text, null, vazio) : null,
    erro ? h(Text, null, erro) : null,
    itens.length ? h(Menu, { itens, cursor, linhas }) : null);
}

/**
 * Detalhe de um registro: consulta ao entrar, mostra as linhas e as ações montadas a partir da resposta.
 * Ação com `operacao` envia um pedido e, se persistido, volta com o aviso (ou, com `permanece`, o mostra aqui);
 * `tela` navega; `motivo` só explica.
 */
export function DetalheAcoes({ titulo, consulta, parametros = {}, montar, ativo, linhas, aviso, abrir, voltar }) {
  const { operacao } = useOperacoes();
  const { resposta, recarregar } = useConsulta(consulta, parametros);
  const [cursor, setCursor] = useState(0);
  const [mensagem, setMensagem] = useState("");
  const { enviando, emVoo, enviar } = useMutacao();

  const desfecho = resposta && classificar(resposta);
  const montado = desfecho && (desfecho.tipo === "dados" || desfecho.tipo === "vazio") ? montar(resposta) : undefined;
  const itens = (montado?.itens ?? []).filter((item) => !item.operacao || operacao(item.operacao));
  const atual = Math.min(cursor, itens.length - 1);

  async function executar(item) {
    const resposta = await enviar(item.operacao, item.parametros);
    const recebido = classificar(resposta, { mutacao: true });
    // O aviso pode depender da resposta, como em `inalterada`.
    if (recebido.tipo !== "persistido") return setMensagem(recebido.mensagem);
    const feito = typeof item.aviso === "function" ? item.aviso(resposta) : item.aviso;
    if (item.permanece) return setMensagem(feito);
    voltar({ aviso: feito });
  }

  useInput((entrada, tecla) => {
    if (emVoo.current) return;
    if (tecla.escape) return voltar();
    if (entrada === "r") {
      setMensagem("");
      return recarregar();
    }
    if (!itens.length) return;
    const passo = passoDeFoco(tecla);
    if (passo) {
      setMensagem("");
      return setCursor(mover(atual, passo, itens.length));
    }
    if (!tecla.return) return;
    const item = itens[atual];
    setMensagem("");
    if (item.motivo) return setMensagem(item.motivo);
    if (item.tela) return abrir(item.tela, item.params);
    executar(item);
  }, { isActive: ativo });

  const semDados = desfecho && !montado
    ? (desfecho.tipo === "ausente" ? desfecho.mensagem : `Não foi possível consultar. ${desfecho.mensagem}`) : null;
  return h(Tela, { titulo, ajuda: "Setas/Tab: mover · Enter: executar · r: recarregar · Esc: voltar" },
    !desfecho ? h(Text, null, "Carregando…") : null,
    semDados ? h(Text, null, semDados) : null,
    montado?.linhas.map((linha, i) => h(Text, { key: i }, limpar(linha))),
    aviso ? h(Text, null, aviso) : null,
    enviando ? h(Text, null, "Enviando…") : null,
    mensagem ? h(Text, null, mensagem) : null,
    itens.length ? h(Menu, { itens, cursor: atual, linhas }) : null);
}

/**
 * Formulário derivado dos parâmetros da operação no catálogo. Enter avança e, em Salvar, envia.
 * A validação é da fachada; os erros por campo exibidos são os que ela devolve.
 */
export function FormularioOperacao({ titulo, id, fixos = {}, iniciais = {}, rotulos = {}, ativo, concluir, cancelar }) {
  const nomes = { ...ROTULOS, ...rotulos };
  const { operacao } = useOperacoes();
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
    setDesfecho(recebido);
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
    const { nome, tipo, valores: opcoes } = campos[foco];
    if (tipo === "enum") {
      const passoDeOpcao = tecla.leftArrow ? -1 : tecla.rightArrow || entrada === " " ? 1 : 0;
      if (!passoDeOpcao) return;
      return setValores((atual) => {
        const indice = opcoes.indexOf(atual[nome]);
        const proximo = indice < 0 ? (passoDeOpcao > 0 ? 0 : opcoes.length - 1) : mover(indice, passoDeOpcao, opcoes.length);
        return { ...atual, [nome]: opcoes[proximo] };
      });
    }
    if (tecla.backspace || tecla.delete) {
      return setValores((atual) => ({ ...atual, [nome]: [...atual[nome]].slice(0, -1).join("") }));
    }
    const texto = limpar(entrada);
    if (texto) setValores((atual) => ({ ...atual, [nome]: atual[nome] + texto }));
  }, { isActive: ativo });

  const escolhe = campos.some(({ tipo }) => tipo === "enum") ? " · ←/→: escolher" : "";
  return h(Tela, { titulo, ajuda: `Setas/Tab: campo${escolhe} · Enter: avançar ou salvar · Esc: descartar` },
    Object.entries(fixos).map(([nome, valor]) => h(Text, { key: nome }, `  ${nomes[nome] ?? nome}: ${limpar(valor)}`)),
    campos.map(({ nome, tipo }, i) => h(Box, { key: nome, flexDirection: "column" },
      h(Text, { bold: foco === i }, `${foco === i ? ">" : " "} ${nomes[nome] ?? nome}: ${
        tipo === "enum" ? `< ${valores[nome] || "escolha"} >` : `${valores[nome]}${foco === i ? "_" : ""}`}`),
      errosDeCampo[nome] ? h(Text, null, `    Erro: ${errosDeCampo[nome]}`) : null)),
    h(Text, { bold: foco === campos.length }, `${foco === campos.length ? ">" : " "} [Salvar]`),
    enviando ? h(Text, null, "Salvando…") : null,
    desfecho ? h(Text, null, desfecho.mensagem) : null);
}
