import { createElement as h } from "react";
import { DetalheAcoes, indisponivel, ListaCadastro, TelaMenu } from "./componentes.js";
import { Ficha } from "./ficha.js";
import { depoisDeCadastrar, FormularioOperacao } from "./formulario.js";
import { secaoDeFalha, secoesDaFicha } from "./relacoes.js";
import { useOperacoes } from "./contexto.js";
import { limpar } from "./desfechos.js";

const AREAS = [
  { chave: "papeis-lista", rotulo: "Perfis" },
  { chave: "concessoes-papeis", rotulo: "Concessões do perfil" },
  { chave: "perfis-pessoas", rotulo: "Perfis das pessoas" },
  indisponivel("campos", "Concessões por campo"),
  indisponivel("permissoes", "Catálogo de permissões"),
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
  return h(Ficha, {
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
        secoes: falha ? [secaoDeFalha(falha)] : secoesDaFicha(vinculos, { id, nome: papel.nome }),
        acoes: [
          { chave: "concessoes", rotulo: "Concessões do perfil", tela: "concessoes", params: { papel: id } },
          { chave: "excluir", rotulo: "Excluir perfil", operacao: "papel_excluir", parametros: { id },
            aviso: "Perfil excluído." },
        ],
      };
    },
  });
}

const chaveDaRegra = ({ permissao, evento, ...escopo }) =>
  JSON.stringify([permissao, evento, Object.entries(escopo).sort(([a], [b]) => a.localeCompare(b))]);
const descreverEscopo = ({ permissao: _permissao, evento: _evento, alcance, ...alvo }) => alcance !== "fixo" ? alcance
  : Object.entries(alvo).map(([nome, valor]) => `${nome} ${valor}`).join(", ");

const consultarAcl = (props, titulo, montar) => h(DetalheAcoes, {
  ...props, titulo, consulta: "acl_consultar", parametros: { papel: props.params.papel }, montar,
});

function Concessoes(props) {
  const { papel } = props.params;
  return consultarAcl(props, "CONCESSÕES DO PERFIL", ({ revisao, regras }) => ({
    dados: [["Perfil", papel], ["Revisão", String(revisao)],
      ...(regras.length ? [] : ["Nenhuma concessão deste perfil."])],
    itens: [
      { chave: "+", rotulo: "+ Conceder permissão", operacao: "acl_conceder", tela: "concessao-inclusao",
        params: { papel, revisao } },
      ...regras.map((regra) => ({
        chave: chaveDaRegra(regra), colunas: [regra.permissao, descreverEscopo(regra), regra.evento ?? "Todos os eventos"],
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
  return consultarAcl(props, "CONCESSÃO", ({ revisao, regras }) => {
    const regra = regras.find((item) => chaveDaRegra(item) === chave);
    if (!regra) return { dados: ["Concessão não encontrada."], itens: [] };
    const { permissao, evento } = regra;
    return {
      dados: [["Perfil", papel], ["Evento", evento ?? "Todos os eventos"], ["Permissão", permissao], ["Escopo", descreverEscopo(regra)]],
      itens: [revogaveis.includes(permissao)
        ? { chave: "revogar", rotulo: "Revogar concessão", operacao: "acl_revogar",
          parametros: { papel, ...regra, revisao },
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

function Cadastro(props) {
  const { ativo, voltar } = props;
  return h(FormularioOperacao, {
    titulo: "CADASTRAR PERFIL", id: "papel_cadastrar", ativo,
    concluir: (resposta, enviados) => {
      const id = resposta.papel?.id ?? enviados.id;
      depoisDeCadastrar(props, "Perfil cadastrado.", id,
        { tela: "papel", params: { id, nome: resposta.papel?.nome ?? enviados.nome } });
    },
    cancelar: () => voltar(),
  });
}

const Alteracao = (props) => formulario(props, "ALTERAR PERFIL", "papel_atualizar", "Perfil alterado.", {
  fixos: { id: props.params.id }, iniciais: { codigo: limpar(props.params.codigo), nome: limpar(props.params.nome) },
});

function Conceder(props) {
  const { papel, revisao } = props.params;
  const { operacao } = useOperacoes();
  const permissoes = operacao("acl_conceder").parametros.find(({ nome }) => nome === "permissao").valores;
  const opcoes = permissoes.filter(id => /_(envio|canal)_mesa$/.test(id));
  return formulario(props, "CONCEDER PERMISSÃO", "acl_conceder",
    ({ estado }) => estado === "inalterada"
      ? { tipo: "aviso", texto: "Nada mudou: a concessão já existia." } : "Permissão concedida.",
    { fixos: { papel, revisao, alcance: "fixo" }, somente: ["evento", "mesa", "canal", "saida"], opcoes: { permissao: opcoes },
      rotulos: { canal: "Canal (identificador)", saida: "Saída (só nos envios)" } });
}

const AssociarPerfil = (props) => formulario(props, "ASSOCIAR PERFIL", "pessoa_associar_papel", "Perfil associado.",
  { fixos: { id: props.params.id }, rotulos: { id: "Pessoa" } });

const RetirarDoEvento = (props) => formulario(props, "RETIRAR ADMINISTRADOR DO EVENTO", "pessoa_remover_papel",
  "Perfil retirado.", { fixos: { id: props.params.id, papel: "administrador" }, rotulos: { id: "Pessoa" } });

/** TUI-05: perfis, concessões e perfis habituais das pessoas. */
export const TELAS_ACESSOS = Object.freeze({
  acessos: Areas, "papeis-lista": Perfis, papel: Perfil, "papel-cadastro": Cadastro, "papel-alteracao": Alteracao,
  "concessoes-papeis": EscolhaDoPerfil, concessoes: Concessoes, concessao: Concessao, "concessao-inclusao": Conceder,
  "perfis-pessoas": PerfisDasPessoas, "pessoa-perfis": PerfisDaPessoa, "pessoa-perfil": PerfilDaPessoa,
  "pessoa-perfil-inclusao": AssociarPerfil,
  "pessoa-perfil-retirada": RetirarDoEvento,
});
