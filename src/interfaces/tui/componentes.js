import { createElement as h, useState } from "react";
import { Box, Text, useInput } from "ink";
import { useConsulta, useMutacao, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";

export const ROTULOS = {
  id: "Identificador", nome: "Nome", tipo: "Tipo", porta: "Código da porta", "funcao-audio": "Função de áudio",
  mesa: "Mesa", endereco: "Endereço", adapter: "Adapter", revisao: "Revisão",
};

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

/**
 * Lista de um cadastro: consulta ao entrar, filtro de inativos, recarga e item de criação.
 * Só mostra itens quando a consulta respondeu com sucesso, para que falha não pareça lista vazia.
 */
export function ListaCadastro({
  titulo, consulta, colecao, filtro, rotuloFiltro, vazio, criacao, item, teclaFiltro = "i",
  ativo, linhas, visao, aviso, lembrar, abrir, voltar, rodape = [],
}) {
  const { operacao } = useOperacoes();
  const comInativos = visao.inativos === true;
  const { resposta, recarregar } = useConsulta(consulta, comInativos ? { [filtro]: true } : {});
  const desfecho = resposta && classificar(resposta);
  const lida = desfecho?.tipo === "dados" || desfecho?.tipo === "vazio";
  const [erro, setErro] = useState("");
  const itens = lida ? [
    ...(operacao(criacao.operacao) ? [{ chave: "+", rotulo: criacao.rotulo, tela: criacao.tela }] : []),
    ...resposta[colecao].map(item),
    ...rodape,
  ] : [];
  const cursor = Math.max(0, itens.findIndex(({ chave }) => chave === visao.selecionado));

  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (entrada === "r") return recarregar();
    if (entrada === teclaFiltro) return lembrar({ inativos: !comInativos, selecionado: undefined });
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

  return h(Tela, { titulo, ajuda: `Setas/Tab: mover · Enter: abrir · ${teclaFiltro}: ${rotuloFiltro.tecla} · r: recarregar · Esc: voltar` },
    h(Text, null, comInativos ? rotuloFiltro.todos : rotuloFiltro.ativos),
    aviso ? h(Text, null, aviso) : null,
    !desfecho ? h(Text, null, "Carregando…") : null,
    desfecho && !lida ? h(Text, null, `Não foi possível listar. ${desfecho.mensagem}`) : null,
    desfecho?.tipo === "vazio" ? h(Text, null, vazio) : null,
    erro ? h(Text, null, erro) : null,
    itens.length ? h(Menu, { itens, cursor, linhas }) : null);
}

/**
 * Formulário derivado dos parâmetros da operação no catálogo. Enter avança e, em Salvar, envia.
 * A validação é da fachada; os erros por campo exibidos são os que ela devolve.
 */
export function FormularioOperacao({ titulo, id, fixos = {}, iniciais = {}, ativo, concluir, cancelar }) {
  const { operacao } = useOperacoes();
  const campos = operacao(id).parametros.filter(({ nome }) => !Object.hasOwn(fixos, nome));
  const [valores, setValores] = useState(() => Object.fromEntries(campos.map(({ nome }) => [nome, iniciais[nome] ?? ""])));
  const [foco, setFoco] = useState(0);
  const [desfecho, setDesfecho] = useState();
  const { enviando, emVoo, enviar } = useMutacao();
  const errosDeCampo = desfecho?.campos ?? {};

  async function salvar() {
    setDesfecho(undefined);
    const resposta = await enviar(id, {
      ...fixos, ...Object.fromEntries(Object.entries(valores).filter(([, valor]) => valor !== "")),
    });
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
    Object.entries(fixos).map(([nome, valor]) => h(Text, { key: nome }, `  ${ROTULOS[nome] ?? nome}: ${limpar(valor)}`)),
    campos.map(({ nome, tipo }, i) => h(Box, { key: nome, flexDirection: "column" },
      h(Text, { bold: foco === i }, `${foco === i ? ">" : " "} ${ROTULOS[nome] ?? nome}: ${
        tipo === "enum" ? `< ${valores[nome] || "escolha"} >` : `${valores[nome]}${foco === i ? "_" : ""}`}`),
      errosDeCampo[nome] ? h(Text, null, `    Erro: ${errosDeCampo[nome]}`) : null)),
    h(Text, { bold: foco === campos.length }, `${foco === campos.length ? ">" : " "} [Salvar]`),
    enviando ? h(Text, null, "Salvando…") : null,
    desfecho ? h(Text, null, desfecho.mensagem) : null);
}
