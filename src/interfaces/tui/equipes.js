import { createElement as h } from "react";
import { DetalheAcoes, FormularioOperacao, indisponivel, ListaCadastro } from "./componentes.js";
import { limpar } from "./desfechos.js";

const SEM_PAPEIS = indisponivel("papeis", "Alterar papéis habituais");
const nomes = (lista) => lista.length ? lista.join(", ") : "nenhum";

function Lista(props) {
  return h(ListaCadastro, {
    ...props, titulo: "EQUIPES", consulta: "equipe_listar", colecao: "equipes",
    vazio: "Nenhuma equipe cadastrada.",
    criacao: { operacao: "equipe_criar", rotulo: "+ Cadastrar equipe", tela: "equipe-cadastro" },
    item: (equipe) => ({
      chave: `q:${equipe.id}`, tela: "equipe", params: { id: equipe.id },
      rotulo: `${equipe.nome} (${equipe.id}) - ${equipe.codigo}`,
    }),
  });
}

/** Detalhe, lista de integrantes e integrante partem da mesma consulta. */
const consultar = (props, titulo, montar) => h(DetalheAcoes, {
  ...props, titulo, consulta: "equipe_consultar", parametros: { id: props.params.id },
  montar: ({ equipe }) => montar(equipe),
});

function Detalhe(props) {
  const { id } = props.params;
  return consultar(props, "EQUIPE", (equipe) => ({
    linhas: [`Identificador: ${equipe.id}`, `Código: ${equipe.codigo}`, `Nome: ${equipe.nome}`,
      `Integrantes: ${equipe.integrantes.length}`],
    itens: [
      { chave: "integrantes", rotulo: "Integrantes", tela: "equipe-integrantes", params: { id } },
      { chave: "alterar", rotulo: "Alterar código e nome", tela: "equipe-alteracao",
        params: { id, codigo: equipe.codigo, nome: equipe.nome } },
      { chave: "excluir", rotulo: "Excluir equipe", operacao: "equipe_excluir", parametros: { id },
        aviso: "Equipe excluída." },
    ],
  }));
}

function Integrantes(props) {
  const { id } = props.params;
  return consultar(props, "INTEGRANTES DA EQUIPE", ({ integrantes }) => ({
    linhas: [`Equipe: ${id}`, ...(integrantes.length ? [] : ["Nenhum integrante nesta equipe."])],
    itens: [
      { chave: "+", rotulo: "+ Adicionar integrante", tela: "equipe-integrante-inclusao", params: { id } },
      ...integrantes.map(({ pessoa, papeis }) => ({
        chave: `i:${pessoa}`, rotulo: `${pessoa} - papéis: ${nomes(papeis)}`,
        tela: "equipe-integrante", params: { id, pessoa },
      })),
    ],
  }));
}

function Integrante(props) {
  const { id, pessoa } = props.params;
  return consultar(props, "INTEGRANTE DA EQUIPE", ({ integrantes }) => {
    const integrante = integrantes.find((item) => item.pessoa === pessoa);
    if (!integrante) return { linhas: ["Integrante não encontrado nesta equipe."], itens: [] };
    return {
      linhas: [`Equipe: ${id}`, `Pessoa: ${pessoa}`, `Papéis habituais: ${nomes(integrante.papeis)}`],
      itens: [
        { chave: "remover", rotulo: "Remover da equipe", operacao: "equipe_remover_integrante",
          parametros: { id, pessoa }, aviso: "Integrante removido." },
        SEM_PAPEIS,
      ],
    };
  });
}

const formulario = (props, titulo, id, aviso, extras) => h(FormularioOperacao, {
  titulo, id, ativo: props.ativo, ...extras,
  concluir: () => props.voltar({ aviso }), cancelar: () => props.voltar(),
});

const Cadastro = (props) => formulario(props, "CADASTRAR EQUIPE", "equipe_criar", "Equipe cadastrada.");

const Alteracao = (props) => formulario(props, "ALTERAR EQUIPE", "equipe_atualizar", "Equipe alterada.", {
  fixos: { id: props.params.id }, iniciais: { codigo: limpar(props.params.codigo), nome: limpar(props.params.nome) },
});

const Inclusao = (props) => formulario(props, "ADICIONAR INTEGRANTE", "equipe_adicionar_integrante",
  "Integrante adicionado.", { fixos: { id: props.params.id }, rotulos: { id: "Equipe" } });

/** TUI-04: equipes e seus integrantes. */
export const TELAS_EQUIPES = Object.freeze({
  "equipes-lista": Lista, equipe: Detalhe, "equipe-cadastro": Cadastro, "equipe-alteracao": Alteracao,
  "equipe-integrantes": Integrantes, "equipe-integrante": Integrante, "equipe-integrante-inclusao": Inclusao,
});
