import { createElement as h } from "react";
import { ListaCadastro } from "./componentes.js";
import { Ficha } from "./ficha.js";
import { depoisDeCadastrar, FormularioOperacao } from "./formulario.js";
import { secaoDeFalha, secoesDaFicha } from "./relacoes.js";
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

function Detalhe(props) {
  const { pessoa } = props.params;
  const { id } = pessoa;
  return h(Ficha, {
    ...props,
    consultas: [["pessoa_consultar", { id }], ["pessoa_vinculos_consultar", { id }]],
    montar: ({ pessoa: lida }, vinculos, falha) => {
      const ativa = vinculos?.ativo ?? pessoa.ativa;
      const registro = { id, nome: lida.nome, ativa };
      const situacao = ativa === undefined ? [] : [ativa
        ? { chave: "situacao", rotulo: "Remover (inativar)", operacao: "pessoa_inativar", parametros: { id },
          aviso: "Pessoa inativada." }
        : { chave: "situacao", rotulo: "Reativar", operacao: "pessoa_reativar", parametros: { id },
          aviso: "Pessoa reativada." }];
      return {
        titulo: `PESSOA: ${limpar(lida.nome)}`,
        dados: [
          { rotulo: "Nome", valor: lida.nome, acao: { tela: "pessoa-alteracao", requer: "pessoa_atualizar",
            params: { pessoa: registro } } },
          { rotulo: "Identificador", valor: lida.id },
          { rotulo: "Situação", valor: ativa === undefined ? "não informada" : ativa ? "ativa" : "inativa" },
        ],
        secoes: falha ? [secaoDeFalha(falha)]
          : secoesDaFicha(vinculos, registro, { contexto: { pessoa: registro } }),
        acoes: [
          { chave: "perfis", rotulo: "Perfis, inclusive Administrador por evento", tela: "pessoa-perfis",
            requer: "pessoa_associar_papel", params: { id } },
          ...situacao,
        ],
      };
    },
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
