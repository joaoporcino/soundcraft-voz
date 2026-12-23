import { createElement as h } from "react";
import { DetalheAcoes, FormularioOperacao, ListaCadastro } from "./componentes.js";
import { limpar } from "./desfechos.js";

function Lista(props) {
  return h(ListaCadastro, {
    ...props, titulo: "PESSOAS", consulta: "pessoa_listar", colecao: "pessoas", filtro: "inativas",
    rotuloFiltro: { tecla: "inativas", ativos: "Somente ativas", todos: "Ativas e inativas" },
    vazio: "Nenhuma pessoa cadastrada nesta lista.",
    criacao: { operacao: "pessoa_cadastrar", rotulo: "+ Cadastrar pessoa", tela: "pessoa-cadastro" },
    item: (pessoa) => ({
      chave: `p:${pessoa.id}`, tela: "pessoa", params: { pessoa },
      colunas: [pessoa.nome, pessoa.id], marca: pessoa.ativa ? undefined : "[inativa]",
    }),
  });
}

const nomes = (valores) => valores?.length ? valores.join(", ") : "nenhum";

function Detalhe(props) {
  const { pessoa } = props.params;
  const { id } = pessoa;
  const atividade = pessoa.ativa
    ? { chave: "situacao", rotulo: "Remover (inativar)", operacao: "pessoa_inativar", aviso: "Pessoa inativada." }
    : { chave: "situacao", rotulo: "Reativar", operacao: "pessoa_reativar", aviso: "Pessoa reativada." };
  return h(DetalheAcoes, {
    ...props, titulo: "PESSOA", consulta: "pessoa_consultar", parametros: { id },
    montar: ({ pessoa: lida }) => ({
      dados: [["Identificador", lida.id], ["Nome", lida.nome], ["Situação", pessoa.ativa ? "ativa" : "inativa"],
        ["Papéis", nomes(lida.papeis)], ["Equipamentos", nomes(lida.equipamentos)]],
      itens: [
        { chave: "alterar", rotulo: "Alterar nome", operacao: "pessoa_atualizar", tela: "pessoa-alteracao",
          params: { pessoa: { ...pessoa, nome: lida.nome } } },
        { ...atividade, parametros: { id } },
      ],
    }),
  });
}

function Cadastro({ ativo, voltar }) {
  return h(FormularioOperacao, {
    titulo: "CADASTRAR PESSOA", id: "pessoa_cadastrar", ativo,
    concluir: () => voltar({ aviso: "Pessoa cadastrada." }),
    cancelar: () => voltar(),
  });
}

function Alteracao({ ativo, params, voltar }) {
  const { pessoa } = params;
  return h(FormularioOperacao, {
    titulo: "ALTERAR PESSOA", id: "pessoa_atualizar", ativo,
    fixos: { id: pessoa.id }, iniciais: { nome: limpar(pessoa.nome) },
    concluir: (resposta) => voltar({ aviso: "Pessoa alterada.", params: { pessoa: { ...pessoa, nome: resposta.pessoa.nome } } }),
    cancelar: () => voltar(),
  });
}

/** TUI-02: listar, consultar, cadastrar, alterar e remover (inativar) pessoas. */
export const TELAS_PESSOAS = Object.freeze({
  pessoas: Lista, pessoa: Detalhe, "pessoa-cadastro": Cadastro, "pessoa-alteracao": Alteracao,
});
