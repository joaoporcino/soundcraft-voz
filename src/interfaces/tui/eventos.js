import { createElement as h } from "react";
import { DetalheAcoes, indisponivel, ListaCadastro, TelaMenu } from "./componentes.js";
import { Ficha } from "./ficha.js";
import { depoisDeCadastrar, FormularioOperacao } from "./formulario.js";
import { abrirFicha, secoesDaResposta } from "./relacoes.js";
import { horario, periodoDe, SITUACOES, TELAS_CALENDARIO } from "./calendario.js";
import { limpar } from "./desfechos.js";

/** Partes de EVT-01 a EVT-05 ainda sem operação no catálogo comum. */
const SEM_EVENTO = [
  indisponivel("evento-equipe", "Associar equipe"),
  indisponivel("evento-estado", "Estado do evento"),
];
/** A passagem de som faz parte de todo evento: não é renomeada, restringida nem excluída. */
const PASSAGEM = "passagem-de-som";

const AREAS = [
  { chave: "equipes-lista", rotulo: "Equipes" },
  { chave: "eventos", rotulo: "Eventos" },
  { chave: "evento-atual", rotulo: "Evento atual" },
  { chave: "evento-limite", rotulo: "Limite sem pedido" },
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

/** As vistas de usos partem da mesma consulta do evento. */
const consultar = (props, titulo, montar) => h(DetalheAcoes, {
  ...props, titulo, consulta: "evento_consultar", parametros: { id: props.params.id },
  montar: ({ evento }) => montar(evento),
});

const avisoDaSelecao = ({ estado }) => (estado === "inalterado"
  ? "Nada mudou: este já é o evento atual, pela ocorrência em andamento." : "Evento selecionado.");

const ACESSOS = { liberado: "liberada", restrito: "restrita" };

/** Usos sem pessoa; os de cada participante aparecem na linha dele. */
const secaoDeUsoColetivo = (evento) => (usos) => {
  const coletivos = usos.filter(({ pessoa }) => pessoa === undefined);
  return {
    chave: "usos", rotulo: "EQUIPAMENTOS DE USO COLETIVO", total: coletivos.length,
    vazio: "Nenhum equipamento de uso coletivo.", convite: "Enter para atribuir.", nota: "Enter: atribuir",
    acao: { tela: "evento-uso-inclusao", requer: "evento_adicionar_equipamento", params: { id: evento },
      verbo: "atribuir" },
    itens: coletivos.map(({ uso, equipamento, nome, canal }) => ({
      chave: uso, colunas: [limpar(nome ?? equipamento), canal === undefined ? "" : `canal ${canal}`],
      acao: abrirFicha("equipamento", { id: equipamento, nome }),
    })),
  };
};

const secaoDeEtapas = (evento, revisao) => (etapas) => ({
  chave: "etapas", rotulo: "ETAPAS", total: etapas.length, vazio: "Nenhuma etapa.",
  nota: "Enter: cadastrar etapa",
  acao: revisao ? { tela: "etapa-cadastro", requer: "evento_etapa_criar", verbo: "cadastrar",
    params: { evento, encarnacao: revisao.encarnacao, revisao: revisao.contador } }
    : { tela: "etapas", requer: "evento_etapa_listar", params: { evento }, verbo: "ver a lista" },
  itens: etapas.map(({ id, nome, acesso, atual, padrao }) => ({
    chave: id, colunas: [limpar(nome), ACESSOS[acesso] ?? acesso,
      padrao ?? id === PASSAGEM ? "padrão do evento" : "", atual ? "atual" : ""],
    acao: { tela: "etapa", requer: "evento_etapa_consultar", params: { evento, id } },
  })),
});

function secaoDeOcorrencias(evento, resposta, falha) {
  const ocorrencias = resposta?.ocorrencias ?? [];
  return {
    chave: "ocorrencias", rotulo: "OCORRÊNCIAS", total: falha ? undefined : ocorrencias.length, erro: falha,
    vazio: "Nenhuma ocorrência.", convite: "Enter para marcar uma data.", nota: "Enter: cadastrar",
    acao: falha ? undefined : { tela: "ocorrencia-cadastro", requer: "evento_ocorrencia_criar", params: { evento },
      verbo: "cadastrar" },
    itens: ocorrencias.map(({ id, inicio, fim, situacao }) => ({
      chave: id, colunas: [horario(inicio), horario(fim), SITUACOES[situacao] ?? situacao],
      acao: { tela: "ocorrencia", params: { evento, id } },
    })),
  };
}

function Detalhe(props) {
  const { id } = props.params;
  return h(Ficha, {
    ...props,
    consultas: [["evento_vinculos_consultar", { id }], ["evento_ocorrencia_listar", periodoDe(id)]],
    montar: (resposta, ocorrencias, falha) => {
      const nome = resposta.nome ?? undefined;
      return {
        titulo: `EVENTO: ${limpar(nome ?? id)}${resposta.atual ? " · atual" : ""}`,
        dados: [
          { rotulo: "Nome", valor: nome ?? "não informado", acao: { tela: "evento-alteracao",
            requer: "evento_atualizar", params: { id, nome } } },
          { rotulo: "Identificador", valor: id },
        ],
        secoes: [
          ...secoesDaResposta("evento", resposta, { id, nome: nome ?? id },
            { usos: secaoDeUsoColetivo(id), etapas: secaoDeEtapas(id, resposta.revisao) }),
          secaoDeOcorrencias(id, ocorrencias, falha),
        ],
        acoes: [
          { chave: "selecionar", rotulo: "Selecionar como evento atual", operacao: "evento_selecionar",
            parametros: { id }, aviso: avisoDaSelecao, permanece: true },
          { chave: "participante", rotulo: "Adicionar pessoa com papel e retorno digital",
            tela: "evento-participante-inclusao", requer: "evento_adicionar_participante", params: { id } },
          { chave: "usos", rotulo: "Atribuições de equipamento, por pessoa e coletivas", tela: "evento-usos",
            params: { id } },
          { chave: "excluir", rotulo: "Excluir evento", operacao: "evento_excluir", parametros: { id },
            aviso: "Evento excluído." },
          ...SEM_EVENTO,
        ],
      };
    },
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
    item: ({ id, nome, acesso }, _indice, { etapaAtual }) => ({
      chave: `t:${id}`, colunas: [nome, id, acesso, id === etapaAtual ? "atual" : ""],
      tela: "etapa", params: { evento, id },
    }),
  });
}

const trocar = (evento, id) => ({ chave: "trocar", rotulo: "Tornar etapa atual", operacao: "evento_etapa_trocar",
  parametros: { evento, id }, aviso: "Etapa atual definida." });

/** O que uma pessoa alcança pela voz, em dados; a consulta decide, a tela só escreve. */
function descreverAlcance(alcance) {
  const partes = [].concat(alcance ?? []).map(({ saida, permissoes = [], canais }) => [
    saida, permissoes.join(", "), canais === undefined ? "" : `${canais} canais`,
  ].filter(Boolean).join(": "));
  return partes.filter(Boolean).join("; ") || "sem alcance";
}

const nomesDe = (lista) => [].concat(lista ?? []).map((valor) => valor.nome ?? valor.id ?? valor).join(", ");

/** Seções da etapa: só existem quando a consulta as traz. */
function secoesDaEtapa({ pessoas, configuracoes }) {
  return [
    ...(pessoas ? [{ chave: "pessoas", rotulo: "QUEM PODE O QUÊ NESTA ETAPA", total: pessoas.length,
      vazio: "Nenhuma pessoa no evento.",
      itens: pessoas.map((item) => ({
        chave: item.pessoa,
        colunas: [limpar(item.nome ?? item.pessoa), nomesDe(item.papeis) || "sem papel",
          `vale ${nomesDe(item.perfis) || "nenhum perfil"}`, descreverAlcance(item.alcance)],
        acao: abrirFicha("pessoa", item),
      })) }] : []),
    ...(configuracoes ? [{ chave: "configuracoes", rotulo: "CONFIGURAÇÃO DA MESA", total: configuracoes.length,
      vazio: "Nenhuma cue ou snapshot vinculado.",
      itens: configuracoes.map(({ posicao, mesa, tipo, show, nome }) => ({
        chave: String(posicao), colunas: [String(posicao), tipo, limpar(`${show} / ${nome}`), limpar(mesa)],
      })) }] : []),
  ];
}

function Etapa(props) {
  const { evento, id } = props.params;
  return h(Ficha, {
    ...props,
    consultas: [["evento_etapa_consultar", { evento, id }]],
    montar: (resposta) => {
      const { etapa, atual, efeito } = resposta;
      const revisao = revisaoDe(resposta);
      const novo = etapa.acesso === "liberado" ? "restrito" : "liberado";
      const padrao = id === PASSAGEM;
      const renomear = padrao ? undefined : { tela: "etapa-alteracao", requer: "evento_etapa_renomear",
        params: { evento, id, nome: etapa.nome, ...revisao } };
      return {
        titulo: `ETAPA: ${limpar(etapa.nome)}`,
        dados: [
          { rotulo: "Nome", valor: etapa.nome, acao: renomear },
          { rotulo: "Identificador", valor: etapa.id },
          { rotulo: "Evento", valor: evento },
          { rotulo: "Acesso", valor: etapa.acesso },
          { rotulo: "Etapa atual", valor: atual ? "sim" : "não" },
          ...(padrao ? [{ texto: "Padrão do evento: a passagem de som nasce com ele e é sempre liberada." }] : []),
          ...(efeito ? [{ texto: efeito }] : []),
        ],
        secoes: secoesDaEtapa(resposta),
        acoes: [
          ...(atual ? [] : [trocar(evento, id)]),
          ...(padrao ? [] : [
            { chave: "acesso", rotulo: novo === "restrito" ? "Restringir comandos" : "Liberar comandos",
              operacao: "evento_etapa_definir_acesso", parametros: { evento, id, acesso: novo, ...revisao },
              aviso: "Acesso da etapa definido." },
            { chave: "excluir", rotulo: "Excluir etapa", operacao: "evento_etapa_excluir",
              parametros: { evento, id, ...revisao }, aviso: "Etapa excluída." },
          ]),
        ],
      };
    },
  });
}

const formulario = (props, titulo, id, aviso, extras) => h(FormularioOperacao, {
  titulo, id, ativo: props.ativo, ...extras,
  concluir: () => props.voltar({ aviso }), cancelar: () => props.voltar(),
});

function Cadastro(props) {
  const { ativo, voltar } = props;
  return h(FormularioOperacao, {
    titulo: "CADASTRAR EVENTO", id: "evento_criar", ativo, somente: ["nome"],
    concluir: (resposta, enviados) => {
      const id = resposta.evento?.id ?? enviados.id;
      depoisDeCadastrar(props, "Evento cadastrado.", id,
        { tela: "evento", params: { id, nome: resposta.evento?.nome ?? enviados.nome } });
    },
    cancelar: () => voltar(),
  });
}

function Alteracao(props) {
  const { id, nome } = props.params;
  return formulario(props, "ALTERAR EVENTO", "evento_atualizar", "Evento alterado.",
    { fixos: { id }, iniciais: { nome: limpar(nome ?? "") } });
}

const InclusaoParticipante = (props) => formulario(props, "ADICIONAR PARTICIPANTE", "evento_adicionar_participante",
  "Participante adicionado.", { fixos: { id: props.params.id }, rotulos: { id: "Evento" } });

/** A pessoa de um uso é escolhida entre as que participam do evento. */
const participantesDo = (id) => ({ consulta: "evento_vinculos_consultar", parametros: { id }, colecao: "participantes",
  mapear: ({ pessoa, nome }) => ({ id: pessoa, nome }) });

const InclusaoUso = (props) => formulario(props, "ATRIBUIR EQUIPAMENTO", "evento_adicionar_equipamento",
  "Equipamento atribuído.", { fixos: { id: props.params.id }, rotulos: { id: "Evento" },
    referencias: { pessoa: participantesDo(props.params.id) } });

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

const EtapaAtual = (props) => h(DetalheAcoes, {
  ...props, titulo: "ETAPA ATUAL", consulta: "evento_etapa_atual",
  montar: ({ evento, etapa, efeito }) => ({
    dados: [["Evento", evento], ["Etapa", etapa.nome], ["Acesso", etapa.acesso], efeito],
    itens: [{ chave: "trocar", rotulo: "Trocar etapa", tela: "etapas", params: { evento } }],
  }),
});

/** TUI-04: eventos, participantes, equipamentos atribuídos, etapas e as telas do calendário. */
export const TELAS_EVENTOS = Object.freeze({
  equipes: Areas, eventos: Lista, evento: Detalhe, 
  "evento-cadastro": Cadastro, "evento-alteracao": Alteracao,
  "evento-participante-inclusao": InclusaoParticipante, "evento-usos": Usos, "evento-uso": Uso,
  "evento-uso-inclusao": InclusaoUso, etapas: Etapas, etapa: Etapa, "etapa-cadastro": CadastroEtapa,
  "etapa-alteracao": AlteracaoEtapa, "etapa-atual": EtapaAtual, ...TELAS_CALENDARIO,
});
