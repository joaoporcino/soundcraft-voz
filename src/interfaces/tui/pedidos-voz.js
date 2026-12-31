import { createElement as h, useState } from "react";
import { Box, Text, useInput } from "ink";
import { Dados, ListaCadastro, Mensagem, Quadro, Tela, useLayout } from "./componentes.js";
import { useConsulta, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";

const OPERACAO = "historico_consultar_piloto";
const RESUMIR = "comandos_voz_resumir";
export const LIMITE_PEDIDOS = 200;
/** Contexto reservado dos pedidos feitos sem evento; não aparece em `evento_listar`. */
const EVENTO_PADRAO = "evento-padrao";

const RESULTADOS = {
  concluido: "concluído", recusado: "recusado", duvida: "ficou em dúvida", falha: "falhou",
  evento_trocado: "evento trocado", observado: "aplicado", sem_alteracao: "sem alteração",
  aplicado_simulado: "aplicado na simulação", resultado_desconhecido: "não se sabe se foi aplicado",
  cancelado: "cancelado", conflito: "conflito", selecao_necessaria: "faltou escolher o alvo",
};
const MOTIVOS = {
  negado: "a pessoa não tem permissão", acesso_negado: "a pessoa não tem permissão",
  nome_duplicado: "já existe um cadastro com este nome", entrada_ocupada: "a entrada já está ocupada",
  via_ocupada: "a via já está ocupada", duvida: "faltou certeza sobre o pedido", incompleto: "faltou informação",
  acao_indefinida: "não identifiquei a ação", alvo_indefinido: "não identifiquei o canal ou a saída",
  valor_indefinido: "faltou o valor", confianca_baixa: "o pedido não foi entendido com segurança",
  pedido_ambiguo: "o que foi entendido não bateu com o que foi dito", rotulo_ambiguo: "há dois alvos com o mesmo nome",
  tipo_do_pedido_indefinido: "não ficou claro se era som ou cadastro",
  pergunta_nao_reconhecida: "não entendi a pergunta sobre a mesa",
  referencia_ambigua: "o nome dito serve para mais de um cadastro",
  referencia_invalida: "o cadastro citado não foi encontrado",
  resultado_desconhecido: "não se sabe se a gravação aconteceu; confira o cadastro antes de repetir",
  falha_execucao: "a execução falhou", plano_invalido: "o pedido não foi entendido",
  recusa_sem_motivo: "recusado sem motivo informado", conflito_revisao: "o cadastro mudou durante o pedido",
  registro_indisponivel: "o histórico não estava disponível", falha_persistencia: "não foi possível gravar",
};
const CAUSAS = {
  selecao: "seleção de outro evento", encerramento: "evento encerrado ou excluído",
  inicio_ocorrencia: "início de uma ocorrência", fim_ocorrencia: "fim de uma ocorrência",
  inatividade: "tempo sem pedido", encerramento_servico: "encerramento do serviço",
};
const ORIGENS = { cli: "linha de comando", simulacao: "simulação" };
const INTENCOES = {
  aumentar: "aumentar o nível", diminuir: "diminuir o nível", mutar: "silenciar", desmutar: "reativar o som",
  ajustar: "ajustar o nível", consultar: "consultar o nível", desfazer: "desfazer o ajuste", restaurar: "restaurar o nível",
};

const emPalavras = (tabela, codigo) => (Object.hasOwn(tabela, codigo) ? tabela[codigo] : String(codigo).replaceAll("_", " "));
const dois = (numero) => String(numero).padStart(2, "0");

/** Data e hora no fuso do computador; o histórico guarda só 30 dias, por isso sem o ano. */
export function horaLocal(instante) {
  const data = new Date(instante);
  return `${dois(data.getDate())}/${dois(data.getMonth() + 1)} ${dois(data.getHours())}:${dois(data.getMinutes())}`;
}

/** A linha sem tipo é um ajuste; sem intenção nem alvo, o registro não diz o que foi pedido. */
function tipoDe({ tipo, intencao, alvo }) {
  if (tipo === "cadastro_voz") return "Cadastro por voz";
  if (tipo === "troca_evento") return "Troca de evento";
  return intencao || alvo ? "Ajuste de som" : "Pedido de voz";
}

/** O teste de voz grava a própria linha com o mesmo ID do cadastro: é um pedido só. */
function semLinhaRepetida(registros) {
  const cadastros = new Set(registros.filter(({ tipo }) => tipo === "cadastro_voz").map(({ pedido_id }) => pedido_id));
  return registros.filter(({ tipo, pedido_id }) => tipo !== undefined || !cadastros.has(pedido_id));
}

/** Cadastros usados para trocar IDs por nomes; enquanto a consulta não responde, fica o ID. */
function useNomes() {
  const respostas = {
    pessoa: useConsulta("pessoa_listar", { inativas: true }).resposta?.pessoas,
    equipamento: useConsulta("equipamento_listar", { inativos: true }).resposta?.equipamentos,
    evento: useConsulta("evento_listar", {}).resposta?.eventos,
    equipe: useConsulta("equipe_listar", {}).resposta?.equipes,
    papel: useConsulta("papel_listar", {}).resposta?.papeis,
  };
  return (tipo, id) => {
    if (tipo === "evento" && id === EVENTO_PADRAO) return "evento padrão (sem evento)";
    const lista = respostas[tipo];
    if (!lista) return id;
    const achado = lista.find((item) => item.id === id);
    return achado ? achado.nome : `${id} (não está mais no cadastro)`;
  };
}

const quemPediu = (registro, nome) => {
  if (registro.pessoa_id !== undefined) return nome("pessoa", registro.pessoa_id);
  return registro.tipo === "troca_evento" ? "sistema" : "sem pessoa";
};

const explicacao = (linhas) => h(Box, { flexDirection: "column" }, linhas.map((linha, i) => h(Text, { key: i }, linha)));

/** Telas sem lista: só texto, recarga e volta. */
function Explicacao({ ativo, voltar, recarregar, children }) {
  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (entrada === "r") return recarregar();
  }, { isActive: ativo });
  return h(Tela, { teclas: "r: tentar de novo · Esc: voltar" },
    h(Quadro, { titulo: "PEDIDOS DE VOZ" }, children));
}

/** Lista do mais recente para o mais antigo, do evento escolhido ou do atual. */
function Lista(props) {
  const { evento } = props.params;
  const { resposta, recarregar } = useConsulta(OPERACAO, { "somente-leitura": true, ...(evento ? { evento } : {}) });
  const escolhas = useConsulta("registro_voz_consultar", {}).resposta?.escolhas;
  const nome = useNomes();
  const escolher = () => props.abrir("pedidos-evento");
  const comum = { ativo: props.ativo, voltar: props.voltar, recarregar };

  if (!resposta) {
    return h(Explicacao, comum, h(Text, null, "Carregando…"));
  }
  if (resposta.estado === "historico_desligado") {
    return h(Explicacao, comum, explicacao([
      "O histórico não está disponível nesta instalação, por isso não há pedidos para mostrar.",
    ]));
  }
  if (resposta.estado !== "consultado") {
    return h(Explicacao, comum, h(Mensagem, { tipo: "erro",
      texto: resposta.estado === "falha_registro" ? "Não foi possível ler o arquivo do histórico."
        : `Não foi possível consultar. ${classificar(resposta).mensagem}` }));
  }

  const { registros, linhas_ignoradas: ignoradas = 0 } = resposta;
  const ordenados = semLinhaRepetida(registros).sort((a, b) => Date.parse(b.iniciado_em) - Date.parse(a.iniciado_em));
  const itens = ordenados.slice(0, LIMITE_PEDIDOS).map((registro) => ({
    chave: `${registro.tipo ?? "ajuste"}:${registro.pedido_id}`, tela: "pedidos-detalhe", params: { registro },
    colunas: [horaLocal(registro.iniciado_em), quemPediu(registro, nome), tipoDe(registro),
      emPalavras(RESULTADOS, registro.resultado)],
  }));
  const fora = ordenados.length - itens.length;

  return h(ListaCadastro, {
    ...props, titulo: "PEDIDOS DE VOZ", registros: itens, vazio: "Nenhum pedido guardado neste evento.",
    atalhos: { e: escolher, r: recarregar, s: () => props.abrir("pedidos-resumo", { evento: resposta.evento }) },
    legenda: "s: resumo dos comandos · e: outro evento · r: recarregar · ",
    complemento: h(Box, { flexDirection: "column" },
      h(Text, null, `Evento: ${limpar(nome("evento", resposta.evento))}`),
      escolhas?.resultado === false ? h(Text, null, "AVISO: pedidos novos não são guardados; ligue Resultado em Dados da voz.") : null,
      fora ? h(Text, null, `Há mais ${fora} pedidos antigos; aparecem os ${LIMITE_PEDIDOS} mais recentes.`) : null,
      ignoradas ? h(Text, null, `AVISO: linhas do histórico que não puderam ser lidas: ${ignoradas}.`) : null),
  });
}

function EscolherEvento(props) {
  return h(ListaCadastro, {
    ...props, titulo: "EVENTO DO HISTÓRICO", consulta: "evento_listar", colecao: "eventos",
    vazio: "Nenhum evento cadastrado.", abrir: (_tela, params) => props.voltar({ params }),
    rodape: [{ chave: EVENTO_PADRAO, rotulo: "Sem evento (evento padrão)", params: { evento: EVENTO_PADRAO } }],
    item: (evento) => ({ chave: evento.id, params: { evento: evento.id }, colunas: [evento.nome, evento.id] }),
  });
}

const TIPO_DO_ID = ["evento_etapa_", "evento_ocorrencia_", "pessoa_", "equipamento_", "equipe_", "evento_", "papel_"];
const TIPO_DA_REFERENCIA = { pessoa: "pessoa", participante: "pessoa", dono: "pessoa", equipamento: "equipamento",
  mesa: "equipamento", evento: "evento", equipe: "equipe", papel: "papel" };
const ROTULO_DO_ALVO = { pessoa: "pessoa", participante: "participante", dono: "dono", equipamento: "equipamento",
  mesa: "mesa", evento: "evento", equipe: "equipe", papel: "perfil", etapa: "etapa", ocorrencia: "ocorrência",
  uso: "uso", canal: "canal", entrada: "entrada da mesa" };

/** Cada referência da ação como `rótulo: nome`; `id` é do tipo que a operação edita. */
function alvos({ operacao, referencias = {} }, nome) {
  const doId = TIPO_DO_ID.find((prefixo) => operacao.startsWith(prefixo))?.slice(0, -1).replace("evento_", "");
  return Object.entries(referencias).map(([campo, valor]) => {
    const rotulo = campo === "id" ? doId : campo;
    const tipo = campo === "id" ? doId : TIPO_DA_REFERENCIA[campo];
    return `${ROTULO_DO_ALVO[rotulo] ?? "identificador"}: ${tipo ? nome(tipo, valor) : valor}`;
  }).join("; ");
}

function linhasDasAcoes({ acoes, resultado }, nome, descrever) {
  if (!acoes.length) return ["", "Nenhuma ação foi tentada: nada foi alterado por este pedido."];
  const linhas = acoes.flatMap((acao) => {
    const quais = alvos(acao, nome);
    return ["", `${acao.posicao}. ${descrever(acao.operacao)}`,
      ...(quais ? [`   Alvo: ${quais}`] : []),
      `   Resultado: ${emPalavras(RESULTADOS, acao.resultado)}`,
      ...(acao.motivo ? [`   Motivo: ${emPalavras(MOTIVOS, acao.motivo)}`] : [])];
  });
  if (resultado !== "concluido") {
    linhas.push("", `O pedido parou na ação ${acoes.at(-1).posicao}. Ações seguintes, se havia, não foram tentadas;`,
      "o histórico não guarda quais eram.");
  }
  return linhas;
}

function linhasDoPedido(registro, nome, descrever) {
  const comuns = [["Quando", horaLocal(registro.iniciado_em)], ["Tipo", tipoDe(registro)]];
  const desfecho = [["Resultado", emPalavras(RESULTADOS, registro.resultado)],
    ...(registro.motivo ? [["Motivo", emPalavras(MOTIVOS, registro.motivo)]] : [])];
  if (registro.tipo === "troca_evento") {
    const lado = (id, origem) => (id === undefined ? "evento padrão" : `${nome("evento", id)} (${origem})`);
    return [...comuns, ...desfecho, ["Causa", emPalavras(CAUSAS, registro.causa)],
      ["De", lado(registro.evento_anterior, registro.origem_anterior)],
      ["Para", lado(registro.evento_novo, registro.origem_nova)],
      ["Valeu a partir de", horaLocal(registro.efetivo_em)]];
  }
  const quem = [["Pessoa", quemPediu(registro, nome)],
    ...(registro.canal_origem === undefined ? [] : [["Canal do microfone", String(registro.canal_origem)]])];
  if (registro.tipo === "cadastro_voz") {
    return [...comuns, ...quem, ...desfecho, ...linhasDasAcoes(registro, nome, descrever)];
  }
  const { alvo, anterior, posterior, intencao, origem } = registro;
  return [...comuns, ...quem, ["Origem", emPalavras(ORIGENS, origem)],
    ...(intencao ? [["Pedido", emPalavras(INTENCOES, intencao)]] : []),
    ...(alvo ? [["Alvo", `canal ${alvo.canal} no retorno AUX ${alvo.aux}`]] : []),
    ...desfecho,
    ...(anterior === undefined ? [] : [["Nível antes", `${anterior} pontos`]]),
    ...(posterior === undefined ? [] : [["Nível depois", `${posterior} pontos`]])];
}

const GRUPOS = { atendido: "Atendidos", parcial: "Atendidos em parte", nao_entendido: "Não entendidos",
  recusado: "Recusados", falhou: "Falharam", desconhecido: "Sem confirmação" };
const TEMPOS = { transcricao: "Transcrição", interpretacao: "Interpretação", execucao: "Execução", total: "Total depois da fala" };
const ETAPAS = { escuta: "escuta", tipo: "escolha entre som e cadastro", analise_local: "análise da frase",
  interpretacao: "interpretação", conferencia: "conferência com a frase", autorizacao: "permissão", execucao: "execução" };
const segundos = (ms) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
const doMaior = (totais) => Object.entries(totais).sort(([, a], [, b]) => b - a);

/** O resumo em linhas; `atendido` diz o que a mesa recebeu, não o que a pessoa queria. */
function linhasDoResumo({ pedidos, grupos, indicios, nao_atendidos: perdidos, operacoes, tempos_ms: tempos, chamadas, escutas }, descrever) {
  if (!pedidos && !escutas.total) return ["Nenhum comando registrado neste evento.", "O registro começa na próxima escuta."];
  const secao = (titulo, linhas) => (linhas.length ? ["", titulo, ...linhas] : []);
  const semPalavra = escutas.contadores.sem_palavra;
  return [
    ["Pedidos", String(pedidos)], ...doMaior(grupos).filter(([, total]) => total).map(([grupo, total]) => [GRUPOS[grupo], String(total)]),
    ...(indicios.desfeito ? [["Desfeitos logo depois", String(indicios.desfeito)]] : []),
    ...(indicios.repetido ? [["Repetidos logo depois", String(indicios.repetido)]] : []),
    "Atendido: a mesa recebeu o que foi entendido. Não prova que era o que a pessoa queria.",
    ...secao("POR QUE NÃO FORAM ATENDIDOS", doMaior(perdidos.motivos)
      .map(([motivo, total]) => `${total} × ${emPalavras(MOTIVOS, motivo)}`)),
    ...secao("ONDE PARARAM", doMaior(perdidos.etapas).map(([etapa, total]) => `${total} × ${emPalavras(ETAPAS, etapa)}`)),
    ...secao("REGRA QUE RECUSOU O PLANO", doMaior(perdidos.regras ?? {}).map(([regra, total]) => `${total} × ${regra}`)),
    ...secao("COMANDOS IDENTIFICADOS", Object.entries(operacoes).map(([id, { concluida = 0, ...outros }]) => (
      `${descrever(id)} ${concluida} de ${concluida + Object.values(outros).reduce((a, b) => a + b, 0)} concluídos`))),
    ...secao("TEMPO (METADE DOS PEDIDOS · 9 EM CADA 10)", Object.entries(TEMPOS).filter(([etapa]) => tempos[etapa])
      .map(([etapa, rotulo]) => `${rotulo}: até ${segundos(tempos[etapa].mediana)} · até ${segundos(tempos[etapa].p90)}`)),
    ...secao("JEV", chamadas.total ? [`${chamadas.total} chamadas, ${chamadas.com_falha} com falha`,
      `${chamadas.tokens_entrada} tokens enviados e ${chamadas.tokens_saida} recebidos`] : []),
    ...secao("ESCUTAS ENCERRADAS", escutas.total
      ? [`${escutas.total} escutas${semPalavra ? `; ${semPalavra} falas sem a palavra de aviso` : ""}`,
        ...(escutas.memoria_mb ? [`Memória do programa: até ${escutas.memoria_mb} MB`] : [])] : []),
  ];
}

function Resumo({ ativo, params: { evento }, voltar }) {
  const { operacao } = useOperacoes();
  const { resposta, recarregar } = useConsulta(RESUMIR, { evento });
  if (resposta?.estado !== "consultado") {
    return h(Explicacao, { ativo, voltar, recarregar }, resposta
      ? h(Mensagem, { tipo: "erro", texto: "Não foi possível ler o resumo dos comandos." }) : h(Text, null, "Carregando…"));
  }
  const ignoradas = resposta.linhas_ignoradas;
  const linhas = linhasDoResumo(resposta.resumo, (id) => operacao(id)?.descricao ?? id.replaceAll("_", " "));
  return h(Rolagem, { ativo, voltar, titulo: "RESUMO DOS COMANDOS", linhas: ignoradas
    ? [`AVISO: linhas do histórico que não puderam ser lidas: ${ignoradas}.`, ...linhas] : linhas });
}

/** O que a lista trouxe, com nomes no lugar dos IDs. */
function Detalhe({ ativo, params: { registro }, voltar }) {
  const { operacao } = useOperacoes();
  const nome = useNomes();
  const linhas = linhasDoPedido(registro, nome, (id) => operacao(id)?.descricao ?? id.replaceAll("_", " "));
  return h(Rolagem, { ativo, voltar, titulo: "PEDIDO", linhas });
}

/** Linhas de leitura; rola quando não cabe. */
function Rolagem({ ativo, voltar, titulo, linhas }) {
  const { linhas: altura, moldura } = useLayout();
  const [topo, setTopo] = useState(0);
  const janela = Math.max(3, altura - (moldura ? 8 : 6));
  const ultimo = Math.max(0, linhas.length - janela);
  const inicio = Math.min(topo, ultimo);

  useInput((_entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (tecla.upArrow) return setTopo(Math.max(0, inicio - 1));
    if (tecla.downArrow) return setTopo(Math.min(ultimo, inicio + 1));
  }, { isActive: ativo });

  return h(Tela, { teclas: ultimo ? "Setas: rolar · Esc: voltar" : "Esc: voltar" },
    h(Quadro, { titulo },
      inicio > 0 ? h(Text, null, `… ${inicio} linhas acima`) : null,
      h(Dados, { linhas: linhas.slice(inicio, inicio + janela) }),
      inicio < ultimo ? h(Text, null, `… ${ultimo - inicio} linhas abaixo`) : null));
}

/** TUI-07: pedidos já feitos, somente leitura. */
export const TELAS_PEDIDOS_VOZ = Object.freeze({
  pedidos: Lista, "pedidos-detalhe": Detalhe, "pedidos-evento": EscolherEvento, "pedidos-resumo": Resumo,
});
