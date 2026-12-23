import { createElement as h, useState } from "react";
import { Text, useInput } from "ink";
import {
  Dados, DetalheAcoes, FormularioOperacao, indisponivel, ListaCadastro, Menu, Mensagem, mensagemDoDesfecho, mover,
  passoDeFoco, Quadro, Tela,
} from "./componentes.js";
import { useConsulta, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";

const DESCRITIVOS = [["cor", "Cor"], ["conexao", "Conexão"], ["modelo", "Modelo"], ["fabricante", "Fabricante"]];
const descritivos = (equipamento) => DESCRITIVOS.filter(([campo]) => equipamento[campo] !== undefined);

/** Ações de EQ-04 a EQ-07 ainda sem operação: aparecem, explicam o motivo e não fazem pedido. */
const SEM_PORTAS = [indisponivel("porta-incluir", "Adicionar porta"), indisponivel("porta-remover", "Remover porta")];
const SEM_RELACOES = [
  indisponivel("excluir", "Excluir equipamento"),
  indisponivel("conexoes", "Conexões entre portas e vias"),
  indisponivel("caminho", "Caminho de instalação"),
];

function Lista(props) {
  return h(ListaCadastro, {
    ...props, titulo: "EQUIPAMENTOS E CONEXÕES", consulta: "equipamento_listar", colecao: "equipamentos", filtro: "inativos",
    rotuloFiltro: { tecla: "inativos", ativos: "Somente ativos", todos: "Ativos e inativos" },
    vazio: "Nenhum equipamento cadastrado nesta lista.",
    criacao: { operacao: "equipamento_cadastrar", rotulo: "+ Cadastrar equipamento", tela: "equipamento-cadastro" },
    item: (equipamento) => ({
      chave: `e:${equipamento.id}`, tela: "equipamento", params: { equipamento },
      colunas: [equipamento.nome, equipamento.id, equipamento.tipo], marca: equipamento.ativo ? undefined : "[inativo]",
    }),
    rodape: SEM_RELACOES.slice(1),
  });
}

function Detalhe(props) {
  const { equipamento } = props.params;
  const { id } = equipamento;
  const situacao = equipamento.ativo
    ? { chave: "situacao", rotulo: "Inativar", operacao: "equipamento_inativar", aviso: "Equipamento inativado." }
    : { chave: "situacao", rotulo: "Reativar", operacao: "equipamento_reativar", aviso: "Equipamento reativado." };
  return h(DetalheAcoes, {
    ...props, titulo: "EQUIPAMENTO", consulta: "equipamento_consultar", parametros: { id },
    montar: ({ equipamento: lido }) => ({
      dados: [["Identificador", lido.id], ["Nome", lido.nome], ["Tipo", lido.tipo],
        ...descritivos(lido).map(([campo, rotulo]) => [rotulo, lido[campo]]),
        ["Situação", equipamento.ativo ? "ativo" : "inativo"],
        ...lido.portas.map((porta) => [`Porta ${porta.codigo}`, `${porta.nome} (${porta.funcaoAudio})`])],
      itens: [
        { chave: "alterar", rotulo: "Alterar dados", operacao: "equipamento_atualizar",
          tela: "equipamento-alteracao", params: { equipamento: { ...equipamento, ...lido } } },
        ...lido.portas.map((porta) => ({
          chave: `porta:${porta.codigo}`, rotulo: `Alterar porta ${porta.codigo}`, operacao: "equipamento_atualizar_porta",
          tela: "equipamento-porta", params: { equipamento, porta },
        })),
        { chave: "conexao", rotulo: "Conexão de rede (mesa)", operacao: "conexao_mesa_consultar",
          tela: "equipamento-conexao", params: { equipamento } },
        { chave: "vinculos", rotulo: "Entrada na mesa", operacao: "vinculo_entrada_consultar",
          tela: "equipamento-vinculos", params: { equipamento: { ...equipamento, portas: lido.portas } } },
        { ...situacao, parametros: { id } },
        ...SEM_PORTAS, ...SEM_RELACOES,
      ],
    }),
  });
}

function Cadastro({ ativo, voltar }) {
  return h(FormularioOperacao, {
    titulo: "CADASTRAR EQUIPAMENTO", id: "equipamento_cadastrar", ativo,
    concluir: () => voltar({ aviso: "Equipamento cadastrado." }),
    cancelar: () => voltar(),
  });
}

function Alteracao({ ativo, params, voltar }) {
  const { equipamento } = params;
  return h(FormularioOperacao, {
    titulo: "ALTERAR EQUIPAMENTO", id: "equipamento_atualizar", ativo,
    fixos: { id: equipamento.id },
    iniciais: { nome: limpar(equipamento.nome), tipo: limpar(equipamento.tipo),
      ...Object.fromEntries(descritivos(equipamento).map(([campo]) => [campo, limpar(equipamento[campo])])) },
    concluir: () => voltar({ aviso: "Equipamento alterado." }),
    cancelar: () => voltar(),
  });
}

function Porta({ ativo, params, voltar }) {
  const { equipamento, porta } = params;
  return h(FormularioOperacao, {
    titulo: "ALTERAR PORTA", id: "equipamento_atualizar_porta", ativo,
    fixos: { id: equipamento.id, porta: porta.codigo },
    iniciais: { nome: limpar(porta.nome), "funcao-audio": porta.funcaoAudio },
    concluir: () => voltar({ aviso: "Porta alterada." }),
    cancelar: () => voltar(),
  });
}

/** Configuração de rede cadastrada para a mesa. Cadastro não comprova presença nem ligação. */
function Conexao({ ativo, params, aviso, abrir, voltar }) {
  const { equipamento } = params;
  const { operacao } = useOperacoes();
  const { resposta, recarregar } = useConsulta("conexao_mesa_consultar", { mesa: equipamento.id });
  const desfecho = resposta && classificar(resposta);
  const conexao = desfecho?.tipo === "dados" ? resposta.conexao : undefined;
  const ausente = desfecho?.tipo === "ausente";
  const acao = (conexao || ausente) && operacao("conexao_mesa_salvar")
    ? { chave: "salvar", rotulo: conexao ? "Alterar conexão" : "+ Cadastrar conexão" }
    : undefined;

  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (entrada === "r") return recarregar();
    if (tecla.return && acao) abrir("equipamento-conexao-alteracao", { equipamento, conexao });
  }, { isActive: ativo });

  const falhou = desfecho && !conexao && !ausente;
  return h(Tela, {
    teclas: falhou ? "r: tentar de novo · Esc: voltar" : "Enter: executar · r: recarregar · Esc: voltar",
    mensagens: [aviso],
  },
  h(Quadro, { titulo: "CONEXÃO DE REDE DA MESA" },
    h(Dados, { linhas: [["Equipamento", equipamento.id], ...(conexao ? [["Endereço", conexao.endereco],
      ["Adapter", conexao.adapter], ["Revisão", String(conexao.revisao)]] : [])] }),
    !desfecho ? h(Text, null, "Carregando…") : null,
    ausente ? h(Text, null,
      "Nenhuma conexão cadastrada. A aplicação só aceita equipamento ativo do tipo mesa ou mesa_digital.") : null,
    falhou ? h(Mensagem, { ...mensagemDoDesfecho(desfecho), texto: `Não foi possível consultar. ${desfecho.mensagem}` }) : null),
  acao ? h(Menu, { itens: [acao], cursor: 0 }) : null);
}

function AlteracaoConexao({ ativo, params, voltar }) {
  const { equipamento, conexao } = params;
  return h(FormularioOperacao, {
    titulo: "SALVAR CONEXÃO DA MESA", id: "conexao_mesa_salvar", ativo,
    // A revisão é a da consulta: se o cadastro mudar nesse intervalo, a aplicação responde conflito.
    fixos: { mesa: equipamento.id, revisao: conexao?.revisao ?? 0 },
    iniciais: { endereco: limpar(conexao?.endereco ?? ""), adapter: conexao?.adapter ?? "" },
    concluir: () => voltar({ aviso: "Conexão salva." }),
    cancelar: () => voltar(),
  });
}

const SITUACOES = {
  sem_patch: "sem patch confirmado na mesa",
  sem_entrada: "só canais informados, sem entrada",
  entrada_sem_rota: "nenhuma rota do patch usa a entrada",
  confere: "confere com o patch",
  divergente: "diverge do patch",
};
const canais = (lista) => (lista?.length ? lista.join(", ") : "nenhum");
const ehMesa = ({ tipo }) => tipo === "mesa" || tipo === "mesa_digital";

/** Vínculo de uma porta em pares de rótulo e valor. */
function linhasDoVinculo(porta, vinculo) {
  const titulo = [`Porta ${porta.codigo}`, `${porta.nome} (${porta.funcaoAudio ?? "função não informada"})`];
  if (!vinculo) return [titulo, ["  Vínculo", "sem vínculo"]];
  return [titulo,
    ["  Entrada física", String(vinculo.entradaFisica ?? "não informada")],
    ["  Canais informados", canais(vinculo.canaisMesaInformados)],
    ["  Canais do patch", vinculo.canaisPatch === null ? "sem patch" : canais(vinculo.canaisPatch)],
    ["  Situação", SITUACOES[vinculo.situacao] ?? vinculo.situacao]];
}

/**
 * Vista "Entrada na mesa": a mesa sai da lista de equipamentos; com mais de uma, o operador escolhe.
 * A aplicação decide qual mesa e qual porta valem.
 */
function Vinculos(props) {
  const { ativo, aviso, visao, lembrar, voltar } = props;
  const { resposta, recarregar } = useConsulta("equipamento_listar", {});
  const desfecho = resposta && classificar(resposta);
  const mesas = desfecho?.tipo === "dados" ? resposta.equipamentos.filter(ehMesa) : [];
  const mesa = visao.mesa ?? (mesas.length === 1 ? mesas[0].id : undefined);
  const [cursor, setCursor] = useState(0);

  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (entrada === "r") return recarregar();
    if (!mesas.length) return;
    const passo = passoDeFoco(tecla);
    if (passo) return setCursor((atual) => mover(atual, passo, mesas.length));
    if (tecla.return) lembrar({ mesa: mesas[cursor].id });
  }, { isActive: ativo && !mesa });

  if (mesa) return h(VinculosDaMesa, { ...props, mesa });
  const lida = desfecho?.tipo === "dados" || desfecho?.tipo === "vazio";
  return h(Tela, {
    teclas: mesas.length ? "Setas/Tab: mover · Enter: escolher · r: recarregar · Esc: voltar"
      : "r: tentar de novo · Esc: voltar",
    mensagens: [aviso],
  }, h(Quadro, { titulo: "ENTRADA NA MESA" },
    !desfecho ? h(Text, null, "Carregando…") : null,
    desfecho && !lida ? h(Mensagem, { tipo: "erro", texto: `Não foi possível consultar. ${desfecho.mensagem}` }) : null,
    lida && !mesas.length ? h(Text, null, "Nenhuma mesa ativa cadastrada.") : null,
    mesas.length ? h(Text, null, "Escolha a mesa.") : null),
  mesas.length ? h(Menu, { itens: mesas.map(({ id, nome }) => ({ chave: id, rotulo: `${nome} (${id})` })), cursor }) : null);
}

function VinculosDaMesa(props) {
  const { mesa, params: { equipamento } } = props;
  return h(DetalheAcoes, {
    ...props, titulo: "ENTRADA NA MESA", consulta: "vinculo_entrada_consultar", parametros: { mesa },
    montar: ({ revisao, vinculos }) => {
      const proprios = vinculos.filter((item) => item.equipamento === equipamento.id);
      const portas = equipamento.portas.map((porta) => ({ porta, vinculo: proprios.find((item) => item.porta === porta.codigo) }));
      const semPorta = proprios.filter((item) => item.porta === undefined);
      return {
        dados: [["Equipamento", equipamento.id], ["Mesa", mesa], ["Revisão", String(revisao)],
          ...portas.flatMap(({ porta, vinculo }) => linhasDoVinculo(porta, vinculo)),
          ...semPorta.map((item) => `Canais informados sem porta: ${canais(item.canaisMesaInformados)}.`),
          "Declaração de cadastro: não comprova cabo, sinal ou roteamento."],
        itens: [
          ...portas.map(({ porta, vinculo }) => ({
            chave: `definir:${porta.codigo}`, operacao: "vinculo_entrada_definir",
            rotulo: `${vinculo ? "Alterar vínculo" : "Definir entrada"} da porta ${porta.codigo}`,
            tela: "equipamento-vinculo", params: { equipamento, mesa, porta, vinculo, revisao },
          })),
          ...portas.filter(({ vinculo }) => vinculo).map(({ porta }) => ({
            chave: `remover:${porta.codigo}`, rotulo: `Remover vínculo da porta ${porta.codigo}`,
            operacao: "vinculo_entrada_remover", aviso: "Vínculo removido.",
            parametros: { mesa, equipamento: equipamento.id, porta: porta.codigo, revisao },
          })),
        ],
      };
    },
  });
}

function Vinculo({ ativo, params, voltar }) {
  const { equipamento, mesa, porta, vinculo, revisao } = params;
  const informados = vinculo?.canaisMesaInformados ?? [];
  return h(FormularioOperacao, {
    titulo: "VÍNCULO COM A ENTRADA", id: "vinculo_entrada_definir", ativo,
    // A revisão é a da consulta: se os vínculos mudarem nesse intervalo, a aplicação responde conflito.
    fixos: { mesa, equipamento: equipamento.id, porta: porta.codigo, revisao },
    // Os valores enviados substituem o vínculo: o formulário parte do que já está declarado.
    iniciais: { entrada: String(vinculo?.entradaFisica ?? ""), canal: informados.length === 1 ? String(informados[0]) : "" },
    orientacao: informados.length > 1
      ? `Informe a entrada, o canal ou os dois. Os canais atuais (${canais(informados)}) serão substituídos.`
      : "Informe a entrada, o canal ou os dois.",
    concluir: ({ estado }) => voltar({ aviso: estado === "inalterado" ? "Nada mudou no vínculo." : "Vínculo salvo." }),
    cancelar: () => voltar(),
  });
}

/** TUI-03: equipamentos, suas portas, a conexão de rede da mesa e o vínculo com as entradas. */
export const TELAS_EQUIPAMENTOS = Object.freeze({
  equipamentos: Lista, equipamento: Detalhe, "equipamento-cadastro": Cadastro, "equipamento-alteracao": Alteracao,
  "equipamento-porta": Porta, "equipamento-conexao": Conexao, "equipamento-conexao-alteracao": AlteracaoConexao,
  "equipamento-vinculos": Vinculos, "equipamento-vinculo": Vinculo,
});
