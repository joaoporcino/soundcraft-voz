import { createElement as h, useState } from "react";
import { Box, Text, useInput } from "ink";
import { useMutacao, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";

export const ROTULOS = { id: "Identificador", nome: "Nome" };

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
    const { nome } = campos[foco];
    if (tecla.backspace || tecla.delete) {
      return setValores((atual) => ({ ...atual, [nome]: [...atual[nome]].slice(0, -1).join("") }));
    }
    const texto = limpar(entrada);
    if (texto) setValores((atual) => ({ ...atual, [nome]: atual[nome] + texto }));
  }, { isActive: ativo });

  return h(Tela, { titulo, ajuda: "Setas/Tab: campo · Enter: avançar ou salvar · Esc: descartar" },
    Object.entries(fixos).map(([nome, valor]) => h(Text, { key: nome }, `  ${ROTULOS[nome] ?? nome}: ${limpar(valor)}`)),
    campos.map(({ nome }, i) => h(Box, { key: nome, flexDirection: "column" },
      h(Text, { bold: foco === i }, `${foco === i ? ">" : " "} ${ROTULOS[nome] ?? nome}: ${valores[nome]}${foco === i ? "_" : ""}`),
      errosDeCampo[nome] ? h(Text, null, `    Erro: ${errosDeCampo[nome]}`) : null)),
    h(Text, { bold: foco === campos.length }, `${foco === campos.length ? ">" : " "} [Salvar]`),
    enviando ? h(Text, null, "Salvando…") : null,
    desfecho ? h(Text, null, desfecho.mensagem) : null);
}
