import { createElement as h, useEffect, useState } from "react";
import { Text, useInput } from "ink";
import { Menu, Mensagem, mensagemDoDesfecho, mover, passoDeFoco, Quadro, Tela, useLayout } from "./componentes.js";
import { useConsulta, useMutacao, useOperacoes } from "./contexto.js";
import { classificar } from "./desfechos.js";
import { comLotes, trocarLote } from "./lotes.js";
import { FONTES, registrosDaFonte, rotularRegistros, semAcento, textoDaBusca } from "./referencia.js";

/** Opções na ordem da abertura: marcadas primeiro, inativas só quando já vinculadas. */
function opcoesOrdenadas(fonte, resposta, vinculados) {
  const vinculadas = new Set(vinculados.map(({ id }) => id));
  const listadas = registrosDaFonte(fonte, resposta)
    .map((registro) => ({ ...registro, inativo: Boolean(fonte.ativo) && registro[fonte.ativo] === false }))
    .filter(({ id, inativo }) => !inativo || vinculadas.has(id));
  const conhecidas = new Set(listadas.map(({ id }) => id));
  const rotuladas = rotularRegistros([...listadas, ...vinculados.filter(({ id }) => !conhecidas.has(id))]);
  return [...rotuladas.filter(({ id }) => vinculadas.has(id)), ...rotuladas.filter(({ id }) => !vinculadas.has(id))];
}

const diferenca = (de, para) => de.filter((id) => !para.includes(id));

/** Dar a administração é escolha à parte: nunca entra no `Marcar todos`. */
const PAPEL_ADMINISTRADOR = "administrador";

/** O que identifica o registro: se mudar sob o mesmo ID, a marca feita antes deixa de valer. */
const identidadeDe = ({ nome, codigo, cor, modelo }) => JSON.stringify([nome, codigo, cor, modelo]);

/**
 * Seletor múltiplo: marca e desmarca sem gravar; o Enter grava tudo numa operação só.
 * Com `conjunto`, a operação recebe a lista completa; sem ele, o que entrou e o que saiu.
 * As marcas ficam em `visao`, para sobreviver à ida ao cadastro de um item novo.
 */
function Seletor({ ativo, params, visao, aviso, lembrar, abrir, voltar }) {
  const { titulo, operacao: idOperacao, fonte: nomeDaFonte, fixos, vinculados, conjunto, habitual, criado } = params;
  const fonte = FONTES[nomeDaFonte];
  const { operacao } = useOperacoes();
  const { resposta, recarregar } = useConsulta(fonte.consulta, fonte.todos ?? {});
  const { linhas, moldura } = useLayout();
  const { enviando, emVoo, enviar } = useMutacao();
  const [desfecho, setDesfecho] = useState();
  const [recado, setRecado] = useState();

  // Sai dos vinculados o que a revisão deu como excluído: nada é pedido sobre ele.
  const presentes = vinculados.filter(({ id }) => !visao.esquecidas?.includes(id));
  const protegidos = new Set(presentes.filter(({ protegido }) => protegido).map(({ id }) => id));
  const iniciais = presentes.map(({ id }) => id);
  const marcas = visao.marcas ?? iniciais;
  const comHabitual = visao.habitual === true;

  // O item cadastrado a partir daqui volta marcado, sem perder as marcas anteriores.
  useEffect(() => {
    if (criado === undefined || visao.incluido === criado) return;
    lembrar((atual) => ({
      marcas: [...new Set([...(atual.marcas ?? iniciais), criado])], incluido: criado, selecionado: criado,
      busca: undefined,
    }));
  }, [criado]);

  const consulta = resposta && classificar(resposta);
  const lida = consulta?.tipo === "dados" || consulta?.tipo === "vazio";
  const opcoes = lida ? opcoesOrdenadas(fonte, resposta, presentes) : [];
  const listados = lida ? Object.fromEntries(registrosDaFonte(fonte, resposta)
    .map((registro) => [registro.id, identidadeDe(registro)])) : undefined;
  // `vistas` guarda a identidade que a tela mostrou; marca de registro que sumiu ou mudou espera revisão.
  const vistas = visao.vistas ?? {};
  const vencidas = listados ? [...new Set([...marcas, ...iniciais])]
    .filter((id) => !protegidos.has(id) && Object.hasOwn(vistas, id) && vistas[id] !== listados[id]) : [];
  useEffect(() => {
    if (listados) lembrar((atual) => ({ vistas: { ...listados, ...atual.vistas } }));
  }, [resposta]);
  const buscando = visao.busca !== undefined;
  const procurado = semAcento(visao.busca ?? "");
  const achadas = opcoes.filter(({ rotulo }) => semAcento(rotulo).includes(procurado));
  const criar = lida && !buscando && fonte.criar && operacao(fonte.criar.operacao)
    ? [{ chave: "+", rotulo: fonte.criar.rotulo }] : [];
  // O lote alcança só o que pode ser marcado aqui; na busca ele sai, para não marcar o que não está à vista.
  // Nem pela ficha da pessoa, nem pela do perfil: o administrador é dado a um por vez.
  const semLote = idOperacao === "papel_vincular_pessoas" && fixos.id === PAPEL_ADMINISTRADOR;
  const lote = buscando || semLote ? [] : comLotes(opcoes.map(({ id }) => ({ chave: id, avulsa: protegidos.has(id) || (nomeDaFonte === "papel" && id === PAPEL_ADMINISTRADOR) })), marcas)
    .filter((item) => item.lote).map(({ marca, rotulo, ...item }) => ({ ...item,
      rotulo: `${marca} ${fonte.feminino ? rotulo : rotulo.replace("todas", "todos")}` }));
  const itens = [...lote, ...achadas.map(({ id, rotulo, inativo }) => ({
    chave: id, rotulo: `${marcas.includes(id) ? "[x]" : "[ ]"} ${rotulo}${inativo ? " [inativo]" : ""}${
      protegidos.has(id) ? " [protegido]" : ""}`,
  })), ...criar];
  const lembrado = itens.findIndex(({ chave }) => chave === visao.selecionado);
  const cursor = lembrado >= 0 ? lembrado : Math.max(0, itens.findIndex((item) => !item.lote));
  const adicionar = diferenca(marcas, iniciais);
  const remover = diferenca(iniciais, marcas);

  function marcar() {
    if (!itens.length) return;
    const { chave, lote: alvos = [chave] } = itens[cursor];
    if (chave === "+") return abrir(fonte.criar.tela, { retornar: true });
    setDesfecho(undefined);
    if (protegidos.has(chave)) {
      lembrar({ selecionado: chave });
      return setRecado({ tipo: "aviso", texto: "Protegido: não é retirado por aqui." });
    }
    setRecado(undefined);
    lembrar((atual) => {
      return { selecionado: chave, marcas: trocarLote(atual.marcas ?? iniciais, alvos) };
    });
  }

  /** Ajusta as marcas vencidas sem gravar; o operador confere o resultado antes do Enter seguinte. */
  function rever() {
    const sumidas = vencidas.filter((id) => !Object.hasOwn(listados, id));
    // Na lista completa, o ID cuja identidade mudou nunca vai; nas outras, a marca volta ao que a ficha mostrava.
    const voltam = conjunto ? [] : vencidas.filter((id) => iniciais.includes(id) && !sumidas.includes(id));
    lembrar({ marcas: [...marcas.filter((id) => !vencidas.includes(id)), ...voltam],
      esquecidas: [...(visao.esquecidas ?? []), ...sumidas], vistas: listados });
  }

  async function salvar() {
    if (!adicionar.length && !remover.length) return voltar({ aviso: { tipo: "info", texto: "Nada mudou." } });
    setDesfecho(undefined);
    const lista = (nome, valores) => (valores.length ? { [nome]: valores } : {});
    const resposta = await enviar(idOperacao, { ...fixos,
      ...(conjunto ? lista(conjunto, marcas) : { ...lista("adicionar", adicionar), ...lista("remover", remover) }),
      ...(habitual && comHabitual && adicionar.length ? { "papel-habitual": true } : {}) });
    const recebido = classificar(resposta, { mutacao: true });
    if (recebido.tipo !== "persistido") {
      // A recusa de um lote aponta o registro que a causou; o operador o vê pelo rótulo.
      const causa = recebido.tipo === "recusado" && opcoes.find(({ id }) => id === resposta.id);
      return setDesfecho(causa && !recebido.mensagem.includes(resposta.id)
        ? { ...recebido, mensagem: `${recebido.mensagem} (${causa.rotulo})` } : recebido);
    }
    voltar({ aviso: resposta.estado === "inalterado" ? { tipo: "info", texto: "Nada mudou." }
      : `Lista salva: +${resposta.adicionados.length} -${resposta.removidos.length}.` });
  }

  useInput((entrada, tecla) => {
    if (emVoo.current) return undefined;
    if (tecla.escape) return buscando ? lembrar({ busca: undefined }) : voltar();
    // Na busca o espaço é texto, e o Tab é quem marca.
    if (buscando && tecla.tab && !tecla.shift) return marcar();
    const passo = passoDeFoco(tecla);
    if (passo) return itens.length ? lembrar({ selecionado: itens[mover(cursor, passo, itens.length)].chave }) : undefined;
    if (tecla.return) {
      if (buscando) return lembrar({ busca: undefined, selecionado: itens[cursor]?.chave });
      if (!lida) return undefined;
      if (itens[cursor]?.chave === "+") return marcar();
      return vencidas.length ? rever() : salvar();
    }
    if (buscando) {
      const texto = textoDaBusca(visao.busca, entrada, tecla);
      return texto === undefined ? undefined : lembrar({ busca: texto, selecionado: undefined });
    }
    if (entrada === " ") return marcar();
    if (entrada === "r") return recarregar();
    if (entrada === "/" && lida) return lembrar({ busca: "" });
    if (entrada === "h" && habitual) return lembrar({ habitual: !comHabitual });
    return undefined;
  }, { isActive: ativo });

  const teclas = buscando ? "Digite para buscar · Tab: marcar · Setas: mover · Enter: encerrar a busca · Esc: limpar"
    : consulta && !lida ? "r: tentar de novo · Esc: voltar"
      : `Espaço: marcar · Enter: salvar · /: buscar · ${habitual ? "h: papel habitual · " : ""}Esc: descartar`;
  const marcadas = `${marcas.length} ${fonte.feminino ? "marcada" : "marcado"}${marcas.length === 1 ? "" : "s"}`;
  const janela = Math.max(3, linhas - (moldura ? 10 : 7) - (habitual ? 1 : 0) - (buscando ? 1 : 0));

  return h(Tela, {
    teclas,
    mensagens: [aviso, enviando && { tipo: "info", texto: "Salvando…" }, desfecho && mensagemDoDesfecho(desfecho),
      recado, vencidas.length > 0 && { tipo: "aviso", texto: `${vencidas.length === 1 ? "1 marca sumiu ou mudou"
        : `${vencidas.length} marcas sumiram ou mudaram`} na lista. Enter: rever, sem gravar.` }],
  },
  buscando ? h(Text, { bold: true }, `Buscar: ${visao.busca}_`) : null,
  h(Quadro, { titulo },
    !consulta ? h(Text, null, "Carregando…") : null,
    consulta && !lida ? h(Mensagem, { tipo: "erro", texto: `Não foi possível listar. ${consulta.mensagem}` }) : null,
    lida && !opcoes.length ? h(Text, null, "Nenhum registro cadastrado.") : null,
    procurado && opcoes.length && !achadas.length
      ? h(Text, null, `Nada encontrado para "${visao.busca}". Esc limpa a busca.`) : null,
    itens.length ? h(Menu, { itens, cursor, linhas: janela }) : null),
  habitual ? h(Text, null, `Quem entrar usa o único papel habitual: ${comHabitual ? "sim" : "não"}`) : null,
  lida ? h(Text, null, `${marcadas} · +${adicionar.length} -${remover.length} para salvar`) : null);
}

export const TELAS_SELETOR = Object.freeze({ seletor: Seletor });
