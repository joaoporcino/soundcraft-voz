import { createElement as h, useState } from "react";
import { Box, Text, useInput } from "ink";
import {
  comprimento, Mensagem, mensagemDoDesfecho, mover, passoDeFoco, Quadro, ROTULOS, Tela, useLayout,
} from "./componentes.js";
import { useMutacao, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";
import { fonteDoCampo, SeletorUm } from "./referencia.js";
import { useTema } from "./tema.js";

/**
 * Formulário derivado dos parâmetros da operação no catálogo. Enter avança e, em Salvar, envia.
 * A validação é da fachada; os erros por campo exibidos são os que ela devolve.
 */
export function FormularioOperacao({
  titulo, id, fixos = {}, iniciais = {}, rotulos = {}, orientacao, ativo, concluir, cancelar, opcoes = {}, explicar,
  somente, referencias = {}, fixosOcultos = [], executar, recusas = {},
}) {
  const nomes = { ...ROTULOS, ...rotulos };
  const { operacao } = useOperacoes();
  const tema = useTema();
  const { compacto, moldura, largura } = useLayout();
  const [revelados, setRevelados] = useState([]);
  // Com `somente`, o cadastro pede o indispensável: os campos listados, os obrigatórios do catálogo e os que uma
  // resposta apontou.
  const campos = operacao(id).parametros.filter(({ nome, obrigatorio }) => !Object.hasOwn(fixos, nome)
    && (!somente || obrigatorio || somente.includes(nome) || revelados.includes(nome)));
  const [escolhendo, setEscolhendo] = useState();
  const [escolhidos, setEscolhidos] = useState({});
  // Campo que guarda o ID de outro cadastro é escolhido pelo nome, nunca digitado.
  const referenciaDe = ({ nome, tipo }) => {
    if (tipo !== "texto") return undefined;
    return [referencias[nome], fonteDoCampo(nome)].find((fonte) => fonte && operacao(fonte.consulta));
  };
  // A escolha obrigatória de um valor só não tem o que decidir.
  const [valores, setValores] = useState(() => Object.fromEntries(operacao(id).parametros
    .map(({ nome, tipo, obrigatorio, valores: doCatalogo }) => [nome,
      iniciais[nome] || (tipo === "enum" && obrigatorio && doCatalogo?.length === 1 ? doCatalogo[0] : "")])));
  const [passados, setPassados] = useState([]);
  const [digitouNaEscolha, setDigitouNaEscolha] = useState(false);
  const [foco, setFoco] = useState(0);
  const [desfecho, setDesfecho] = useState();
  const { enviando, emVoo, enviar } = useMutacao(executar);
  const errosDeCampo = desfecho?.campos ?? {};

  /** Traz à tela o campo oculto que a resposta apontou e leva o foco ao primeiro apontado. */
  function apontar(nomesApontados) {
    const todos = operacao(id).parametros.map(({ nome }) => nome);
    const ocultos = nomesApontados.filter((nome) => todos.includes(nome) && !campos.some((c) => c.nome === nome));
    const visiveis = todos.filter((nome) => campos.some((c) => c.nome === nome) || ocultos.includes(nome));
    const primeiro = visiveis.findIndex((nome) => nomesApontados.includes(nome));
    if (ocultos.length) setRevelados((atual) => [...atual, ...ocultos]);
    if (primeiro >= 0) setFoco(primeiro);
  }

  async function salvar() {
    setDesfecho(undefined);
    // A fachada aponta o campo quando o texto digitado não representa um número.
    const digitados = campos.filter(({ nome }) => valores[nome] !== "").map(({ nome, tipo }) => [nome,
      (tipo === "inteiro" && /^\d+$/.test(valores[nome])) || (tipo === "numero" && /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(valores[nome]))
        ? Number(valores[nome]) : valores[nome]]);
    const resposta = await enviar(id, { ...fixos, ...Object.fromEntries(digitados) });
    const recebido = classificar(resposta, { mutacao: true });
    if (recebido.tipo === "persistido") return concluir(resposta, Object.fromEntries(digitados));
    // A recusa que a tela liga a um campo é explicada junto dele.
    const doCampo = Object.hasOwn(recusas, resposta?.motivo ?? "") ? recusas[resposta.motivo] : undefined;
    if (doCampo) {
      setDesfecho({ ...recebido, mensagem: "Recusado: confira o campo apontado.", campos: doCampo });
      return apontar(Object.keys(doCampo));
    }
    // A tela pode explicar uma recusa própria; o tipo do desfecho não muda.
    // O identificador derivado do nome já existe: só aí o operador precisa informar um.
    const repetido = resposta?.motivo === "id_duplicado";
    const explicada = explicar?.(resposta) ?? (repetido
      ? "Recusado: já existe um cadastro com o identificador derivado deste nome. Informe um identificador."
      : undefined);
    setDesfecho(explicada ? { ...recebido, mensagem: explicada } : recebido);
    apontar(repetido || /^ID já cadastrado: /.test(resposta?.motivo ?? "") ? ["id"] : Object.keys(recebido.campos ?? {}));
  }

  const deEscolha = ({ nome, tipo }) => tipo === "enum" || Object.hasOwn(opcoes, nome);
  /** Quem avança sem preencher um campo obrigatório vê o aviso nele. */
  const passar = () => {
    const nome = campos[foco]?.obrigatorio && campos[foco].nome;
    if (nome) setPassados((atual) => [...atual, nome]);
  };

  useInput((entrada, tecla) => {
    if (emVoo.current) return;
    if (tecla.escape) return cancelar();
    setDigitouNaEscolha(false);
    const passo = passoDeFoco(tecla);
    if (passo) {
      if (tecla.tab && passo > 0) passar();
      return setFoco((atual) => mover(atual, passo, campos.length + 1));
    }
    if (tecla.return) {
      if (foco === campos.length) return salvar();
      if (!referenciaDe(campos[foco])) passar();
      return referenciaDe(campos[foco]) ? setEscolhendo(campos[foco].nome) : setFoco(foco + 1);
    }
    if (foco === campos.length || tecla.ctrl || tecla.meta) return;
    const digitado = limpar(entrada).trim();
    if (referenciaDe(campos[foco])) return setDigitouNaEscolha(Boolean(digitado));
    const { nome, tipo, valores: doCatalogo } = campos[foco];
    const lista = opcoes[nome] ?? (tipo === "enum" ? doCatalogo : undefined);
    if (lista) {
      const passoDeOpcao = tecla.leftArrow ? -1 : tecla.rightArrow || entrada === " " ? 1 : 0;
      if (!passoDeOpcao) return setDigitouNaEscolha(Boolean(digitado));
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
  }, { isActive: ativo && !escolhendo });

  if (escolhendo) {
    const campo = campos.find(({ nome }) => nome === escolhendo);
    return h(SeletorUm, {
      ativo, titulo: nomes[campo.nome] ?? campo.nome, fonte: referenciaDe(campo), opcional: !campo.obrigatorio,
      atual: valores[campo.nome], cancelar: () => setEscolhendo(undefined),
      escolher: (valor, nome) => {
        setValores((atual) => ({ ...atual, [campo.nome]: valor }));
        setEscolhidos((atual) => ({ ...atual, [campo.nome]: nome }));
        setEscolhendo(undefined);
        setFoco((atual) => atual + 1);
      },
    });
  }

  const rotuloDe = (nome, obrigatorio) => `${nomes[nome] ?? nome}${obrigatorio ? " *" : ""}`;
  const fixosVisiveis = Object.entries(fixos).filter(([nome]) => !fixosOcultos.includes(nome));
  const coluna = Math.min(Math.floor(largura * 0.6), Math.max(
    ...campos.map(({ nome, obrigatorio }) => comprimento(rotuloDe(nome, obrigatorio))),
    ...fixosVisiveis.map(([nome]) => comprimento(nomes[nome] ?? nome))) + 4);
  const linha = (chave, rotulo, valor, focado) => h(Box, { key: chave },
    h(Box, { width: coluna, flexShrink: 0, paddingRight: 1 },
      h(Text, { bold: focado, color: focado ? tema.foco : undefined,
        "aria-label": focado ? `selecionado: ${rotulo}` : undefined }, `${focado ? ">" : " "} ${rotulo}`)),
    h(Text, { bold: focado }, valor));

  /** Por que o texto não entrou e, se houver um campo de texto vazio antes, onde ele entra. */
  function avisoDeEscolha(campo) {
    const vazio = campos.slice(0, foco).find((item) => !valores[item.nome] && !deEscolha(item) && !referenciaDe(item));
    const como = referenciaDe(campo) ? "Enter abre a lista." : "Use ←/→ para escolher.";
    return `Este campo não recebe texto. ${como}${vazio ? ` O texto vai no campo ${nomes[vazio.nome] ?? vazio.nome}.` : ""}`;
  }
  const avisoDe = (nome, campo, focado) => {
    if (errosDeCampo[nome]) return { tipo: "erro", texto: errosDeCampo[nome] };
    if (focado && digitouNaEscolha) return { tipo: "aviso", texto: avisoDeEscolha(campo) };
    return passados.includes(nome) && !valores[nome] && !focado
      ? { tipo: "aviso", texto: "Obrigatório: preencha antes de salvar." } : undefined;
  };
  const escolhe = campos.some(deEscolha) ? " · ←/→: escolher" : "";
  const abre = foco < campos.length && referenciaDe(campos[foco]) ? " · Enter: abrir a lista" : "";
  const salvando = foco === campos.length;
  return h(Tela, {
    teclas: `Setas/Tab: campo${escolhe}${abre} · ${abre ? "" : "Enter: avançar ou salvar · "}Esc: descartar`,
    mensagens: [enviando && { tipo: "info", texto: "Salvando…" }],
  }, h(Quadro, { titulo },
    orientacao ? h(Text, null, orientacao) : null,
    fixosVisiveis.map(([nome, valor]) => linha(nome, nomes[nome] ?? nome, limpar(valor), false)),
    campos.map((campo, i) => [campo, avisoDe(campo.nome, campo, foco === i)]).map(([
      { nome, tipo, obrigatorio, descricao }, aviso], i) => h(Box, { key: nome, flexDirection: "column" },
      linha(nome, rotuloDe(nome, obrigatorio),
        referenciaDe({ nome, tipo })
          ? `[ ${limpar(escolhidos[nome] ?? (valores[nome] || "escolher"))} ]`
          : deEscolha({ nome, tipo }) ? `< ${valores[nome] || "escolha"} >` : `${valores[nome]}${foco === i ? "_" : ""}`, foco === i),
      aviso ? h(Box, { paddingLeft: 2 }, h(Mensagem, aviso)) : null,
      foco === i && !compacto && !tema.linear && descricao ? h(Box, { paddingLeft: 2 }, h(Text, null, descricao)) : null)),
    desfecho ? h(Box, moldura ? {
      borderStyle: "single", borderColor: mensagemDoDesfecho(desfecho).tipo === "erro" ? tema.erro : tema.aviso, paddingX: 1,
    } : {}, h(Mensagem, mensagemDoDesfecho(desfecho))) : null,
    h(Text, { bold: salvando, color: salvando ? tema.foco : undefined,
      "aria-label": salvando ? "selecionado: Salvar" : undefined }, `${salvando ? ">" : " "} [Salvar]`)),
  !compacto && campos.some(({ obrigatorio }) => obrigatorio) ? h(Text, null, "* obrigatório") : null);
}

/**
 * Depois de criar um cadastro: quem veio de um seletor volta a ele com o item marcado; os demais abrem a ficha
 * do que foi criado, no lugar do formulário.
 */
export function depoisDeCadastrar({ params, voltar, substituir }, aviso, id, ficha) {
  if (params.retornar) return voltar({ aviso, params: { criado: id } });
  return substituir(ficha.tela, ficha.params, aviso);
}
