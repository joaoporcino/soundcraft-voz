import { createElement as h } from "react";
import { ListaCadastro } from "./componentes.js";
import { Ficha } from "./ficha.js";
import { depoisDeCadastrar, FormularioOperacao } from "./formulario.js";
import { secoesDaResposta } from "./relacoes.js";
import { limpar } from "./desfechos.js";

function Lista(props) {
  return h(ListaCadastro, {
    ...props, titulo: "EQUIPES", consulta: "equipe_listar", colecao: "equipes",
    vazio: "Nenhuma equipe cadastrada.",
    criacao: { operacao: "equipe_criar", rotulo: "+ Cadastrar equipe", tela: "equipe-cadastro" },
    item: (equipe) => ({
      chave: `q:${equipe.id}`, tela: "equipe", params: { id: equipe.id },
      colunas: [equipe.nome, equipe.id, equipe.codigo],
    }),
  });
}

function Detalhe(props) {
  const { id } = props.params;
  return h(Ficha, {
    ...props,
    consultas: [["equipe_consultar", { id }], ["equipe_vinculos_consultar", { id }]],
    montar: ({ equipe }, vinculos, falha) => {
      const alterar = { tela: "equipe-alteracao", requer: "equipe_atualizar",
        params: { id, codigo: equipe.codigo, nome: equipe.nome } };
      return {
        titulo: `EQUIPE: ${limpar(equipe.nome)}`,
        dados: [{ rotulo: "Nome", valor: equipe.nome, acao: alterar },
          { rotulo: "Código", valor: equipe.codigo, acao: alterar }, { rotulo: "Identificador", valor: equipe.id }],
        secoes: falha ? [{ chave: "vinculos", rotulo: "VÍNCULOS", erro: falha, itens: [] }]
          : secoesDaResposta("equipe", vinculos, { id, nome: equipe.nome }),
        acoes: [
          { chave: "com-papel", rotulo: "Adicionar integrante com papel habitual", tela: "equipe-integrante-inclusao",
            requer: "equipe_adicionar_integrante", params: { id } },
          { chave: "excluir", rotulo: "Excluir equipe", operacao: "equipe_excluir", parametros: { id },
            aviso: "Equipe excluída." },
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
    titulo: "CADASTRAR EQUIPE", id: "equipe_criar", ativo, somente: ["nome"],
    concluir: (resposta, enviados) => {
      const id = resposta.equipe?.id ?? enviados.id;
      depoisDeCadastrar(props, "Equipe cadastrada.", id,
        { tela: "equipe", params: { id, nome: resposta.equipe?.nome ?? enviados.nome } });
    },
    cancelar: () => voltar(),
  });
}

const Alteracao = (props) => formulario(props, "ALTERAR EQUIPE", "equipe_atualizar", "Equipe alterada.", {
  fixos: { id: props.params.id }, iniciais: { codigo: limpar(props.params.codigo), nome: limpar(props.params.nome) },
});

const Inclusao = (props) => formulario(props, "ADICIONAR INTEGRANTE", "equipe_adicionar_integrante",
  "Integrante adicionado.", { fixos: { id: props.params.id }, rotulos: { id: "Equipe" } });

/** TUI-04: equipes e seus integrantes. */
export const TELAS_EQUIPES = Object.freeze({
  "equipes-lista": Lista, equipe: Detalhe, "equipe-cadastro": Cadastro, "equipe-alteracao": Alteracao,
  "equipe-integrante-inclusao": Inclusao,
});
