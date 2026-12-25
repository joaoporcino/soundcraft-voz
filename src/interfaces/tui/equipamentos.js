import { createElement as h, useState } from "react";
import { Text, useInput } from "ink";
import {
  DetalheAcoes, indisponivel, ListaCadastro, Menu, Mensagem, mensagemDoDesfecho, mover, passoDeFoco, Quadro, Tela, useLayout,
} from "./componentes.js";
import { Ficha } from "./ficha.js";
import { depoisDeCadastrar, FormularioOperacao } from "./formulario.js";
import { celula, secaoDeFalha, secoesDaFicha } from "./relacoes.js";
import { useConsulta, } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";

const DESCRITIVOS = [["cor", "Cor"], ["conexao", "Conexão"], ["modelo", "Modelo"], ["fabricante", "Fabricante"]];
const descritivos = (equipamento) => DESCRITIVOS.filter(([campo]) => equipamento[campo] !== undefined);

/** Ações de EQ-04 a EQ-07 ainda sem operação: aparecem, explicam o motivo e não fazem pedido. */
const SEM_PORTAS = [indisponivel("porta-incluir", "Adicionar porta"), indisponivel("porta-remover", "Remover porta")];
const SEM_RELACOES = [
  indisponivel("excluir", "Excluir equipamento"),
  indisponivel("vias", "Vias internas"),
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

const ehMesa = ({ tipo }) => tipo === "mesa" || tipo === "mesa_digital";

const LIGACOES = ["entradaMesa", "fontesDaMesa", "retornoMesa", "retornosDaMesa", "conexoes"];
const embutidaDe = (vinculos, chave) => vinculos?.secoes.find((secao) => secao.chave === chave);

/** Portas: instâncias embutidas do equipamento; a porta ligada é uma referência a outro equipamento. */
function tabelaDePortas(equipamento, portas, vinculos) {
  const lidas = embutidaDe(vinculos, "portas");
  const ligada = (codigo) => {
    const item = lidas?.itens.find(({ id }) => id === codigo);
    return lidas ? (item && limpar(celula(item, "ligada"))) || "sem conexão" : "não consultada";
  };
  return {
    chave: "portas", rotulo: "PORTAS", total: portas.length, vazio: "Nenhuma porta.",
    cabecalho: ["Nome", "Função", "Porta ligada"],
    itens: portas.map((porta) => ({
      chave: porta.codigo,
      colunas: [porta.nome, porta.funcaoAudio ?? "função não informada", ligada(porta.codigo)],
      acao: { tela: "equipamento-porta", requer: "equipamento_atualizar_porta", verbo: "alterar",
        params: { equipamento, porta } },
    })),
    adicionar: { rotulo: "+ Adicionar porta (indisponível)", acao: SEM_PORTAS[0] },
  };
}

/** Conexão de rede da mesa: instância embutida única, com os campos à vista. Cadastro não comprova presença. */
function redeDaMesa(equipamento, secao) {
  const [item] = secao.itens;
  const editar = { tela: "equipamento-conexao-alteracao", requer: "conexao_mesa_salvar", verbo: "alterar",
    params: { equipamento } };
  return { chave: secao.chave, rotulo: "CONEXÃO DE REDE DA MESA", campos: [
    { rotulo: "Endereço", valor: item ? celula(item, "endereco") : "não cadastrado", acao: editar },
    { rotulo: "Adapter", valor: item ? celula(item, "adapter") : "não cadastrado", acao: editar },
  ] };
}

function Detalhe(props) {
  const { equipamento } = props.params;
  const { id } = equipamento;
  return h(Ficha, {
    ...props,
    consultas: [["equipamento_consultar", { id }], ["equipamento_vinculos_consultar", { id }]],
    montar: ({ equipamento: lido }, vinculos, falha) => {
      const ativo = vinculos?.ativo ?? equipamento.ativo;
      const atual = { ...equipamento, ...lido, ativo };
      const alterar = { tela: "equipamento-alteracao", requer: "equipamento_atualizar", params: { equipamento: atual } };
      const situacao = ativo === undefined ? [] : [ativo
        ? { chave: "situacao", rotulo: "Inativar", operacao: "equipamento_inativar", parametros: { id },
          aviso: "Equipamento inativado." }
        : { chave: "situacao", rotulo: "Reativar", operacao: "equipamento_reativar", parametros: { id },
          aviso: "Equipamento reativado." }];
      const portas = tabelaDePortas(atual, lido.portas, vinculos);
      const rede = embutidaDe(vinculos, "conexaoRede");
      // Só a mesa tem equipamentos ligados a ela; nos demais a lista vazia não diz nada.
      const semFontes = !embutidaDe(vinculos, "fontesDaMesa")?.itens.length;
      const semRetornos = !embutidaDe(vinculos, "retornosDaMesa")?.itens.length;
      const secoes = falha ? [secaoDeFalha(falha)] : secoesDaFicha(vinculos, { id, nome: lido.nome }, {
        contexto: { equipamento: atual },
        proprias: { portas: null, ...(rede ? { conexaoRede: redeDaMesa(atual, rede) } : {}),
          ...(!ehMesa(lido) && semFontes ? { fontesDaMesa: null } : {}),
          // A mesa não é equipamento de retorno.
          ...(ehMesa(lido) ? { retornoMesa: null } : {}), ...(semRetornos ? { retornosDaMesa: null } : {}) },
      });
      return {
        titulo: `EQUIPAMENTO: ${limpar(lido.nome)}`,
        dados: [
          { rotulo: "Nome", valor: lido.nome, acao: alterar },
          { rotulo: "Tipo", valor: lido.tipo, acao: alterar },
          ...descritivos(lido).map(([campo, rotulo]) => ({ rotulo, valor: lido[campo], acao: alterar })),
          { rotulo: "Identificador", valor: lido.id },
          { rotulo: "Situação", valor: ativo === undefined ? "não informada" : ativo ? "ativo" : "inativo" },
        ],
        // As portas vêm antes das ligações e da rede.
        secoes: [...secoes.filter(({ chave }) => !LIGACOES.includes(chave) && chave !== "conexaoRede"), portas,
          ...secoes.filter(({ chave }) => LIGACOES.includes(chave) || chave === "conexaoRede")],
        acoes: [...situacao, ...SEM_PORTAS.slice(1), ...SEM_RELACOES],
      };
    },
  });
}

function Cadastro(props) {
  const { ativo, voltar } = props;
  return h(FormularioOperacao, {
    titulo: "CADASTRAR EQUIPAMENTO", id: "equipamento_cadastrar", ativo,
    somente: ["tipo", "nome", "porta", "funcao-audio"],
    concluir: (resposta, enviados) => {
      const id = resposta.equipamento?.id ?? enviados.id;
      depoisDeCadastrar(props, "Equipamento cadastrado.", id, { tela: "equipamento", params: { equipamento: {
        id, nome: resposta.equipamento?.nome ?? enviados.nome, tipo: enviados.tipo, ativo: true } } });
    },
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

const RECUSAS_DE_CONEXAO = {
  endereco_invalido: {
    endereco: "Informe o IP ou o nome da mesa, sem ws:// nem barras, com porta opcional. Exemplo: 127.0.0.1:8080",
  },
};

/** Configuração de rede cadastrada para a mesa. A ficha não traz a revisão: o formulário a consulta. */
function AlteracaoConexao({ ativo, params, voltar }) {
  const { equipamento } = params;
  const { resposta, recarregar } = useConsulta("conexao_mesa_consultar", { mesa: equipamento.id });
  const desfecho = resposta && classificar(resposta);
  const conexao = desfecho?.tipo === "dados" ? resposta.conexao : undefined;
  const pronta = Boolean(conexao) || desfecho?.tipo === "ausente";

  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (entrada === "r") return recarregar();
    return undefined;
  }, { isActive: ativo && !pronta });

  if (!pronta) {
    return h(Tela, { teclas: desfecho ? "r: tentar de novo · Esc: voltar" : "Esc: voltar" },
      h(Quadro, { titulo: "SALVAR CONEXÃO DA MESA" }, desfecho
        ? h(Mensagem, { ...mensagemDoDesfecho(desfecho), texto: `Não foi possível consultar. ${desfecho.mensagem}` })
        : h(Text, null, "Carregando…")));
  }
  return h(FormularioOperacao, {
    titulo: "SALVAR CONEXÃO DA MESA", id: "conexao_mesa_salvar", ativo, recusas: RECUSAS_DE_CONEXAO,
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
 * Vistas "Entrada na mesa" e "Retorno na mesa": a mesa sai da lista de equipamentos; com mais de uma, o
 * operador escolhe. A aplicação decide qual mesa e qual porta valem.
 */
function VistaDaMesa(props) {
  const { ativo, aviso, visao, lembrar, voltar, titulo, Conteudo } = props;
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

  if (mesa) return h(Conteudo, { ...props, mesa });
  const lida = desfecho?.tipo === "dados" || desfecho?.tipo === "vazio";
  return h(Tela, {
    teclas: mesas.length ? "Setas/Tab: mover · Enter: escolher · r: recarregar · Esc: voltar"
      : "r: tentar de novo · Esc: voltar",
    mensagens: [aviso],
  }, h(Quadro, { titulo },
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

const Vinculos = (props) => h(VistaDaMesa, { ...props, titulo: "ENTRADA NA MESA", Conteudo: VinculosDaMesa });

function RetornoDaMesa(props) {
  const { mesa, params: { equipamento } } = props;
  return h(DetalheAcoes, {
    ...props, titulo: "RETORNO NA MESA", consulta: "vinculo_retorno_consultar", parametros: { mesa },
    montar: ({ revisao, vinculos }) => {
      const vinculo = vinculos.find((item) => item.equipamento === equipamento.id);
      return {
        dados: [["Equipamento", equipamento.id], ["Mesa", mesa], ["Revisão", String(revisao)],
          ["Auxiliares", vinculo ? vinculo.auxiliares.join(", ") : "sem vínculo"],
          "Declaração de cadastro: não comprova cabo, sinal ou roteamento."],
        itens: [
          { chave: "definir", operacao: "vinculo_retorno_definir",
            rotulo: vinculo ? "Alterar vínculo de retorno" : "Definir retorno",
            tela: "equipamento-retorno", params: { equipamento, mesa, vinculo, revisao } },
          ...(vinculo ? [{ chave: "remover", rotulo: "Remover vínculo de retorno", operacao: "vinculo_retorno_remover",
            aviso: "Vínculo removido.", parametros: { mesa, equipamento: equipamento.id, revisao } }] : []),
        ],
      };
    },
  });
}

const Retornos = (props) => h(VistaDaMesa, { ...props, titulo: "RETORNO NA MESA", Conteudo: RetornoDaMesa });

const RECUSAS_DO_RETORNO = {
  equipamento_invalido: "Recusado: este equipamento não recebe retorno: ele precisa estar ativo e ter porta de entrada, "
    + "de entrada e saída ou sem função cadastrada.",
  alteracao_invalida: "Recusado: informe um auxiliar de 1 a 10 e, no estéreo, outro diferente.",
};

function Retorno({ ativo, params, voltar }) {
  const { equipamento, mesa, vinculo, revisao } = params;
  const [primeiro, segundo] = vinculo?.auxiliares ?? [];
  return h(FormularioOperacao, {
    titulo: "VÍNCULO DE RETORNO", id: "vinculo_retorno_definir", ativo,
    fixos: { mesa, equipamento: equipamento.id, revisao },
    iniciais: { auxiliar: String(primeiro ?? ""), "auxiliar-direito": String(segundo ?? "") },
    orientacao: "Informe o auxiliar da mesa. O segundo é só do retorno estéreo.",
    explicar: ({ motivo } = {}) => RECUSAS_DO_RETORNO[motivo],
    concluir: ({ estado }) => voltar({ aviso: estado === "inalterado" ? "Nada mudou no vínculo." : "Vínculo salvo." }),
    cancelar: () => voltar(),
  });
}

const SENTIDOS = {
  A_para_B: "de A para B", B_para_A: "de B para A", bidirecional: "bidirecional", desconhecido: "desconhecido",
};
const rotuloDaPonta = ({ nome, equipamento, nomePorta, ativo }) =>
  `${nome} (${equipamento}) · ${nomePorta}${ativo ? "" : " [inativo]"}`;

/** Conexões externas das portas do equipamento; registro da instalação, sem comando na mesa. */
function Portas(props) {
  const { params: { equipamento } } = props;
  const { id } = equipamento;
  return h(DetalheAcoes, {
    ...props, titulo: "CONEXÕES ENTRE PORTAS", consulta: "conexao_portas_consultar", parametros: { equipamento: id },
    montar: ({ conexoes }) => {
      const portas = equipamento.portas.map((porta) => ({ porta, ligadas: conexoes.flatMap((conexao) => {
        const { extremidadeA: a, extremidadeB: b } = conexao;
        const outras = [];
        if (a.equipamento === id && a.porta === porta.codigo) outras.push({ conexao, outra: b });
        if (b.equipamento === id && b.porta === porta.codigo) outras.push({ conexao, outra: a });
        return outras;
      }) }));
      return {
        dados: [["Equipamento", id], ...portas.flatMap(({ porta, ligadas }) => (ligadas.length
          ? ligadas.map(({ conexao, outra }) => [`Porta ${porta.codigo}`,
            `${rotuloDaPonta(outra)} · sentido ${SENTIDOS[conexao.sentidoSinal]} (A é ${conexao.extremidadeA.equipamento} · ${conexao.extremidadeA.porta})`])
          : [[`Porta ${porta.codigo}`, "sem conexão"]])),
        "Registro da instalação: não comprova cabo, sinal nem muda a mesa."],
        itens: portas.flatMap(({ porta, ligadas }) => (ligadas.length
          ? ligadas.map(({ conexao: { extremidadeA: a, extremidadeB: b }, outra }) => ({
            chave: `desligar:${porta.codigo}:${outra.equipamento}:${outra.porta}`,
            rotulo: `Desconectar a porta ${porta.codigo} de ${outra.equipamento} · ${outra.porta}`,
            operacao: "conexao_portas_desconectar", aviso: "Portas desconectadas.",
            parametros: { "equipamento-a": a.equipamento, "porta-a": a.porta,
              "equipamento-b": b.equipamento, "porta-b": b.porta },
          }))
          : [{ chave: `ligar:${porta.codigo}`, rotulo: `Conectar a porta ${porta.codigo}`,
            operacao: "conexao_portas_conectar", tela: "equipamento-ligar", params: { equipamento, porta } }])),
      };
    },
  });
}

/** Lista simples de escolha, com os estados de consulta; Esc volta ao passo anterior. */
function Escolha({ ativo, consulta, parametros, montar, orientacao, voltar, escolher }) {
  const { resposta, recarregar } = useConsulta(consulta, parametros);
  const { linhas } = useLayout();
  const [cursor, setCursor] = useState(0);
  const desfecho = resposta && classificar(resposta);
  const itens = desfecho?.tipo === "dados" || desfecho?.tipo === "vazio" ? montar(resposta) : undefined;
  const atual = Math.min(cursor, (itens?.length ?? 0) - 1);

  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (entrada === "r") return recarregar();
    if (!itens?.length) return;
    const passo = passoDeFoco(tecla);
    if (passo) return setCursor(mover(atual, passo, itens.length));
    if (tecla.return) escolher(itens[atual].chave);
  }, { isActive: ativo });

  return h(Tela, { teclas: "Setas/Tab: mover · Enter: escolher · r: recarregar · Esc: voltar" },
    h(Quadro, { titulo: "CONECTAR PORTAS" },
      h(Text, null, orientacao),
      !desfecho ? h(Text, null, "Carregando…") : null,
      desfecho && !itens ? h(Mensagem, { tipo: "erro", texto: `Não foi possível consultar. ${desfecho.mensagem}` }) : null),
    itens?.length ? h(Menu, { itens, cursor: atual, linhas: Math.max(3, linhas - 10) }) : null);
}

/** Origem fixa; o destino sai de listas: equipamento, porta e, por fim, o sentido opcional. */
function Ligar(props) {
  const { ativo, params: { equipamento, porta }, visao, lembrar, voltar } = props;
  const { destino, portaDestino } = visao;
  const origem = `Porta ${porta.codigo} de ${equipamento.id}.`;

  if (destino === undefined) {
    return h(Escolha, {
      key: "equipamento", ativo, consulta: "equipamento_listar", parametros: {}, voltar,
      orientacao: `${origem} Escolha o equipamento de destino.`, escolher: (id) => lembrar({ destino: id }),
      montar: ({ equipamentos }) => equipamentos.map(({ id, nome }) => ({ chave: id, rotulo: `${nome} (${id})` })),
    });
  }
  if (portaDestino === undefined) {
    return h(Escolha, {
      key: "porta", ativo, consulta: "equipamento_consultar", parametros: { id: destino },
      voltar: () => lembrar({ destino: undefined }),
      orientacao: `${origem} Escolha a porta de ${destino}.`, escolher: (codigo) => lembrar({ portaDestino: codigo }),
      montar: ({ equipamento: lido }) => lido.portas
        .filter(({ codigo }) => lido.id !== equipamento.id || codigo !== porta.codigo)
        .map(({ codigo, nome }) => ({ chave: codigo, rotulo: `${nome} (${codigo})` })),
    });
  }
  return h(FormularioOperacao, {
    titulo: "CONECTAR PORTAS", id: "conexao_portas_conectar", ativo,
    fixos: { "equipamento-a": equipamento.id, "porta-a": porta.codigo, "equipamento-b": destino, "porta-b": portaDestino },
    orientacao: "A é a porta de origem e B a de destino. Sem escolher, o sentido fica desconhecido.",
    concluir: () => voltar({ aviso: "Portas conectadas." }),
    cancelar: () => lembrar({ portaDestino: undefined }),
  });
}

/** TUI-03: equipamentos, suas portas e conexões, a rede da mesa e os vínculos de entrada e retorno. */
export const TELAS_EQUIPAMENTOS = Object.freeze({
  equipamentos: Lista, equipamento: Detalhe, "equipamento-cadastro": Cadastro, "equipamento-alteracao": Alteracao,
  "equipamento-porta": Porta, "equipamento-conexao-alteracao": AlteracaoConexao,
  "equipamento-vinculos": Vinculos, "equipamento-vinculo": Vinculo,
  "equipamento-retornos": Retornos, "equipamento-retorno": Retorno,
  "equipamento-portas": Portas, "equipamento-ligar": Ligar,
});
