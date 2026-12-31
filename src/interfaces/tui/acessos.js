import { createElement as h, useState } from "react";
import { Text, useInput } from "ink";
import {
  DetalheAcoes, indisponivel, ListaCadastro, Menu, mover, passoDeFoco, Quadro, ROTULOS, Tela, TelaMenu, useLayout,
} from "./componentes.js";
import { Ficha } from "./ficha.js";
import { depoisDeCadastrar, FormularioOperacao } from "./formulario.js";
import { secaoDeFalha, secoesDaFicha } from "./relacoes.js";
import { useConsulta, useMutacao, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";
import { comLotes, trocarLote } from "./lotes.js";
import { assuntoDaMesa } from "./mesa-nomes.js";

const AREAS = [
  { chave: "papeis-lista", rotulo: "Perfis" },
  { chave: "concessoes-papeis", rotulo: "Concessões do perfil" },
  { chave: "perfis-pessoas", rotulo: "Perfis das pessoas" },
  indisponivel("campos", "Concessões por campo"),
];

const Areas = (props) => h(TelaMenu, {
  ...props, titulo: "PERFIS E ACESSOS", itens: AREAS,
  orientacao: "Sem evento, a concessão vale em todos.",
});

const lista = (props, titulo, extras) => h(ListaCadastro, {
  ...props, titulo, consulta: "papel_listar", colecao: "papeis", vazio: "Nenhum perfil cadastrado.", ...extras,
});

const Perfis = (props) => lista(props, "PERFIS", {
  criacao: { operacao: "papel_cadastrar", rotulo: "+ Cadastrar perfil", tela: "papel-cadastro" },
  item: (papel) => ({
    chave: `f:${papel.id}`, tela: "papel", params: { id: papel.id },
    colunas: [papel.nome, papel.id, papel.codigo],
  }),
});

const EscolhaDoPerfil = (props) => lista(props, "CONCESSÕES: ESCOLHA O PERFIL", {
  item: (papel) => ({
    chave: `f:${papel.id}`, tela: "concessoes", params: { papel: papel.id }, colunas: [papel.nome, papel.id],
  }),
});

function Perfil(props) {
  const { id } = props.params;
  const acl = useConsulta("acl_consultar", { papel: id });
  const catalogo = useConsulta("acl_permissoes", {});
  return h(Ficha, {
    aoRecarregar: () => { acl.recarregar(); catalogo.recarregar(); },
    ...props,
    consultas: [["papel_consultar", { id }], ["papel_vinculos_consultar", { id }]],
    montar: ({ papel }, vinculos, falha) => {
      const alterar = { tela: "papel-alteracao", requer: "papel_atualizar",
        params: { id, codigo: papel.codigo, nome: papel.nome } };
      return {
        titulo: `PERFIL: ${limpar(papel.nome)}`,
        dados: [{ rotulo: "Nome", valor: papel.nome, acao: alterar }, { rotulo: "Código", valor: papel.codigo, acao: alterar },
          { rotulo: "Identificador", valor: papel.id },
          { texto: "Excluir retira o perfil de pessoas, equipes e eventos." }],
        secoes: [...secoesDaAcl(id, acl.resposta, catalogo.resposta),
          ...(falha ? [secaoDeFalha(falha)] : secoesDaFicha(vinculos, { id, nome: papel.nome }))],
        acoes: [
          ...(acl.resposta?.estado === "consultado" && catalogo.resposta?.estado === "consultado"
            ? [{ chave: "copiar", rotulo: "Criar perfil copiando este", tela: "papel-cadastro", requer: "papel_cadastrar",
              params: { copia: { ...acl.resposta, permissoes: catalogo.resposta.permissoes, nome: papel.nome } } }] : []),
          { chave: "excluir", rotulo: "Excluir perfil", operacao: "papel_excluir", parametros: { id },
            aviso: "Perfil excluído." },
        ],
      };
    },
  });
}

const ALCANCES = {
  proprio_retorno: "Próprio retorno", proprio_canal: "Próprio microfone", qualquer: "Qualquer", fixo: "Alvo específico",
};

const ROTULOS_ALVO = { ...ROTULOS, destino: "Destino", grupo: "Grupo", efeito: "Efeito", fonte: "Fonte" };

const chaveDaRegra = ({ permissao, evento, ...escopo }) =>
  JSON.stringify([permissao, evento, Object.entries(escopo).sort(([a], [b]) => a.localeCompare(b))]);

function onde({ permissao: _permissao, evento: _evento, alcance, ...alvo }) {
  if (alcance !== "fixo") return ALCANCES[alcance];
  return Object.entries(alvo).map(([nome, valor]) => `${ROTULOS_ALVO[nome] ?? nome} ${valor}`).join(", ");
}

const nomeDaOperacao = (permissoes, id) => permissoes.find(({ permissao }) => permissao === id)?.descricao ?? id;
const descrever = (permissoes, regra) => limpar([nomeDaOperacao(permissoes, regra.permissao), onde(regra), regra.evento]
  .filter(Boolean).join(" · "));

function secoesDaAcl(papel, acl, catalogo) {
  const falha = [acl, catalogo].find((r) => r && r.estado !== "consultado");
  if (falha) return [{ chave: "acl", rotulo: "Regras", erro: `Não foi possível consultar. ${classificar(falha).mensagem}` }];
  if (!acl || !catalogo) return [{ chave: "acl", rotulo: "Regras", orientacao: "Carregando…" }];
  const { revisao, regras } = acl;
  const { permissoes } = catalogo;
  const params = { papel, revisao, regras, permissoes };
  const retirar = { tela: "concessao", requer: "acl_revogar", params };
  const tabela = (evento) => ({
    chave: evento ? "acl-eventos" : "acl-gerais", rotulo: evento ? "Só em um evento" : "Regras gerais",
    cabecalho: ["O que pode", "Onde", ...(evento ? ["Evento"] : [])], mostrarRestantes: true,
    vazio: "Nenhuma regra geral.",
    adicionar: evento ? undefined : { rotulo: "+ Acrescentar", acao: { tela: "concessao-inclusao", requer: "acl_conceder", params } },
    itens: regras.filter((regra) => Boolean(regra.evento) === evento).map((regra) => ({
      chave: chaveDaRegra(regra), colunas: [nomeDaOperacao(permissoes, regra.permissao), onde(regra),
        ...(evento ? [regra.evento] : [])],
      acao: { ...retirar, verbo: "retirar", params: { ...params, marcada: chaveDaRegra(regra) } },
    })),
  });
  return [tabela(false), ...(regras.some((r) => r.evento) ? [tabela(true)] : []), {
    chave: "editar-acl", rotulo: regras.length ? "Retirar regras" : `Revisão ${revisao}`,
    ...(regras.length ? { acao: { ...retirar, verbo: "retirar" }, nota: `Revisão ${revisao}` } : {}),
  }];
}

function Concessoes(props) {
  const { papel } = props.params;
  return h(Ficha, {
    ...props, consultas: [["acl_consultar", { papel }], ["acl_permissoes", {}]],
    montar: (acl, catalogo, falha) => ({
      titulo: "CONCESSÕES DO PERFIL", dados: [{ rotulo: "Perfil", valor: papel }],
      secoes: falha ? [{ chave: "acl", rotulo: "Regras", erro: falha }] : secoesDaAcl(papel, acl, catalogo),
    }),
  });
}

async function gravarRegras(despachar, operacao, { papel, revisao, permissoes }, regras, aoGravar) {
  let alterada;
  for (const [i, regra] of regras.entries()) {
    aoGravar?.(i + 1, regras.length);
    const resposta = await despachar(operacao, { papel, ...regra, revisao });
    const resultado = classificar(resposta, { mutacao: true });
    if (resultado.tipo !== "persistido") {
      const restantes = regras.slice(i);
      const pendentes = [...restantes.slice(0, LISTA_CURTA).map((r) => descrever(permissoes, r)),
        ...(restantes.length > LISTA_CURTA ? [`… e mais ${restantes.length - LISTA_CURTA}`] : [])].join("\n");
      const aviso = { tipo: "aviso", texto: `${resultado.mensagem}\nRegras pendentes:\n${pendentes}` };
      return { resposta: alterada ?? resposta, aviso };
    }
    if (resposta.estado === "alterada") alterada = resposta;
    revisao = resposta.revisao;
  }
  return { resposta: alterada ?? { estado: "inalterada" } };
}

/** Lista de marcar, com `Marcar todas` e `Marcar o grupo`. `iniciais` são as marcas de quem volta de um passo seguinte. */
function Escolha({ ativo, titulo, itens: registros, marcada, iniciais, concluir, voltar, progresso, enviando, aviso, verbo = "continuar" }) {
  const { linhas, moldura } = useLayout();
  const [marcas, setMarcas] = useState(iniciais ?? (marcada ? [marcada] : []));
  const itens = comLotes(registros, marcas);
  const [cursor, setCursor] = useState(() => Math.max(0, itens.findIndex(({ chave, lote }) => (marcada ? chave === marcada : !lote))));
  const [semMarca, setSemMarca] = useState(false);
  const marcados = registros.filter(({ chave }) => marcas.includes(chave));
  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    const passo = passoDeFoco(tecla);
    setSemMarca(false);
    if (passo) return setCursor((atual) => mover(atual, passo, itens.length));
    if (entrada === " ") return setMarcas((atual) => trocarLote(atual, itens[cursor].lote ?? [itens[cursor].chave]));
    if (tecla.return) return marcados.length ? concluir(marcados) : setSemMarca(true);
    return undefined;
  }, { isActive: ativo && !enviando });
  return h(Tela, {
    teclas: `Setas: mover · Espaço: marcar · Enter: ${verbo} · Esc: voltar`,
    mensagens: [aviso, semMarca && { tipo: "aviso", texto: "Nada marcado. Use Espaço para marcar e Enter para continuar." },
      enviando && { tipo: "info", texto: progresso ?? "Salvando…" }],
  }, h(Quadro, { titulo }, h(Menu, {
    cursor, linhas: Math.max(3, linhas - (moldura ? 10 : 7)),
    itens: itens.map((item) => ({ ...item, rotulo: `${item.marca ?? (marcas.includes(item.chave) ? "[x]" : "[ ]")} ${item.rotulo}`, marca: undefined })),
  })), h(Text, null, `${marcados.length} de ${registros.length} selecionadas`));
}

function Retirar({ params, ativo, voltar }) {
  const { regras, permissoes, marcada } = params;
  const { operacao } = useOperacoes();
  const [aviso, setAviso] = useState();
  const [progresso, setProgresso] = useState();
  const [escolhidas, setEscolhidas] = useState();
  const [confirmando, setConfirmando] = useState(false);
  const { enviar, enviando, emVoo } = useMutacao((despachar, marcadas) =>
    gravarRegras(despachar, "acl_revogar", params, marcadas, (n, total) => setProgresso(`Retirando ${n} de ${total}…`)));
  const permissaoDe = ({ permissao }) => permissoes.find((item) => item.permissao === permissao);
  // A regra de permissão fora do catálogo é recusada pela aplicação: no lote, ela pararia as demais.
  const itens = porAssunto(regras, permissaoDe, operacao).map(({ grupo, item: regra }) => ({ chave: chaveDaRegra(regra), grupo,
    rotulo: descrever(permissoes, regra), regra, avulsa: ESPECIAIS.includes(regra.permissao) || !permissaoDe(regra) }));
  const retirar = async (marcadas) => {
      if (emVoo.current) return;
      const { resposta, aviso: falha } = await enviar("acl_revogar", marcadas.map(({ regra }) => regra));
      if (classificar(resposta, { mutacao: true }).tipo !== "persistido") return setAviso(falha);
      voltar({ aviso: falha ?? (resposta.estado === "inalterada" ? "Nada mudou." : "Regras retiradas.") });
  };
  if (confirmando) return h(TelaMenu, {
    titulo: "RETIRAR TODAS AS REGRAS", ativo, voltar: () => setConfirmando(false),
    orientacao: "O perfil fica sem nenhuma permissão.",
    itens: [{ chave: "voltar", rotulo: "Voltar sem retirar" }, { chave: "retirar", rotulo: escolhidas.length === 1 ? "Retirar a única regra" : `Retirar as ${escolhidas.length} regras` }],
    abrir: (chave) => {
      setConfirmando(false);
      if (chave === "retirar") retirar(escolhidas);
    },
  });
  return h(Escolha, {
    titulo: "RETIRAR REGRAS", itens, marcada, iniciais: escolhidas?.map(({ chave }) => chave), ativo, voltar, enviando, progresso, aviso, verbo: "retirar",
    concluir: (marcadas) => {
      setEscolhidas(marcadas);
      if (marcadas.length === regras.length) return setConfirmando(true);
      return retirar(marcadas);
    },
  });
}

const LISTA_CURTA = 8;
const GRUPOS = { acl: "Concessões", ler: "Leitura de campos por voz", evento: "Eventos", pessoa: "Pessoas", papel: "Perfis", equipamento: "Equipamentos",
  equipe: "Equipes", instalacao: "Instalação", conexao: "Conexões", vinculo: "Vínculos", patch: "Patch" };

/** Uma vale por todas e a outra dá a administração: nenhuma entra em marca de lote. */
const ACESSO_TOTAL = "todas";
const ESPECIAIS = [ACESSO_TOTAL, "atribuir_perfil_administrador"];

/** Junta os registros por assunto da permissão, na ordem em que os assuntos aparecem. */
function porAssunto(registros, permissaoDe, operacao) {
  const grupos = Map.groupBy(registros, (registro) => {
    const { permissao, casoDeUso = "" } = permissaoDe(registro) ?? {};
    if (ESPECIAIS.includes(permissao)) return "Permissões especiais";
    const registrada = operacao(casoDeUso);
    if (registrada?.exposicao.tui.mesa) return assuntoDaMesa(registrada);
    return GRUPOS[casoDeUso.split("_")[0]] ?? "Outras operações";
  });
  return [...grupos].flatMap(([grupo, lista]) => lista.map((item) => ({ grupo: grupo.toUpperCase(), item })));
}

const operacoes = (permissoes, operacao) => porAssunto(permissoes, (item) => item, operacao).map(({ grupo, item }) => ({
  chave: item.permissao, grupo, rotulo: item.descricao, item, avulsa: ESPECIAIS.includes(item.permissao),
}));

/** Poucas operações aparecem uma a uma; muitas, por assunto. */
const resumir = (escolhidas) => (escolhidas.length <= LISTA_CURTA ? escolhidas.map(({ item }) => limpar(item.descricao))
  : [...Map.groupBy(escolhidas, ({ grupo }) => grupo)].map(([grupo, lista]) => `${grupo}: ${lista.length}`));

function Conceder({ params, ativo, voltar }) {
  const { operacao } = useOperacoes();
  const [marcadas, setMarcadas] = useState();
  const [marcando, setMarcando] = useState(true);
  const [escolha, setEscolha] = useState();
  const [progresso, setProgresso] = useState();
  const disponiveis = operacoes(params.permissoes, operacao);
  if (marcando) return h(Escolha, {
    titulo: "ACRESCENTAR OPERAÇÕES", itens: disponiveis, iniciais: marcadas?.map(({ chave }) => chave), ativo, voltar,
    concluir: (itens) => { setMarcadas(itens); setMarcando(false); },
  });
  const comuns = disponiveis.filter(({ avulsa }) => !avulsa);
  const total = comuns.length > 1 && comuns.every(({ chave }) => marcadas.some((item) => item.chave === chave))
    && disponiveis.find(({ chave }) => chave === ACESSO_TOTAL);
  if (!escolha) return h(TelaMenu, {
    titulo: "ALCANCE", ativo, abrir: setEscolha, voltar: () => setMarcando(true),
    orientacao: `${marcadas.length} ${marcadas.length === 1 ? "operação marcada" : "operações marcadas"}.`,
    itens: [...Object.entries(ALCANCES).filter(([id]) => marcadas.every(({ item }) => item.alcances.includes(id)))
        .map(([chave, rotulo]) => ({ chave, rotulo: total ? `${rotulo}: uma regra por operação` : rotulo })),
    // Por último, para um Enter repetido não escolher o alcance mais amplo.
    ...(total ? [{ chave: "total", rotulo: "Acesso total: uma regra só, vale também para operações futuras" }] : [])],
  });

  // Acesso total troca as operações comuns por uma regra; a especial marcada à parte continua valendo.
  const selecionadas = escolha === "total" ? [total, ...marcadas.filter(({ avulsa, chave }) => avulsa && chave !== ACESSO_TOTAL)] : marcadas;
  const alcance = escolha === "total" ? "qualquer" : escolha;
  const escolhidas = selecionadas.map(({ item }) => item);
  const jaTem = new Set(params.regras.map(chaveDaRegra));
  const alvos = alcance === "fixo" ? [...new Set(escolhidas.flatMap((item) => item.alvo))] : [];
  const fixos = { papel: params.papel, permissao: escolhidas[0].permissao, alcance, revisao: params.revisao };
  return h(FormularioOperacao, {
    titulo: "ACRESCENTAR REGRAS", ativo, id: "acl_conceder", fixos, fixosOcultos: ["permissao", "alcance"],
    orientacao: [ALCANCES[alcance], ...resumir(selecionadas), ...(progresso ? [progresso] : [])].join("\n"),
    somente: ["evento", ...alvos], rotulos: ROTULOS_ALVO,
    executar: async (despachar, dados) => {
      const regras = escolhidas.map(({ permissao, alvo }) => ({
        permissao, alcance, ...(dados.evento ? { evento: dados.evento } : {}),
        ...Object.fromEntries((alcance === "fixo" ? alvo : []).filter((campo) => dados[campo])
          .map((campo) => [campo, dados[campo]])),
      })).filter((regra) => !jaTem.has(chaveDaRegra(regra)));
      const { resposta, aviso } = await gravarRegras(despachar, "acl_conceder", params, regras,
        (n, quantas) => setProgresso(quantas > LISTA_CURTA ? `Gravando ${n} de ${quantas}…` : undefined));
      setProgresso(undefined);
      return { ...resposta, aviso };
    },
    concluir: ({ estado, aviso }) => voltar({ aviso: aviso ?? (estado === "inalterada" ? "Nada mudou." : "Regras acrescentadas.") }),
    cancelar: () => setEscolha(undefined),
  });
}

const PerfisDasPessoas = (props) => h(ListaCadastro, {
  ...props, titulo: "PERFIS DAS PESSOAS", consulta: "pessoa_listar", colecao: "pessoas",
  vazio: "Nenhuma pessoa cadastrada.",
  item: (pessoa) => ({
    chave: `p:${pessoa.id}`, tela: "pessoa-perfis", params: { id: pessoa.id }, colunas: [pessoa.nome, pessoa.id],
  }),
});

const consultarPessoa = (props, titulo, montar) => h(DetalheAcoes, {
  ...props, titulo, consulta: "pessoa_consultar", parametros: { id: props.params.id },
  montar: ({ pessoa }) => montar(pessoa),
});

function PerfisDaPessoa(props) {
  const { id } = props.params;
  return consultarPessoa(props, "PERFIS DA PESSOA", ({ nome, papeis }) => ({
    dados: [["Pessoa", `${nome} (${id})`], "Perfis habituais valem no evento padrão.",
      ...(papeis.length ? [] : ["Nenhum perfil associado."])],
    itens: [
      { chave: "+", rotulo: "+ Associar perfil", operacao: "pessoa_associar_papel",
        tela: "pessoa-perfil-inclusao", params: { id } },
      ...papeis.map((papel) => ({ chave: `f:${papel}`, colunas: [papel], tela: "pessoa-perfil", params: { id, papel } })),
      { chave: "retirar-do-evento", rotulo: "Retirar perfil de um evento", operacao: "pessoa_remover_papel",
        tela: "pessoa-perfil-retirada", params: { id } },
    ],
  }));
}

function PerfilDaPessoa(props) {
  const { id, papel } = props.params;
  return consultarPessoa(props, "PERFIL DA PESSOA", ({ nome, papeis }) => {
    if (!papeis.includes(papel)) return { dados: ["Perfil não associado a esta pessoa."], itens: [] };
    return {
      dados: [["Pessoa", `${nome} (${id})`], ["Perfil", papel]],
      itens: [{ chave: "remover", rotulo: "Remover da pessoa", operacao: "pessoa_remover_papel",
        parametros: { id, papel }, aviso: "Perfil removido da pessoa." }],
    };
  });
}

const formulario = (props, titulo, id, aviso, extras) => h(FormularioOperacao, {
  titulo, id, ativo: props.ativo, ...extras,
  concluir: (resposta) => props.voltar({ aviso: typeof aviso === "function" ? aviso(resposta) : aviso }),
  cancelar: () => props.voltar(),
});

function Cadastro(props) {
  const { ativo, voltar, params: { copia } } = props;
  return h(FormularioOperacao, {
    titulo: "CADASTRAR PERFIL", id: "papel_cadastrar", ativo,
    orientacao: copia && `Copiar as regras de ${limpar(copia.nome)}`,
    executar: copia && (async (despachar, dados) => {
      const cadastro = await despachar("papel_cadastrar", dados);
      if (cadastro.estado !== "papel_cadastrado" || !copia.regras.length) return cadastro;
      const { aviso } = await gravarRegras(despachar, "acl_conceder", { ...copia, papel: cadastro.papel.id }, copia.regras);
      return { ...cadastro, aviso: aviso ? { ...aviso, texto: `Perfil cadastrado. Cópia incompleta. ${aviso.texto}` }
        : "Perfil cadastrado com as regras copiadas." };
    }),
    concluir: (resposta, enviados) => {
      const id = resposta.papel?.id ?? enviados.id;
      depoisDeCadastrar(props, resposta.aviso ?? "Perfil cadastrado.", id,
        { tela: "papel", params: { id, nome: resposta.papel?.nome ?? enviados.nome } });
    },
    cancelar: () => voltar(),
  });
}

const Alteracao = (props) => formulario(props, "ALTERAR PERFIL", "papel_atualizar", "Perfil alterado.", {
  fixos: { id: props.params.id }, iniciais: { codigo: limpar(props.params.codigo), nome: limpar(props.params.nome) },
});

const AssociarPerfil = (props) => formulario(props, "ASSOCIAR PERFIL", "pessoa_associar_papel", "Perfil associado.",
  { fixos: { id: props.params.id }, rotulos: { id: "Pessoa" } });

const RetirarDoEvento = (props) => formulario(props, "RETIRAR PERFIL DO EVENTO", "pessoa_remover_papel",
  "Perfil retirado.", {
    fixos: { id: props.params.id }, rotulos: { id: "Pessoa", papel: "Perfil" },
    executar: (despachar, dados) => dados.evento ? despachar("pessoa_remover_papel", dados)
      : { estado: "invalido", erros: [{ campo: "evento", codigo: "obrigatorio" }] },
  });

/** TUI-05: perfis, concessões e perfis habituais das pessoas. */
export const TELAS_ACESSOS = Object.freeze({
  acessos: Areas, "papeis-lista": Perfis, papel: Perfil, "papel-cadastro": Cadastro, "papel-alteracao": Alteracao,
  "concessoes-papeis": EscolhaDoPerfil, concessoes: Concessoes, concessao: Retirar, "concessao-inclusao": Conceder,
  "perfis-pessoas": PerfisDasPessoas, "pessoa-perfis": PerfisDaPessoa, "pessoa-perfil": PerfilDaPessoa,
  "pessoa-perfil-inclusao": AssociarPerfil,
  "pessoa-perfil-retirada": RetirarDoEvento,
});
