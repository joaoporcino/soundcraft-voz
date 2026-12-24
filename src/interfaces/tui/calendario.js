import { createElement as h } from "react";
import { DetalheAcoes, ListaCadastro } from "./componentes.js";
import { FormularioOperacao } from "./formulario.js";
import { classificar, limpar } from "./desfechos.js";

const ORIGENS = { padrao: "padrão", ocorrencia: "ocorrência", manual: "seleção manual" };
export const SITUACOES = { futura: "futura", em_andamento: "em andamento", encerrada: "encerrada" };
/** Período que cobre todas as ocorrências: a tela não lê o relógio para escolher um. */
const TODO_O_PERIODO = { de: "1000-01-01", ate: "9999-12-31" };
const FORMATO = "AAAA-MM-DDTHH:MM";
const ROTULOS_PERIODO = { inicio: `Início (${FORMATO})`, fim: `Fim (${FORMATO})`, evento: "Evento" };

export const horario = (local) => local.replace("T", " ");

/** Instante UTC da aplicação no horário local do computador. */
function instante(utc) {
  const data = new Date(utc);
  const dois = (valor) => String(valor).padStart(2, "0");
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())} `
    + `${dois(data.getHours())}:${dois(data.getMinutes())}`;
}

/** Linha do início: evento atual e origem. Negação, falha e referência inválida não passam por padrão. */
export function situacaoEventoAtual(resposta) {
  if (!resposta) return { texto: "consultando…" };
  const { tipo, mensagem } = classificar(resposta);
  if (tipo === "dados") {
    const { origem, evento } = resposta;
    if (origem === "padrao") return { texto: "nenhum (padrão)" };
    // A origem vem antes do nome para não ser cortada em tela estreita.
    if (evento) return { funcao: "sucesso", texto: `${ORIGENS[origem] ?? "origem desconhecida"}: ${limpar(evento.nome ?? evento.id)}` };
  }
  if (resposta.estado === "negado") return { funcao: "aviso", texto: "AVISO: desconhecido (consulta negada)" };
  if (tipo === "ausente") return { funcao: "erro", texto: `ERRO: ${mensagem}` };
  return { funcao: "aviso", texto: "AVISO: desconhecido (a consulta falhou)" };
}

function detalheAtual({ origem, evento, ocorrencia, selecionadoEm, expiraEm }) {
  const rotuloOrigem = ["Origem", ORIGENS[origem] ?? "desconhecida"];
  if (!evento) return { dados: [rotuloOrigem, "Nenhum evento em vigor: vale o evento padrão."], itens: [] };
  const { id, nome, participantes, usosEquipamento } = evento;
  return {
    dados: [rotuloOrigem, ["Identificador", id], ["Nome", nome ?? "não informado"],
      ...(ocorrencia ? [["Ocorrência", ocorrencia.id], ["Início", horario(ocorrencia.inicio)], ["Fim", horario(ocorrencia.fim)]] : []),
      ...(selecionadoEm ? [["Selecionado em", instante(selecionadoEm)]] : []),
      ...(expiraEm ? [["Expira sem pedido", instante(expiraEm)]] : []),
      ["Participantes", String(participantes.length)], ["Equipamentos atribuídos", String(usosEquipamento.length)]],
    itens: [
      { chave: "abrir", rotulo: "Abrir evento", tela: "evento", params: { id } },
      { chave: "encerrar", rotulo: "Encerrar evento atual", operacao: "evento_encerrar", parametros: { evento: id },
        aviso: ({ estado }) => (estado === "inalterado" ? "Nada mudou: não havia evento a encerrar." : "Evento encerrado.") },
      { chave: "etapa", rotulo: "Etapa atual", tela: "etapa-atual" },
    ],
  };
}

const Atual = (props) => h(DetalheAcoes, { ...props, titulo: "EVENTO ATUAL", consulta: "evento_atual", montar: detalheAtual });

/** A lista e o detalhe partem da mesma consulta; não há operação que leia uma ocorrência só. */
export const periodoDe = (evento) => ({ ...TODO_O_PERIODO, evento });

function Ocorrencias(props) {
  const { evento } = props.params;
  return h(ListaCadastro, {
    ...props, titulo: "OCORRÊNCIAS DO EVENTO", consulta: "evento_ocorrencia_listar", parametros: periodoDe(evento),
    colecao: "ocorrencias", vazio: "Nenhuma ocorrência cadastrada neste evento.",
    criacao: { operacao: "evento_ocorrencia_criar", rotulo: "+ Cadastrar ocorrência", tela: "ocorrencia-cadastro",
      params: () => ({ evento }) },
    item: ({ id, inicio, fim, situacao }) => ({
      chave: `o:${id}`, tela: "ocorrencia", params: { evento, id },
      colunas: [horario(inicio), horario(fim), id, SITUACOES[situacao] ?? situacao],
    }),
  });
}

function Ocorrencia(props) {
  const { evento, id } = props.params;
  return h(DetalheAcoes, {
    ...props, titulo: "OCORRÊNCIA", consulta: "evento_ocorrencia_listar", parametros: periodoDe(evento),
    montar: ({ ocorrencias }) => {
      const ocorrencia = ocorrencias.find((item) => item.id === id);
      if (!ocorrencia) return { dados: ["Ocorrência não encontrada neste evento."], itens: [] };
      const { inicio, fim, situacao, revisao } = ocorrencia;
      return {
        dados: [["Evento", evento], ["Identificador", id], ["Início", horario(inicio)], ["Fim", horario(fim)],
          ["Situação", SITUACOES[situacao] ?? situacao]],
        itens: [
          { chave: "alterar", rotulo: "Alterar início e fim", operacao: "evento_ocorrencia_alterar",
            tela: "ocorrencia-alteracao", params: { id, revisao, inicio, fim } },
          { chave: "remover", rotulo: "Remover ocorrência", operacao: "evento_ocorrencia_remover",
            parametros: { id, revisao }, aviso: "Ocorrência removida." },
        ],
      };
    },
  });
}

const formulario = (props, titulo, id, aviso, extras) => h(FormularioOperacao, {
  titulo, id, ativo: props.ativo, rotulos: ROTULOS_PERIODO, ...extras,
  concluir: (resposta) => props.voltar({
    aviso: ["inalterada", "inalterado"].includes(resposta.estado) ? "Nada mudou." : aviso,
  }),
  cancelar: () => props.voltar(),
});

const CadastroOcorrencia = (props) => formulario(props, "CADASTRAR OCORRÊNCIA", "evento_ocorrencia_criar",
  "Ocorrência cadastrada.", { fixos: { evento: props.params.evento } });

function AlteracaoOcorrencia(props) {
  const { id, revisao, inicio, fim } = props.params;
  return formulario(props, "ALTERAR OCORRÊNCIA", "evento_ocorrencia_alterar", "Ocorrência alterada.",
    { fixos: { id, revisao }, iniciais: { inicio: limpar(inicio), fim: limpar(fim) } });
}

const Limite = (props) => h(DetalheAcoes, {
  ...props, titulo: "LIMITE SEM PEDIDO", consulta: "instalacao_limite_evento_consultar",
  montar: ({ limite: { horas, revisao, origem } }) => ({
    dados: [["Horas sem pedido", String(horas)], ["Origem", origem === "padrao" ? "padrão" : "configurado"],
      "Encerra o evento selecionado sem pedido; ocorrências não vencem."],
    itens: [{ chave: "alterar", rotulo: "Alterar limite", operacao: "instalacao_limite_evento_definir",
      tela: "evento-limite-alteracao", params: { horas, revisao } }],
  }),
});

function AlteracaoLimite(props) {
  const { horas, revisao } = props.params;
  return formulario(props, "ALTERAR LIMITE", "instalacao_limite_evento_definir", "Limite salvo.",
    { fixos: { revisao }, iniciais: { horas: String(horas) }, rotulos: { horas: "Horas sem pedido" } });
}

/** TUI-04, calendário: evento atual, ocorrências de um evento e limite de horas sem pedido. */
export const TELAS_CALENDARIO = Object.freeze({
  "evento-atual": Atual, ocorrencias: Ocorrencias, ocorrencia: Ocorrencia,
  "ocorrencia-cadastro": CadastroOcorrencia, "ocorrencia-alteracao": AlteracaoOcorrencia,
  "evento-limite": Limite, "evento-limite-alteracao": AlteracaoLimite,
});
