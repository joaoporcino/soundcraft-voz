import { createElement as h } from "react";
import {
  DetalheAcoes, FormularioOperacao, indisponivel, ListaCadastro, TelaMenu,
} from "./componentes.js";
import { limpar } from "./desfechos.js";

/** Partes de EVT-01 a EVT-05 ainda sem operação no catálogo comum. */
const SEM_EVENTO = [
  indisponivel("evento-equipe", "Associar equipe"),
  indisponivel("evento-estado", "Estado do evento"),
];
const SEM_PARTICIPANTE = [
  indisponivel("participante-papeis", "Alterar papéis do participante"),
  indisponivel("participante-substituir", "Substituir participante"),
];
const SEM_TROCA = indisponivel("etapa-trocar", "Trocar etapa");
const ETAPA_ATIVA = ["Etapa ativa", "desconhecida (não há operação que a informe)"];

const nomes = (lista) => lista.length ? lista.join(", ") : "nenhum";

const AREAS = [
  { chave: "equipes-lista", rotulo: "Equipes" },
  { chave: "eventos", rotulo: "Eventos" },
  { chave: "evento-atual", rotulo: "Evento atual" },
];

const Areas = (props) => h(TelaMenu, { ...props, titulo: "EQUIPES E EVENTOS", itens: AREAS });

function Lista(props) {
  return h(ListaCadastro, {
    ...props, titulo: "EVENTOS", consulta: "evento_listar", colecao: "eventos",
    vazio: "Nenhum evento cadastrado.",
    criacao: { operacao: "evento_criar", rotulo: "+ Cadastrar evento", tela: "evento-cadastro" },
    item: ({ id, nome }) => ({ chave: `v:${id}`, colunas: nome ? [nome, id] : [id], tela: "evento", params: { id } }),
  });
}

/** Detalhe do evento e as vistas de participantes e usos partem da mesma consulta. */
const consultar = (props, titulo, montar) => h(DetalheAcoes, {
  ...props, titulo, consulta: "evento_consultar", parametros: { id: props.params.id },
  montar: ({ evento }) => montar(evento),
});

function Detalhe(props) {
  const { id } = props.params;
  return consultar(props, "EVENTO", ({ nome, participantes, usosEquipamento }) => ({
    dados: [["Identificador", id], ["Nome", nome ?? "não informado"], ["Participantes", String(participantes.length)],
      ["Equipamentos atribuídos", String(usosEquipamento.length)], ETAPA_ATIVA],
    itens: [
      { chave: "participantes", rotulo: "Participantes e papéis", tela: "evento-participantes", params: { id } },
      { chave: "usos", rotulo: "Equipamentos atribuídos", tela: "evento-usos", params: { id } },
      { chave: "etapas", rotulo: "Etapas", tela: "etapas", params: { evento: id } },
      { chave: "selecionar", rotulo: "Selecionar como evento atual", operacao: "evento_selecionar",
        parametros: { id }, aviso: "Evento selecionado.", permanece: true },
      { chave: "alterar", rotulo: "Alterar nome", operacao: "evento_atualizar", tela: "evento-alteracao",
        params: { id, nome } },
      { chave: "excluir", rotulo: "Excluir evento", operacao: "evento_excluir", parametros: { id },
        aviso: "Evento excluído." },
      ...SEM_EVENTO,
    ],
  }));
}

function Atual(props) {
  return h(DetalheAcoes, {
    ...props, titulo: "EVENTO ATUAL", consulta: "evento_atual",
    // A origem `padrao` não traz evento; ocorrências e origem na tela ficam para a etapa da TUI.
    montar: ({ evento }) => (evento ? detalheAtual(evento) : { dados: ["Nenhum evento selecionado."], itens: [] }),
  });
}

function detalheAtual({ id, nome, participantes, usosEquipamento }) {
  return {
    dados: [["Identificador", id], ["Nome", nome ?? "não informado"], ["Participantes", String(participantes.length)],
      ["Equipamentos atribuídos", String(usosEquipamento.length)], ETAPA_ATIVA],
    itens: [{ chave: "abrir", rotulo: "Abrir evento", tela: "evento", params: { id } }],
  };
}

function Participantes(props) {
  const { id } = props.params;
  return consultar(props, "PARTICIPANTES DO EVENTO", ({ participantes }) => ({
    dados: [["Evento", id], ...(participantes.length ? [] : ["Nenhum participante neste evento."])],
    itens: [
      { chave: "+", rotulo: "+ Adicionar participante", operacao: "evento_adicionar_participante",
        tela: "evento-participante-inclusao", params: { id } },
      ...participantes.map(({ pessoa, papeis }) => ({
        chave: `p:${pessoa}`, colunas: [pessoa, `papéis: ${nomes(papeis)}`],
        tela: "evento-participante", params: { id, pessoa },
      })),
    ],
  }));
}

function Participante(props) {
  const { id, pessoa } = props.params;
  return consultar(props, "PARTICIPANTE DO EVENTO", ({ participantes }) => {
    const participante = participantes.find((item) => item.pessoa === pessoa);
    if (!participante) return { dados: ["Participante não encontrado neste evento."], itens: [] };
    const { papeis, retornoDigital } = participante;
    return {
      dados: [["Evento", id], ["Pessoa", pessoa], ["Papéis no evento", nomes(papeis)],
        ...(retornoDigital === undefined ? [] : [["Retorno digital", String(retornoDigital)]])],
      itens: [
        { chave: "remover", rotulo: "Remover do evento", operacao: "evento_remover_participante",
          parametros: { id, pessoa }, aviso: "Participante removido." },
        ...SEM_PARTICIPANTE,
      ],
    };
  });
}

function partesDoUso({ equipamento, participante, canal }, participantes) {
  const pessoa = participante === undefined
    ? "uso coletivo" : participantes.find((item) => item.id === participante)?.pessoa ?? participante;
  return [equipamento, pessoa, canal === undefined ? "" : `canal ${canal}`];
}

function Usos(props) {
  const { id } = props.params;
  return consultar(props, "EQUIPAMENTOS DO EVENTO", ({ participantes, usosEquipamento }) => ({
    dados: [["Evento", id], ...(usosEquipamento.length ? [] : ["Nenhum equipamento atribuído neste evento."])],
    itens: [
      { chave: "+", rotulo: "+ Atribuir equipamento", operacao: "evento_adicionar_equipamento",
        tela: "evento-uso-inclusao", params: { id } },
      ...usosEquipamento.map((uso) => ({
        chave: `u:${uso.id}`, colunas: partesDoUso(uso, participantes), tela: "evento-uso", params: { id, uso: uso.id },
      })),
    ],
  }));
}

function Uso(props) {
  const { id, uso: idUso } = props.params;
  return consultar(props, "EQUIPAMENTO ATRIBUÍDO", ({ participantes, usosEquipamento }) => {
    const uso = usosEquipamento.find((item) => item.id === idUso);
    if (!uso) return { dados: ["Uso de equipamento não encontrado neste evento."], itens: [] };
    const { equipamento, canal } = uso;
    return {
      dados: [["Evento", id], ["Uso", partesDoUso(uso, participantes).filter(Boolean).join(" - ")]],
      itens: [{ chave: "remover", rotulo: "Remover atribuição", operacao: "evento_remover_equipamento",
        parametros: { id, equipamento, ...(canal === undefined ? {} : { canal }) }, aviso: "Atribuição removida." }],
    };
  });
}

const revisaoDe = ({ revisao }) => ({ encarnacao: revisao.encarnacao, revisao: revisao.contador });

function Etapas(props) {
  const { evento } = props.params;
  // A criação leva a revisão desta consulta: se o evento mudar nesse intervalo, a aplicação responde conflito.
  return h(ListaCadastro, {
    ...props, titulo: "ETAPAS DO EVENTO", consulta: "evento_etapa_listar", parametros: { evento }, colecao: "etapas",
    vazio: "Nenhuma etapa cadastrada neste evento.",
    criacao: { operacao: "evento_etapa_criar", rotulo: "+ Cadastrar etapa", tela: "etapa-cadastro",
      params: (resposta) => ({ evento, ...revisaoDe(resposta) }) },
    item: ({ id, nome }) => ({ chave: `t:${id}`, colunas: [nome, id], tela: "etapa", params: { evento, id } }),
    rodape: [SEM_TROCA],
  });
}

function Etapa(props) {
  const { evento, id } = props.params;
  return h(DetalheAcoes, {
    ...props, titulo: "ETAPA", consulta: "evento_etapa_consultar", parametros: { evento, id },
    montar: (resposta) => {
      const { etapa } = resposta;
      const revisao = revisaoDe(resposta);
      return {
        dados: [["Evento", evento], ["Identificador", etapa.id], ["Nome", etapa.nome], ETAPA_ATIVA],
        itens: [
          { chave: "renomear", rotulo: "Renomear", operacao: "evento_etapa_renomear", tela: "etapa-alteracao",
            params: { evento, id, nome: etapa.nome, ...revisao } },
          { chave: "excluir", rotulo: "Excluir etapa", operacao: "evento_etapa_excluir",
            parametros: { evento, id, ...revisao }, aviso: "Etapa excluída." },
          SEM_TROCA,
        ],
      };
    },
  });
}

const formulario = (props, titulo, id, aviso, extras) => h(FormularioOperacao, {
  titulo, id, ativo: props.ativo, ...extras,
  concluir: () => props.voltar({ aviso }), cancelar: () => props.voltar(),
});

const Cadastro = (props) => formulario(props, "CADASTRAR EVENTO", "evento_criar", "Evento cadastrado.", {
  rotulos: { pessoa: "Participante inicial (opcional)", papel: "Papel no evento (opcional)" },
});

function Alteracao(props) {
  const { id, nome } = props.params;
  return formulario(props, "ALTERAR EVENTO", "evento_atualizar", "Evento alterado.",
    { fixos: { id }, iniciais: { nome: limpar(nome ?? "") } });
}

const InclusaoParticipante = (props) => formulario(props, "ADICIONAR PARTICIPANTE", "evento_adicionar_participante",
  "Participante adicionado.", { fixos: { id: props.params.id }, rotulos: { id: "Evento" } });

const InclusaoUso = (props) => formulario(props, "ATRIBUIR EQUIPAMENTO", "evento_adicionar_equipamento",
  "Equipamento atribuído.", { fixos: { id: props.params.id }, rotulos: { id: "Evento" } });

function CadastroEtapa(props) {
  const { evento, encarnacao, revisao } = props.params;
  return formulario(props, "CADASTRAR ETAPA", "evento_etapa_criar", "Etapa cadastrada.",
    { fixos: { evento, encarnacao, revisao } });
}

function AlteracaoEtapa(props) {
  const { evento, id, nome, encarnacao, revisao } = props.params;
  return formulario(props, "RENOMEAR ETAPA", "evento_etapa_renomear", "Etapa renomeada.",
    { fixos: { evento, id, encarnacao, revisao }, iniciais: { nome: limpar(nome) } });
}

/** TUI-04: eventos, participantes, equipamentos atribuídos, etapas e evento atual. */
export const TELAS_EVENTOS = Object.freeze({
  equipes: Areas, eventos: Lista, evento: Detalhe, "evento-atual": Atual,
  "evento-cadastro": Cadastro, "evento-alteracao": Alteracao, "evento-participantes": Participantes, "evento-participante": Participante,
  "evento-participante-inclusao": InclusaoParticipante, "evento-usos": Usos, "evento-uso": Uso,
  "evento-uso-inclusao": InclusaoUso, etapas: Etapas, etapa: Etapa, "etapa-cadastro": CadastroEtapa,
  "etapa-alteracao": AlteracaoEtapa,
});
