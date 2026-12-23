import { createElement as h, useState } from "react";
import { Box, Text, useInput } from "ink";
import { FormularioOperacao, Menu, mover, passoDeFoco, Tela } from "./componentes.js";
import { useConsulta, useMutacao, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";

function Lista({ ativo, linhas, visao, aviso, lembrar, abrir, voltar }) {
  const { operacao } = useOperacoes();
  const inativas = visao.inativas === true;
  const { resposta, recarregar } = useConsulta("pessoa_listar", inativas ? { inativas: true } : {});
  const desfecho = resposta && classificar(resposta);
  const lida = desfecho?.tipo === "dados" || desfecho?.tipo === "vazio";
  const itens = lida ? [
    ...(operacao("pessoa_cadastrar") ? [{ chave: "+", rotulo: "+ Cadastrar pessoa" }] : []),
    ...resposta.pessoas.map((pessoa) => ({
      chave: `p:${pessoa.id}`, pessoa,
      rotulo: `${pessoa.nome} (${pessoa.id})${pessoa.ativa ? "" : " [inativa]"}`,
    })),
  ] : [];
  const cursor = Math.max(0, itens.findIndex(({ chave }) => chave === visao.selecionado));

  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (entrada === "r") return recarregar();
    if (entrada === "i") return lembrar({ inativas: !inativas, selecionado: undefined });
    if (!itens.length) return;
    const passo = passoDeFoco(tecla);
    if (passo) return lembrar({ selecionado: itens[mover(cursor, passo, itens.length)].chave });
    if (!tecla.return) return;
    const { pessoa } = itens[cursor];
    if (pessoa) return abrir("pessoa", { pessoa });
    abrir("pessoa-cadastro");
  }, { isActive: ativo });

  return h(Tela, { titulo: "PESSOAS", ajuda: "Setas/Tab: mover · Enter: abrir · i: inativas · r: recarregar · Esc: voltar" },
    h(Text, null, inativas ? "Ativas e inativas" : "Somente ativas"),
    aviso ? h(Text, null, aviso) : null,
    !desfecho ? h(Text, null, "Carregando…") : null,
    desfecho && !lida ? h(Text, null, `Não foi possível listar. ${desfecho.mensagem}`) : null,
    desfecho?.tipo === "vazio" ? h(Text, null, "Nenhuma pessoa cadastrada nesta lista.") : null,
    itens.length ? h(Menu, { itens, cursor, linhas }) : null);
}

function Detalhe({ ativo, params, aviso, abrir, voltar }) {
  const { pessoa } = params;
  const { operacao } = useOperacoes();
  const { resposta } = useConsulta("pessoa_consultar", { id: pessoa.id });
  const [cursor, setCursor] = useState(0);
  const [erro, setErro] = useState("");
  const { enviando, emVoo, enviar } = useMutacao();

  const desfecho = resposta && classificar(resposta);
  const lida = desfecho?.tipo === "dados";
  const atividade = pessoa.ativa
    ? { chave: "pessoa_inativar", rotulo: "Remover (inativar)", aviso: "Pessoa inativada." }
    : { chave: "pessoa_reativar", rotulo: "Reativar", aviso: "Pessoa reativada." };
  const itens = lida
    ? [{ chave: "pessoa_atualizar", rotulo: "Alterar nome" }, atividade].filter(({ chave }) => operacao(chave))
    : [];

  async function executar(acao) {
    setErro("");
    const recebido = classificar(await enviar(acao.chave, { id: pessoa.id }), { mutacao: true });
    if (recebido.tipo === "persistido") return voltar({ aviso: acao.aviso });
    setErro(recebido.mensagem);
  }

  useInput((_entrada, tecla) => {
    if (emVoo.current) return;
    if (tecla.escape) return voltar();
    if (!itens.length) return;
    const passo = passoDeFoco(tecla);
    if (passo) return setCursor((atual) => mover(atual, passo, itens.length));
    if (!tecla.return) return;
    const item = itens[cursor];
    if (item.chave === "pessoa_atualizar") return abrir("pessoa-alteracao", { pessoa: { ...pessoa, nome: resposta.pessoa.nome } });
    executar(item);
  }, { isActive: ativo });

  const lista = (valores) => valores?.length ? valores.map(limpar).join(", ") : "nenhum";
  return h(Tela, { titulo: "PESSOA", ajuda: "Setas/Tab: mover · Enter: executar · Esc: voltar" },
    !desfecho ? h(Text, null, "Carregando…") : null,
    desfecho && !lida ? h(Text, null, `Não foi possível consultar. ${desfecho.mensagem}`) : null,
    lida ? h(Box, { flexDirection: "column" },
      h(Text, null, `Identificador: ${limpar(resposta.pessoa.id)}`),
      h(Text, null, `Nome: ${limpar(resposta.pessoa.nome)}`),
      h(Text, null, `Situação: ${pessoa.ativa ? "ativa" : "inativa"}`),
      h(Text, null, `Papéis: ${lista(resposta.pessoa.papeis)}`),
      h(Text, null, `Equipamentos: ${lista(resposta.pessoa.equipamentos)}`)) : null,
    aviso ? h(Text, null, aviso) : null,
    enviando ? h(Text, null, "Enviando…") : null,
    erro ? h(Text, null, erro) : null,
    itens.length ? h(Menu, { itens, cursor }) : null);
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
