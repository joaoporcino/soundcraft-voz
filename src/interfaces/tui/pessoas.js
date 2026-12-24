import { createElement as h } from "react";
import { ListaCadastro } from "./componentes.js";
import { Ficha, useSituacao } from "./ficha.js";
import { depoisDeCadastrar, FormularioOperacao } from "./formulario.js";
import { secoesDaResposta } from "./relacoes.js";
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

const SITUACAO = { consulta: "pessoa_listar", parametros: { inativas: true }, colecao: "pessoas", campo: "ativa" };

function Detalhe(props) {
  const { pessoa } = props.params;
  const { id } = pessoa;
  const ativa = useSituacao(pessoa.ativa, SITUACAO, id);
  const situacao = ativa === undefined ? undefined : ativa
    ? { chave: "situacao", rotulo: "Remover (inativar)", operacao: "pessoa_inativar", parametros: { id },
      aviso: "Pessoa inativada." }
    : { chave: "situacao", rotulo: "Reativar", operacao: "pessoa_reativar", parametros: { id }, aviso: "Pessoa reativada." };
  return h(Ficha, {
    ...props,
    consultas: [["pessoa_consultar", { id }], ["pessoa_vinculos_consultar", { id }]],
    montar: ({ pessoa: lida }, vinculos, falha) => ({
      titulo: `PESSOA: ${limpar(lida.nome)}`,
      dados: [
        { rotulo: "Nome", valor: lida.nome, acao: { tela: "pessoa-alteracao", requer: "pessoa_atualizar",
          params: { pessoa: { ...pessoa, nome: lida.nome, ativa } } } },
        { rotulo: "Identificador", valor: lida.id },
        { rotulo: "Situação", valor: ativa === undefined ? "não informada" : ativa ? "ativa" : "inativa" },
      ],
      secoes: falha ? [{ chave: "vinculos", rotulo: "VÍNCULOS", erro: falha, itens: [] }]
        : secoesDaResposta("pessoa", vinculos, { id, nome: lida.nome }),
      acoes: [
        { chave: "perfis", rotulo: "Perfis, inclusive Administrador por evento", tela: "pessoa-perfis",
          requer: "pessoa_associar_papel", params: { id } },
        ...(situacao ? [situacao] : []),
      ],
    }),
  });
}

function Cadastro(props) {
  const { ativo, voltar } = props;
  return h(FormularioOperacao, {
    titulo: "CADASTRAR PESSOA", id: "pessoa_cadastrar", ativo, somente: ["nome"],
    concluir: (resposta, enviados) => {
      const id = resposta.pessoa?.id ?? enviados.id;
      depoisDeCadastrar(props, "Pessoa cadastrada.", id,
        { tela: "pessoa", params: { pessoa: { id, nome: resposta.pessoa?.nome ?? enviados.nome, ativa: true } } });
    },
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
