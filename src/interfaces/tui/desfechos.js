/** Classificação pura das respostas da porta. Estado não reconhecido nunca vira sucesso nem lista vazia. */

const CONSULTAS = new Set(["lido", "consultado", "recuperado"]);
const PERSISTIDOS = new Set(["pessoa_cadastrada", "pessoa_atualizada", "pessoa_inativada", "pessoa_reativada",
  "equipamento_cadastrado", "equipamento_atualizado", "porta_atualizada", "equipamento_inativado",
  "equipamento_reativado", "conexao_salva", "equipe_criada", "equipe_atualizada", "integrante_adicionado",
  "integrante_removido", "equipe_excluida", "evento_criado", "participante_adicionado", "participante_removido",
  "equipamento_adicionado", "equipamento_removido", "evento_selecionado", "etapa_trocada", "evento_excluido", "evento_atualizado",
  "papel_cadastrado", "papel_atualizado", "papel_excluido", "papel_associado", "papel_removido",
  "vinculo_salvo", "vinculo_removido", "portas_conectadas", "portas_desconectadas",
  "ocorrencia_criada", "ocorrencia_alterada", "ocorrencia_removida", "evento_encerrado", "limite_salvo", "palavra_salva", "servico_salvo",
  "escolhas_salvas", "consentimento_salvo", "revogado", "revisado",
  // Etapas, ACL e vínculo: repetir o que já vale responde `inalterada` ou `inalterado`.
  "alterada", "inalterada", "inalterado",
  // Vínculos em lote e papéis no evento.
  "vinculado", "papeis_definidos"]);
const NEGADOS = new Set(["negado", "acesso_negado", "escopo_negado"]);
const INDISPONIVEIS = new Set(["cadastros_indisponiveis", "indisponivel"]);
const CONFLITOS = new Set(["conflito", "conflito_revisao"]);
const ERROS_DE_CAMPO = { obrigatorio: "Obrigatório.", invalido: "Valor inválido.", desconhecido: "Campo não aceito." };

/** Recusas em texto do domínio que não seguem os formatos gerais. */
const RECUSAS = new Set(["porta não encontrada", "evento tem etapas cadastradas", "integrante não encontrado",
  "pessoa já cadastrada na equipe", "participação ambígua",
  "opção de papel já cadastrada", "papel não associado à pessoa"]);

/** Recusas do vínculo com a entrada da mesa, explicadas ao operador; nenhuma grava. */
const RECUSAS_VINCULO = {
  entrada_ocupada: ({ equipamento }) =>
    `entrada ocupada${equipamento ? ` por ${limpar(equipamento)}` : ""}. Nada foi deslocado; escolha outra entrada.`,
  porta_invalida: () => "porta inválida. Só a porta deste equipamento com função saida ou ambas pode ser vinculada.",
  equipamento_invalido: () => "este equipamento não pode ser vinculado: ele precisa estar ativo e não ser a própria mesa.",
  alteracao_invalida: () => "informe a entrada (1 a 20), o canal (1 a 24) ou os dois.",
  fonte_ambigua: () => "há mais de um registro sem porta para este equipamento; o vínculo não foi escolhido.",
  vinculo_em_uso: () => "vínculo em uso. O equipamento está numa escolha de retorno e este é o último registro dele.",
};

/** Recusas da conexão entre portas; nenhuma grava. */
const nomeDaPorta = ({ equipamento, porta }) => `${limpar(equipamento)}, porta ${limpar(porta)}`;
const RECUSAS_CONEXAO = {
  porta_ja_conectada: (resposta) =>
    `porta já conectada: ${nomeDaPorta(resposta)} está ligada a ${nomeDaPorta(resposta.conectadaA)}. Desconecte antes.`,
  conexao_ja_existe: () => "estas duas portas já estão conectadas entre si.",
  extremidades_iguais: () => "a porta não pode ser conectada a ela mesma.",
  equipamento_inativo: ({ equipamento }) => `equipamento inativo: ${limpar(equipamento)}.`,
  equipamento_inexistente: ({ equipamento }) => `equipamento não encontrado: ${limpar(equipamento)}.`,
  porta_inexistente: (resposta) => `porta não encontrada: ${nomeDaPorta(resposta)}.`,
  conexao_inexistente: () => "esta conexão não existe mais. Recarregue.",
};

/** Recusas do calendário e do limite, explicadas ao operador; nenhuma grava. */
const RECUSAS_CALENDARIO = {
  ocorrencia_sobreposta: "o horário cruza o de outra ocorrência, deste ou de outro evento. Escolha outro início ou fim.",
  ocorrencia_ja_existe: "já existe uma ocorrência com este identificador.",
  ocorrencia_nao_encontrada: "ocorrência não encontrada. Volte e consulte de novo.",
  ocorrencia_encerrada: "a ocorrência já terminou: não pode ser alterada, só removida.",
  ocorrencia_em_andamento: "ocorrência em andamento: só o fim pode mudar. Para terminar agora, encerre o evento atual.",
  ocorrencia_no_passado: "o fim precisa estar no futuro.",
  periodo_invalido: "o início precisa ser anterior ao fim.",
  data_invalida: "data ou hora inválida. Use AAAA-MM-DDTHH:MM.",
  horario_inexistente: "este horário não existe neste fuso, por causa do horário de verão.",
  evento_nao_encontrado: "evento não encontrado.",
  evento_divergente: "o evento atual mudou. Recarregue antes de repetir.",
};

/** Recusas das etapas, explicadas ao operador; nenhuma grava. */
const RECUSAS_ETAPA = {
  perfil_igual_ao_papel: "escolha um perfil diferente do papel.",
  papel_nao_encontrado: "papel ou perfil não encontrado. Recarregue a lista.",
  perfil_nao_encontrado: "não há perfil indicado nesta etapa para este papel ou pessoa.",
  pessoa_nao_encontrada: "pessoa não encontrada. Volte e consulte de novo.",
  pessoa_fora_da_escala: "a pessoa não está na escala deste evento. Adicione-a antes de dar um perfil.",
  mesa_nao_encontrada_ou_inativa: "mesa não encontrada ou inativa. Escolha uma mesa ativa.",
  posicao_ocupada: "já há uma configuração nesta posição. Desvincule-a antes ou escolha outra posição.",
  configuracao_nao_encontrada: "não há configuração nesta posição. Recarregue a etapa.",
  armazenamento_sem_suporte: "este armazenamento não aceita esta configuração.",
  mesa_indisponivel: "a mesa simulada está indisponível para a troca de etapa.",
  mesa_fora_da_simulacao: "a carga só é permitida no simulador em loopback.",
  falha_persistencia: "falha ao gravar a etapa.",
  etapa_inicial_fixa: "a passagem de som faz parte de todo evento: não é renomeada nem excluída.",
  etapa_atual_em_uso: "esta é a etapa atual. Troque de etapa antes de excluir.",
  etapa_com_vinculos: "remova antes os perfis e as configurações da mesa desta etapa.",
  conflito_revisao: "as configurações desta etapa mudaram durante a troca. Recarregue antes de repetir.",
  etapa_nao_encontrada: "etapa não encontrada. Volte e consulte de novo.",
  etapa_ja_existe: "já existe uma etapa com este identificador.",
  evento_padrao_fixo: "o evento padrão tem nome fixo e não pode ser selecionado, excluído ou agendado.",
  evento_nao_e_o_atual: "a etapa só pode ser trocada no evento atual. Selecione este evento primeiro.",
};

/** Remove caracteres de controle de dados e da digitação, para que não alterem o terminal. */
export const limpar = (valor) => String(valor).replace(/\p{Cc}/gu, "");

/** Só repete códigos e mensagens conhecidas do domínio; outro texto de exceção pode conter caminho ou dado. */
function motivoLegivel(motivo) {
  if (typeof motivo !== "string") return "a aplicação recusou o pedido";
  const conhecido = RECUSAS.has(motivo) || /^uso de equipamento não encontrado: /.test(motivo)
    || /^[a-z_]+(: [a-z_.[\]0-9]+)?$/.test(motivo) || /^ID já cadastrado: /.test(motivo)
    || /^(id|nome) deve ser texto não vazio$/.test(motivo) || /^\S+ (não encontrado|inativo): /.test(motivo);
  return conhecido ? limpar(motivo) : "a aplicação recusou o pedido";
}

const motivoDaEtapa = (motivo) => Object.hasOwn(RECUSAS_ETAPA, motivo) ? RECUSAS_ETAPA[motivo] : motivoLegivel(motivo);

function relatoDaTroca(tentativas) {
  return tentativas.map(({ posicao, tipo, nome, show, mesa, estado, motivo }) => {
    const alvo = limpar(`${posicao}. ${tipo} ${nome} (${show}, ${mesa})`);
    if (estado === "observado") return `${alvo} — carregado`;
    if (estado === "falhou") return `${alvo} — falhou: ${motivoDaEtapa(motivo)}`;
    return `${alvo} — sem confirmação`;
  }).join("\n");
}

export function avisoDaTroca({ estado, tentativas = [] }) {
  if (estado === "inalterada") return { tipo: "info", texto: "Esta etapa já é a atual." };
  if (!tentativas.length) return "Etapa atual definida.";
  const falhas = tentativas.some((item) => item.estado !== "observado");
  const titulo = falhas ? "Etapa trocada com falhas na carga." : "Etapa atual definida.";
  return { tipo: falhas ? "aviso" : "ok", texto: `${titulo}\n${relatoDaTroca(tentativas)}` };
}

export function classificar(resposta, { mutacao = false } = {}) {
  const { estado, motivo } = resposta ?? {};
  if (resposta?.explicacao) return { tipo: "indisponivel", mensagem: limpar(resposta.explicacao) };
  if (CONSULTAS.has(estado) && !mutacao) {
    const lista = Object.values(resposta).find(Array.isArray);
    return { tipo: lista && !lista.length ? "vazio" : "dados", mensagem: "" };
  }
  if (estado === "nao_confirmada") {
    const anterior = limpar(resposta.etapaConfirmada);
    const causa = motivo === "carregamento_nao_confirmado" ? "" : ` ${motivoDaEtapa(motivo)}`;
    return { tipo: "efeito_desconhecido", mensagem: `Troca não confirmada. A etapa ${anterior} continua atual. `
      + `Nada foi reenviado.${causa}\n${relatoDaTroca(resposta.tentativas)}` };
  }
  if (estado === "recusado" && motivo === "papel_em_uso_na_etapa") {
    const etapas = resposta.etapas.map(({ evento, etapa }) => limpar(`${evento} / ${etapa}`)).join("\n");
    return { tipo: "recusado", mensagem: "Este papel está em uso nas etapas abaixo, como papel ou perfil. "
      + `Remova ou altere os vínculos antes de excluí-lo.\n${etapas}` };
  }
  if (PERSISTIDOS.has(estado) && mutacao) return { tipo: "persistido", mensagem: "" };
  if (estado === "revogado_em_parte" || estado === "limpo_em_parte") {
    const restaram = resposta.restaram?.length;
    return { tipo: "falha", mensagem: `Parte dos dados não pôde ser apagada${restaram ? `: ${restaram} gravações` : ""}. Tente de novo.` };
  }
  if (NEGADOS.has(estado)) return { tipo: "recusado", mensagem: "Acesso negado pela aplicação." };
  if (estado === "invalido" && Array.isArray(resposta.erros)) {
    const campos = Object.fromEntries(resposta.erros.map(({ campo, codigo }) => [campo, ERROS_DE_CAMPO[codigo] ?? "Valor inválido."]));
    return { tipo: "invalido", mensagem: "Confira os campos.", campos };
  }
  if (CONFLITOS.has(estado) || (estado === "recusado" && CONFLITOS.has(motivo))) {
    return { tipo: "conflito", mensagem: "Conflito de revisão. Recarregue antes de repetir." };
  }
  if (estado === "recusado" && Object.hasOwn(RECUSAS_VINCULO, motivo)) {
    return { tipo: "recusado", mensagem: `Recusado: ${RECUSAS_VINCULO[motivo](resposta)}` };
  }
  if (estado === "recusado" && Object.hasOwn(RECUSAS_CONEXAO, motivo)) {
    return { tipo: "recusado", mensagem: `Recusado: ${RECUSAS_CONEXAO[motivo](resposta)}` };
  }
  if (estado === "recusado" && Object.hasOwn(RECUSAS_CALENDARIO, motivo)) {
    return { tipo: "recusado", mensagem: `Recusado: ${RECUSAS_CALENDARIO[motivo]}` };
  }
  if (estado === "recusado" && resposta.permissao === "atribuir_perfil_administrador") {
    return { tipo: "recusado", mensagem: "Recusado: falta a permissão para dar ou retirar o perfil de administrador." };
  }
  if (estado === "recusado" && Object.hasOwn(RECUSAS_ETAPA, motivo)) {
    return { tipo: "recusado", mensagem: `Recusado: ${RECUSAS_ETAPA[motivo]}` };
  }
  if (estado === "recusado") return { tipo: "recusado", mensagem: `Recusado: ${motivoLegivel(motivo)}` };
  if (estado === "selecao_necessaria" && !mutacao) {
    return { tipo: "ausente", mensagem: motivo === "referencia_invalida"
      ? "A seleção aponta para um evento que não foi encontrado." : "Nenhum evento selecionado." };
  }
  if (estado === "nao_encontrado") return { tipo: "ausente", mensagem: "Registro não encontrado." };
  if (INDISPONIVEIS.has(estado)) return { tipo: "indisponivel", mensagem: "Cadastros indisponíveis." };
  if (mutacao) return { tipo: "efeito_desconhecido", mensagem: "Efeito desconhecido. Consulte o cadastro antes de repetir." };
  return { tipo: "falha", mensagem: "Falha na consulta." };
}
