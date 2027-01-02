/** Textos da escuta e dos pedidos de voz, sem componentes, para o painel, o histórico e a CLI. */
import { linhaConferenciaPatch } from "./conferencia-patch-texto.js";
import { linhaDaEtapa, linhaDaGravacao } from "./gravacao-texto.js";

export const RESULTADOS = Object.freeze({
  concluido: "concluído", recusado: "recusado", duvida: "ficou em dúvida", falha: "falhou",
  evento_trocado: "evento trocado", observado: "aplicado", sem_alteracao: "sem alteração",
  aplicado_simulado: "aplicado na simulação", resultado_desconhecido: "não se sabe se foi aplicado",
  cancelado: "cancelado", conflito: "conflito", selecao_necessaria: "faltou escolher o alvo", negado: "não permitido",
});
export const MOTIVOS = Object.freeze({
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
  registro_indisponivel: "o histórico não estava disponível", falha_persistencia: "não foi possível gravar", falha_registro: "falha ao gravar",
  dependencia_nao_concluida: "depende de uma ação que não foi concluída", nada_concedido: "nada foi liberado para esta pessoa",
  retorno_nao_vinculado: "a pessoa não tem retorno cadastrado", consulta_nao_autorizada: "a pessoa não pode consultar isso",
  conexao_indisponivel: "sem conexão com a mesa", conexao_alterada: "a conexão da mesa mudou; reinicie a escuta",
  nivel_acima_do_maximo: "passa do nível máximo", passo_acima_do_limite: "a mudança é maior que a permitida",
  passo_nao_confirmado: "a mudança grande não foi confirmada",
  limites_de_nivel_ausentes: "falta definir os limites da voz nas configurações",
  pedido_atrasado: "demorou demais depois da fala; diga de novo",
});

export const DESCARTES = Object.freeze({
  sem_palavra: "a frase não começou com a palavra de aviso",
  palavra_sem_pedido: "ouvi só a palavra de aviso e o pedido não veio a tempo",
  sem_fala: "não reconheci fala no som",
  trecho_curto: "som curto demais",
  trecho_longo: "fala longa demais",
  falha_transcricao: "a transcrição falhou",
  pedido_incompleto: "não entendi uma parte do pedido; diga de novo",
  pedido_longo: "o pedido passou da duração máxima; diga de novo",
  pedido_sem_fim: "a palavra de fim não veio a tempo; diga de novo",
  fila_cheia: "há falas demais na fila",
  espera_excedida: "demorou demais na fila",
  sem_pessoa: "o microfone está sem pessoa",
  invalidado: "o cadastro ou o evento mudou durante a fala",
  falha: "falha ao tratar o som",
});

/** O que dizer depois de uma dúvida, por motivo do laço. */
export const DUVIDAS = Object.freeze({
  acao_indefinida: "Não identifiquei o que fazer; diga a ação, por exemplo aumentar, diminuir ou silenciar.",
  alvo_indefinido: "Não identifiquei o canal ou a saída; use o nome que está no cadastro.",
  valor_indefinido: "Aumentar ou diminuir quanto? Diga o valor.",
  confianca_baixa: "Não entendi com segurança; repita dizendo a ação, o canal e o valor.",
  pedido_ambiguo: "O que entendi não bateu com o que foi dito; repita com uma ação por vez.",
  rotulo_ambiguo: "Há mais de um alvo com o mesmo nome; diferencie os nomes no cadastro.",
  tipo_do_pedido_indefinido: "Não sei se é pedido de som ou de cadastro; diga um de cada vez.",
  pergunta_nao_reconhecida: "Não entendi a pergunta e nada foi alterado; pergunte, por exemplo, como está o canal 5.",
});

export const ROTULOS_SERVICO = Object.freeze({
  python: "Python", modelo: "Modelo", "confianca-minima": "Confiança mínima",
  "limiar-sim": "Limiar de sim", "limiar-nao": "Limiar de não", passo: "Passo (pontos)",
  "nivel-master": "Master: nível máximo", "passo-master": "Master: mudança sem confirmar",
  "nivel-auxiliares": "Auxiliares: nível máximo", "passo-auxiliares": "Auxiliares: mudança sem confirmar",
  "excecoes-auxiliares": "Auxiliares com limite próprio", "atraso-maximo-s": "Descartar pedido após (s)",
  "duracao-maxima-s": "Duração máxima do pedido (s)", "silencio-maximo-s": "Silêncio que cancela (s)",
});
export const nomeDoCampo = (nome) => (nome === "credencialJev" ? "Chave do Jev"
  : ROTULOS_SERVICO[nome.replace(/[A-Z]/g, (letra) => "-" + letra.toLowerCase())] ?? nome);

const PARADAS = Object.freeze({
  configuracao_voz_incompleta: "o serviço de voz não está completo",
  configuracao_voz_invalida: "o serviço de voz tem valores inválidos",
  credencial_jev_ausente: "falta a chave do Jev",
  cofre_indisponivel: "o cofre do Windows não respondeu",
  residente_ja_iniciado: "já há uma escuta aberta neste computador; encerre a outra antes",
  nenhuma_via_escutada: "nenhum microfone pôde ser aberto",
  cadastros_indisponiveis: "não foi possível ler os cadastros",
  modelo_ausente: "o modelo de transcrição não está na pasta informada",
  modelo_invalido: "o modelo de transcrição não pôde ser lido",
  motor_indisponivel: "o programa de transcrição não abriu; confira o Python do serviço de voz",
  prazo_excedido: "a transcrição demorou demais para abrir",
  falha_execucao: "o programa falhou", falha_encerramento: "não foi possível fechar tudo; feche o terminal antes de abrir de novo",
  conexao_mesa_indisponivel: "não há conexão cadastrada para a mesa",
  mesa_simulada_na_escuta: "a mesa cadastrada é a simulada, neste computador, e a escuta só aceita a mesa real; com ela, use Iniciar ensaio",
  simulador_desligado: "a mesa simulada não está ligada; em outro terminal, rode npm run mesa-simulada com a porta cadastrada",
  mesa_fora_da_simulacao: "o ensaio só usa a mesa simulada, em 127.0.0.1 com a porta",
  cadastro_no_ensaio: "o ensaio só aceita pedidos de som",
  negado: "este terminal não pode iniciar a escuta",
  limiar_dbfs_invalido: "o limiar de detecção configurado é inválido",
  perfil_audio_invalido: "o perfil de áudio configurado é inválido",
  filtro_detector_invalido: "o filtro do detector configurado é inválido",
});
/** Paradas que se corrigem no endereço da mesa, embora a aplicação não diga onde. */
const NO_ENDERECO_DA_MESA = new Set(["conexao_mesa_indisponivel", "mesa_simulada_na_escuta", "mesa_fora_da_simulacao"]);
export const ondeCorrigir = ({ motivo, preencherEm }) =>
  preencherEm ?? (NO_ENDERECO_DA_MESA.has(motivo) ? "Configurações da instalação" : undefined);
export const VIAS = Object.freeze({
  entrada_computador_ausente: "o dispositivo não foi encontrado; confira o cabo e o vínculo em Áudio e voz",
  entrada_computador_ambiguo: "há mais de um dispositivo com o mesmo nome",
  entrada_computador_via_indisponivel: "o dispositivo não tem esta via",
  entrada_computador_nao_verificado: "não foi possível listar os dispositivos",
  entrada_computador_nao_definida: "a pessoa não tem microfone definido",
  via_repetida: "a mesma via está em mais de um cadastro",
  desconexao: "o dispositivo foi desconectado", permissao_negada: "o Windows não permitiu usar o microfone",
  taxa_nao_suportada: "o dispositivo não aceita as taxas da escuta",
  captura_indisponivel: "a captura de áudio não abriu",
  backend_indisponivel: "a captura de áudio não abriu; confira o Python do serviço de voz",
});

export const emPalavras = (tabela, codigo) => (Object.hasOwn(tabela, codigo ?? "") ? tabela[codigo]
  : String(codigo ?? "sem informação").replaceAll("_", " "));
const seguro = (valor) => String(valor ?? "").replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, " ");
const maiuscula = (frase) => frase.charAt(0).toUpperCase() + frase.slice(1);

/** As operações de mesa da voz não têm entrada no catálogo do terminal. */
const OPERACOES = Object.freeze({
  ajustar_nivel: "Ajustar o nível", definir_mute: "Silenciar ou abrir o canal", desfazer_ajuste: "Desfazer o último ajuste",
  consultar_nivel: "Consultar o nível",
});

/** `nomes`: ID da pessoa para o nome; `descrever`: ID da operação para a descrição do catálogo. */
function contextoDe({ nomes, descrever } = {}) {
  return {
    quem: (id) => (id === undefined || id === null ? undefined : nomes?.get(id) ?? id),
    operacao: (acao) => {
      const id = acao.operacao ?? acao.operacao_id;
      return Object.hasOwn(OPERACOES, id ?? "") ? OPERACOES[id] : descrever?.(id)?.replace(/\.$/, "") ?? emPalavras({}, id);
    },
  };
}

function linhasDoDesfecho(evento, { quem, operacao }) {
  const { pessoa, estado, motivo, acoes = [], pendentes = [], registro } = evento;
  const de = quem(pessoa) ? ` de ${quem(pessoa)}` : "";
  const duvida = estado === "duvida" && Object.hasOwn(DUVIDAS, motivo ?? "");
  const porque = duvida || !motivo ? "" : ` (${emPalavras(MOTIVOS, motivo)})`;
  const comMotivo = (acao, texto) => `  ${acao.posicao}. ${operacao(acao)}: ${texto}${acao.motivo ? ` (${emPalavras(MOTIVOS, acao.motivo)}${acao.maximo === undefined ? "" : `: ${acao.maximo} pontos`})` : ""}`;
  return [
    `Resultado do pedido${de}: ${emPalavras(RESULTADOS, estado)}${porque}.`,
    ...(duvida ? [`  ${DUVIDAS[motivo]}`] : []),
    ...acoes.map((acao) => (acao.consulta?.frase ? `  ${acao.consulta.frase}` : comMotivo(acao, emPalavras(RESULTADOS, acao.resultado ?? acao.estado)))),
    ...pendentes.map((acao) => comMotivo(acao, "não tentada")),
    ...(registro ? [`  O resultado não foi guardado no histórico: ${emPalavras(MOTIVOS, registro)}.`] : []),
  ];
}

function linhasDaParada({ abriu, motivo, faltam, invalidos, preencherEm, vias = [] }, contexto) {
  const onde = ondeCorrigir({ motivo, preencherEm });
  return [
    `${abriu ? "A escuta parou por falha" : "A escuta não começou"}: ${emPalavras(PARADAS, motivo)}.`,
    ...(faltam ?? []).map((campo) => `  Falta preencher: ${nomeDoCampo(campo)}.`),
    ...(invalidos ?? []).map((campo) => `  Corrigir: ${nomeDoCampo(campo)}.`),
    ...(onde ? [`  Onde: ${onde}.`] : []),
    ...vias.filter(({ estado }) => estado === "recusada").map((via) => `  ${linhaDaVia(via, contexto)}`),
  ];
}

function linhaDaVia({ via, pessoa, microfone, motivo }, { quem }) {
  const de = microfone ?? quem(pessoa);
  return `Via ${via}${de ? ` (${de})` : ""} não abriu: ${emPalavras(VIAS, motivo)}.`;
}

function linhasDe(evento, contexto) {
  const { tipo, estado, motivo, pessoa, via, vezes } = evento;
  const { quem } = contexto;
  if (tipo === "confirmacao_solicitada") {
    const parametros = Object.entries(evento.parametros ?? {}).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(", ");
    return [`Via ${via ?? "?"}: confirme ${evento.posicao} ${evento.operacao} ${parametros}. Diga confirmo ou cancelo.`];
  }
  if (tipo === "patch_mesa") return [linhaConferenciaPatch(evento)];
  if (tipo === "etapa") return [linhaDaEtapa(evento)];
  if (tipo === "gravacao_encerrada") return [linhaDaGravacao(evento)];
  if (tipo === "pedido_entendido") return [`Pedido de ${quem(pessoa) ?? "entrada"}: ${evento.pedido}`];
  if (tipo === "pedido") return linhasDoDesfecho(evento, contexto);
  if (tipo === "descarte") return [`Descartado: ${emPalavras(DESCARTES, motivo)}${vezes > 1 ? ` (${vezes} vezes)` : ""}.`];
  if (tipo === "palavra_ouvida") return [`Ouvi “${evento.palavra}”. Diga o pedido.`];
  if (tipo === "escutando") {
    return [!evento.palavra ? "Escutando." : evento.fim ? `Escutando. Diga “${evento.palavra}”, o pedido e “${evento.fim}”.`
      : `Escutando. Diga “${evento.palavra}” e o pedido.`];
  }
  if (tipo === "aviso") {
    return [...(evento.ensaio ? ["Ensaio na mesa simulada: nenhum som real muda."] : []), `Microfones: ${(evento.vias ?? []).map((item) =>
      `via ${item.via}, ${item.microfone ?? item.dispositivo}, ${quem(item.pessoa) ?? "sem pessoa"}`).join(" · ")}.`,
    ...(evento.envio ? [evento.envio] : [])];
  }
  if (tipo === "via_recusada") return [linhaDaVia(evento, contexto)];
  if (tipo === "via_encerrada") {
    return [`Via ${via} parou${quem(pessoa) || evento.microfone ? ` (${evento.microfone ?? quem(pessoa)})` : ""}: ${emPalavras(VIAS, motivo)}.`];
  }
  if (tipo === undefined && estado === "cancelado") return ["Escuta encerrada."];
  if (tipo === undefined && estado) return linhasDaParada(evento, contexto);
  return [[tipo, quem(pessoa), evento.microfone, motivo && emPalavras(MOTIVOS, motivo)].filter(Boolean).join(" · ").replaceAll("_", " ")];
}

/** As linhas de um evento da escuta; a primeira diz o que houve e as recuadas detalham. */
export const linhasDoEvento = (evento, contexto) => linhasDe(evento, contextoDe(contexto)).map(seguro).map(
  (linha) => (/^\s/.test(linha) ? linha : maiuscula(linha)));

/** Quebra em palavras na largura dada, com o recuo da linha; palavra maior que a largura é partida. */
export function quebrar(linha, largura) {
  const recuo = /^\s*/.exec(linha)[0].slice(0, Math.max(0, largura - 8));
  const saida = [];
  let atual = recuo;
  for (let palavra of linha.trim().split(/\s+/)) {
    if (atual.length > recuo.length && atual.length + 1 + palavra.length > largura) {
      saida.push(atual);
      atual = `${recuo}  `.slice(0, Math.max(recuo.length, Math.min(recuo.length + 2, largura - 6)));
    }
    if (atual.trim()) atual += " ";
    while (atual.length + palavra.length > largura) {
      const cabem = largura - atual.length;
      saida.push(atual + palavra.slice(0, cabem));
      palavra = palavra.slice(cabem);
      atual = recuo;
    }
    atual += palavra;
  }
  return [...saida, atual];
}
