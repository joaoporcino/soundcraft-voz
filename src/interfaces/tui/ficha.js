import { createElement as h } from "react";
import { Box, Text, useInput } from "ink";
import {
  comprimento, inicioDaJanela, larguras, Mensagem, mensagemDoDesfecho, mover, passoDeFoco, Quadro, Tela, useAcao,
  useLayout,
} from "./componentes.js";
import { useConsulta, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";
import { useTema } from "./tema.js";

const lida = (resposta) => {
  const desfecho = resposta && classificar(resposta);
  return desfecho?.tipo === "dados" || desfecho?.tipo === "vazio";
};

/**
 * Achata a ficha em linhas, na ordem da tela. `bloco` agrupa o que o Tab salta; a linha com `acao` ou
 * `teclas` recebe foco.
 */
function linhasDaFicha({ dados = [], secoes = [], acoes = [] }, permitida, compacto, largura) {
  const linhas = [];
  const espaco = (chave) => { if (!compacto) linhas.push({ tipo: "texto", chave, texto: " " }); };
  const coluna = Math.max(0, ...dados.map(({ rotulo }) => comprimento(rotulo ?? ""))) + 2;
  dados.forEach((dado, i) => linhas.push(dado.rotulo === undefined
    ? { tipo: "texto", chave: `n:${i}`, texto: dado.texto }
    : { tipo: "dado", chave: `d:${dado.rotulo}`, bloco: "dados", coluna, ...dado, acao: permitida(dado.acao) }));
  for (const secao of secoes) {
    espaco(`e:${secao.chave}`);
    const acao = permitida(secao.acao);
    linhas.push({ tipo: "titulo", chave: `s:${secao.chave}`, bloco: secao.chave, acao,
      rotulo: secao.total === undefined ? secao.rotulo : `${secao.rotulo} (${secao.total})`,
      nota: acao ? secao.nota : undefined });
    if (secao.erro) linhas.push({ tipo: "erro", chave: `x:${secao.chave}`, texto: secao.erro });
    else if (secao.orientacao) linhas.push({ tipo: "texto", chave: `o:${secao.chave}`, texto: secao.orientacao });
    if (!secao.erro && secao.itens && !secao.itens.length && secao.vazio) {
      linhas.push({ tipo: "texto", chave: `v:${secao.chave}`,
        texto: `  ${secao.vazio}${acao && secao.convite ? ` ${secao.convite}` : ""}` });
    }
    for (const [i, campo] of (secao.campos ?? []).entries()) {
      linhas.push({ tipo: "dado", bloco: secao.chave, chave: `${secao.chave}:${i}`,
        coluna: Math.max(...secao.campos.map(({ rotulo }) => comprimento(rotulo))) + 2, ...campo,
        acao: permitida(campo.acao) });
    }
    if (secao.cabecalho && secao.itens.length) {
      linhas.push({ tipo: "cabecalho", chave: `h:${secao.chave}`, tabela: secao });
    }
    const visiveis = secao.mostrarRestantes && secao.itens.length
      ? colunasDaTabela(secao, largura - 4).colunas.length : undefined;
    for (const item of secao.itens ?? []) {
      const teclas = Object.fromEntries(Object.entries(item.teclas ?? {})
        .map(([tecla, valor]) => [tecla, permitida(valor)]).filter(([, valor]) => valor));
      linhas.push({ tipo: "item", bloco: secao.chave, ...item, chave: `${secao.chave}:${item.chave}`, tabela: secao,
        acao: permitida(item.acao), teclas });
      if (visiveis) {
        for (const [i, valor] of item.colunas.entries()) {
          if (i < visiveis || !valor || valor === "-") continue;
          linhas.push({ tipo: "texto", chave: `${secao.chave}:${item.chave}:${i}`,
            texto: `    ${secao.cabecalho[i]}: ${valor}` });
        }
      }
    }
    const adicionar = secao.adicionar;
    if (adicionar && permitida(adicionar.acao)) {
      linhas.push({ tipo: "acao", bloco: secao.chave, chave: `${secao.chave}:+`, rotulo: adicionar.rotulo,
        motivo: adicionar.acao.motivo, acao: adicionar.acao, recuo: true });
    }
  }
  const possiveis = acoes.filter((item) => permitida(item));
  if (possiveis.length) {
    espaco("e:acoes");
    linhas.push({ tipo: "texto", chave: "acoes", texto: "AÇÕES", forte: true });
    for (const item of possiveis) {
      linhas.push({ tipo: "acao", bloco: "acoes", ...item, chave: `a:${item.chave}`, acao: item });
    }
  }
  return linhas;
}

/**
 * Larguras da tabela embutida. Sem espaço, saem colunas da direita para a esquerda; a identidade, a primeira,
 * fica sempre e só então é truncada.
 */
function colunasDaTabela({ cabecalho, itens, mostrarRestantes }, disponivel) {
  const marca = Math.max(0, ...itens.map((item) => comprimento(item.marca ?? "")));
  const colunas = cabecalho.map((titulo, i) => Math.max(comprimento(titulo),
    ...itens.map((item) => comprimento(limpar(item.colunas[i] ?? "")))) + 2);
  const teto = disponivel - marca;
  if (mostrarRestantes && colunas.reduce((soma, largura) => soma + largura, 0) > teto) {
    for (let i = 0; i < colunas.length; i += 1) colunas[i] -= 1;
  }
  while (colunas.length > 1 && colunas.reduce((soma, largura) => soma + largura, 0) > teto) colunas.pop();
  colunas[0] = Math.min(colunas[0], teto);
  return { colunas, marca };
}

/** Lista solta trunca a coluna mais larga; tabela perde colunas. */
const medidasDe = (tabela, disponivel) => (tabela.cabecalho
  ? colunasDaTabela(tabela, disponivel) : larguras(tabela.itens, disponivel + 2));

const focavel = (linha) => Boolean(linha.acao) || Boolean(linha.teclas && Object.keys(linha.teclas).length);

/** Primeira linha focável do bloco seguinte ou anterior. */
function saltar(focaveis, atual, passo) {
  const blocos = [...new Set(focaveis.map(({ bloco }) => bloco))];
  const destino = blocos[mover(blocos.indexOf(focaveis[atual].bloco), passo, blocos.length)];
  return focaveis.findIndex(({ bloco }) => bloco === destino);
}

const VERBOS = { dado: "alterar", titulo: "alterar lista", item: "abrir", acao: "executar" };

/**
 * Ficha de um registro: dados, seções com os itens à vista e, no fim, as ações. A primeira consulta é a do
 * registro; se outra falhar, `montar` a recebe `undefined` e a seção diz o erro, nunca uma lista vazia.
 */
export function Ficha({ consultas, montar, ativo, aviso, visao, lembrar, abrir, voltar }) {
  const [[consulta, parametros], segunda = []] = consultas;
  const primeira = useConsulta(consulta, parametros);
  const extra = useConsulta(segunda[0], segunda[1] ?? {});
  const { operacao } = useOperacoes();
  const { linhas: altura, moldura, compacto, largura } = useLayout();
  const tema = useTema();
  const recarregar = () => {
    primeira.recarregar();
    extra.recarregar();
  };
  const { mensagem, limparMensagem, enviando, emVoo, acionar } = useAcao({ abrir, voltar, recarregar });

  const desfecho = primeira.resposta && classificar(primeira.resposta);
  const pronta = lida(primeira.resposta) && (!segunda[0] || extra.resposta !== undefined);
  const falhaExtra = segunda[0] && extra.resposta && !lida(extra.resposta)
    ? `Não foi possível consultar. ${classificar(extra.resposta).mensagem}` : undefined;
  const montada = pronta
    ? montar(primeira.resposta, falhaExtra ? undefined : extra.resposta, falhaExtra) : undefined;
  // Ação sem a operação no catálogo não é oferecida.
  const permitida = (acao) => {
    if (!acao) return undefined;
    const exigida = acao.operacao ?? acao.requer;
    return exigida && !operacao(exigida) ? undefined : acao;
  };
  const linhas = montada ? linhasDaFicha(montada, permitida, compacto, largura) : [];
  const focaveis = linhas.filter(focavel);
  const lembrado = focaveis.findIndex(({ chave }) => chave === visao.foco);
  const atual = lembrado >= 0 ? lembrado : Math.max(0, Math.min(visao.posicao ?? 0, focaveis.length - 1));
  const focada = focaveis[atual];
  const focar = (indice) => {
    limparMensagem();
    lembrar({ foco: focaveis[indice].chave, posicao: indice });
  };

  useInput((entrada, tecla) => {
    if (emVoo.current) return undefined;
    if (tecla.escape) return voltar();
    if (entrada === "r") {
      limparMensagem();
      return recarregar();
    }
    if (!focada) return undefined;
    if (tecla.tab) return focar(saltar(focaveis, atual, tecla.shift ? -1 : 1));
    const passo = passoDeFoco(tecla);
    if (passo) return focar(mover(atual, passo, focaveis.length));
    const acao = tecla.return ? focada.acao : focada.teclas?.[entrada];
    if (!acao) return undefined;
    lembrar({ foco: focada.chave, posicao: atual });
    return acionar(acao);
  }, { isActive: ativo });

  const janela = Math.max(3, altura - (moldura ? 9 : 6) - (aviso ? 1 : 0));
  const inicio = inicioDaJanela(Math.max(0, linhas.indexOf(focada)), linhas.length, janela);

  function desenhar(linha) {
    const focado = linha === focada;
    const estilo = { bold: focado, color: focado ? tema.foco : undefined, dimColor: !focado && Boolean(linha.motivo) };
    const anuncio = (texto) => (focado ? `selecionado: ${texto}` : undefined);
    const marcador = focado ? ">" : " ";
    if (linha.tipo === "texto") {
      return h(Text, { key: linha.chave, bold: linha.forte, wrap: "wrap" }, limpar(linha.texto));
    }
    if (linha.tipo === "erro") return h(Mensagem, { key: linha.chave, tipo: "erro", texto: linha.texto });
    if (linha.tipo === "dado") {
      return h(Box, { key: linha.chave },
        h(Box, { width: 2, flexShrink: 0 }, h(Text, { ...estilo, "aria-label": anuncio("") }, marcador)),
        h(Box, { width: linha.coluna, flexShrink: 0 }, h(Text, estilo, limpar(linha.rotulo))),
        h(Text, { bold: focado }, limpar(linha.valor)));
    }
    if (linha.tipo === "titulo") {
      return h(Box, { key: linha.chave, columnGap: 2 },
        h(Text, { bold: true, color: focado ? tema.foco : undefined, wrap: "truncate-end",
          "aria-label": anuncio(linha.rotulo) }, `${marcador} ${linha.rotulo}`),
        linha.nota && !compacto ? h(Text, { wrap: "truncate-end" }, linha.nota) : null);
    }
    if (linha.tipo === "cabecalho") {
      const medidas = medidasDe(linha.tabela, largura - 4);
      return h(Box, { key: linha.chave, paddingLeft: 4 }, medidas.colunas.map((coluna, i) => h(Box,
        { key: i, width: coluna, flexShrink: 0, paddingRight: 1 },
        h(Text, { underline: true, wrap: "truncate-end" }, linha.tabela.cabecalho[i]))));
    }
    if (linha.tipo === "item") {
      const medidas = medidasDe(linha.tabela, largura - 4);
      return h(Box, { key: linha.chave },
        h(Box, { width: 4, flexShrink: 0 },
          h(Text, { ...estilo, "aria-label": anuncio("") }, `${marcador} `)),
        medidas.colunas.map((coluna, i) => h(Box, { key: i, width: coluna, flexShrink: 0, paddingRight: 1 },
          h(Text, { ...estilo, wrap: "truncate-end" }, limpar(linha.colunas[i] ?? "")))),
        linha.marca ? h(Box, { width: medidas.marca, flexShrink: 0 }, h(Text, estilo, linha.marca)) : null);
    }
    return h(Text, { key: linha.chave, ...estilo, "aria-label": anuncio(linha.rotulo) },
      `${marcador} ${linha.recuo ? "  " : ""}${limpar(linha.rotulo)}`);
  }

  const falhou = desfecho && !lida(primeira.resposta) && desfecho.tipo !== "ausente";
  const atalhos = Object.entries(focada?.teclas ?? {}).map(([tecla, { legenda }]) => `${tecla}: ${legenda} · `).join("");
  const verbo = focada?.acao ? `Enter: ${focada.acao.verbo ?? VERBOS[focada.tipo]} · ` : "";
  return h(Tela, {
    teclas: falhou ? "r: tentar de novo · Esc: voltar"
      : `Setas: mover · Tab: seção · ${verbo}${atalhos}r: recarregar · Esc: voltar`,
    mensagens: [aviso, enviando && { tipo: "info", texto: "Enviando…" }, mensagem],
  },
  h(Quadro, { titulo: montada?.titulo },
    !desfecho || (lida(primeira.resposta) && !pronta) ? h(Text, null, "Carregando…") : null,
    falhou ? h(Mensagem, { tipo: "erro", texto: `Não foi possível consultar. ${desfecho.mensagem}` }) : null,
    desfecho?.tipo === "ausente" ? h(Mensagem, mensagemDoDesfecho(desfecho)) : null,
    inicio > 0 ? h(Text, null, `  … ${inicio} acima`) : null,
    linhas.slice(inicio, inicio + janela).map(desenhar),
    inicio + janela < linhas.length ? h(Text, null, `  … ${linhas.length - inicio - janela} abaixo`) : null));
}
