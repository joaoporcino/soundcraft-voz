import { createElement as h, useState } from "react";
import { Text, useInput } from "ink";
import {
  Dados, DetalheAcoes, ListaCadastro, Menu, mensagemDoDesfecho, mover, passoDeFoco, Quadro, Tela, useLayout,
} from "./componentes.js";
import { FormularioOperacao } from "./formulario.js";
import { useConsulta, useMutacao } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";
import { horaLocal } from "./pedidos-voz.js";

const DEFINIR = "registro_voz_definir";
const LIMPAR = "registro_voz_limpar";
const DIA_MS = 24 * 60 * 60 * 1000;

const ESCOLHAS = [
  ["resultado", "Resultado dos pedidos", "Desfecho, ações, tempos, tokens e motivo da falha; sem o que foi dito."],
  ["frase", "Frase", "O que foi transcrito, só de quem concordou."],
  ["contexto", "Contexto do Jev", "Alvos, plano, envio e respostas, só de quem concordou."],
  ["acompanhar", "Acompanhar etapas no painel", "Mostra cada etapa do pedido; não guarda nada."],
];
const TIPOS = [["resultado", "resultado dos pedidos"], ["frase", "frase"], ["contexto", "contexto do Jev"],
  ["audio", "áudio"], ["tudo", "tudo"]];
const DIAS = [7, 15, 1, 0];
const MODOS = { texto: "frase e contexto", pedidos: "áudio dos pedidos", sessao: "áudio da sessão" };
const MODO_DA_GRAVACAO = { texto: "texto", pedidos: "pedido", sessao: "sessão" };
const SITUACOES = { em_curso: "em curso", completa: "completa", incompleta: "incompleta" };
const MARCACOES = { certo: "certo", ouviu_errado: "ouviu errado", entendeu_errado: "entendeu errado",
  recusou_certo: "recusou certo", nao_era_pedido: "não era pedido", nao_ouviu: "não ouviu" };

export function tamanho(bytes) {
  if (bytes === null || bytes === undefined) return "desconhecido";
  const [unidade, divisor] = bytes >= 1e9 ? ["GB", 1e9] : bytes >= 1e6 ? ["MB", 1e6] : ["KB", 1e3];
  return `${(bytes / divisor).toFixed(1).replace(".", ",")} ${unidade}`;
}

const DadosVoz = (props) => h(DetalheAcoes, {
  ...props, titulo: "DADOS DA VOZ", consulta: "registro_voz_consultar",
  montar: ({ escolhas, espaco }) => ({
    dados: [
      ["Resultado guardado", tamanho(espaco.resultado)], ["Frase e contexto", tamanho(espaco.conteudo)],
      ["Áudio", tamanho(espaco.audio)], ["Livre no disco", tamanho(espaco.livre)],
      "As mudanças valem para a próxima escuta. O áudio é escolhido no painel, a cada início.",
    ],
    itens: [
      ...ESCOLHAS.map(([nome, rotulo, descricao]) => ({
        chave: nome, descricao, operacao: DEFINIR, permanece: true, rotulo: `${rotulo}: ${escolhas[nome] ? "ligado" : "desligado"}`,
        parametros: { revisao: escolhas.revisao, [nome]: !escolhas[nome] },
        aviso: `${rotulo}: ${escolhas[nome] ? "desligado" : "ligado"}.`,
      })),
      { chave: "consentimentos", rotulo: "Consentimentos", tela: "dados-voz-consentimentos", descricao: "Quem concordou em ser gravado." },
      { chave: "gravacoes", rotulo: "Gravações", tela: "dados-voz-gravacoes", descricao: "Ver e revisar o que foi gravado." },
      { chave: "limpar", rotulo: "Limpar dados antigos", tela: "dados-voz-limpar", descricao: "Mostra o que sairia antes de apagar." },
    ],
  }),
});

const modosDe = (consentimento) => {
  if (!consentimento) return "não consentiu";
  return consentimento.revogadoEm ? "revogado" : consentimento.modos.map((modo) => MODOS[modo]).join(", ");
};

function Consentimentos(props) {
  const { resposta } = useConsulta("gravacao_voz_consentimentos", {});
  return h(ListaCadastro, {
    ...props, titulo: "CONSENTIMENTOS", consulta: "pessoa_listar", colecao: "pessoas", vazio: "Nenhuma pessoa cadastrada.",
    item: (pessoa) => {
      const consentimento = resposta?.consentimentos?.find((item) => item.pessoa === pessoa.id);
      return { chave: pessoa.id, tela: "dados-voz-consentimento", params: { pessoa },
        colunas: [pessoa.nome, resposta ? modosDe(consentimento) : "consultando…"] };
    },
  });
}

const OPCOES_CONSENTIMENTO = [["texto"], ["texto", "pedidos"], ["texto", "pedidos", "sessao"]];

const Consentimento = (props) => h(DetalheAcoes, {
  ...props, titulo: "CONSENTIMENTO", consulta: "gravacao_voz_consentimentos",
  montar: ({ consentimentos }) => {
    const { pessoa } = props.params;
    const atual = consentimentos.find((item) => item.pessoa === pessoa.id);
    const vigente = atual && !atual.revogadoEm;
    return {
      dados: [["Pessoa", pessoa.nome], ["Situação", modosDe(atual)],
        ...(atual ? [["Registrado em", horaLocal(atual.registradoEm)]] : []),
        "Registrar declara que a pessoa é maior de idade e concordou.",
        "Os arquivos não têm criptografia própria: quem entra nesta conta do Windows consegue ouvi-los.",
        ...(vigente ? ["Revogar apaga as gravações desta pessoa."] : [])],
      itens: [
        ...OPCOES_CONSENTIMENTO.map((modos) => ({
          chave: modos.at(-1), rotulo: `Concordou com ${modos.map((modo) => MODOS[modo]).join(", ")}`,
          operacao: "gravacao_voz_consentir", parametros: { pessoa: pessoa.id, modos, "maior-de-idade": true },
          aviso: "Consentimento registrado.",
        })),
        ...(vigente ? [{ chave: "revogar", rotulo: "Revogar e apagar as gravações", operacao: "gravacao_voz_revogar",
          parametros: { pessoa: pessoa.id }, aviso: ({ apagadas }) => `Consentimento revogado. Gravações apagadas: ${apagadas}.` }] : []),
      ],
    };
  },
});

function Gravacoes(props) {
  const pessoas = useConsulta("pessoa_listar", { inativas: true }).resposta?.pessoas;
  return h(ListaCadastro, {
    ...props, titulo: "GRAVAÇÕES", consulta: "gravacao_voz_listar", colecao: "gravacoes", vazio: "Nenhuma gravação guardada.",
    item: ({ gravacao_id: id, iniciado_em, pessoa, modo, situacao, pedidos, revisados }) => ({
      chave: id, tela: "dados-voz-gravacao", params: { gravacao: id },
      colunas: [horaLocal(iniciado_em), pessoas?.find((item) => item.id === pessoa)?.nome ?? pessoa, MODO_DA_GRAVACAO[modo],
        SITUACOES[situacao], revisados ? `${revisados} de ${Math.max(pedidos, revisados)} revisados` : "sem revisão"],
    }),
  });
}

const emPalavras = (codigo) => String(codigo).replaceAll("_", " ");

function linhasDoPedido({ desfecho, transcricao, marcacao }, indice) {
  return [
    `${indice + 1}. ${emPalavras(desfecho.estado)}${desfecho.motivo ? ` (${emPalavras(desfecho.motivo)})` : ""}`
      + ` · ${marcacao ? MARCACOES[marcacao.marcacao] : "sem revisão"}`,
    ...(transcricao ? [`   “${transcricao}”`] : []), ...(marcacao?.complemento ? [`   Certo seria: ${marcacao.complemento}`] : []),
  ];
}

const Gravacao = (props) => h(DetalheAcoes, {
  ...props, titulo: "GRAVAÇÃO", consulta: "gravacao_voz_mostrar", parametros: { gravacao: props.params.gravacao },
  montar: ({ gravacao: { gravacao_id: gravacao, iniciado_em, modo, situacao, conteudo, pasta, pedidos } }) => ({
    dados: [["Quando", horaLocal(iniciado_em)], ["Contém", conteudo.join(", ") || "nada"],
      ["Situação", SITUACOES[situacao]], ["Pasta", pasta], ...pedidos.flatMap(linhasDoPedido)],
    itens: situacao === "em_curso" ? [] : [
      ...pedidos.map(({ pedido_id: pedido }, indice) => ({ chave: pedido, rotulo: `Revisar pedido ${indice + 1}`,
        tela: "dados-voz-revisao", params: { gravacao, pedido } })),
      ...(modo === "sessao" ? [{ chave: "nao_ouviu", rotulo: "Marcar pedido que não foi ouvido", tela: "dados-voz-revisao",
        params: { gravacao, naoOuviu: true } }] : []),
    ],
  }),
});

const RECUSAS_REVISAO = {
  complemento_obrigatorio: { complemento: "Diga o que foi dito." }, posicao_invalida: { "posicao-ms": "Fora da gravação." },
};

function Revisao({ ativo, voltar, params: { gravacao, pedido, naoOuviu } }) {
  const fixos = { gravacao, ...(pedido && { pedido }), ...(naoOuviu && { marcacao: "nao_ouviu" }) };
  return h(FormularioOperacao, {
    titulo: "REVISAR", id: "gravacao_voz_revisar", ativo, fixos, fixosOcultos: Object.keys(fixos),
    somente: ["complemento", ...(naoOuviu ? ["posicao-ms"] : [])], recusas: RECUSAS_REVISAO,
    opcoes: { marcacao: Object.keys(MARCACOES).filter((nome) => nome !== "nao_ouviu") },
    rotulos: { marcacao: "O que aconteceu", complemento: "O que foi dito ou devia fazer", "posicao-ms": "Início no áudio (ms)" },
    orientacao: "A marcação não muda o histórico e pode ser refeita.",
    concluir: () => voltar({ aviso: "Revisão salva." }), cancelar: () => voltar(),
  });
}

const proximo = (lista, atual, passo) => lista[mover(lista.indexOf(atual), passo, lista.length)];
const periodo = (dias) => (dias ? `feitos há mais de ${dias} ${dias === 1 ? "dia" : "dias"}` : "todos até agora");

/** A confirmação usa os mesmos filtros da prévia, com o limite de tempo já fixado. */
function Limpar({ ativo, voltar }) {
  const { linhas } = useLayout();
  const pessoas = useConsulta("pessoa_listar", { inativas: true }).resposta?.pessoas ?? [];
  const [filtro, setFiltro] = useState({ tipo: "resultado", dias: DIAS[0], pessoa: undefined });
  const [previa, setPrevia] = useState();
  const [mensagem, setMensagem] = useState();
  const [cursor, setCursor] = useState(0);
  const { enviando, emVoo, enviar } = useMutacao();
  const campos = [["tipo", TIPOS.map(([nome]) => nome)], ["dias", DIAS], ["pessoa", [undefined, ...pessoas.map(({ id }) => id)]]];
  const itens = previa ? [{ chave: "apagar", rotulo: "Apagar" }, { chave: "cancelar", rotulo: "Cancelar" }] : [
    { chave: "tipo", rotulo: `O que: ${TIPOS.find(([nome]) => nome === filtro.tipo)[1]}` },
    { chave: "dias", rotulo: `Período: ${periodo(filtro.dias)}` },
    { chave: "pessoa", rotulo: `Pessoa: ${filtro.pessoa ? limpar(pessoas.find(({ id }) => id === filtro.pessoa)?.nome ?? filtro.pessoa) : "todas"}` },
    { chave: "previa", rotulo: "Ver o que sairia" },
  ];

  const mudarPrevia = (nova) => { setPrevia(nova); setCursor(nova ? 1 : 0); };

  async function pedir(filtros, confirmar) {
    setMensagem(undefined);
    const resposta = await enviar(LIMPAR, { ...filtros, ...(confirmar && { confirmar }) });
    const { estado, registros, gravacoes } = resposta;
    if (estado === "limpo") return voltar({ aviso: `Apagado: ${registros} registros e ${gravacoes} gravações.` });
    if (estado === "previa" || estado === "previa_vencida") {
      if (estado === "previa_vencida") setMensagem({ tipo: "aviso", texto: "O que seria apagado mudou. Nada foi apagado; confira de novo." });
      if (registros + gravacoes) return mudarPrevia({ filtros, ...resposta });
      mudarPrevia(undefined);
      return setMensagem({ tipo: "aviso", texto: resposta.em_uso ? "Só há gravação em curso, que não é apagada." : "Nada a apagar com este filtro." });
    }
    mudarPrevia(undefined);
    setMensagem(mensagemDoDesfecho(classificar(resposta, { mutacao: true })));
  }

  function acionar(chave) {
    if (chave === "apagar") return pedir(previa.filtros, previa.codigo);
    if (chave === "cancelar") return mudarPrevia(undefined);
    if (chave !== "previa") return girar(1);
    pedir({ tipo: filtro.tipo, ate: new Date(Date.now() - filtro.dias * DIA_MS).toISOString(), ...(filtro.pessoa && { pessoa: filtro.pessoa }) });
  }

  function girar(passo) {
    const [nome, lista] = campos[cursor] ?? [];
    if (!previa && nome) setFiltro((atual) => ({ ...atual, [nome]: proximo(lista, atual[nome], passo) }));
  }

  useInput((_entrada, tecla) => {
    if (emVoo.current) return;
    if (tecla.escape) return previa ? mudarPrevia(undefined) : voltar();
    const passo = passoDeFoco(tecla);
    if (passo) return setCursor((atual) => mover(atual, passo, itens.length));
    if (tecla.leftArrow || tecla.rightArrow) return girar(tecla.leftArrow ? -1 : 1);
    if (tecla.return) acionar(itens[cursor].chave);
  }, { isActive: ativo });

  return h(Tela, { teclas: `Setas/Tab: mover · ${previa ? "" : "←/→: trocar · "}Enter: executar · Esc: voltar`,
    mensagens: [enviando && { tipo: "info", texto: "Enviando…" }, mensagem] },
  h(Quadro, { titulo: "LIMPAR DADOS DA VOZ" },
    previa ? h(Dados, { linhas: [["Registros", String(previa.registros)], ["Gravações", String(previa.gravacoes)],
      ["Espaço liberado", tamanho(previa.bytes)], ...(previa.em_uso ? ["A gravação em curso não será apagada."] : []),
      ...(previa.ilegiveis ? [`Gravações ilegíveis, que não serão tocadas: ${previa.ilegiveis}.`] : []), "Não há como desfazer."] })
      : h(Text, null, "Desfecho de cadastro e troca de evento não são apagados aqui; saem em 30 dias.")),
  h(Menu, { itens, cursor, linhas: Math.max(3, linhas - 10) }));
}

/** Escolhas, consentimentos, gravações e limpeza do que a voz guarda. */
export const TELAS_DADOS_VOZ = Object.freeze({
  "dados-voz": DadosVoz, "dados-voz-consentimentos": Consentimentos, "dados-voz-consentimento": Consentimento,
  "dados-voz-gravacoes": Gravacoes, "dados-voz-gravacao": Gravacao, "dados-voz-revisao": Revisao, "dados-voz-limpar": Limpar,
});
