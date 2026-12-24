import { createElement as h } from "react";
import { DetalheAcoes, indisponivel, ListaCadastro, TelaMenu } from "./componentes.js";
import { Ficha } from "./ficha.js";
import { depoisDeCadastrar, FormularioOperacao } from "./formulario.js";
import {
  abrirFicha, comCanal, marcaDeInativo, nomeDe, nomesDe, papeisDoParticipante, secoesDaFicha, seletorDoLote,
} from "./relacoes.js";
import { horario, periodoDe, SITUACOES, TELAS_CALENDARIO } from "./calendario.js";
import { useConsulta } from "./contexto.js";
import { avisoDaTroca, limpar } from "./desfechos.js";

/** Partes de EVT-01 a EVT-05 ainda sem operação no catálogo comum. */
const SEM_EVENTO = [
  indisponivel("evento-equipe", "Associar equipe"),
  indisponivel("evento-estado", "Estado do evento"),
];
const SEM_PARTICIPANTE = [indisponivel("participante-substituir", "Substituir participante")];
/** Vale quando não há evento definido: não é renomeado, selecionado, agendado nem excluído. */
const EVENTO_PADRAO = "evento-padrao";
/** A passagem de som faz parte de todo evento: não é renomeada nem excluída. */
const PASSAGEM = "passagem-de-som";

const AREAS = [
  { chave: "equipes-lista", rotulo: "Equipes" },
  { chave: "eventos", rotulo: "Eventos" },
  { chave: "evento-atual", rotulo: "Evento atual" },
  { chave: "evento-limite", rotulo: "Limite sem pedido" },
];

const Areas = (props) => h(TelaMenu, { ...props, titulo: "EQUIPES E EVENTOS", itens: AREAS });

function Lista(props) {
  const atual = useConsulta("evento_atual", {});
  const padrao = atual.resposta?.origem === "padrao" && atual.resposta.evento;
  return h(ListaCadastro, {
    aoRecarregar: atual.recarregar,
    rodape: padrao ? [{ chave: padrao.id, rotulo: `${padrao.nome} · atual`, tela: "evento", params: { id: padrao.id } }] : [],
    ...props, titulo: "EVENTOS", consulta: "evento_listar", colecao: "eventos",
    vazio: "Nenhum evento cadastrado.",
    criacao: { operacao: "evento_criar", rotulo: "+ Cadastrar evento", tela: "evento-cadastro" },
    item: ({ id, nome }) => ({ chave: `v:${id}`, colunas: nome ? [nome, id] : [id], tela: "evento", params: { id } }),
  });
}

const avisoDaSelecao = ({ estado }) => (estado === "inalterado"
  ? "Nada mudou: este já é o evento atual, pela ocorrência em andamento." : "Evento selecionado.");

const participanteDe = (id, pessoa, nome) => ({ tela: "evento-participante", verbo: "abrir",
  params: { id, pessoa, nome } });

/* Instâncias embutidas do evento: cada uma é uma tabela, com o formulário do item no Enter. */
const tabelaDeParticipantes = (evento, nomeDoEvento, participantes) => ({
  chave: "participantes", rotulo: "PESSOAS", total: participantes.length, vazio: "Nenhuma pessoa.",
  cabecalho: ["Pessoa", "Papéis", "Equipamentos",
    ...(participantes.some(({ retornoDigital }) => retornoDigital !== undefined) ? ["Retorno digital"] : [])],
  itens: participantes.map(({ pessoa, ...item }) => ({
    chave: pessoa.id,
    colunas: [nomeDe(pessoa), nomesDe(item.papeis) || "sem papel",
      item.equipamentos.map((uso) => comCanal(nomeDe(uso), uso.canal)).join("; ") || "-",
      String(item.retornoDigital ?? "")],
    marca: marcaDeInativo(pessoa, "pessoa"),
    acao: participanteDe(evento, pessoa.id, nomeDe(pessoa)),
    teclas: { p: papeisDoParticipante(evento, pessoa.id, nomeDe(pessoa), item.papeis) },
  })),
  adicionar: { rotulo: "+ Adicionar participante", acao: seletorDoLote({ operacao: "evento_vincular_pessoas",
    fonte: "pessoa", id: evento, titulo: `PESSOAS: ${limpar(nomeDoEvento)}`,
    itens: participantes.map(({ pessoa }) => pessoa) }) },
});

const tabelaDeUsos = (evento, usos) => ({
  chave: "usos", rotulo: "EQUIPAMENTOS", total: usos.length, vazio: "Nenhum equipamento.",
  cabecalho: ["Equipamento", "Participante", "Canal"],
  itens: usos.map(({ uso, equipamento, pessoa, canal }) => ({
    chave: uso,
    colunas: [nomeDe(equipamento), pessoa === undefined ? "uso coletivo" : nomeDe(pessoa),
      canal === undefined ? "" : `canal ${canal}`],
    acao: { tela: "evento-uso", verbo: "abrir", params: { id: evento, uso } },
  })),
  adicionar: { rotulo: "+ Adicionar equipamento",
    acao: { tela: "evento-uso-inclusao", requer: "evento_adicionar_equipamento", params: { id: evento },
      verbo: "atribuir" } },
});

const tabelaDeEtapas = (evento, revisao, etapas) => ({
  chave: "etapas", rotulo: "ETAPAS", total: etapas.length, vazio: "Nenhuma etapa.",
  mostrarRestantes: true, cabecalho: ["Etapa", "Origem", "Atual", "Perfis", "Mesa"],
  itens: etapas.map(({ id, nome, atual, padrao, perfis = [], configuracoes = [] }) => ({
    chave: id, colunas: [limpar(nome),
      padrao ?? id === PASSAGEM ? "padrão do evento" : "", atual ? "atual" : "",
      perfis.map(({ papel, pessoa, perfil }) => `${nomeDe(papel ?? pessoa)} → ${nomeDe(perfil)}`).join("; ") || "-",
      configuracoes.map(({ posicao, tipo, nome }) => limpar(`${posicao}. ${tipo} ${nome}`)).join("; ") || "-"],
    acao: { tela: "etapa", requer: "evento_etapa_consultar", params: { evento, id }, verbo: "abrir" },
  })),
  adicionar: { rotulo: "+ Adicionar etapa", acao: revisao
    ? { tela: "etapa-cadastro", requer: "evento_etapa_criar", verbo: "cadastrar",
      params: { evento, encarnacao: revisao.encarnacao, revisao: revisao.contador } }
    : { tela: "etapas", requer: "evento_etapa_listar", params: { evento }, verbo: "ver a lista" } },
});

function tabelaDeOcorrencias(evento, resposta, falha) {
  // O título abre a lista própria das ocorrências, que tem busca.
  const secao = { chave: "ocorrencias", rotulo: "OCORRÊNCIAS", nota: "Enter: ver a lista",
    acao: { tela: "ocorrencias", requer: "evento_ocorrencia_listar", params: { evento }, verbo: "ver a lista" } };
  if (falha) return { ...secao, erro: falha };
  const { ocorrencias } = resposta;
  return {
    ...secao, total: ocorrencias.length, vazio: "Nenhuma ocorrência.", cabecalho: ["Início", "Fim", "Situação"],
    itens: ocorrencias.map(({ id, inicio, fim, situacao }) => ({
      chave: id, colunas: [horario(inicio), horario(fim), SITUACOES[situacao] ?? situacao],
      acao: { tela: "ocorrencia", params: { evento, id }, verbo: "abrir" },
    })),
    adicionar: { rotulo: "+ Adicionar ocorrência",
      acao: { tela: "ocorrencia-cadastro", requer: "evento_ocorrencia_criar", params: { evento }, verbo: "cadastrar" } },
  };
}

function Detalhe(props) {
  const { id } = props.params;
  const padrao = id === EVENTO_PADRAO;
  return h(Ficha, {
    ...props,
    consultas: [["evento_vinculos_consultar", { id }], ...(padrao ? [] : [["evento_ocorrencia_listar", periodoDe(id)]])],
    montar: (resposta, ocorrencias, falha) => {
      const { nome } = resposta;
      return {
        titulo: `EVENTO: ${limpar(nome ?? id)}${resposta.atual ? " · atual" : ""}`,
        dados: [
          { rotulo: "Nome", valor: nome ?? "não informado", acao: padrao ? undefined : { tela: "evento-alteracao",
            requer: "evento_atualizar", params: { id, nome } } },
          { rotulo: "Identificador", valor: id },
        ],
        secoes: [
          ...secoesDaFicha(resposta, { id, nome: nome ?? id }, { proprias: {
            participantes: tabelaDeParticipantes(id, nome ?? id, resposta.participantes),
            usos: tabelaDeUsos(id, resposta.usos),
            // Os papéis exercidos já são uma coluna da tabela de pessoas.
            papeis: null, perfisEtapa: null, papeisEtapa: null, perfisDasPessoas: null, configuracoesEtapa: null,
            etapas: tabelaDeEtapas(id, resposta.revisao, resposta.etapas),
            ocorrencias: padrao ? null : tabelaDeOcorrencias(id, ocorrencias, falha),
          } }),
        ],
        acoes: [
          ...(!padrao ? [{ chave: "selecionar", rotulo: "Selecionar como evento atual", operacao: "evento_selecionar",
            parametros: { id }, aviso: avisoDaSelecao, permanece: true }] : []),
          { chave: "participante", rotulo: "Adicionar pessoa com papel e retorno digital",
            tela: "evento-participante-inclusao", requer: "evento_adicionar_participante", params: { id } },
          ...(!padrao ? [{ chave: "excluir", rotulo: "Excluir evento", operacao: "evento_excluir", parametros: { id },
            aviso: "Evento excluído." }] : []),
          ...SEM_EVENTO,
        ],
      };
    },
  });
}

/** Formulário do participante: as referências abrem a ficha; os papéis saem do seletor. */
function Participante(props) {
  const { id, pessoa } = props.params;
  return h(Ficha, {
    ...props,
    consultas: [["evento_vinculos_consultar", { id }]],
    montar: ({ participantes }) => {
      const item = participantes.find((outro) => outro.pessoa.id === pessoa);
      if (!item) return { titulo: "PARTICIPANTE", dados: [{ texto: "Participante não encontrado neste evento." }] };
      const { papeis, retornoDigital, equipamentos } = item;
      const nome = nomeDe(item.pessoa);
      return {
        titulo: `PARTICIPANTE: ${nome}`,
        dados: [
          { rotulo: "Pessoa", valor: nome, acao: { ...abrirFicha("pessoa", item.pessoa), verbo: "abrir a ficha" } },
          { rotulo: "Papéis no evento", valor: nomesDe(papeis) || "nenhum",
            acao: papeisDoParticipante(id, pessoa, nome, papeis) },
          ...(retornoDigital === undefined ? [] : [{ rotulo: "Retorno digital", valor: String(retornoDigital) }]),
        ],
        secoes: [{ chave: "equipamentos", rotulo: "EQUIPAMENTOS NO EVENTO", total: equipamentos.length,
          vazio: "Nenhum equipamento.",
          itens: equipamentos.map((uso, i) => ({ chave: `${uso.id}:${i}`, colunas: [comCanal(nomeDe(uso), uso.canal)],
            acao: abrirFicha("equipamento", uso) })) }],
        acoes: [
          { chave: "remover", rotulo: "Remover do evento", operacao: "evento_remover_participante",
            parametros: { id, pessoa }, aviso: "Participante removido." },
          ...SEM_PARTICIPANTE,
        ],
      };
    },
  });
}

/** Formulário de um uso de equipamento no evento. */
function Uso(props) {
  const { id, uso: idUso } = props.params;
  return h(Ficha, {
    ...props,
    consultas: [["evento_vinculos_consultar", { id }]],
    montar: ({ usos }) => {
      const uso = usos.find((item) => item.uso === idUso);
      const titulo = "EQUIPAMENTO ATRIBUÍDO";
      if (!uso) return { titulo, dados: [{ texto: "Uso de equipamento não encontrado neste evento." }] };
      const { equipamento, pessoa, canal } = uso;
      return {
        titulo,
        dados: [
          { rotulo: "Equipamento", valor: nomeDe(equipamento),
            acao: { ...abrirFicha("equipamento", equipamento), verbo: "abrir a ficha" } },
          { rotulo: "Participante", valor: pessoa === undefined ? "uso coletivo" : nomeDe(pessoa),
            acao: pessoa === undefined ? undefined : { ...abrirFicha("pessoa", pessoa), verbo: "abrir a ficha" } },
          { rotulo: "Canal", valor: String(canal ?? "não informado") },
        ],
        acoes: [{ chave: "remover", rotulo: "Remover atribuição", operacao: "evento_remover_equipamento",
          parametros: { id, equipamento: equipamento.id, ...(canal === undefined ? {} : { canal }), uso: idUso },
          aviso: "Atribuição removida." }],
      };
    },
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
    item: ({ id, nome }, _indice, { etapaAtual }) => ({
      chave: `t:${id}`, colunas: [nome, id, id === etapaAtual ? "atual" : ""],
      tela: "etapa", params: { evento, id },
    }),
  });
}

const trocar = (evento, id) => ({ chave: "trocar", rotulo: "Tornar etapa atual", operacao: "evento_etapa_trocar",
  parametros: { evento, id }, aviso: avisoDaTroca });

/** O que uma pessoa alcança pela voz, em dados; a consulta decide, a tela só escreve. */
function descreverAlcance(alcance) {
  const partes = (alcance ?? []).map(({ onde, permissoes, alvos }) => {
    const destinos = alvos.map((alvo) => Object.values(alvo).join(" ")).join(", ");
    // O destino vem primeiro: a linha é cortada à direita em telas estreitas.
    return [destinos, permissoes.join(", "), onde.replaceAll("_", " ")].filter(Boolean).join(": ");
  });
  return partes.filter(Boolean).join("; ") || "sem alcance";
}

/** De onde vem o perfil que vale para a pessoa: dela, do papel trocado ou da participação. */
function origemDoPerfil({ pessoa, papeis }, perfis) {
  if (perfis.some((item) => item.pessoa?.id === pessoa.id)) return "da pessoa";
  const trocados = new Set(perfis.map((item) => item.papel?.id));
  return papeis.some(({ id }) => trocados.has(id)) ? "do papel" : "da participação";
}

/** Seções da etapa: só existem quando a consulta as traz. Pessoas, papéis, perfis e mesas chegam como links. */
function secoesDaEtapa({ perfis, pessoas, configuracoes }, fixos) {
  const definir = (papel, perfil) => ({ tela: "etapa-perfil", requer: "evento_etapa_definir_perfil",
    verbo: "trocar perfil", params: { fixos, papel, perfil } });
  const remover = (operacao, parametros, legenda, aviso) => ({
    operacao, parametros: { ...fixos, ...parametros }, legenda, aviso, permanece: true,
  });
  const proprio = (pessoa) => perfis?.find((item) => item.pessoa?.id === pessoa.id);
  const teclasDaPessoa = ({ pessoa }) => ({
    p: { tela: "etapa-perfil", requer: "evento_etapa_definir_perfil", legenda: "perfil próprio",
      verbo: "dar perfil próprio", params: { fixos, pessoa, perfil: proprio(pessoa)?.perfil } },
    ...(proprio(pessoa) ? { x: remover("evento_etapa_remover_perfil", { pessoa: pessoa.id },
      "voltar à participação", "Perfil próprio removido.") } : {}),
  });
  const dosPapeis = perfis?.filter((item) => item.papel);
  return [
    ...(perfis ? [{ chave: "perfis", rotulo: "PERFIL DE CADA PAPEL", total: dosPapeis.length,
      mostrarRestantes: true, cabecalho: ["Papel", "Vale como"], vazio: "Nenhum perfil indicado.",
      itens: dosPapeis.map(({ papel, perfil }) => ({
        chave: papel.id, colunas: [nomeDe(papel), nomeDe(perfil)], acao: definir(papel, perfil),
        teclas: { x: remover("evento_etapa_remover_perfil", { papel: papel.id }, "remover perfil", "Perfil removido.") },
      })),
      adicionar: { rotulo: "+ Definir perfil", acao: definir() } }] : []),
    ...(pessoas ? [{ chave: "pessoas", rotulo: "QUEM PODE O QUÊ NESTA ETAPA", total: pessoas.length,
      vazio: "Nenhuma pessoa no evento.", orientacao: "p: perfil próprio · x: voltar ao da participação.",
      itens: pessoas.map((item) => ({
        chave: item.pessoa.id,
        colunas: [nomesDe([item.pessoa]), nomesDe(item.papeis) || "sem papel",
          `vale ${nomesDe(item.perfis) || "nenhum perfil"} (${origemDoPerfil(item, perfis ?? [])})`,
          descreverAlcance(item.alcance)],
        acao: abrirFicha("pessoa", item.pessoa), teclas: teclasDaPessoa(item),
      })) }] : []),
    ...(configuracoes ? [{ chave: "configuracoes", rotulo: "CONFIGURAÇÃO DA MESA", total: configuracoes.length,
      orientacao: "Vincular não carrega nada. A troca de etapa carrega na ordem das posições.",
      mostrarRestantes: true, cabecalho: ["Posição", "Tipo", "Show", "Nome", "Mesa"], vazio: "Nenhuma cue ou snapshot vinculado.",
      itens: configuracoes.map(({ posicao, mesa, tipo, show, nome }) => ({
        chave: String(posicao), colunas: [String(posicao), tipo, limpar(show), limpar(nome), nomeDe(mesa)],
        teclas: { x: remover("evento_etapa_desvincular_configuracao", { posicao }, "desvincular",
          "Configuração desvinculada.") },
      })),
      adicionar: { rotulo: "+ Vincular cue ou snapshot", acao: { tela: "etapa-configuracao",
        requer: "evento_etapa_vincular_configuracao", params: { fixos } } } }] : []),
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
      const padrao = id === PASSAGEM;
      const renomear = padrao ? undefined : { tela: "etapa-alteracao", requer: "evento_etapa_renomear",
        params: { evento, id, nome: etapa.nome, ...revisao } };
      return {
        titulo: `ETAPA: ${limpar(etapa.nome)}`,
        dados: [
          { rotulo: "Nome", valor: etapa.nome, acao: renomear },
          { rotulo: "Identificador", valor: etapa.id },
          { rotulo: "Evento", valor: evento },
          { rotulo: "Etapa atual", valor: atual ? "sim" : "não" },
          ...(padrao ? [{ texto: "Padrão do evento: a passagem de som nasce com ele." }] : []),
          ...(efeito ? [{ texto: efeito }] : []),
        ],
        secoes: secoesDaEtapa(resposta, { evento, id, ...revisao }),
        acoes: [
          ...(atual ? [] : [trocar(evento, id)]),
          ...(padrao ? [] : [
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
  mapear: ({ pessoa }) => ({ id: pessoa.id, nome: pessoa.rotulo }) });

const InclusaoUso = (props) => formulario(props, "ATRIBUIR EQUIPAMENTO", "evento_adicionar_equipamento",
  "Equipamento atribuído.", { fixos: { id: props.params.id }, rotulos: { id: "Evento" },
    referencias: { pessoa: participantesDo(props.params.id) } });

const revisaoOculta = ["encarnacao", "revisao"];

function CadastroEtapa(props) {
  return formulario(props, "CADASTRAR ETAPA", "evento_etapa_criar", "Etapa cadastrada.",
    { fixos: props.params, fixosOcultos: revisaoOculta, somente: ["nome"] });
}

function AlteracaoEtapa(props) {
  const { nome, ...fixos } = props.params;
  return formulario(props, "RENOMEAR ETAPA", "evento_etapa_renomear", "Etapa renomeada.",
    { fixos, fixosOcultos: revisaoOculta, iniciais: { nome: limpar(nome) } });
}

/** Perfil de um papel ou, a partir da linha da pessoa, o perfil próprio dela. */
function PerfilDaEtapa(props) {
  const { fixos, papel, pessoa, perfil } = props.params;
  const alvo = pessoa ? { pessoa: pessoa.id } : papel ? { papel: papel.id } : {};
  const titulo = pessoa ? `PERFIL DE ${nomeDe(pessoa).toUpperCase()} NESTA ETAPA`
    : papel ? `TROCAR PERFIL: ${nomeDe(papel)}` : "DEFINIR PERFIL";
  return formulario(props, titulo, "evento_etapa_definir_perfil", "Perfil definido.", {
    fixos: { ...fixos, ...alvo }, somente: pessoa || papel ? ["perfil"] : ["papel", "perfil"],
    fixosOcultos: [...revisaoOculta, "papel", "pessoa"], rotulos: { perfil: "Vale como", papel: "Papel" },
    orientacao: perfil ? `Perfil atual: ${nomeDe(perfil)}` : undefined,
  });
}

const ConfiguracaoDaEtapa = (props) => formulario(props, "VINCULAR CUE OU SNAPSHOT",
  "evento_etapa_vincular_configuracao", "Configuração vinculada.", {
    fixos: props.params.fixos, fixosOcultos: revisaoOculta, rotulos: { posicao: "Posição", show: "Show" },
  });

const EtapaAtual = (props) => h(DetalheAcoes, {
  ...props, titulo: "ETAPA ATUAL", consulta: "evento_etapa_atual",
  montar: ({ evento, etapa, efeito }) => ({
    dados: [["Evento", evento], ["Etapa", etapa.nome], efeito],
    itens: [{ chave: "trocar", rotulo: "Trocar etapa", tela: "etapas", params: { evento } }],
  }),
});

/** TUI-04: eventos, participantes, equipamentos atribuídos, etapas e as telas do calendário. */
export const TELAS_EVENTOS = Object.freeze({
  equipes: Areas, eventos: Lista, evento: Detalhe, 
  "evento-cadastro": Cadastro, "evento-alteracao": Alteracao, "evento-participante": Participante,
  "evento-participante-inclusao": InclusaoParticipante, "evento-uso": Uso,
  "evento-uso-inclusao": InclusaoUso, etapas: Etapas, etapa: Etapa, "etapa-cadastro": CadastroEtapa,
  "etapa-alteracao": AlteracaoEtapa, "etapa-perfil": PerfilDaEtapa, "etapa-configuracao": ConfiguracaoDaEtapa,
  "etapa-atual": EtapaAtual, ...TELAS_CALENDARIO,
});
