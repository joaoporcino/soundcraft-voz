import { createElement as h } from "react";
import { DetalheAcoes, FormularioOperacao, indisponivel, ListaCadastro, TelaMenu } from "./componentes.js";
import { useOperacoes } from "./contexto.js";
import { limpar } from "./desfechos.js";

const AREAS = [
  { chave: "papeis-lista", rotulo: "Perfis" },
  { chave: "concessoes-papeis", rotulo: "Concessões no evento atual" },
  { chave: "perfis-pessoas", rotulo: "Perfis das pessoas" },
  indisponivel("campos", "Concessões por campo"),
  indisponivel("permissoes", "Catálogo de permissões"),
];

const Areas = (props) => h(TelaMenu, {
  ...props, titulo: "PERFIS E ACESSOS", itens: AREAS,
  orientacao: "Concessões exigem um evento atual.",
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
  return h(DetalheAcoes, {
    ...props, titulo: "PERFIL", consulta: "papel_consultar", parametros: { id },
    montar: ({ papel }) => ({
      dados: [["Identificador", papel.id], ["Código", papel.codigo], ["Nome", papel.nome],
        "Excluir retira o perfil de pessoas, equipes e eventos."],
      itens: [
        { chave: "concessoes", rotulo: "Concessões no evento atual", tela: "concessoes", params: { papel: id } },
        { chave: "alterar", rotulo: "Alterar código e nome", tela: "papel-alteracao",
          params: { id, codigo: papel.codigo, nome: papel.nome } },
        { chave: "excluir", rotulo: "Excluir perfil", operacao: "papel_excluir", parametros: { id },
          aviso: "Perfil excluído." },
      ],
    }),
  });
}

const chaveDaRegra = ({ permissao, escopo }) =>
  JSON.stringify([permissao, Object.entries(escopo).sort(([a], [b]) => a.localeCompare(b))]);
const descreverEscopo = (escopo) => Object.entries(escopo).map(([nome, valor]) => `${nome} ${valor}`).join(", ");

/** Lista e concessão partem da mesma consulta, que traz o evento e a revisão exigidos pelas alterações. */
const consultarAcl = (props, titulo, montar) => h(DetalheAcoes, {
  ...props, titulo, consulta: "acl_consultar", parametros: { papel: props.params.papel }, montar,
});

function Concessoes(props) {
  const { papel } = props.params;
  return consultarAcl(props, "CONCESSÕES DO PERFIL", ({ evento, revisao, regras }) => ({
    dados: [["Perfil", papel], ["Evento", evento], ["Revisão", String(revisao)],
      ...(regras.length ? [] : ["Nenhuma concessão deste perfil neste evento."])],
    itens: [
      { chave: "+", rotulo: "+ Conceder permissão", operacao: "acl_conceder", tela: "concessao-inclusao",
        params: { papel, evento, revisao } },
      ...regras.map((regra) => ({
        chave: chaveDaRegra(regra), colunas: [regra.permissao, descreverEscopo(regra.escopo)],
        tela: "concessao", params: { papel, regra: chaveDaRegra(regra) },
      })),
    ],
  }));
}

function Concessao(props) {
  const { papel, regra: chave } = props.params;
  const { operacao } = useOperacoes();
  // As permissões revogáveis são as do contrato da operação; a tela não mantém outra lista.
  const revogaveis = operacao("acl_revogar")?.parametros.find(({ nome }) => nome === "permissao").valores ?? [];
  return consultarAcl(props, "CONCESSÃO", ({ evento, revisao, regras }) => {
    const regra = regras.find((item) => chaveDaRegra(item) === chave);
    if (!regra) return { dados: ["Concessão não encontrada neste evento."], itens: [] };
    const { permissao, escopo } = regra;
    return {
      dados: [["Perfil", papel], ["Evento", evento], ["Permissão", permissao], ["Escopo", descreverEscopo(escopo)]],
      itens: [revogaveis.includes(permissao)
        ? { chave: "revogar", rotulo: "Revogar concessão", operacao: "acl_revogar",
          parametros: { evento, papel, permissao, ...escopo, revisao },
          aviso: ({ estado }) => estado === "inalterada"
            ? { tipo: "aviso", texto: "Nada mudou: a concessão já não existia." } : "Concessão revogada." }
        : indisponivel("revogar", "Revogar concessão fora das permissões operacionais")],
    };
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
    dados: [["Pessoa", `${nome} (${id})`], "Perfis habituais não concedem acesso.",
      "Administrador: informe o evento para o perfil valer nele.",
      ...(papeis.length ? [] : ["Nenhum perfil associado."])],
    itens: [
      { chave: "+", rotulo: "+ Associar perfil", operacao: "pessoa_associar_papel",
        tela: "pessoa-perfil-inclusao", params: { id } },
      ...papeis.map((papel) => ({ chave: `f:${papel}`, colunas: [papel], tela: "pessoa-perfil", params: { id, papel } })),
      { chave: "retirar-do-evento", rotulo: "Retirar Administrador de um evento", operacao: "pessoa_remover_papel",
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

const Cadastro = (props) => formulario(props, "CADASTRAR PERFIL", "papel_cadastrar", "Perfil cadastrado.");

const Alteracao = (props) => formulario(props, "ALTERAR PERFIL", "papel_atualizar", "Perfil alterado.", {
  fixos: { id: props.params.id }, iniciais: { codigo: limpar(props.params.codigo), nome: limpar(props.params.nome) },
});

function Conceder(props) {
  const { papel, evento, revisao } = props.params;
  return formulario(props, "CONCEDER PERMISSÃO", "acl_conceder",
    ({ estado }) => estado === "inalterada"
      ? { tipo: "aviso", texto: "Nada mudou: a concessão já existia." } : "Permissão concedida.",
    { fixos: { evento, papel, revisao }, rotulos: { canal: "Canal (identificador)", saida: "Saída (só nos envios)" } });
}

const AssociarPerfil = (props) => formulario(props, "ASSOCIAR PERFIL", "pessoa_associar_papel", "Perfil associado.",
  { fixos: { id: props.params.id }, rotulos: { id: "Pessoa" } });

const RetirarDoEvento = (props) => formulario(props, "RETIRAR ADMINISTRADOR DO EVENTO", "pessoa_remover_papel",
  "Perfil retirado.", { fixos: { id: props.params.id, papel: "administrador" }, rotulos: { id: "Pessoa" } });

/** TUI-05: perfis, concessões no evento atual e perfis habituais das pessoas. */
export const TELAS_ACESSOS = Object.freeze({
  acessos: Areas, "papeis-lista": Perfis, papel: Perfil, "papel-cadastro": Cadastro, "papel-alteracao": Alteracao,
  "concessoes-papeis": EscolhaDoPerfil, concessoes: Concessoes, concessao: Concessao, "concessao-inclusao": Conceder,
  "perfis-pessoas": PerfisDasPessoas, "pessoa-perfis": PerfisDaPessoa, "pessoa-perfil": PerfilDaPessoa,
  "pessoa-perfil-inclusao": AssociarPerfil,
  "pessoa-perfil-retirada": RetirarDoEvento,
});
